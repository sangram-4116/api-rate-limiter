const express = require('express');
const createRateLimiter = require('./middleware/rateLimiter');

const app = express();
app.use(express.json());

// Configure rate limiter: max 5 requests per 60 seconds
const apiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 5,
});

// Public endpoint (no rate limit)
app.get('/api/public', (req, res) => {
  res.status(200).json({
    message: 'Welcome to the public endpoint! No rate limit applied here.',
  });
});

// Protected endpoint (rate limited)
app.get('/api/protected', apiLimiter, (req, res) => {
  res.status(200).json({
    message: 'Success! You accessed the protected resource.',
    timestamp: new Date().toISOString(),
  });
});

// Only start listening if run directly (prevents port conflicts during Jest tests)
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

module.exports = app;
