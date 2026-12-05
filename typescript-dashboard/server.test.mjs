import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(fileURLToPath(import.meta.url));

async function unusedPort() {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Unable to allocate a test port");
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return address.port;
}

test("serves cached dashboard assets and streams the dataset", async (t) => {
  const port = await unusedPort();
  const server = spawn(process.execPath, ["server.mjs"], {
    cwd: root,
    env: { ...process.env, PORT: String(port) },
    stdio: "ignore",
  });
  t.after(async () => {
    if (server.exitCode === null) {
      const exited = once(server, "exit");
      server.kill();
      await exited;
    }
  });

  const base = `http://127.0.0.1:${port}`;
  let page;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (server.exitCode !== null) throw new Error(`Dashboard exited with status ${server.exitCode}`);
    try {
      page = await fetch(base);
      break;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  assert.ok(page, "dashboard server did not start");
  assert.equal(page.status, 200);
  const pageText = await page.text();
  assert.match(pageText, /id="language"/);
  assert.match(pageText, /Español/);
  assert.match(pageText, /Français/);
  assert.match(pageText, /id="region-filter"/);
  assert.match(pageText, /id="income-filter"/);
  assert.match(pageText, /id="growth-trend-body"/);
  assert.match(pageText, /id="cumulative-growth"/);
  assert.match(pageText, /id="activity-feed"/);
  assert.match(pageText, /id="service-updated"/);
  assert.match(pageText, /id="save-view"/);
  assert.match(pageText, /id="restore-view"/);
  assert.match(pageText, /id="clear-view"/);
  assert.match(pageText, /id="coverage-body"/);
  assert.match(pageText, /coverage-longest-gap-heading/);
  assert.match(pageText, /coverage-grade-heading/);
  assert.match(pageText, /Data coverage audit/);
  assert.match(pageText, /Data services/);
  assert.match(pageText, /Live activity/);
  const pageTag = page.headers.get("etag");
  assert.ok(pageTag);
  assert.equal((await fetch(base, { headers: { "if-none-match": pageTag } })).status, 304);
  assert.equal((await fetch(`${base}/`, { method: "HEAD" })).status, 200);
  assert.equal((await fetch(base, { method: "POST" })).status, 405);
  assert.equal((await fetch(`${base}/not-found`)).status, 404);

  const script = await fetch(`${base}/dashboard.js`);
  assert.equal(script.status, 200);
  const scriptText = await script.text();
  assert.match(scriptText, /renderRankings/);
  assert.match(scriptText, /renderGrowthTrend/);
  assert.match(scriptText, /renderCumulativeGrowth/);
  assert.match(scriptText, /renderCoverageAudit/);
  const coverageModule = await fetch(`${base}/coverage.js`);
  assert.equal(coverageModule.status, 200);
  const coverageModuleText = await coverageModule.text();
  assert.match(coverageModuleText, /summarizeCoverage/);
  assert.match(coverageModuleText, /gradeCoverage/);
  assert.match(scriptText, /activityExported/);
  assert.match(scriptText, /renderServiceStatus/);
  assert.match(scriptText, /gdp-dashboard:saved-view:v1/);
  assert.match(scriptText, /countriesSelected/);
  assert.match(scriptText, /clearView/);
  assert.match(scriptText, /no usage telemetry is sent/);
  assert.match(scriptText, /missingSnapshots/);
  assert.match(scriptText, /languageSelect/);

  const dataset = await fetch(`${base}/data/gdp_data.csv`);
  assert.equal(dataset.status, 200);
  assert.match(dataset.headers.get("content-type"), /text\/csv/);
  assert.match((await dataset.text()).slice(0, 80), /Country Name.*Country Code/);
  assert.equal(
    (await fetch(`${base}/data/gdp_data.csv`, {
      headers: { "if-none-match": dataset.headers.get("etag") },
    })).status,
    304,
  );
  const indicators = await fetch(`${base}/data/world_bank_indicators.json`);
  assert.equal(indicators.status, 200);
  assert.match(indicators.headers.get("content-type"), /application\/json/);
  assert.ok((await indicators.json()).countries.length > 0);
  const map = await fetch(`${base}/data/world_countries.geojson`);
  assert.equal(map.status, 200);
  assert.match(map.headers.get("content-type"), /application\/geo\+json/);
  assert.ok((await map.json()).features.length >= 100);
});
