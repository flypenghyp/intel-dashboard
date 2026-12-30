(function () {
  'use strict';
  var I = window.Intel;
  var state = { data: null, source: '', vc: 'all', platform: 'all', loading: true };

  function listOf(data, keys) {
    if (!data) return [];
    for (var i = 0; i < keys.length; i++) {
      if (Array.isArray(data[keys[i]])) return data[keys[i]];
    }
    return [];
  }
  function decode(s) {
    var el = document.createElement('textarea');
    el.innerHTML = String(s == null ? '' : s);
    return el.value;
  }
  function text(row, zhKey, enKey) {
    if (!row) return '';
    var showOrig = false;
    try { showOrig = localStorage.getItem('intel_show_original') === '1'; } catch (e) {}
    if (showOrig) return decode(row[enKey] || row[zhKey] || row.title || row.name || '');
    var zh = row[zhKey] || '';
    if (I.usableZh && I.usableZh(zh)) return decode(I.usableZh(zh));
    return decode(row[enKey] || zh || row.title || row.name || '');
  }
  function links(urls) {
    var arr = Array.isArray(urls) ? urls : (urls ? [urls] : []);
    return arr.filter(Boolean).map(function (u) {
      var href = typeof u === 'string' ? u : (u.url || '');
      var label = typeof u === 'string' ? u : (u.label || u.title || u.url || '');
      if (!/^https?:/.test(href)) return '';
      return '<a href="' + I.esc(href) + '" target="_blank" rel="noopener">' + I.esc(decode(label)) + '</a>';
    }).join(' · ');
  }

  function renderOpps(rows) {
    var host = I.$('oppGrid');
    if (state.loading) { host.innerHTML = '<div class="hint">' + I.t('oppLoading') + '</div>'; return; }
    if (!rows.length) { host.innerHTML = '<div class="hint">' + I.t('oppEmpty') + '</div>'; return; }
    host.innerHTML = rows.slice(0, 8).map(function (row) {
      var conf = row.confidence != null ? row.confidence : (row.confidence_score || '');
      return '<article class="opp-card">' +
        '<div><span class="pill">' + I.esc(row.track || row.track_zh || row.sector || 'AI') + '</span>' +
        (conf !== '' ? '<span class="pill hi">' + I.esc(String(conf)) + '</span>' : '') + '</div>' +
        '<h3>' + I.esc(text(row, 'title_zh', 'title')) + '</h3>' +
        '<div class="opp-block"><b>' + I.t('vcBacking') + '</b> ' + I.esc(text(row, 'vc_backing_zh', 'vc_backing') || row.vc_backing || '—') + '</div>' +
        '<div class="opp-block"><b>' + I.t('communitySignal') + '</b> ' + I.esc(text(row, 'community_signal_zh', 'community_signal') || row.community_signal || '—') + '</div>' +
        '<div class="opp-block"><b>' + I.t('targetMvp') + '</b> ' + I.esc(row.target_users_zh || row.target_users || '—') +
          ' · ' + I.esc(row.mvp_idea_zh || row.mvp_idea || '—') + '</div>' +
        '<div class="opp-block"><b>' + I.t('riskHint') + '</b> ' + I.esc(row.risk_zh || row.risk || '—') + '</div>' +
        '<div class="opp-block">' + (links(row.related_urls || row.urls || row.url) || '') + '</div>' +
        '</article>';
    }).join('');
  }

  function renderVc(rows) {
    var names = {};
    rows.forEach(function (r) { names[r.source_name || r.source || r.firm || 'VC'] = 1; });
    var filters = ['all'].concat(Object.keys(names));
    I.$('vcFilters').innerHTML = filters.map(function (n) {
      return '<button class="chip' + (state.vc === n ? ' active' : '') + '" data-vc="' + I.esc(n) + '" type="button">' +
        I.esc(n === 'all' ? I.t('all') : n) + '</button>';
    }).join('');
    var shown = rows.filter(function (r) {
      var n = r.source_name || r.source || r.firm || 'VC';
      return state.vc === 'all' || n === state.vc;
    });
    if (!shown.length) { I.$('vcGrid').innerHTML = '<div class="hint">' + I.t('oppEmpty') + '</div>'; return; }
    I.$('vcGrid').innerHTML = shown.slice(0, 40).map(function (r) {
      var tags = r.investor_tags || r.sectors || r.tags || r.track || r.sector || [];
      if (!Array.isArray(tags)) tags = [tags];
      if (r.funding_amount) tags = tags.concat([r.funding_amount]);
      return '<article class="signal-card">' +
        '<div class="pill">' + I.esc(r.source_name || r.source || r.firm || 'VC') + '</div>' +
        '<h3>' + I.esc(text(r, 'title_zh', 'title')) + '</h3>' +
        '<div class="opp-block">' + I.esc(text(r, 'summary_zh', 'summary')) + '</div>' +
        '<div>' + tags.filter(Boolean).map(function (tg) { return '<span class="pill">' + I.esc(tg) + '</span>'; }).join('') + '</div>' +
        '<div class="opp-block">' + links(r.url || r.related_urls) + '</div>' +
        '</article>';
    }).join('');
  }

  function platformOf(r) {
    var p = String(r.platform || r.source_name || r.source || '').toLowerCase();
    if (p.indexOf('github') >= 0) return 'GitHub';
    var tags = (r.tags || []).join(' ').toLowerCase();
    if (p.indexOf('show hn') >= 0 || tags.indexOf('show_hn') >= 0 || p === 'hn' || p.indexOf('hacker') >= 0) return 'Show HN';
    if (p.indexOf('hugging') >= 0) return 'Hugging Face';
    if (p.indexOf('product hunt') >= 0 || p.indexOf('producthunt') >= 0) return 'Product Hunt';
    return r.platform || 'Other';
  }

  function renderLaunches(rows) {
    var plats = ['all', 'GitHub', 'Show HN', 'Hugging Face', 'Product Hunt'];
    I.$('platformFilters').innerHTML = plats.map(function (n) {
      return '<button class="chip' + (state.platform === n ? ' active' : '') + '" data-platform="' + I.esc(n) + '" type="button">' +
        I.esc(n === 'all' ? I.t('all') : n) + '</button>';
    }).join('');
    var shown = rows.filter(function (r) { return state.platform === 'all' || platformOf(r) === state.platform; });
    if (!shown.length) { I.$('launchGrid').innerHTML = '<div class="hint">' + I.t('oppEmpty') + '</div>'; return; }
    I.$('launchGrid').innerHTML = shown.slice(0, 60).map(function (r) {
      var score = r.stars != null ? r.stars : (r.points != null ? r.points : (r.upvotes != null ? r.upvotes : (r.metric != null ? r.metric : r.score)));
      var metric = (score != null && score !== '') ? (r.metric_label ? (score + ' ' + r.metric_label) : score) : '';
      return '<article class="signal-card">' +
        '<div><span class="pill">' + I.esc(platformOf(r)) + '</span>' +
        (metric !== '' ? '<span class="pill hi">' + I.esc(String(metric)) + '</span>' : '') + '</div>' +
        '<h3>' + I.esc(decode(r.name || text(r, 'title_zh', 'title'))) + '</h3>' +
        '<div class="opp-block">' + I.esc(text(r, 'description_zh', 'description') || text(r, 'summary_zh', 'summary')) + '</div>' +
        '<div class="opp-block">' + links(r.url || r.repo_url || r.launch_url) + '</div>' +
        '</article>';
    }).join('');
  }

  function render() {
    var data = state.data || {};
    I.$('statusBar').innerHTML = state.loading
      ? I.t('oppLoading')
      : (state.data
        ? (I.t('generated') + ' <b>' + I.esc(I.fmtTime(data.generated_at) || '—') + '</b> · ' + I.esc(state.source || ''))
        : I.t('oppMissing'));
    var fresh = I.$('freshStamp');
    if (fresh) fresh.textContent = data.generated_at ? (I.fmtTime(data.generated_at) + ' · ' + I.ago(data.generated_at)) : I.t('oppMissing');
    renderOpps(listOf(data, ['opportunities', 'insights', 'opportunity_cards']));
    renderVc(listOf(data, ['vc_signals', 'funding', 'vc', 'funding_signals']));
    renderLaunches(listOf(data, ['community_projects', 'community', 'launches', 'projects']));
    I.fillNav('opportunities.html');
    I.applyI18n();
  }

  function load(force) {
    if (!force) {
      var cached = I.readOpportunitiesCache && I.readOpportunitiesCache();
      if (cached) {
        state.loading = false;
        state.data = cached;
        state.source = '本地缓存';
        render();
      } else {
        state.loading = true;
        render();
      }
    } else {
      state.loading = !state.data;
      render();
    }
    return I.loadOpportunities({ force: !!force }).then(function (res) {
      state.loading = false;
      state.data = res.ok ? res.data : null;
      state.source = res.source || '';
      render();
      return res;
    });
  }

  function boot() {
    I.initTheme();
    I.bootChrome();
    I.fillNav('opportunities.html');
    I.syncThemeBtn(I.$('themeBtn'));
    I.$('themeBtn').addEventListener('click', function () {
      I.toggleTheme();
      I.syncThemeBtn(I.$('themeBtn'));
    });
    I.$('vcFilters').addEventListener('click', function (e) {
      var b = e.target.closest('[data-vc]'); if (!b) return;
      state.vc = b.getAttribute('data-vc');
      render();
    });
    I.$('platformFilters').addEventListener('click', function (e) {
      var b = e.target.closest('[data-platform]'); if (!b) return;
      state.platform = b.getAttribute('data-platform');
      render();
    });
    I.onUpdate(function () {
      var next = I.state.opportunitiesResult;
      if (next && next.ok && next.data) {
        var curStamp = I.feedStamp ? I.feedStamp(state.data) : 0;
        var nextStamp = I.feedStamp ? I.feedStamp(next.data) : 0;
        if (!state.data || !curStamp || nextStamp >= curStamp) {
          state.loading = false;
          state.data = next.data;
          state.source = next.source || state.source;
        }
      }
      render();
    });
    I.setRefreshHandler(function () { return load(true); });
    load(false);
    setInterval(function () { load(false); }, I.REFRESH_MS);
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
