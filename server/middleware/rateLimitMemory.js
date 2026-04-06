/**
 * Rate limit simple en memoria (reinicia al reiniciar el proceso).
 * @param {{ windowMs: number, max: number, key?: (req: import('express').Request) => string }} opts
 */
function createMemoryRateLimiter({ windowMs, max, key: keyFn }) {
  const buckets = new Map();

  return function rateLimitMiddleware(req, res, next) {
    const key = keyFn ? keyFn(req) : req.ip || 'unknown';
    const now = Date.now();
    let b = buckets.get(key);
    if (!b || now - b.windowStart >= windowMs) {
      b = { windowStart: now, count: 0 };
      buckets.set(key, b);
    }
    b.count += 1;
    if (b.count > max) {
      return res.status(429).json({
        success: false,
        message: 'Demasiadas solicitudes. Intente más tarde.',
      });
    }
    next();
  };
}

module.exports = { createMemoryRateLimiter };
