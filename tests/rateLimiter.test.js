const request = require('supertest');
const express = require('express');
const createRateLimiter = require('../src/middleware/rateLimiter');

describe('Rate Limiting Middleware Tests', () => {
  let app;

  beforeEach(() => {
    app = express();
    // Strict limit for fast testing: 3 requests per 2 seconds
    const testLimiter = createRateLimiter({ windowMs: 2000, maxRequests: 3 });
    app.get('/test', testLimiter, (req, res) => {
      res.status(200).json({ ok: true });
    });
  });

  test('Allows requests within the limit and sets proper X-RateLimit headers', async () => {
    const res1 = await request(app).get('/test');
    expect(res1.status).toBe(200);
    expect(res1.headers['x-ratelimit-limit']).toBe('3');
    expect(res1.headers['x-ratelimit-remaining']).toBe('2');
    expect(res1.headers['x-ratelimit-reset']).toBeDefined();

    const res2 = await request(app).get('/test');
    expect(res2.status).toBe(200);
    expect(res2.headers['x-ratelimit-remaining']).toBe('1');
  });

  test('Blocks requests exceeding the limit with 429 Too Many Requests', async () => {
    // Exhaust the 3 allowed requests
    await request(app).get('/test');
    await request(app).get('/test');
    await request(app).get('/test');

    // 4th request must fail with 429
    const blockedRes = await request(app).get('/test');
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.headers['x-ratelimit-remaining']).toBe('0');
    expect(blockedRes.body.error).toBe('Too Many Requests');
  });

  test('Tracks separate clients independently via x-api-key header', async () => {
    // Client A exhausts limit
    await request(app).get('/test').set('x-api-key', 'client-A');
    await request(app).get('/test').set('x-api-key', 'client-A');
    await request(app).get('/test').set('x-api-key', 'client-A');

    const blockedA = await request(app).get('/test').set('x-api-key', 'client-A');
    expect(blockedA.status).toBe(429);

    // Client B should still be allowed
    const allowedB = await request(app).get('/test').set('x-api-key', 'client-B');
    expect(allowedB.status).toBe(200);
    expect(allowedB.headers['x-ratelimit-remaining']).toBe('2');
  });

  test('Resets quota after the sliding window expires', async () => {
    await request(app).get('/test');
    await request(app).get('/test');
    await request(app).get('/test');

    const blocked = await request(app).get('/test');
    expect(blocked.status).toBe(429);

    // Wait 2.1 seconds for the 2-second window to slide past
    await new Promise((resolve) => setTimeout(resolve, 2100));

    const afterReset = await request(app).get('/test');
    expect(afterReset.status).toBe(200);
    expect(afterReset.headers['x-ratelimit-remaining']).toBe('2');
  });
});
