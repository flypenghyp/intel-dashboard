(function () {
  'use strict';
  var I = window.Intel;
  var modal, mapBuilt = false;
  var ui = {
    view: 'latest',
    domain: 'all',
    region: 'all',
    signal: 'all',
    q: '',
    zoom: 'all'
  };

  function currentItems() {
    var pack = ui.view === 'timeline' ? I.state.timeline : I.state.latest;
    return (pack && pack.items) || [];
  }

  function filtered() {
    var q = ui.q.trim().toLowerCase();
    return currentItems().filter(function (it) {
      if (ui.domain !== 'all' && it.domain !== ui.domain) return false;
      if (ui.region !== 'all' && it.region !== ui.region) return false;
      if (ui.signal !== 'all' && it.signal_level !== ui.signal) return false;
      if (I.state.sourceFilter && it.source !== I.state.sourceFilter && it.source_name !== I.state.sourceFilter) return false;
      if (q) {
        var blob = [it.title, it.title_zh, it.summary, it.summary_zh, it.place, it.source_name, (it.financial_assets || []).join(' ')].join(' ').toLowerCase();
        if (blob.indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  function markerClass(it) {
    if (it.domain === 'cyber') return 'cyber';
    if (it.domain === 'military') return 'military';
    if (it.signal_level === 'high') return 'high';
    return 'default';
  }

  function buildMap() {
    var svg = I.$('map');
    if (!svg || !window.WORLD_MAP || mapBuilt) return;
    var W = window.WORLD_MAP.width, H = window.WORLD_MAP.height;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    var ns = 'http://www.w3.org/2000/svg';
    var ocean = document.createElementNS(ns, 'rect');
    ocean.setAttribute('class', 'ocean');
    ocean.setAttribute('x', 0); ocean.setAttribute('y', 0);
    ocean.setAttribute('width', W); ocean.setAttribute('height', H);
    svg.appendChild(ocean);

    var grid = document.createElementNS(ns, 'g');
    grid.setAttribute('class', 'grid');
    for (var x = 0; x <= W; x += 50) {
      var vx = document.createElementNS(ns, 'line');
      vx.setAttribute('x1', x); vx.setAttribute('x2', x); vx.setAttribute('y1', 0); vx.setAttribute('y2', H);
      grid.appendChild(vx);
    }
    for (var y = 0; y <= H; y += 50) {
      var hy = document.createElementNS(ns, 'line');
      hy.setAttribute('y1', y); hy.setAttribute('y2', y); hy.setAttribute('x1', 0); hy.setAttribute('x2', W);
      grid.appendChild(hy);
    }
    svg.appendChild(grid);

    window.WORLD_MAP.countries.forEach(function (c) {
      var p = document.createElementNS(ns, 'path');
      p.setAttribute('class', 'land');
      p.setAttribute('d', c.d);
      p.setAttribute('data-name', c.name || '');
      svg.appendChild(p);
    });

    I.CHOKEPOINTS.forEach(function (c) {
      var pt = I.project(c.lat, c.lng, W, H);
      var dot = document.createElementNS(ns, 'circle');
      dot.setAttribute('class', 'choke-dot');
      dot.setAttribute('cx', pt.x); dot.setAttribute('cy', pt.y); dot.setAttribute('r', 1.8);
      svg.appendChild(dot);
      var tx = document.createElementNS(ns, 'text');
      tx.setAttribute('class', 'choke');
      tx.setAttribute('x', pt.x + 3); tx.setAttribute('y', pt.y - 3);
      tx.textContent = c.name;
      svg.appendChild(tx);
    });
    mapBuilt = true;
  }

  function applyZoom() {
    var svg = I.$('map');
    var z = I.ZOOM[ui.zoom] || I.ZOOM.all;
    svg.setAttribute('viewBox', z.x + ' ' + z.y + ' ' + z.w + ' ' + z.h);
  }

  function zoomScale() {
    var z = I.ZOOM[ui.zoom] || I.ZOOM.all;
    return Math.max(0.28, z.w / 1000);
  }

  function renderMap(items) {
    var svg = I.$('map');
    if (!svg || !window.WORLD_MAP) return;
    buildMap();
    Array.prototype.slice.call(svg.querySelectorAll('.mk')).forEach(function (n) { n.remove(); });
    var W = window.WORLD_MAP.width, H = window.WORLD_MAP.height;
    var sc = zoomScale();
    var grid = {};
    items.forEach(function (it) {
      if (it.lat == null || it.lng == null) return;
      var k = (Math.round(it.lat * 2) / 2) + '_' + (Math.round(it.lng * 2) / 2);
      if (!grid[k]) grid[k] = { lat: it.lat, lng: it.lng, items: [] };
      grid[k].items.push(it);
    });
    Object.keys(grid).forEach(function (k) {
      var g = grid[k];
      var top = g.items[0];
      g.items.forEach(function (it) {
        if (it.domain === 'cyber') top = it;
        else if (top.domain !== 'cyber' && it.domain === 'military') top = it;
        else if (top.domain !== 'cyber' && top.domain !== 'military' && it.signal_level === 'high') top = it;
      });
      var pt = I.project(g.lat, g.lng, W, H);
      var ns = 'http://www.w3.org/2000/svg';
      var grp = document.createElementNS(ns, 'g');
      grp.setAttribute('class', 'mk ' + markerClass(top));
      var r = (3.2 + Math.min(7, Math.sqrt(g.items.length) * 1.8)) * sc;
      var pulse = document.createElementNS(ns, 'circle');
      pulse.setAttribute('class', 'pulse');
      pulse.setAttribute('cx', pt.x); pulse.setAttribute('cy', pt.y); pulse.setAttribute('r', r + 5 * sc);
      pulse.setAttribute('fill', top.domain === 'cyber' ? '#22d3ee' : (top.domain === 'military' ? '#ef4444' : (top.signal_level === 'high' ? '#f5b942' : '#60a5fa')));
      pulse.setAttribute('opacity', '0.28');
      grp.appendChild(pulse);
      if (top.domain === 'cyber') {
        var ring = document.createElementNS(ns, 'circle');
        ring.setAttribute('class', 'ring');
        ring.setAttribute('cx', pt.x); ring.setAttribute('cy', pt.y); ring.setAttribute('r', r + 3.2 * sc);
        grp.appendChild(ring);
      }
      var c = document.createElementNS(ns, 'circle');
      c.setAttribute('class', 'core');
      c.setAttribute('cx', pt.x); c.setAttribute('cy', pt.y); c.setAttribute('r', r);
      grp.appendChild(c);
      if (g.items.length > 1) {
        var t = document.createElementNS(ns, 'text');
        t.setAttribute('x', pt.x); t.setAttribute('y', pt.y + 2.6 * sc);
        t.setAttribute('font-size', String(Math.max(5, 8 * sc)));
        t.textContent = g.items.length;
        grp.appendChild(t);
      }
      grp.addEventListener('click', function () { openItem(top); });
      svg.appendChild(grp);
    });
    Array.prototype.slice.call(svg.querySelectorAll('.choke')).forEach(function (tx) {
      tx.setAttribute('font-size', String(Math.max(3.8, 8 * sc)));
    });
    Array.prototype.slice.call(svg.querySelectorAll('.choke-dot')).forEach(function (d) {
      d.setAttribute('r', String(Math.max(0.8, 1.8 * sc)));
    });
    applyZoom();
  }

  function syncRegionZoomChips() {
    Array.prototype.forEach.call(I.$('regionChips').querySelectorAll('.chip'), function (c) {
      c.classList.toggle('active', c.getAttribute('data-region') === ui.region);
    });
    Array.prototype.forEach.call(I.$('zoomChips').querySelectorAll('.chip'), function (c) {
      c.classList.toggle('active', c.getAttribute('data-zoom') === ui.zoom);
    });
  }

  function itemCard(it) {
    var cls = 'item ' + (it.domain === 'cyber' ? 'cyber' : (it.domain === 'military' ? 'military' : (it.signal_level === 'high' ? 'highsig' : '')));
    var ret = it.retention === 'permanent' ? '<span class="badge perm">' + I.t('permanent') + '</span>' : '<span class="badge exp">' + I.t('expires') + ' ' + I.esc(it.expires_at || '180d') + '</span>';
    return '<article class="' + cls + '" data-id="' + I.esc(it.id) + '">' +
      '<div class="it-top"><span class="tag">#' + it.hotspot + '</span>' +
      '<span class="tag">' + I.esc(I.domainName(it.domain)) + '</span>' +
      '<span class="tag">' + I.esc(it.signal_level) + '</span>' +
      '<span>' + I.esc(it.source_name) + '</span><span>' + I.esc(I.ago(it.published_at)) + '</span>' + I.translationBadge(it) + ret + '</div>' +
      '<div class="it-title">' + I.esc(I.displayTitle(it)) + '</div>' +
      '<div class="it-sum">' + I.esc((I.displaySummary(it) || '').slice(0, 140)) + '</div>' +
      '</article>';
  }

  function renderFeed(items) {
    var host = I.$('feed');
    var shown = Math.min(200, items.length);
    I.$('feedCount').textContent = I.t('showing') + ' ' + shown + ' / ' + items.length + ' ' + I.t('itemsUnit');
    if (!items.length) { host.innerHTML = '<div class="hint">' + I.t('emptyFeed') + '</div>'; return; }
    host.innerHTML = items.slice(0, 200).map(itemCard).join('');
  }

  function renderTimeline() {
    var host = I.$('timeline');
    var list = (I.state.timeline && I.state.timeline.items) || [];
    if (!list.length) { host.innerHTML = '<div class="hint">' + I.t('emptyTimeline') + '</div>'; return; }
    host.innerHTML = list.slice(0, 80).map(function (it) {
      return '<div class="tl-node" data-id="' + I.esc(it.id) + '"><div class="tl-time">' +
        I.esc((it.published_at || '').slice(5, 16).replace('T', ' ')) + '</div><div>' +
        '<b>#' + it.hotspot + '</b> ' + I.esc(I.displayTitle(it)) +
        (it.retention === 'permanent' ? ' <span class="badge perm">' + I.t('permanent') + '</span>' : ' <span class="badge exp">' + I.t('expires') + ' ' + I.esc(it.expires_at || '') + '</span>') +
        '</div></div>';
    }).join('');
  }

  function openItem(it) {
    if (!it) return;
    modal.open(it, { jump: 'assets' });
    try {
      var u = new URL(location.href);
      u.searchParams.set('event', it.id);
      history.replaceState(null, '', u.pathname + '?' + u.searchParams.toString());
    } catch (e) {}
  }

  function renderAll() {
    var items = filtered();
    I.renderStatusBar(I.$('statusBar'));
    renderMap(items);
    renderFeed(items);
    renderTimeline();
    syncRegionZoomChips();
    I.$('viewLabel').textContent = ui.view === 'timeline' ? I.t('viewTimeline') : I.t('viewLatest');
    renderSourceFilter();
    I.fillNav('index.html');
    I.applyI18n();
  }

  function renderSourceFilter() {
    var bar = I.$('sourceFilterBar');
    if (!bar) return;
    if (!I.state.sourceFilter) { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
    var src = (I.state.sources || []).filter(function (s) { return s.id === I.state.sourceFilter || s.name === I.state.sourceFilter; })[0];
    bar.classList.remove('hidden');
    bar.innerHTML = '<span class="chip active">' + I.esc((src && src.name) || I.state.sourceFilter) + '</span>' +
      '<button class="chip" type="button" id="clearSource">' + I.t('clearSource') + '</button>';
    var btn = I.$('clearSource');
    if (btn) btn.onclick = function () { I.state.sourceFilter = ''; renderAll(); };
  }

  function bindChips(id, attr, key) {
    var host = I.$(id);
    host.addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      Array.prototype.forEach.call(host.querySelectorAll('.chip'), function (c) { c.classList.remove('active'); });
      b.classList.add('active');
      ui[key] = b.getAttribute(attr);
      if (key === 'region') ui.zoom = ui.region;
      if (key === 'zoom' && ui.zoom !== 'all') ui.region = ui.zoom === 'all' ? ui.region : ui.zoom;
      if (key === 'zoom' && ui.zoom === 'all') ui.region = 'all';
      renderAll();
    });
  }

  function boot() {
    I.initTheme();
    I.bootChrome();
    I.fillNav('index.html');
    modal = I.bindModal(I.$('modal'), function () {
      try {
        var u = new URL(location.href);
        u.searchParams.delete('event');
        var q = u.searchParams.toString();
        history.replaceState(null, '', u.pathname + (q ? '?' + q : ''));
      } catch (e) {}
    });
    bindChips('domainChips', 'data-domain', 'domain');
    bindChips('regionChips', 'data-region', 'region');
    bindChips('signalChips', 'data-signal', 'signal');
    bindChips('zoomChips', 'data-zoom', 'zoom');
    I.$('viewLatest').addEventListener('click', function () {
      ui.view = 'latest';
      I.$('viewLatest').classList.add('active');
      I.$('viewTimeline').classList.remove('active');
      renderAll();
    });
    I.$('viewTimeline').addEventListener('click', function () {
      ui.view = 'timeline';
      I.$('viewTimeline').classList.add('active');
      I.$('viewLatest').classList.remove('active');
      if (I.loadTimelineSoon) I.loadTimelineSoon();
      renderAll();
    });
    I.$('q').addEventListener('input', function () { ui.q = I.$('q').value; renderAll(); });
    I.syncThemeBtn(I.$('themeBtn'));
    I.$('themeBtn').addEventListener('click', function () {
      I.toggleTheme();
      I.syncThemeBtn(I.$('themeBtn'));
    });
    I.$('feed').addEventListener('click', function (e) {
      var card = e.target.closest('.item'); if (!card) return;
      openItem(I.findById(card.getAttribute('data-id')));
    });
    I.$('timeline').addEventListener('click', function (e) {
      var node = e.target.closest('.tl-node'); if (!node) return;
      openItem(I.findById(node.getAttribute('data-id')));
    });
    I.onUpdate(function () {
      renderAll();
      var eid = I.qs('event');
      if (eid) {
        var it = I.findById(eid);
        if (it) modal.open(it, { jump: 'assets' });
      }
    });
    I.loadAll();
    I.startAutoRefresh();
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
