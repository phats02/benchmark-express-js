# Express.js Benchmark Results

Benchmark of Express.js handling **1500 concurrent requests** with a sub-process pattern using external HTTP calls via Axios.

---

## Results (5 Runs)

### Request Performance

| Run     | Duration  | Requests/sec | Success  | Failed |
| ------- | --------- | ------------ | -------- | ------ |
| 1       | 3.45s     | 434.30       | 1500     | 0      |
| 2       | 3.41s     | 440.20       | 1500     | 0      |
| 3       | 3.38s     | 443.75       | 1500     | 0      |
| 4       | 3.38s     | 444.43       | 1500     | 0      |
| 5       | 3.37s     | 444.66       | 1500     | 0      |
| **Avg** | **3.40s** | **441.47**   | **1500** | **0**  |

### Response Time Percentiles (ms)

| Run     | Min      | Avg      | P50      | P90      | P95      | P99      | Max      |
| ------- | -------- | -------- | -------- | -------- | -------- | -------- | -------- |
| 1       | 3150     | 3250     | 3280     | 3360     | 3370     | 3420     | 3420     |
| 2       | 3070     | 3240     | 3260     | 3340     | 3350     | 3360     | 3360     |
| 3       | 3070     | 3230     | 3220     | 3320     | 3330     | 3340     | 3340     |
| 4       | 3060     | 3210     | 3220     | 3310     | 3330     | 3340     | 3340     |
| 5       | 3080     | 3220     | 3220     | 3310     | 3320     | 3330     | 3340     |
| **Avg** | **3086** | **3230** | **3240** | **3328** | **3340** | **3358** | **3360** |

### CPU Usage (%)

| Run     | Before | After    | Peak       |
| ------- | ------ | -------- | ---------- |
| 1       | 0%     | 3.7%     | 131.1%     |
| 2       | 0%     | 8.9%     | 115.1%     |
| 3       | 0%     | 5.7%     | 127.6%     |
| 4       | 0%     | 5.0%     | 116.1%     |
| 5       | 0%     | 4.0%     | 103.3%     |
| **Avg** | **0%** | **5.5%** | **118.6%** |

> **Note**: CPU% over 100% is normal — it means Node.js is using more than 1 CPU core (main JS thread + libuv worker threads for DNS resolution, TLS, etc.)

### RAM Usage (RSS in MB)

| Run     | Before     | After      | Peak       | Delta      |
| ------- | ---------- | ---------- | ---------- | ---------- |
| 1       | 164.91     | 278.14     | 278.14     | +113.23    |
| 2       | 286.77     | 320.09     | 314.55     | +33.32     |
| 3       | 320.09     | 335.53     | 335.53     | +15.44     |
| 4       | 335.83     | 343.34     | 343.06     | +7.51      |
| 5       | 339.48     | 351.03     | 351.03     | +11.55     |
| **Avg** | **289.42** | **325.63** | **324.46** | **+36.21** |

> **Note**: Run 1 shows the largest RAM delta (+113 MB) because it's a "cold start" — V8 allocates memory pools and internal buffers for the first time. Subsequent runs reuse already-allocated memory, so deltas shrink significantly.

---

## Key Findings

1. **Throughput**: ~441 req/s average, all 1500 requests completed successfully every run.

2. **Response Times**: Consistently ~3.2s average response time (overhead of ~200ms above the 3000ms `sleep` from the external service call).

3. **CPU**: Peaks at ~119% average (using ~1.2 CPU cores). The extra CPU beyond 100% comes from Node.js worker threads handling DNS resolution and TCP socket management for 1500 concurrent outbound Axios calls.

4. **RAM**: On a cold start, the server jumped from ~165 MB → ~278 MB (+113 MB). After warm-up, RAM deltas stabilized to just +8–33 MB per 1500-request burst.

5. **Fire-and-forget sub-process**: The `sleep(5000).then(...)` pattern creates 1500 additional outbound HTTP connections that live beyond the response. These contribute to both CPU and memory usage but don't block the main response path.

---

## How to Run

```bash
# Terminal 1: Start the sleep service
yarn start2

# Terminal 2: Start the main API
yarn start1

# Terminal 3: Run the benchmark
node benchmark.js
```
