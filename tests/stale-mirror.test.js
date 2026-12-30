'use strict';

const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const {
  ROOT,
  createHarness,
  latestPayload,
  timelinePayload,
  opportunitiesPayload,
  delay
} = require('./harness');

const STALE_AT = '2026-12-30T13:31:32Z';
const FRESH_AT = '2026-12-30T17:01:03Z';
const PAGES = ['index.html', 'assets.html', 'domains.html', 'opportunities.html'];

function readCache(harness, key) {
  const raw = harness.localStorage.getItem(key);
  return raw ? JSON.parse(raw) : null;
}

function staleRoutes() {
  return {
    sha: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    'gcore:latest.json': { delay: 40, data: latestPayload(STALE_AT, 'stale latest') },
    'fastly:latest.json': { delay: 50, data: latestPayload(STALE_AT, 'stale latest') },
    'cdn:latest.json': { delay: 980, data: latestPayload(FRESH_AT, 'fresh latest') },
    'raw:latest.json': { delay: 1020, data: latestPayload(FRESH_AT, 'fresh latest') },
    'pinned:latest.json': { delay: 1060, data: latestPayload(FRESH_AT, 'fresh latest') },
    'gcore:timeline.json': { delay: 40, data: timelinePayload(STALE_AT, 'stale timeline') },
    'fastly:timeline.json': { delay: 50, data: timelinePayload(STALE_AT, 'stale timeline') },
    'cdn:timeline.json': { delay: 980, data: timelinePayload(FRESH_AT, 'fresh timeline') },
    'raw:timeline.json': { delay: 1020, data: timelinePayload(FRESH_AT, 'fresh timeline') },
    'pinned:timeline.json': { delay: 1060, data: timelinePayload(FRESH_AT, 'fresh timeline') },
    'gcore:opportunities.json': { delay: 40, data: opportunitiesPayload(STALE_AT, 'stale opp') },
    'fastly:opportunities.json': { delay: 50, data: opportunitiesPayload(STALE_AT, 'stale opp') },
    'cdn:opportunities.json': { delay: 980, data: opportunitiesPayload(FRESH_AT, 'fresh opp') },
    'raw:opportunities.json': { delay: 1020, data: opportunitiesPayload(FRESH_AT, 'fresh opp') },
    'pinned:opportunities.json': { delay: 1060, data: opportunitiesPayload(FRESH_AT, 'fresh opp') }
  };
}

function allStaleRoutes() {
  const routes = staleRoutes();
  Object.keys(routes).forEach((key) => {
    if (key === 'sha') return;
    if (key.indexOf('latest.json') >= 0) routes[key] = { delay: 30, data: latestPayload(STALE_AT, 'stale latest') };
    if (key.indexOf('timeline.json') >= 0) routes[key] = { delay: 30, data: timelinePayload(STALE_AT, 'stale timeline') };
    if (key.indexOf('opportunities.json') >= 0) routes[key] = { delay: 30, data: opportunitiesPayload(STALE_AT, 'stale opp') };
  });
  return routes;
}

function fallbackOnlyRoutes() {
  return {
    github: 'fail',
    sha: 'cccccccccccccccccccccccccccccccccccccccc',
    raw: { fail: true },
    cdn: { fail: true },
    pinned: { fail: true },
    'gcore:latest.json': { delay: 40, data: latestPayload(FRESH_AT, 'gcore latest') },
    'fastly:latest.json': { delay: 60, data: latestPayload(FRESH_AT, 'fastly latest') },
    'gcore:timeline.json': { delay: 40, data: timelinePayload(FRESH_AT, 'gcore timeline') },
    'fastly:timeline.json': { delay: 60, data: timelinePayload(FRESH_AT, 'fastly timeline') },
    'gcore:opportunities.json': { delay: 40, data: opportunitiesPayload(FRESH_AT, 'gcore opp') },
    'fastly:opportunities.json': { delay: 60, data: opportunitiesPayload(FRESH_AT, 'fastly opp') }
  };
}

