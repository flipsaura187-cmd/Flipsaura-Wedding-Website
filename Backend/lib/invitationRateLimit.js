import { getRedisClient, isRedisReady } from "./redis.js";

const ATOMIC_RATE_LIMIT_LUA = `
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("PEXPIRE", KEYS[1], tonumber(ARGV[1]))
end
return current
`;

function canonicalActorKey(req) {
  if (req.user?.id) {
    return `u:${String(req.user.id)}`;
  }
  const rawIp = String(req.ip || req.socket?.remoteAddress || "unknown").trim();
  const normalizedIp = rawIp.startsWith("::ffff:") ? rawIp.slice(7) : rawIp;
  return `ip:${normalizedIp || "unknown"}`;
}

async function consumeRedisCounter(client, key, windowMs) {
  if (typeof client.eval === "function") {
    const count = await client.eval(ATOMIC_RATE_LIMIT_LUA, 1, key, String(windowMs));
    return Number(count);
  }
  // Safe fallback for minimal Redis test doubles lacking Lua eval
  const count = await client.incr(key);
  if (Number(count) === 1) {
    if (typeof client.pexpire === "function") {
      await client.pexpire(key, windowMs);
    } else if (typeof client.expire === "function") {
      await client.expire(key, Math.max(1, Math.ceil(windowMs / 1000)));
    }
  }
  return Number(count);
}

/**
 * Distributed Redis-backed rate limiter for invitation routes with bounded memory fallback
 * and explicit fail-closed vs bounded-memory outage policy per sensitivity tier.
 *
 * @param {object} opts
 * @param {string} opts.scope - Endpoint group name (namespace in Redis keys)
 * @param {number} opts.windowMs - Window duration in milliseconds
 * @param {number} opts.max - Maximum requests allowed per actor per window
 * @param {"fail_closed"|"bounded_memory"} opts.outagePolicy - Policy when Redis is configured/prod and unavailable
 * @param {number} opts.maxMemoryEntries - Hard cap on in-memory LRU entries to prevent unbounded growth
 */
export function createInvitationRateLimiter({
  scope = "general",
  windowMs = 60_000,
  max = 60,
  outagePolicy = "bounded_memory",
  maxMemoryEntries = 2000,
} = {}) {
  const localHits = new Map();

  function consumeBoundedMemory(actorKey) {
    const now = Date.now();
    // Prune expired entries periodically and enforce strict hard cap via LRU order
    if (localHits.size >= maxMemoryEntries) {
      for (const [k, timestamps] of localHits.entries()) {
        const recent = timestamps.filter((t) => now - t < windowMs);
        if (recent.length === 0) localHits.delete(k);
        else localHits.set(k, recent);
      }
      while (localHits.size >= maxMemoryEntries) {
        const oldestKey = localHits.keys().next().value;
        if (oldestKey === undefined) break;
        localHits.delete(oldestKey);
      }
    }

    const existing = localHits.get(actorKey);
    const recent = existing ? existing.filter((t) => now - t < windowMs) : [];
    if (existing) {
      // Refresh LRU insertion order
      localHits.delete(actorKey);
    }

    if (recent.length >= max) {
      localHits.set(actorKey, recent);
      return { allowed: false, count: recent.length };
    }

    recent.push(now);
    localHits.set(actorKey, recent);
    return { allowed: true, count: recent.length };
  }

  return async (req, res, next) => {
    const actor = canonicalActorKey(req);
    const redisKey = `inv:rl:${scope}:${actor}`;
    const hasRedisUrl = Boolean(String(process.env.REDIS_URL || "").trim());
    const isProd = String(process.env.NODE_ENV || "").toLowerCase() === "production";

    if (isRedisReady()) {
      try {
        const client = getRedisClient();
        if (client) {
          const count = await consumeRedisCounter(client, redisKey, windowMs);
          if (count > max) {
            return res.status(429).json({
              ok: false,
              error: "Too many invitation requests. Please try again shortly.",
            });
          }
          return next();
        }
      } catch (err) {
        console.warn(`[Invitations RateLimit:${scope}] Redis error:`, err.message);
        if (outagePolicy === "fail_closed") {
          return res.status(503).json({
            ok: false,
            error: "Rate-limit verification temporarily unavailable. Please try again shortly.",
          });
        }
      }
    } else if (outagePolicy === "fail_closed" && (hasRedisUrl || isProd)) {
      return res.status(503).json({
        ok: false,
        error: "Rate-limit verification temporarily unavailable. Please try again shortly.",
      });
    }

    const memResult = consumeBoundedMemory(actor);
    if (!memResult.allowed) {
      return res.status(429).json({
        ok: false,
        error: "Too many invitation requests. Please try again shortly.",
      });
    }
    return next();
  };
}
