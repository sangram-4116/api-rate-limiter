const request = require('supertest');
const express = require('express');
const { createRateLimiter } = require('../src/middleware/rateLimiter');

function createTestApp(options) {
  const app = express();
  app.get('/limited', createRateLimiter(options), (req, res) => {
    res.status(200).json({ message: 'Allowed' });
  });
  return app;
}

describe('Sliding Window Rate Limiter Middleware', () => {
  test('allows requests under limit and sets X-RateLimit headers', async () => {
    const app = createTestApp({ windowMs: 5000, maxRequests: 3 });

    const res1 = await request(app).get('/limited');
    expect(res1.status).toBe(200);
    expect(res1.headers['x-ratelimit-limit']).toBe('3');
    expect(res1.headers['x-ratelimit-remaining']).toBe('2');
    expect(res1.headers['x-ratelimit-reset']).toBeDefined();

    const res2 = await request(app).get('/limited');
    expect(res2.status).toBe(200);
    expect(res2.headers['x-ratelimit-remaining']).toBe('1');
  });

  test('returns HTTP 429 when concurrent requests exceed maxRequests', async () => {
    const app = createTestApp({ windowMs: 5000, maxRequests: 3 });

    const responses = await Promise.all([
      request(app).get('/limited'),
      request(app).get('/limited'),
      request(app).get('/limited'),
      request(app).get('/limited'),
    ]);

    const okCount = responses.filter((r) => r.status === 200).length;
    const blocked = responses.find((r) => r.status === 429);

    expect(okCount).toBe(3);
    expect(blocked).toBeDefined();
    expect(blocked.headers['x-ratelimit-remaining']).toBe('0');
    expect(blocked.headers['retry-after']).toBeDefined();
    expect(blocked.body.error).toBe('Too Many Requests');
  });

  test('isolates rate limits per x-api-key header', async () => {
    const app = createTestApp({ windowMs: 5000, maxRequests: 1 });

    const resA1 = await request(app).get('/limited').set('x-api-key', 'client-a');
    expect(resA1.status).toBe(200);

    const resA2 = await request(app).get('/limited').set('x-api-key', 'client-a');
    expect(resA2.status).toBe(429);

    const resB1 = await request(app).get('/limited').set('x-api-key', 'client-b');
    expect(resB1.status).toBe(200);
  });

  test('resets quota after rolling window expires', async () => {
    const app = createTestApp({ windowMs: 300, maxRequests: 1 });

    const first = await request(app).get('/limited');
    expect(first.status).toBe(200);

    const blocked = await request(app).get('/limited');
    expect(blocked.status).toBe(429);

    await new Promise((resolve) => setTimeout(resolve, 350));

    const afterReset = await request(app).get('/limited');
    expect(afterReset.status).toBe(200);
  });
});
