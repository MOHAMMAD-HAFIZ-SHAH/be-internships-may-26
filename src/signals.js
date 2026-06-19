import { insertSignal, getByIdemKey, listSignals } from './db.js';
import { checkAndConsume } from './rateLimit.js';

function nowMs() {
  return Date.now();
}

export async function postSignal(req, reply) {
  const idem = req.headers['idempotency-key'] || null;
  const { userId, type, payload } = req.body || {};

  if (!userId || !type || typeof payload === 'undefined') {
    return reply.code(400).send({
      error: 'invalid_body'
    });
  }

  const { ok, remaining, resetMs } = checkAndConsume(
    userId,
    nowMs()
  );

  if (!ok) {
    return reply.code(429).send({
      error: 'rate_limited',
      remaining,
      resetMs
    });
  }

  try {
    if (idem) {
      const existing = await getByIdemKey(idem);

      if (existing) {
        return existing;
      }
    }

    const createdAt = nowMs();

    const info = await insertSignal(
      userId,
      type,
      payload,
      idem,
      createdAt
    );

    return {
      id: Number(info.lastInsertRowid),
      userId,
      type,
      payload: String(payload),
      idempotencyKey: idem,
      createdAt
    };
  } catch (e) {
    if (
      idem &&
      (
        e.code === 'SQLITE_CONSTRAINT' ||
        String(e.message).includes('UNIQUE')
      )
    ) {
      try {
        const existing = await getByIdemKey(idem);

        if (existing) {
          return existing;
        }
      } catch (_) {}
    }

    req.log.error({
      err: e,
      ctx: 'postSignal'
    });

    return reply.code(503).send({
      error: 'db_unavailable'
    });
  }
}

export async function getSignals(req, reply) {
  const { userId, limit = 20 } = req.query || {};

  if (!userId) {
    return reply.code(400).send({
      error: 'missing_userId'
    });
  }

  const lim = Math.min(
    Math.max(Number(limit) || 20, 1),
    100
  );

  try {
    const rows = await listSignals(
      userId,
      lim
    );

    return {
      items: rows
    };
  } catch (e) {
    req.log.error({
      err: e,
      ctx: 'getSignals'
    });

    return reply.code(503).send({
      error: 'db_unavailable'
    });
  }
}