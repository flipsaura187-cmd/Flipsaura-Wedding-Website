import crypto from "crypto";
import mongoose from "mongoose";

export const OTP_KEY_INDEX_NAME = "otp_rate_limit_key_unique";
export const OTP_TTL_INDEX_NAME = "otp_rate_limit_expires_ttl";
export const OTP_TARGET_VERIFY_LOCK_AT = 5;
export const OTP_TARGET_VERIFY_LOCK_MS = 15 * 60 * 1000;
export const OTP_LEASE_TTL_MS = 45 * 1000;
export const OTP_LEASE_OVERALL_TTL_PADDING_MS = 60 * 1000;

const PendingGrantSchema = new mongoose.Schema(
  {
    token: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    win: { type: Date, required: true },
  },
  { _id: false }
);

const OtpRateLimitSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    count: { type: Number, default: 0 },
    windowExpiresAt: { type: Date, default: null },
    lockedUntil: { type: Date, default: null },
    invalidationPending: { type: Boolean, default: false },
    pending: { type: [PendingGrantSchema], default: [] },
    // Lease / atomic write winner fields
    lastGrantId: { type: String, default: null },
    state: { type: String, default: null },
    attempt: { type: Number, default: 0 },
    dispatchStartedAt: { type: Date, default: null },
    dispatchedAt: { type: Date, default: null },
    providerRef: { type: String, default: null },
    expiresAt: { type: Date, required: true },
  },
  {
    timestamps: false,
    versionKey: false,
    autoIndex: false,
  }
);

const OtpRateLimit =
  mongoose.models.OtpRateLimit ||
  mongoose.model("OtpRateLimit", OtpRateLimitSchema);

let otpIndexesVerified = false;
let inFlightIndexVerification = null;

let userPhoneIndexVerified = false;
let verifiedUserPhoneIndexName = null;
let inFlightUserPhoneIndexCheck = null;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isDuplicateKeyError(err) {
  return Boolean(
    err &&
      (err.code === 11000 ||
        err.codeName === "DuplicateKey" ||
        /E11000/i.test(String(err.message || "")))
  );
}

function isNamespaceNotFoundError(err) {
  return Boolean(
    err &&
      (err.code === 26 ||
        err.codeName === "NamespaceNotFound" ||
        /ns does not exist|NamespaceNotFound/i.test(String(err.message || "")))
  );
}

export function isBadHintError(err) {
  return Boolean(
    err &&
      (err.code === 2 ||
        err.codeName === "BadValue" ||
        /bad hint|hint provided does not correspond/i.test(
          String(err.message || "")
        ))
  );
}

export function resetOtpIndexVerificationState() {
  otpIndexesVerified = false;
  inFlightIndexVerification = null;
}

export function resetUserPhoneIndexVerificationState() {
  userPhoneIndexVerified = false;
  verifiedUserPhoneIndexName = null;
  inFlightUserPhoneIndexCheck = null;
}

/**
 * Single source of truth for per-key lock policy.
 * IP, send-quota, and lease keys never trigger target account locks.
 */
export function lockPolicyForKey(key) {
  if (
    typeof key === "string" &&
    (key.startsWith("otp:verify:phone:") || key.startsWith("otp:verify:email:"))
  ) {
    return {
      lockAt: OTP_TARGET_VERIFY_LOCK_AT,
      lockMs: OTP_TARGET_VERIFY_LOCK_MS,
    };
  }
  return null;
}

export function hasRequiredOtpIndexes(indexes = []) {
  if (!Array.isArray(indexes)) {
    return { ok: false, hasUniqueKeyIndex: false, hasTtlIndex: false };
  }

  const hasUniqueKeyIndex = indexes.some((idx) => {
    if (!idx || !idx.key || typeof idx.key !== "object") return false;
    const fields = Object.keys(idx.key);
    return (
      fields.length === 1 &&
      idx.key.key === 1 &&
      idx.unique === true &&
      idx.hidden !== true
    );
  });

  const hasTtlIndex = indexes.some((idx) => {
    if (!idx || !idx.key || typeof idx.key !== "object") return false;
    const fields = Object.keys(idx.key);
    return (
      fields.length === 1 &&
      idx.key.expiresAt === 1 &&
      idx.expireAfterSeconds === 0 &&
      idx.hidden !== true
    );
  });

  return {
    ok: hasUniqueKeyIndex && hasTtlIndex,
    hasUniqueKeyIndex,
    hasTtlIndex,
  };
}

/**
 * Verifies the required unique sparse ascending index on `users.phone`.
 * Strictly refuses hidden, compound, descending, non-unique, non-sparse, or custom-collation indexes.
 */
