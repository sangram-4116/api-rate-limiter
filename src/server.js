const express = require('express');
const { createRateLimiter } = require('./middleware/rateLimiter');

const app = express();
app.use(express.json());

const apiLimiter = createRateLimiter({
  windowMs: 15 * 1000,
  maxRequests: 5,
});

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', message: 'Public endpoint accessible' });
});

app.get('/api/data', apiLimiter, (req, res) => {
  res.status(200).json({
    success: true,
    data: 'Protected API payload',
    timestamp: new Date().toISOString(),
  });
});

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

module.exports = { app };