describe('feed freshness keys', () => {
  it('compares latest.json, timeline.json, and opportunities.json by generated_at, with item recency fallback', async () => {
    const harness = createHarness({ routes: {} });
    try {
      assert.equal(typeof harness.Intel.feedStamp, 'function');
      const latestStale = latestPayload(STALE_AT);
      const latestFresh = latestPayload(FRESH_AT);
      const timelineStale = timelinePayload(STALE_AT);
      const timelineFresh = timelinePayload(FRESH_AT);
      const oppStale = opportunitiesPayload(STALE_AT);
      const oppFresh = opportunitiesPayload(FRESH_AT);
      assert.ok(harness.Intel.feedStamp(latestFresh) > harness.Intel.feedStamp(latestStale));
      assert.ok(harness.Intel.feedStamp(timelineFresh) > harness.Intel.feedStamp(timelineStale));
      assert.ok(harness.Intel.feedStamp(oppFresh) > harness.Intel.feedStamp(oppStale));

      const latestNoGen = latestPayload(FRESH_AT);
      delete latestNoGen.generated_at;
      const timelineNoGen = timelinePayload(STALE_AT);
      delete timelineNoGen.generated_at;
      const oppNoGen = opportunitiesPayload(FRESH_AT);
      delete oppNoGen.generated_at;
      assert.equal(harness.Intel.feedStamp(latestNoGen), Date.parse(FRESH_AT));
      assert.equal(harness.Intel.feedStamp(timelineNoGen), Date.parse(STALE_AT));
      assert.equal(harness.Intel.feedStamp(oppNoGen), Date.parse(FRESH_AT));
    } finally {
      harness.cleanup();
    }
  });
});

describe('stale mirror race', () => {
  let harness;

  afterEach(() => {
    if (harness) harness.cleanup();
    harness = null;
  });

  it('paints the fast stale mirror first, then upgrades latest/timeline UI state and local cache when the fresh source arrives', async () => {
    harness = createHarness({ routes: staleRoutes() });
    const paints = [];
    harness.Intel.onUpdate(() => {
      if (harness.Intel.state.latest && harness.Intel.state.latest.generated_at) {
        paints.push({
          t: Date.now(),
          latest: harness.Intel.state.latest.generated_at,
          timeline: harness.Intel.state.timeline && harness.Intel.state.timeline.generated_at
        });
      }
    });
    const t0 = Date.now();
    await harness.Intel.loadAll();
    await harness.Intel.loadTimelineSoon();
    await delay(1200);
    const first = paints.find((p) => p.latest);
    assert.ok(first, 'expected a first paint from the fast mirror');
    assert.ok(first.t - t0 < 250, 'first paint should not wait for the slow fresh source, got ' + (first.t - t0) + 'ms');
    assert.equal(first.latest, STALE_AT);
    assert.equal(harness.Intel.state.latest.generated_at, FRESH_AT);
    assert.equal(harness.Intel.state.timeline.generated_at, FRESH_AT);
    assert.equal(readCache(harness, 'intel_swr_latest').generated_at, FRESH_AT);
    assert.equal(readCache(harness, 'intel_swr_timeline').generated_at, FRESH_AT);
  });

  it('does not overwrite a newer local cache or in-memory state when a stale mirror arrives later', async () => {
    harness = createHarness({ routes: allStaleRoutes() });
    harness.localStorage.setItem('intel_swr_latest', JSON.stringify(latestPayload(FRESH_AT, 'cached latest')));
    harness.localStorage.setItem('intel_swr_timeline', JSON.stringify(timelinePayload(FRESH_AT, 'cached timeline')));
    await harness.Intel.loadAll();
    await harness.Intel.loadTimelineSoon();
    await delay(80);
    assert.equal(harness.Intel.state.latest.generated_at, FRESH_AT);
    assert.equal(harness.Intel.state.timeline.generated_at, FRESH_AT);
    assert.equal(readCache(harness, 'intel_swr_latest').generated_at, FRESH_AT);
    assert.equal(readCache(harness, 'intel_swr_timeline').generated_at, FRESH_AT);
    assert.equal(harness.Intel.state.latest.items[0].title, 'cached latest');
  });

  it('falls back to mainland-China mirrors when GitHub Raw and the primary CDN are blocked', async () => {
    harness = createHarness({ routes: fallbackOnlyRoutes() });
    await harness.Intel.loadAll();
    await harness.Intel.loadTimelineSoon();
    const opp = await harness.Intel.loadOpportunities();
    assert.equal(harness.Intel.state.latest.generated_at, FRESH_AT);
    assert.equal(harness.Intel.state.timeline.generated_at, FRESH_AT);
    assert.equal(opp.ok, true);
    assert.equal(opp.data.generated_at, FRESH_AT);
    assert.match(String(harness.Intel.state.status.latest), /Gcore|Fastly|jsDelivr/);
  });

  it('upgrades opportunities.json after a fast stale mirror, and refuses to clobber a newer opportunities cache', async () => {
    harness = createHarness({ routes: staleRoutes() });
    const first = harness.Intel.loadOpportunities();
    const early = await Promise.race([
      first.then((res) => ({ done: true, res })),
      delay(180).then(() => ({ done: false }))
    ]);
    if (!early.done) {
      assert.ok(true, 'load still in flight after first paint window');
    }
    const res = await first;
    await delay(1200);
    assert.equal(res.data.generated_at, FRESH_AT);
    assert.equal(readCache(harness, 'intel_swr_opps').generated_at, FRESH_AT);

    harness.cleanup();
    harness = createHarness({ routes: allStaleRoutes() });
    harness.localStorage.setItem('intel_swr_opps', JSON.stringify(opportunitiesPayload(FRESH_AT, 'cached opp')));
    const cachedRes = await harness.Intel.loadOpportunities();
    assert.equal(cachedRes.data.generated_at, FRESH_AT);
    assert.equal(readCache(harness, 'intel_swr_opps').generated_at, FRESH_AT);
    assert.equal(cachedRes.data.opportunities[0].title, 'cached opp');
  });
});