export function hasRequiredUserPhoneIndex(indexes = []) {
  if (!Array.isArray(indexes)) {
    return { ok: false, indexName: null };
  }

  const matching = indexes.find((idx) => {
    if (!idx || !idx.key || typeof idx.key !== "object") return false;
    const fields = Object.keys(idx.key);
    return (
      fields.length === 1 &&
      idx.key.phone === 1 &&
      idx.unique === true &&
      idx.sparse === true &&
      idx.hidden !== true &&
      !idx.collation &&
      typeof idx.name === "string" &&
      idx.name.length > 0
    );
  });

  return {
    ok: Boolean(matching),
    indexName: matching ? matching.name : null,
  };
}

async function readCollectionIndexesSafe(Model) {
  try {
    return await Model.collection.indexes();
  } catch (err) {
    if (isNamespaceNotFoundError(err)) {
      return [];
    }
    throw err;
  }
}

/**
 * Verifies required unique + TTL indexes on `otpratelimits`, creating them only when permitted.
 * Never auto-deletes duplicate records if unique index creation fails; leaves OTP endpoints fail-closed.
 */
export async function ensureOtpRateLimitIndexes({
  allowCreate = process.env.OTP_AUTO_CREATE_INDEXES !== "false",
} = {}) {
  if (inFlightIndexVerification) {
    return inFlightIndexVerification;
  }

  inFlightIndexVerification = (async () => {
    try {
      const existing = await readCollectionIndexesSafe(OtpRateLimit);
      const initialCheck = hasRequiredOtpIndexes(existing);

      if (initialCheck.ok) {
        otpIndexesVerified = true;
        return { ok: true, created: false, ...initialCheck };
      }

      if (!allowCreate) {
        otpIndexesVerified = false;
        console.error(
          "[OTP Indexes CRITICAL] Required OtpRateLimit indexes are missing and OTP_AUTO_CREATE_INDEXES=false. Run `node scripts/ensureOtpIndexes.js` before enabling OTP endpoints."
        );
        return {
          ok: false,
          reason: "missing_indexes_auto_create_disabled",
          ...initialCheck,
        };
      }

      if (!initialCheck.hasUniqueKeyIndex) {
        await OtpRateLimit.collection.createIndex(
          { key: 1 },
          { unique: true, name: OTP_KEY_INDEX_NAME }
        );
      }

      if (!initialCheck.hasTtlIndex) {
        await OtpRateLimit.collection.createIndex(
          { expiresAt: 1 },
          { expireAfterSeconds: 0, name: OTP_TTL_INDEX_NAME }
        );
      }

      const verifiedIndexes = await readCollectionIndexesSafe(OtpRateLimit);
      const postCheck = hasRequiredOtpIndexes(verifiedIndexes);
      otpIndexesVerified = postCheck.ok;

      if (!postCheck.ok) {
        console.error(
          "[OTP Indexes CRITICAL] OtpRateLimit index verification failed after creation attempt. Run `node scripts/ensureOtpIndexes.js`."
        );
        return {
          ok: false,
          reason: "index_verification_failed",
          ...postCheck,
        };
      }

      return { ok: true, created: true, ...postCheck };
    } catch (err) {
      otpIndexesVerified = false;

      if (isDuplicateKeyError(err)) {
        console.error(
          "[OTP Indexes CRITICAL] Cannot create unique index on OtpRateLimit.key because duplicate key documents exist. Inspect and resolve duplicates manually, then run `node scripts/ensureOtpIndexes.js`."
        );
        return {
          ok: false,
          reason: "duplicate_keys_blocking_unique_index",
          code: err.code || 11000,
          error: err.message,
        };
      }

      console.error(
        "[OTP Indexes CRITICAL] Failed to ensure/verify OtpRateLimit indexes:",
        err.message
      );
      return {
        ok: false,
        reason: "index_creation_or_verification_error",
        code: err.code || null,
        error: err.message,
      };
    }
  })();

  try {
    return await inFlightIndexVerification;
  } finally {
    inFlightIndexVerification = null;
  }
}

export async function assertOtpRateLimitReady() {
  if (otpIndexesVerified) {
    return true;
  }

  const result = await ensureOtpRateLimitIndexes();
  if (!result.ok) {
    const err = new Error(
      "OTP rate-limit indexes are not verified ready. Verification service unavailable."
    );
    err.code = "OTP_INDEXES_NOT_READY";
    err.statusCode = 503;
    throw err;
  }

  return true;
}

/**
 * Strictly read-only verification of `users.phone` unique sparse index.
 * Never calls createIndex() and never throws at startup so non-OTP routes remain available.
 */
