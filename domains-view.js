(function () {
  'use strict';
  var I = window.Intel;
  var modal;
  var cur = 'all';

  function items() {
    var merged = I.mergeItems((I.state.timeline && I.state.timeline.items) || [], (I.state.latest && I.state.latest.items) || []);
    return merged.filter(function (it) {
      if (cur !== 'all' && it.domain !== cur) return false;
      if (I.state.sourceFilter && it.source !== I.state.sourceFilter && it.source_name !== I.state.sourceFilter) return false;
      return true;
    });
  }

  function render() {
    I.renderStatusBar(I.$('statusBar'));
    var counts = {};
    I.mergeItems((I.state.timeline && I.state.timeline.items) || [], (I.state.latest && I.state.latest.items) || []).forEach(function (it) {
      counts[it.domain] = (counts[it.domain] || 0) + 1;
    });
    I.$('domainGrid').innerHTML = I.DOMAINS.map(function (d) {
      return '<a class="domain-card' + (cur === d.id ? ' on' : '') + '" href="domains.html?domain=' + d.id + '">' +
        '<b>' + I.domainName(d.id) + '</b><div class="hint">' + (counts[d.id] || 0) + ' ' + I.t('itemsUnit') + '</div></a>';
    }).join('');
    var list = items();
    I.$('domainCount').textContent = list.length + ' ' + I.t('itemsUnit');
    I.$('feed').innerHTML = list.slice(0, 200).map(function (it) {
      return '<article class="item ' + (it.domain === 'cyber' ? 'cyber' : '') + '" data-id="' + I.esc(it.id) + '">' +
        '<div class="it-top"><span class="tag">#' + it.hotspot + '</span><span class="tag">' +
        I.esc(I.domainName(it.domain)) + '</span><span>' + I.esc(it.source_name) +
        '</span><span>' + I.esc(I.ago(it.published_at)) + '</span>' + I.translationBadge(it) + '</div>' +
        '<div class="it-title">' + I.esc(I.displayTitle(it)) + '</div>' +
        '<div class="it-sum">' + I.esc((I.displaySummary(it) || '').slice(0, 160)) + '</div></article>';
    }).join('') || '<div class="hint">' + I.t('emptyDomain') + '</div>';
    renderSourceFilter();
    I.fillNav('domains.html');
    I.applyI18n();
  }

  function renderSourceFilter() {
    var bar = I.$('sourceFilterBar');
    if (!bar) return;
    if (!I.state.sourceFilter) { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
    bar.classList.remove('hidden');
    var src = (I.state.sources || []).filter(function (s) { return s.id === I.state.sourceFilter || s.name === I.state.sourceFilter; })[0];
    bar.innerHTML = '<span class="chip active">' + I.esc((src && src.name) || I.state.sourceFilter) + '</span>' +
      '<button class="chip" type="button" id="clearSource">' + I.t('clearSource') + '</button>';
    var btn = I.$('clearSource');
    if (btn) btn.onclick = function () { I.state.sourceFilter = ''; render(); };
  }

  function boot() {
    I.initTheme();
    I.bootChrome();
    I.fillNav('domains.html');
    modal = I.bindModal(I.$('modal'));
    cur = I.qs('domain') || 'all';
    I.syncThemeBtn(I.$('themeBtn'));
    I.$('themeBtn').addEventListener('click', function () {
      I.toggleTheme();
      I.syncThemeBtn(I.$('themeBtn'));
    });
    I.$('feed').addEventListener('click', function (e) {
      var card = e.target.closest('.item'); if (!card) return;
      var it = I.findById(card.getAttribute('data-id'));
      if (it) modal.open(it, { jump: 'assets' });
    });
    I.onUpdate(function () {
      render();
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
