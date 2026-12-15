# API Rate Limiting Design & Architecture

## 1. Algorithm Choice: Sliding Window Log
We chose **Sliding Window Log** over Fixed Window Counter and Token Bucket:
- **No Boundary Bursts:** Fixed Window Counters allow double the limit across window boundaries. Sliding Window Log checks timestamps strictly within `[now - windowMs, now]`.
- **High Precision:** Each request timestamp is validated individually against the rolling window.

| Algorithm | Memory Cost | Boundary Burst Protection | Precision |
| :--- | :--- | :--- | :--- |
| Fixed Window Counter | Low ($O(1)$) | Vulnerable at edges | Moderate |
| **Sliding Window Log** | Moderate ($O(N)$) | **Strict protection** | **Exact** |
| Token Bucket | Low ($O(1)$) | Allows controlled bursts | High |

## 2. Storage Strategy & Performance Trade-offs
- **In-Memory `Map`:** Ideal for single-node deployments with sub-millisecond read/write latency and zero external dependencies.
- **Garbage Collection:** A background interval purges stale client keys every `windowMs` to prevent unbounded memory growth.
- **Horizontal Scaling Path:** In a multi-server cluster, swap the `Map` with **Redis Sorted Sets (`ZSET`)** using `ZREMRANGEBYSCORE`, `ZCARD`, and `ZADD` inside an atomic Lua script.

## 3. Configuration Parameters
- `windowMs`: Duration of the rolling window in milliseconds (default: `60000`).
- `maxRequests`: Maximum permitted requests per client within `windowMs` (default: `5`).