export async function verifyUserPhoneIndex(UserModel) {
  if (!UserModel?.collection?.indexes) {
    userPhoneIndexVerified = false;
    verifiedUserPhoneIndexName = null;
    return { ok: false, reason: "user_collection_unavailable", indexName: null };
  }

  if (inFlightUserPhoneIndexCheck) {
    return inFlightUserPhoneIndexCheck;
  }

  inFlightUserPhoneIndexCheck = (async () => {
    try {
      const indexes = await readCollectionIndexesSafe(UserModel);
      const check = hasRequiredUserPhoneIndex(indexes);

      if (!check.ok || !check.indexName) {
        userPhoneIndexVerified = false;
        verifiedUserPhoneIndexName = null;
        console.error(
          "[OTP Indexes CRITICAL] Required unique sparse ascending index on 'users.phone' is missing or invalid. Phone OTP endpoints will fail closed (503) until provisioned."
        );
        return {
          ok: false,
          reason: "missing_or_invalid_user_phone_index",
          indexName: null,
        };
      }

      userPhoneIndexVerified = true;
      verifiedUserPhoneIndexName = check.indexName;
      return { ok: true, indexName: check.indexName };
    } catch (err) {
      userPhoneIndexVerified = false;
      verifiedUserPhoneIndexName = null;
      console.error(
        "[OTP Indexes CRITICAL] Failed read-only verification of 'users.phone' index:",
        err.message
      );
      return {
        ok: false,
        reason: "user_phone_index_check_error",
        indexName: null,
        error: err.message,
      };
    }
  })();

  try {
    return await inFlightUserPhoneIndexCheck;
  } finally {
    inFlightUserPhoneIndexCheck = null;
  }
}

export async function assertUserPhoneIndexReady(UserModel) {
  if (userPhoneIndexVerified && verifiedUserPhoneIndexName) {
    return verifiedUserPhoneIndexName;
  }

  const res = await verifyUserPhoneIndex(UserModel);
  if (!res.ok || !res.indexName) {
    const err = new Error(
      "Required unique sparse index on users.phone is missing or invalid. Phone verification service unavailable."
    );
    err.code = "USER_PHONE_INDEX_NOT_READY";
    err.statusCode = 503;
    throw err;
  }

  return res.indexName;
}

/**
 * Optional read-only check that MongoDB server supports >= 4.2 (aggregation pipelines & $$NOW).
 * Non-throwing so startup degrades gracefully with loud warning logs.
 */
export async function checkMongoServerVersionSupport(Model = OtpRateLimit) {
  try {
    const nativeDb = Model?.db?.db;
    if (!nativeDb || typeof nativeDb.command !== "function") {
      return { ok: true, skipped: true };
    }
    const info = await nativeDb.command({ buildInfo: 1 });
    const verStr = String(info?.version || "");
    const parts = verStr.split(".").map((n) => Number(n));
    const major = parts[0] || 0;
    const minor = parts[1] || 0;
    const supported = major > 4 || (major === 4 && minor >= 2);
    if (!supported) {
      console.error(
        `[OTP Startup CRITICAL] MongoDB version '${verStr}' is below required 4.2 for pipeline updates and $$NOW.`
      );
    }
    return { ok: supported, version: verStr };
  } catch (err) {
    console.warn("[MongoDB Version Check Warning]:", err.message);
    return { ok: false, skipped: true, error: err.message };
  }
}

/**
 * Pure JS evaluator matching the atomic pipeline's normalization & expiry semantics identically.
 */
export function evaluateEffectiveCounterSnapshot(
  doc,
  now = new Date(),
  policy = null
) {
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  if (!doc) {
    return {
      exists: false,
      locked: false,
      lockedUntil: null,
      invalidationPending: false,
      rolled: false,
      effectiveCount: 0,
      activePendingCount: 0,
      expiredPendingCount: 0,
      windowExpiresAt: null,
      needsNormalization: false,
    };
  }

  const lockMs =
    doc.lockedUntil != null ? new Date(doc.lockedUntil).getTime() : NaN;
  const locked = Number.isFinite(lockMs) && lockMs > nowMs;

  const winMs =
    doc.windowExpiresAt != null ? new Date(doc.windowExpiresAt).getTime() : NaN;
  const hasDateWin = Number.isFinite(winMs);
  const rolled = hasDateWin && winMs <= nowMs && !locked;

  const baseCount = rolled ? 0 : Number(doc.count || 0);
  const basePending = rolled
    ? []
    : Array.isArray(doc.pending)
      ? doc.pending
      : [];

  let expiredPendingCount = 0;
  let activePendingCount = 0;
  for (const p of basePending) {
    const expMs = p?.expiresAt != null ? new Date(p.expiresAt).getTime() : NaN;
    if (!Number.isFinite(expMs) || expMs <= nowMs) {
      expiredPendingCount += 1;
    } else {
      activePendingCount += 1;
    }
  }

  const effectiveCount = baseCount + expiredPendingCount;
  const shouldTriggerLock = Boolean(
    policy && !locked && effectiveCount >= policy.lockAt
  );
  const needsNormalization = Boolean(
    rolled ||
      expiredPendingCount > 0 ||
      shouldTriggerLock ||
      (!hasDateWin && !locked && effectiveCount > 0)
  );

  return {
    exists: true,
    locked,
    lockedUntil: locked ? new Date(lockMs) : null,
    invalidationPending: locked ? Boolean(doc.invalidationPending) : false,
    rolled,
    effectiveCount,
    activePendingCount,
    expiredPendingCount,
    windowExpiresAt: rolled ? null : hasDateWin ? new Date(winMs) : null,
    needsNormalization,
  };
}

