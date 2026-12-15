function createRateLimiter({ windowMs = 60 * 1000, maxRequests = 5 } = {}) {
  const requestLogs = new Map();

  const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, timestamps] of requestLogs.entries()) {
      const valid = timestamps.filter((ts) => now - ts < windowMs);
      if (valid.length === 0) {
        requestLogs.delete(key);
      } else {
        requestLogs.set(key, valid);
      }
    }
  }, windowMs);

  if (cleanupInterval.unref) {
    cleanupInterval.unref();
  }

  return function rateLimiter(req, res, next) {
    const now = Date.now();
    const clientKey = req.headers['x-api-key'] || req.ip || req.socket.remoteAddress || 'unknown';

    const timestamps = requestLogs.get(clientKey) || [];
    const validTimestamps = timestamps.filter((ts) => now - ts < windowMs);

    const resetTimeSeconds =
      validTimestamps.length > 0
        ? Math.ceil((validTimestamps[0] + windowMs) / 1000)
        : Math.ceil((now + windowMs) / 1000);

    if (validTimestamps.length >= maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((validTimestamps[0] + windowMs - now) / 1000));

      res.setHeader('X-RateLimit-Limit', maxRequests);
      res.setHeader('X-RateLimit-Remaining', 0);
      res.setHeader('X-RateLimit-Reset', resetTimeSeconds);
      res.setHeader('Retry-After', retryAfterSeconds);

      return res.status(429).json({
        error: 'Too Many Requests',
        message: `Rate limit exceeded. Try again in ${retryAfterSeconds} second(s).`,
        retryAfter: retryAfterSeconds,
      });
    }

    validTimestamps.push(now);
    requestLogs.set(clientKey, validTimestamps);

    const remaining = Math.max(0, maxRequests - validTimestamps.length);
    res.setHeader('X-RateLimit-Limit', maxRequests);
    res.setHeader('X-RateLimit-Remaining', remaining);
    res.setHeader('X-RateLimit-Reset', resetTimeSeconds);

    next();
  };
}

module.exports = { createRateLimiter };