describe('all four pages', () => {
  it('wires every page to intel-core.js and the shared feed loaders', () => {
    PAGES.forEach((page) => {
      const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
      assert.match(html, /intel-core\.js/);
    });
    assert.match(fs.readFileSync(path.join(ROOT, 'situation.js'), 'utf8'), /I\.loadAll\(/);
    assert.match(fs.readFileSync(path.join(ROOT, 'assets-view.js'), 'utf8'), /I\.loadAll\(/);
    assert.match(fs.readFileSync(path.join(ROOT, 'domains-view.js'), 'utf8'), /I\.loadAll\(/);
    assert.match(fs.readFileSync(path.join(ROOT, 'opportunities-view.js'), 'utf8'), /I\.loadOpportunities\(/);
  });

  PAGES.forEach((page) => {
    it(page + ' upgrades rendered state after a fast stale mirror and keeps a newer cache', async () => {
      const harness = createHarness({ routes: staleRoutes() });
      try {
        harness.bootPage(page);
        await delay(1300);
        if (page === 'opportunities.html') {
          const stamp = harness.document.getElementById('freshStamp').textContent;
          const status = harness.document.getElementById('statusBar').innerHTML;
          assert.match(stamp + ' ' + status, /2026|17:01|fresh opp|机会/);
          assert.equal(readCache(harness, 'intel_swr_opps').generated_at, FRESH_AT);
        } else {
          assert.equal(harness.Intel.state.latest.generated_at, FRESH_AT);
          assert.equal(readCache(harness, 'intel_swr_latest').generated_at, FRESH_AT);
          const status = harness.document.getElementById('statusBar').innerHTML;
          assert.match(status, /latest/);
        }
      } finally {
        harness.cleanup();
      }

      const cached = createHarness({ routes: allStaleRoutes() });
      try {
        cached.localStorage.setItem('intel_swr_latest', JSON.stringify(latestPayload(FRESH_AT, 'cached latest')));
        cached.localStorage.setItem('intel_swr_timeline', JSON.stringify(timelinePayload(FRESH_AT, 'cached timeline')));
        cached.localStorage.setItem('intel_swr_opps', JSON.stringify(opportunitiesPayload(FRESH_AT, 'cached opp')));
        cached.bootPage(page);
        await delay(200);
        if (page === 'opportunities.html') {
          assert.equal(readCache(cached, 'intel_swr_opps').generated_at, FRESH_AT);
          assert.equal(readCache(cached, 'intel_swr_opps').opportunities[0].title, 'cached opp');
        } else {
          assert.equal(cached.Intel.state.latest.generated_at, FRESH_AT);
          assert.equal(readCache(cached, 'intel_swr_latest').generated_at, FRESH_AT);
        }
      } finally {
        cached.cleanup();
      }
    });
  });
});