function buildNormalizeStages({
  key,
  windowMs,
  initializeWindowOnAction,
  clearIdleWindowOnRollover,
}) {
  const policy = lockPolicyForKey(key);

  const lockedActiveExpr = {
    $and: [
      { $eq: [{ $type: "$lockedUntil" }, "date"] },
      { $gt: ["$lockedUntil", "$$NOW"] },
    ],
  };

  const hasDateWindowExpr = {
    $eq: [{ $type: "$windowExpiresAt" }, "date"],
  };

  const windowActiveExpr = {
    $and: [hasDateWindowExpr, { $gt: ["$windowExpiresAt", "$$NOW"] }],
  };

  const rolledExpr = {
    $and: [
      hasDateWindowExpr,
      { $lte: ["$windowExpiresAt", "$$NOW"] },
      { $not: [lockedActiveExpr] },
    ],
  };

  const baseCountExpr = {
    $cond: [
      rolledExpr,
      0,
      { $cond: [{ $isNumber: "$count" }, "$count", 0] },
    ],
  };

  const basePendingExpr = {
    $cond: [
      rolledExpr,
      [],
      { $cond: [{ $isArray: "$pending" }, "$pending", []] },
    ],
  };

  const expiredCountExpr = {
    $size: {
      $filter: {
        input: basePendingExpr,
        as: "p",
        cond: { $lte: ["$$p.expiresAt", "$$NOW"] },
      },
    },
  };

  const activePendingExpr = {
    $filter: {
      input: basePendingExpr,
      as: "p",
      cond: { $gt: ["$$p.expiresAt", "$$NOW"] },
    },
  };

  const normCountExpr = { $add: [baseCountExpr, expiredCountExpr] };

  let windowExpiresExpr;
  if (initializeWindowOnAction) {
    windowExpiresExpr = {
      $cond: [
        windowActiveExpr,
        "$windowExpiresAt",
        {
          $cond: [
            lockedActiveExpr,
            { $cond: [hasDateWindowExpr, "$windowExpiresAt", "$lockedUntil"] },
            { $add: ["$$NOW", windowMs] },
          ],
        },
      ],
    };
  } else if (clearIdleWindowOnRollover) {
    windowExpiresExpr = {
      $cond: [
        rolledExpr,
        null,
        {
          $cond: [
            windowActiveExpr,
            "$windowExpiresAt",
            {
              $cond: [
                lockedActiveExpr,
                {
                  $cond: [
                    hasDateWindowExpr,
                    "$windowExpiresAt",
                    "$lockedUntil",
                  ],
                },
                {
                  $cond: [
                    { $gt: [normCountExpr, 0] },
                    { $add: ["$$NOW", windowMs] },
                    null,
                  ],
                },
              ],
            },
          ],
        },
      ],
    };
  } else {
    windowExpiresExpr = { $cond: [rolledExpr, null, "$windowExpiresAt"] };
  }

  const stage1 = {
    $set: {
      count: normCountExpr,
      pending: activePendingExpr,
      windowExpiresAt: windowExpiresExpr,
      lockedUntil: { $cond: [lockedActiveExpr, "$lockedUntil", null] },
      invalidationPending: {
        $cond: [
          lockedActiveExpr,
          { $ifNull: ["$invalidationPending", false] },
          false,
        ],
      },
    },
  };

  // Apply Stage 1 expiry-triggered lock immediately if policy applies
  if (policy) {
    const postNormLocked = {
      $and: [
        { $eq: [{ $type: "$lockedUntil" }, "date"] },
        { $gt: ["$lockedUntil", "$$NOW"] },
      ],
    };
    const triggerNormLock = {
      $and: [{ $not: [postNormLocked] }, { $gte: ["$count", policy.lockAt] }],
    };
    return [
      stage1,
      {
        $set: {
          lockedUntil: {
            $cond: [
              triggerNormLock,
              { $add: ["$$NOW", policy.lockMs] },
              "$lockedUntil",
            ],
          },
          invalidationPending: {
            $cond: [triggerNormLock, true, "$invalidationPending"],
          },
        },
      },
    ];
  }

  return [stage1];
}

