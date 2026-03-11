/**
 * Benchmark script for Express.js server
 * Sends 1500 concurrent requests and measures CPU/RAM usage of the server process.
 *
 * Usage: node benchmark.js
 * Make sure the server is running on port 3000 first (yarn start).
 */

const TOTAL_REQUESTS = 1500;
const TARGET_URL = 'http://localhost:3000/';
const SERVER_PORT = 3000;

// --- Utility: Get server process info ---
async function getServerProcessInfo() {
  const { execSync } = await import('child_process');
  try {
    // Find the node process listening on port 3000
    const lsofOutput = execSync(`lsof -i :${SERVER_PORT} -t`, { encoding: 'utf-8' }).trim();
    const pids = lsofOutput.split('\n').filter(Boolean);
    if (pids.length === 0) return null;

    const pid = pids[0]; // main server process

    // Get CPU and RSS memory using ps
    const psOutput = execSync(`ps -o pid=,pcpu=,rss=,vsz= -p ${pid}`, { encoding: 'utf-8' }).trim();
    const parts = psOutput.split(/\s+/).filter(Boolean);

    return {
      pid: parseInt(parts[0]),
      cpuPercent: parseFloat(parts[1]),
      rssKB: parseInt(parts[2]),      // Resident Set Size in KB
      vszKB: parseInt(parts[3]),      // Virtual Memory Size in KB
      rssMB: (parseInt(parts[2]) / 1024).toFixed(2),
      vszMB: (parseInt(parts[3]) / 1024).toFixed(2),
    };
  } catch {
    return null;
  }
}

// --- Utility: Format duration ---
function formatDuration(ms) {
  if (ms < 1000) return `${ms.toFixed(0)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

// --- Main Benchmark ---
async function runBenchmark() {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  Express.js Benchmark — 1500 Concurrent Requests');
  console.log('═══════════════════════════════════════════════════════\n');

  // 1. Snapshot server BEFORE load
  const beforeInfo = await getServerProcessInfo();
  if (!beforeInfo) {
    console.error('❌ Could not find server process on port 3000. Is it running?');
    process.exit(1);
  }

  console.log('📊 Server Process BEFORE load:');
  console.log(`   PID:        ${beforeInfo.pid}`);
  console.log(`   CPU:        ${beforeInfo.cpuPercent}%`);
  console.log(`   RAM (RSS):  ${beforeInfo.rssMB} MB`);

  // 2. Fire all requests concurrently
  console.log(`🚀 Sending ${TOTAL_REQUESTS} concurrent requests to ${TARGET_URL}...\n`);
  const startTime = performance.now();

  const results = {
    success: 0,
    failed: 0,
    responseTimes: [],
    errors: [],
  };

  // Track peak usage during load by polling
  let peakCpu = beforeInfo.cpuPercent;
  let peakRssMB = parseFloat(beforeInfo.rssMB);
  let pollCount = 0;

  const pollingInterval = setInterval(async () => {
    const info = await getServerProcessInfo();
    if (info) {
      pollCount++;
      if (info.cpuPercent > peakCpu) peakCpu = info.cpuPercent;
      const rss = parseFloat(info.rssMB);
      if (rss > peakRssMB) peakRssMB = rss;
    }
  }, 200);

  const promises = [];
  for (let i = 0; i < TOTAL_REQUESTS; i++) {
    const reqStart = performance.now();
    const promise = fetch(TARGET_URL)
      .then((res) => {
        const reqEnd = performance.now();
        results.responseTimes.push(reqEnd - reqStart);
        if (res.ok) {
          results.success++;
        } else {
          results.failed++;
          results.errors.push(`HTTP ${res.status}`);
        }
      })
      .catch((err) => {
        const reqEnd = performance.now();
        results.responseTimes.push(reqEnd - reqStart);
        results.failed++;
        results.errors.push(err.code || err.message);
      });
    promises.push(promise);
  }

  await Promise.all(promises);
  const endTime = performance.now();
  const totalDuration = endTime - startTime;

  clearInterval(pollingInterval);

  // 3. Snapshot server AFTER load
  // Small delay to let CPU settle a bit for a "during" reading
  await new Promise((r) => setTimeout(r, 500));
  const afterInfo = await getServerProcessInfo();

  // 4. Compute stats
  const sortedTimes = results.responseTimes.slice().sort((a, b) => a - b);
  const avgTime = sortedTimes.reduce((a, b) => a + b, 0) / sortedTimes.length;
  const minTime = sortedTimes[0];
  const maxTime = sortedTimes[sortedTimes.length - 1];
  const p50 = sortedTimes[Math.floor(sortedTimes.length * 0.5)];
  const p90 = sortedTimes[Math.floor(sortedTimes.length * 0.9)];
  const p95 = sortedTimes[Math.floor(sortedTimes.length * 0.95)];
  const p99 = sortedTimes[Math.floor(sortedTimes.length * 0.99)];
  const rps = (TOTAL_REQUESTS / (totalDuration / 1000)).toFixed(2);

  // 5. Print results
  console.log('═══════════════════════════════════════════════════════');
  console.log('  RESULTS');
  console.log('═══════════════════════════════════════════════════════\n');

  console.log(`⏱  Total Duration:     ${formatDuration(totalDuration)}`);
  console.log(`📨 Total Requests:     ${TOTAL_REQUESTS}`);
  console.log(`✅ Successful:         ${results.success}`);
  console.log(`❌ Failed:             ${results.failed}`);
  console.log(`⚡ Requests/sec:       ${rps}\n`);

  console.log('── Response Times ──────────────────────────────────');
  console.log(`   Min:    ${formatDuration(minTime)}`);
  console.log(`   Avg:    ${formatDuration(avgTime)}`);
  console.log(`   P50:    ${formatDuration(p50)}`);
  console.log(`   P90:    ${formatDuration(p90)}`);
  console.log(`   P95:    ${formatDuration(p95)}`);
  console.log(`   P99:    ${formatDuration(p99)}`);
  console.log(`   Max:    ${formatDuration(maxTime)}\n`);

  console.log('── Server Resource Usage ───────────────────────────');
  console.log(`   BEFORE load:`);
  console.log(`     CPU:       ${beforeInfo.cpuPercent}%`);
  console.log(`     RAM (RSS): ${beforeInfo.rssMB} MB`);
  if (afterInfo) {
    console.log(`   AFTER load:`);
    console.log(`     CPU:       ${afterInfo.cpuPercent}%`);
    console.log(`     RAM (RSS): ${afterInfo.rssMB} MB`);
  }
  console.log(`   PEAK during load (${pollCount} samples):`);
  console.log(`     CPU:       ${peakCpu}%`);
  console.log(`     RAM (RSS): ${peakRssMB.toFixed(2)} MB`);

  const ramDelta = afterInfo
    ? (parseFloat(afterInfo.rssMB) - parseFloat(beforeInfo.rssMB)).toFixed(2)
    : 'N/A';
  console.log(`   RAM delta:   ${ramDelta} MB\n`);

  if (results.errors.length > 0) {
    const errorCounts = {};
    results.errors.forEach((e) => {
      errorCounts[e] = (errorCounts[e] || 0) + 1;
    });
    console.log('── Errors ─────────────────────────────────────────');
    Object.entries(errorCounts).forEach(([err, count]) => {
      console.log(`   ${err}: ${count}`);
    });
    console.log('');
  }

  console.log('═══════════════════════════════════════════════════════\n');
}

runBenchmark();
