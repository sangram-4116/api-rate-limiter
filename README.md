# API Rate Limiting Middleware

A lightweight Node.js and Express REST API featuring custom **Sliding Window Log** rate-limiting middleware to prevent API abuse and ensure fair resource usage.

## Features
- **Sliding Window Log Algorithm:** Accurately tracks rolling request frequencies without boundary-spike vulnerabilities.
- **Flexible Client Tracking:** Identifies clients via `x-api-key` header or IP address.
- **Standard Rate-Limit Headers:** Returns `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, and `Retry-After`.
- **Graceful Throttling:** Responds with `HTTP 429 Too Many Requests` when limits are breached.

## Project Structure
```text
api-rate-limiter/
├── docs/
│   └── rate-limiting-design.md   # Architecture, trade-offs & storage design
├── src/
│   ├── middleware/
│   │   └── ratelimiter.js        # Custom rate-limiting middleware
│   └── server.js                 # Express server with public & protected routes
├── tests/
│   └── ratelimiter.test.js       # Automated Jest + Supertest test suite
├── package.json
└── README.md