function buildLockAndTtlStages({ key }) {
  const policy = lockPolicyForKey(key);
  const stages = [];

  if (policy) {
    const lockedActive = {
      $and: [
        { $eq: [{ $type: "$lockedUntil" }, "date"] },
        { $gt: ["$lockedUntil", "$$NOW"] },
      ],
    };
    const triggerLock = {
      $and: [{ $not: [lockedActive] }, { $gte: ["$count", policy.lockAt] }],
    };
    stages.push({
      $set: {
        lockedUntil: {
          $cond: [
            triggerLock,
            { $add: ["$$NOW", policy.lockMs] },
            "$lockedUntil",
          ],
        },
        invalidationPending: {
          $cond: [triggerLock, true, "$invalidationPending"],
        },
      },
    });
  }

  stages.push({
    $set: {
      expiresAt: {
        $add: [
          {
            $max: [
              "$$NOW",
              { $ifNull: ["$windowExpiresAt", "$$NOW"] },
              { $ifNull: ["$lockedUntil", "$$NOW"] },
              { $ifNull: [{ $max: "$pending.expiresAt" }, "$$NOW"] },
            ],
          },
          OTP_LEASE_OVERALL_TTL_PADDING_MS,
        ],
      },
    },
  });

  return stages;
}

async function runAtomicPipelineUpsert({ key, pipeline }) {
  const maxAttempts = 3;
  for (let i = 1; i <= maxAttempts; i++) {
    try {
      return await OtpRateLimit.findOneAndUpdate({ key }, pipeline, {
        upsert: true,
        new: true,
      });
    } catch (err) {
      if (!isDuplicateKeyError(err) || i === maxAttempts) throw err;
    }
  }
  const err = new Error("Exceeded retry budget for OtpRateLimit upsert.");
  err.statusCode = 503;
  throw err;
}

/**
 * Inspects a counter read-only first; performs one idempotent normalizing write ONLY if
 * stale state (expired pending tokens, rolled window, or unpersisted lock) requires persistence.
 */
export async function inspectAndPersistCounter({
  key,
  limit,
  windowMs,
  now = new Date(),
}) {
  const policy = lockPolicyForKey(key);
  let doc = await OtpRateLimit.findOne({ key }).lean();
  let evalSnap = evaluateEffectiveCounterSnapshot(doc, now, policy);

  if (doc && evalSnap.needsNormalization) {
    const pipeline = [
      ...buildNormalizeStages({
        key,
        windowMs,
        initializeWindowOnAction: false,
        clearIdleWindowOnRollover: true,
      }),
      ...buildLockAndTtlStages({ key }),
    ];
    doc = await OtpRateLimit.findOneAndUpdate({ key }, pipeline, {
      upsert: false,
      new: true,
    });
    evalSnap = evaluateEffectiveCounterSnapshot(doc, now, policy);
  }

  return {
    ...evalSnap,
    exhausted: evalSnap.effectiveCount >= limit,
    doc,
  };
}

/**
 * Atomically records a failed attempt against a counter, initializing a new window if needed
 * and enforcing any target lock in the same atomic write.
 */
export async function chargeOtpCounter({ key, limit, windowMs }) {
  const opToken = crypto.randomBytes(12).toString("hex");
  const lockedActive = {
    $and: [
      { $eq: [{ $type: "$lockedUntil" }, "date"] },
      { $gt: ["$lockedUntil", "$$NOW"] },
    ],
  };
  const canCharge = {
    $and: [{ $not: [lockedActive] }, { $lt: ["$count", limit] }],
  };

  const pipeline = [
    ...buildNormalizeStages({
      key,
      windowMs,
      initializeWindowOnAction: true,
      clearIdleWindowOnRollover: false,
    }),
    {
      $set: {
        count: { $cond: [canCharge, { $add: ["$count", 1] }, "$count"] },
        lastGrantId: {
          $cond: [canCharge, opToken, { $ifNull: ["$lastGrantId", null] }],
        },
      },
    },
    ...buildLockAndTtlStages({ key }),
  ];

  const doc = await runAtomicPipelineUpsert({ key, pipeline });
  const allowed = Boolean(doc && doc.lastGrantId === opToken);
  const locked = Boolean(
    doc?.lockedUntil && new Date(doc.lockedUntil).getTime() > Date.now()
  );

  return {
    allowed,
    count: Number(doc?.count || 0),
    exhausted: Number(doc?.count || 0) >= limit,
    locked,
    lockedUntil: locked ? doc.lockedUntil : null,
    invalidationPending: Boolean(doc?.invalidationPending),
    windowExpiresAt: doc?.windowExpiresAt || null,
    doc,
  };
}

