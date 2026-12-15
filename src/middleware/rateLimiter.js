/**
 * Custom In-Memory Sliding Window Log Rate Limiter
 * @param {Object} options
 * @param {number} options.windowMs - Time window in milliseconds (default: 60000ms / 1 min)
 * @param {number} options.maxRequests - Max requests allowed per window (default: 5)
 */
function createRateLimiter({ windowMs = 60 * 1000, maxRequests = 5 } = {}) {
  // In-memory store mapping client identifier -> array of request timestamps
  const requestLogs = new Map();

  return function rateLimiter(req, res, next) {
    const now = Date.now();
    // Identify client via x-api-key header first, fallback to IP address
    const clientId = req.headers['x-api-key'] || req.ip || req.connection.remoteAddress || 'unknown';

    // Get existing timestamps and filter out those outside the current sliding window
    const timestamps = requestLogs.get(clientId) || [];
    const windowStart = now - windowMs;
    const validTimestamps = timestamps.filter((timestamp) => timestamp > windowStart);

    // Calculate reset timestamp (in Unix epoch seconds)
    const oldestTimestamp = validTimestamps.length > 0 ? validTimestamps[0] : now;
    const resetTimeSeconds = Math.ceil((oldestTimestamp + windowMs) / 1000);

    // Check if limit is exceeded
    if (validTimestamps.length >= maxRequests) {
      const retryAfterSeconds = Math.ceil((oldestTimestamp + windowMs - now) / 1000);

      res.set({
        'X-RateLimit-Limit': maxRequests,
        'X-RateLimit-Remaining': 0,
        'X-RateLimit-Reset': resetTimeSeconds,
        'Retry-After': retryAfterSeconds,
      });

      return res.status(429).json({
        status: 429,
        error: 'Too Many Requests',
        message: `Rate limit exceeded. Try again in ${retryAfterSeconds} seconds.`,
      });
    }

    // Record current request timestamp
    validTimestamps.push(now);
    requestLogs.set(clientId, validTimestamps);

    const remaining = maxRequests - validTimestamps.length;

    // Attach standard rate-limiting headers
    res.set({
      'X-RateLimit-Limit': maxRequests,
      'X-RateLimit-Remaining': remaining,
      'X-RateLimit-Reset': resetTimeSeconds,
    });

    next();
  };
}

module.exports = createRateLimiter;
