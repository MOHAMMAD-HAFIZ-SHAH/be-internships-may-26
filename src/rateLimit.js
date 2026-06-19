const RATE = Number(process.env.RATE_LIMIT_PER_MIN || 5);
const WINDOW_MS = 60_000;

const buckets = new Map();

export function checkAndConsume(userId, nowMs = Date.now()) {
  let requests = buckets.get(userId) || [];

  requests = requests.filter(ts => nowMs - ts < WINDOW_MS);

  if (requests.length >= RATE) {
    const resetMs = requests[0] + WINDOW_MS;
    return {
      ok: false,
      remaining: 0,
      resetMs
    };
  }

  requests.push(nowMs);
  buckets.set(userId, requests);

  return {
    ok: true,
    remaining: RATE - requests.length,
    resetMs: requests[0] + WINDOW_MS
  };
}