/**
 * Atomically acquires a short-lived pending slot (used for unknown-validity Twilio Verify checks
 * and send IP-quota pre-reservation). Prunes & charges expired reservations first.
 */
export async function reserveOtpQuotaSlot({
  key,
  limit,
  windowMs,
  ttlMs = 30000,
}) {
  const grantToken = crypto.randomBytes(12).toString("hex");
  const opToken = crypto.randomBytes(12).toString("hex");

  const lockedActive = {
    $and: [
      { $eq: [{ $type: "$lockedUntil" }, "date"] },
      { $gt: ["$lockedUntil", "$$NOW"] },
    ],
  };
  const totalInUse = {
    $add: [
      "$count",
      { $size: { $ifNull: ["$pending", []] } },
    ],
  };
  const canReserve = {
    $and: [{ $not: [lockedActive] }, { $lt: [totalInUse, limit] }],
  };

  const newGrant = {
    token: grantToken,
    expiresAt: { $add: ["$$NOW", ttlMs] },
    win: "$windowExpiresAt",
  };

  const pipeline = [
    ...buildNormalizeStages({
      key,
      windowMs,
      initializeWindowOnAction: true,
      clearIdleWindowOnRollover: false,
    }),
    {
      $set: {
        pending: {
          $cond: [
            canReserve,
            { $concatArrays: [{ $ifNull: ["$pending", []] }, [newGrant]] },
            "$pending",
          ],
        },
        lastGrantId: {
          $cond: [canReserve, opToken, { $ifNull: ["$lastGrantId", null] }],
        },
      },
    },
    ...buildLockAndTtlStages({ key }),
  ];

  const doc = await runAtomicPipelineUpsert({ key, pipeline });
  const allowed = Boolean(doc && doc.lastGrantId === opToken);
  const locked = Boolean(
    doc?.lockedUntil && new Date(doc.lockedUntil).getTime() > Date.now()
  );

  return {
    allowed,
    grantToken: allowed ? grantToken : null,
    windowExpiresAt: doc?.windowExpiresAt || null,
    count: Number(doc?.count || 0),
    pendingCount: Array.isArray(doc?.pending) ? doc.pending.length : 0,
    locked,
    lockedUntil: locked ? doc.lockedUntil : null,
    invalidationPending: Boolean(doc?.invalidationPending),
    doc,
  };
}

/**
 * Idempotent commit of a pending token, pinned to its originating window.
 * If the token expired earlier, Stage 1 already charged it once and Stage 2 is a no-op.
 */
export async function commitOtpQuotaReservation({
  key,
  grantToken,
  expectedWin,
  windowMs,
}) {
  if (!key || !grantToken || !expectedWin) {
    return { acted: false, doc: null, missingDoc: true };
  }

  const opToken = crypto.randomBytes(12).toString("hex");
  const expectedDate = new Date(expectedWin);

  const isSameWindow = {
    $and: [
      { $eq: [{ $type: "$windowExpiresAt" }, "date"] },
      { $eq: ["$windowExpiresAt", expectedDate] },
    ],
  };
  const hasToken = {
    $gt: [
      {
        $size: {
          $filter: {
            input: { $ifNull: ["$pending", []] },
            as: "p",
            cond: { $eq: ["$$p.token", grantToken] },
          },
        },
      },
      0,
    ],
  };
  const canCommit = { $and: [isSameWindow, hasToken] };

  const pipeline = [
    ...buildNormalizeStages({
      key,
      windowMs,
      initializeWindowOnAction: false,
      clearIdleWindowOnRollover: false,
    }),
    {
      $set: {
        count: {
          $cond: [canCommit, { $add: ["$count", 1] }, "$count"],
        },
        pending: {
          $cond: [
            canCommit,
            {
              $filter: {
                input: { $ifNull: ["$pending", []] },
                as: "p",
                cond: { $ne: ["$$p.token", grantToken] },
              },
            },
            "$pending",
          ],
        },
        lastGrantId: {
          $cond: [canCommit, opToken, { $ifNull: ["$lastGrantId", null] }],
        },
      },
    },
    ...buildLockAndTtlStages({ key }),
  ];

  const doc = await OtpRateLimit.findOneAndUpdate({ key }, pipeline, {
    upsert: false,
    new: true,
  });

  if (!doc) {
    return { acted: false, doc: null, missingDoc: true, windowMatches: false };
  }

  const acted = doc.lastGrantId === opToken;
  const locked = Boolean(
    doc.lockedUntil && new Date(doc.lockedUntil).getTime() > Date.now()
  );
  const windowMatches = Boolean(
    doc.windowExpiresAt &&
      new Date(doc.windowExpiresAt).getTime() === expectedDate.getTime()
  );

  return {
    acted,
    missingDoc: false,
    windowMatches,
    count: Number(doc.count || 0),
    locked,
    lockedUntil: locked ? doc.lockedUntil : null,
    invalidationPending: Boolean(doc.invalidationPending),
    doc,
  };
}

