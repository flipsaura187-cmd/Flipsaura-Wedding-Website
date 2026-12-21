/**
 * One-time idempotent backfill for older Admin-published Digital Invitations
 * created before commit 616c5b2 (missing publishedByAdmin: true).
 *
 * SAFETY:
 * - Dry-run by default. Nothing is modified unless --apply AND --backup-file=<path> are supplied.
 * - Never prints credentials or MONGODB_URI.
 * - Never creates fake InvitationPayment records.
 * - Never updates any invitation that has ANY InvitationPayment record or initialPayment/latestPayment ref.
 * - Only auto-updates invitations owned by a user with role === "admin".
 *   Zero-payment published invitations owned by non-admin users are listed as REVIEW_REQUIRED only.
 *
 * Usage:
 *   Dry run:  node Backend/scripts/backfillAdminPublishedFlag.js
 *   Apply:    node Backend/scripts/backfillAdminPublishedFlag.js --apply --backup-file=./admin-published-backup.json
 */
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import mongoose from "mongoose";
import Invitation from "../models/Invitation.js";
import InvitationPayment from "../models/InvitationPayment.js";
import User from "../models/User.js";
import { cacheDel } from "../lib/redis.js";

dotenv.config({ path: path.resolve(process.cwd(), "Backend/.env") });
dotenv.config();

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");
const backupArg = args.find((a) => a.startsWith("--backup-file="));
const BACKUP_FILE = backupArg ? backupArg.slice("--backup-file=".length).trim() : "";

if (!process.env.MONGODB_URI) {
  console.error("ERROR: MONGODB_URI environment variable is required.");
  process.exit(1);
}

if (APPLY && !BACKUP_FILE) {
  console.error("ERROR: --apply requires --backup-file=<path> to save a rollback backup before updating.");
  process.exit(1);
}

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    const dbName = mongoose.connection.name;
    console.log(JSON.stringify({ mode: APPLY ? "APPLY" : "DRY_RUN", database: dbName }));

    const candidates = await Invitation.find({
      status: "PUBLISHED",
      publishedByAdmin: { $ne: true },
      initialPayment: null,
      latestPayment: null,
    })
      .select("_id owner slug status publishedByAdmin publishedAt selectedPackageCode paidPackageCode")
      .lean();

    const eligible = [];
    const reviewRequired = [];
    const skippedHasPayment = [];

    for (const inv of candidates) {
      const anyPayment = await InvitationPayment.exists({ invitation: inv._id });
      if (anyPayment) {
        skippedHasPayment.push({ id: String(inv._id), slug: inv.slug || null });
        continue;
      }

      const ownerDoc = inv.owner
        ? await User.findById(inv.owner).select("role").lean()
        : null;

      if (ownerDoc?.role === "admin") {
        eligible.push({
          id: String(inv._id),
          slug: inv.slug || null,
          publishedAt: inv.publishedAt || null,
          paidPackageCode: inv.paidPackageCode || inv.selectedPackageCode || null,
          ownerRole: "admin",
        });
      } else {
        reviewRequired.push({
          id: String(inv._id),
          slug: inv.slug || null,
          publishedAt: inv.publishedAt || null,
          ownerRole: ownerDoc?.role || "unknown",
          reason: "zero_payment_non_admin_owner",
        });
      }
    }

    const summary = {
      candidatesScanned: candidates.length,
      eligibleAdminOwnedCount: eligible.length,
      reviewRequiredCount: reviewRequired.length,
      skippedWithPaymentRecordCount: skippedHasPayment.length,
      eligible,
      reviewRequired,
    };

    if (!APPLY) {
      console.log(JSON.stringify(summary, null, 2));
      console.log("DRY_RUN complete. Zero records modified.");
      return;
    }

    if (eligible.length === 0) {
      console.log(JSON.stringify({ ...summary, updatedCount: 0 }, null, 2));
      console.log("No eligible admin-published invitations require backfill.");
      return;
    }

    const resolvedBackup = path.resolve(process.cwd(), BACKUP_FILE);
    fs.writeFileSync(
      resolvedBackup,
      JSON.stringify(
        {
          createdAt: new Date().toISOString(),
          database: dbName,
          recordCount: eligible.length,
          records: eligible,
        },
        null,
        2
      ),
      "utf8"
    );
    console.log(JSON.stringify({ backupWritten: resolvedBackup, count: eligible.length }));

    const ids = eligible.map((r) => new mongoose.Types.ObjectId(r.id));
    const updateRes = await Invitation.updateMany(
      {
        _id: { $in: ids },
        status: "PUBLISHED",
        publishedByAdmin: { $ne: true },
        initialPayment: null,
        latestPayment: null,
      },
      { $set: { publishedByAdmin: true } }
    );

    for (const r of eligible) {
      if (r.slug) {
        const clean = String(r.slug).trim().toLowerCase();
        await cacheDel(`invite:public:${clean}`, `invite:og:${clean}`).catch(() => {});
      }
    }

    console.log(
      JSON.stringify(
        {
          ...summary,
          matchedCount: updateRes.matchedCount ?? 0,
          updatedCount: updateRes.modifiedCount ?? 0,
        },
        null,
        2
      )
    );
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error("BACKFILL_FAILED:", err?.message || err);
  process.exit(1);
});
