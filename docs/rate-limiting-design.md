# Rate Limiting Architecture & Design Document

## 1. Algorithm Choice: Sliding Window Log
We selected the **Sliding Window Log** algorithm over Fixed Window Counter and Token Bucket:
- **Why Sliding Window Log?** Fixed Window Counters suffer from boundary burst issues (allowing up to 2x traffic around window reset edges). Sliding Window Log records exact request timestamps per client and dynamically filters timestamps older than `now - windowMs`, guaranteeing strict enforcement across any rolling interval.
- **Trade-offs:** Stores individual timestamps per request (`O(N)` memory per active client) rather than a single counter (`O(1)`), providing superior accuracy for moderate request limits.

## 2. Storage Strategy
- **Current Implementation:** In-memory JavaScript `Map` (`clientId -> timestamp[]`), offering sub-millisecond `O(1)` lookup performance with zero external infrastructure dependencies.
- **Client Identification:** Prioritizes the `x-api-key` HTTP header for authenticated API consumers, falling back to the client's IP address (`req.ip`) for unauthenticated traffic.
- **Production Scaling Path:** For multi-instance distributed deployments, this `Map` can be replaced with **Redis** Sorted Sets (`ZADD`, `ZREMRANGEBYSCORE`, `ZCARD`) to share rate-limit state across servers.

## 3. Configuration Parameters
| Parameter | Default Value | Description |
| :--- | :--- | :--- |
| `windowMs` | `60000` (60s) | Rolling time frame in milliseconds during which requests are counted. |
| `maxRequests` | `5` | Maximum number of requests permitted per client within `windowMs`. |

## 4. HTTP Response Headers & Status Codes
- `X-RateLimit-Limit`: Maximum requests allowed in the current window.
- `X-RateLimit-Remaining`: Remaining requests available before throttling.
- `X-RateLimit-Reset`: Unix epoch timestamp (in seconds) when the oldest request expires.
- `HTTP 429 Too Many Requests`: Returned along with a `Retry-After` header whenever `maxRequests` is exceeded.