/**
 * Idempotent cancel of an unresolved pending token, pinned to its originating window.
 * Expired tokens are already charged by Stage 1 normalization; count is never decremented.
 */
export async function cancelOtpQuotaReservation({
  key,
  grantToken,
  expectedWin,
  windowMs,
}) {
  if (!key || !grantToken || !expectedWin) {
    return { acted: false, doc: null };
  }

  const opToken = crypto.randomBytes(12).toString("hex");
  const expectedDate = new Date(expectedWin);

  const isSameWindow = {
    $and: [
      { $eq: [{ $type: "$windowExpiresAt" }, "date"] },
      { $eq: ["$windowExpiresAt", expectedDate] },
    ],
  };
  const hasToken = {
    $gt: [
      {
        $size: {
          $filter: {
            input: { $ifNull: ["$pending", []] },
            as: "p",
            cond: { $eq: ["$$p.token", grantToken] },
          },
        },
      },
      0,
    ],
  };
  const canCancel = { $and: [isSameWindow, hasToken] };

  const pipeline = [
    ...buildNormalizeStages({
      key,
      windowMs,
      initializeWindowOnAction: false,
      clearIdleWindowOnRollover: false,
    }),
    {
      $set: {
        pending: {
          $cond: [
            canCancel,
            {
              $filter: {
                input: { $ifNull: ["$pending", []] },
                as: "p",
                cond: { $ne: ["$$p.token", grantToken] },
              },
            },
            "$pending",
          ],
        },
        lastGrantId: {
          $cond: [canCancel, opToken, { $ifNull: ["$lastGrantId", null] }],
        },
      },
    },
    ...buildLockAndTtlStages({ key }),
  ];

  const doc = await OtpRateLimit.findOneAndUpdate({ key }, pipeline, {
    upsert: false,
    new: true,
  });

  return {
    acted: Boolean(doc && doc.lastGrantId === opToken),
    doc,
  };
}

/**
 * Resets target failure count ONLY when no active lock exists (never clears pending tokens
 * so concurrent in-flight Twilio reservations remain tracked safely).
 */
export async function resetTargetCounterOnSuccess({ key, windowMs }) {
  if (!key) return null;
  const opToken = crypto.randomBytes(12).toString("hex");

  const lockedActive = {
    $and: [
      { $eq: [{ $type: "$lockedUntil" }, "date"] },
      { $gt: ["$lockedUntil", "$$NOW"] },
    ],
  };

  const pipeline = [
    ...buildNormalizeStages({
      key,
      windowMs,
      initializeWindowOnAction: false,
      clearIdleWindowOnRollover: true,
    }),
    {
      $set: {
        count: { $cond: [lockedActive, "$count", 0] },
        lockedUntil: { $cond: [lockedActive, "$lockedUntil", null] },
        invalidationPending: {
          $cond: [lockedActive, "$invalidationPending", false],
        },
        lastGrantId: {
          $cond: [lockedActive, { $ifNull: ["$lastGrantId", null] }, opToken],
        },
      },
    },
    ...buildLockAndTtlStages({ key }),
  ];

  const doc = await OtpRateLimit.findOneAndUpdate({ key }, pipeline, {
    upsert: false,
    new: true,
  });

  return {
    reset: Boolean(doc && doc.lastGrantId === opToken),
    doc,
  };
}

export async function clearInvalidationPendingFlag({ key, expectedLockedUntil }) {
  if (!key || !expectedLockedUntil) return 0;
  const res = await OtpRateLimit.updateOne(
    {
      key,
      invalidationPending: true,
      lockedUntil: new Date(expectedLockedUntil),
      $expr: { $gt: ["$lockedUntil", "$$NOW"] },
    },
    { $set: { invalidationPending: false } }
  );
  return res?.modifiedCount || 0;
}

/**
 * Bounded atomic send-lease acquisition using unique key index + MongoDB $$NOW.
 * Handles simultaneous first acquisition, expired takeover, disappearance, and active denial.
 */
export async function acquireOtpSendLease({
  key,
  ttlMs = OTP_LEASE_TTL_MS,
  maxAttempts = 3,
  jitterMs = 0,
}) {
  const ownerToken = crypto.randomBytes(12).toString("hex");

  for (let attemptIdx = 1; attemptIdx <= maxAttempts; attemptIdx++) {
    try {
      const doc = await OtpRateLimit.findOneAndUpdate(
        {
          key,
          $expr: {
            $lte: [
              { $ifNull: ["$windowExpiresAt", new Date(0)] },
              "$$NOW",
            ],
          },
        },
        [
          {
            $set: {
              lastGrantId: ownerToken,
              state: "reserved",
              attempt: { $add: [{ $ifNull: ["$attempt", 0] }, 1] },
              windowExpiresAt: { $add: ["$$NOW", ttlMs] },
              dispatchStartedAt: null,
              dispatchedAt: null,
              providerRef: null,
              expiresAt: {
                $add: ["$$NOW", ttlMs + OTP_LEASE_OVERALL_TTL_PADDING_MS],
              },
            },
          },
        ],
        { upsert: true, new: true }
      );

      if (doc && doc.lastGrantId === ownerToken) {
        return {
          acquired: true,
          failedClosed: false,
          ownerToken,
          doc,
        };
      }
    } catch (err) {
      if (!isDuplicateKeyError(err)) throw err;
    }

    const rows = await OtpRateLimit.aggregate([
      { $match: { key } },
      {
        $project: {
          lastGrantId: 1,
          windowExpiresAt: 1,
          active: { $gt: ["$windowExpiresAt", "$$NOW"] },
          waitMs: { $subtract: ["$windowExpiresAt", "$$NOW"] },
        },
      },
    ]);

    const snap = Array.isArray(rows) ? rows[0] : null;
    if (!snap) {
      if (attemptIdx < maxAttempts && jitterMs > 0) {
        await sleep(Math.floor(Math.random() * jitterMs));
      }
      continue;
    }

    if (snap.active && snap.lastGrantId === ownerToken) {
      return {
        acquired: true,
        failedClosed: false,
        ownerToken,
        doc: snap,
      };
    }

    if (snap.active) {
      const waitSec = Math.max(
        1,
        Math.ceil(Number(snap.waitMs || ttlMs) / 1000)
      );
      return {
        acquired: false,
        failedClosed: false,
        waitSec,
        expiresAt: snap.windowExpiresAt || null,
      };
    }

    if (attemptIdx < maxAttempts && jitterMs > 0) {
      await sleep(Math.floor(Math.random() * jitterMs));
    }
  }

  return {
    acquired: false,
    failedClosed: true,
    waitSec: 1,
  };
}

/**
 * Owner-fenced state transition / lease renewal. Returns null if ownership lost, state invalid, or expired.
 */
export async function transitionOtpSendLease({
  key,
  ownerToken,
  allowedStates,
  nextState,
  ttlMs = OTP_LEASE_TTL_MS,
  setDispatchStartedAt = false,
  setDispatchedAt = false,
  providerRef,
}) {
  if (!key || !ownerToken || !Array.isArray(allowedStates) || !nextState) {
    return null;
  }

  const updateFields = {
    state: nextState,
    windowExpiresAt: { $add: ["$$NOW", ttlMs] },
    expiresAt: {
      $add: ["$$NOW", ttlMs + OTP_LEASE_OVERALL_TTL_PADDING_MS],
    },
  };
  if (setDispatchStartedAt) {
    updateFields.dispatchStartedAt = "$$NOW";
  }
  if (setDispatchedAt) {
    updateFields.dispatchedAt = "$$NOW";
  }
  if (providerRef !== undefined) {
    updateFields.providerRef = providerRef;
  }

  return await OtpRateLimit.findOneAndUpdate(
    {
      key,
      lastGrantId: ownerToken,
      state: { $in: allowedStates },
      $expr: { $gt: ["$windowExpiresAt", "$$NOW"] },
    },
    [{ $set: updateFields }],
    { new: true }
  );
}

export async function releaseOtpSendLease({ key, ownerToken }) {
  if (!key || !ownerToken) return 0;
  const res = await OtpRateLimit.deleteOne({
    key,
    lastGrantId: ownerToken,
  });
  return res?.deletedCount || 0;
}

export default OtpRateLimit;
