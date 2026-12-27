(function () {
  'use strict';
  var I = window.Intel;
  var modal;
  var cur = 'all';

  function items() {
    var merged = I.mergeItems((I.state.timeline && I.state.timeline.items) || [], (I.state.latest && I.state.latest.items) || []);
    return merged.filter(function (it) {
      return cur === 'all' || it.domain === cur;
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
        '<b>' + d.zh + '</b><div class="hint">' + (counts[d.id] || 0) + ' 条</div></a>';
    }).join('');
    var list = items();
    I.$('domainCount').textContent = list.length + ' 条';
    I.$('feed').innerHTML = list.slice(0, 200).map(function (it) {
      return '<article class="item ' + (it.domain === 'cyber' ? 'cyber' : '') + '" data-id="' + I.esc(it.id) + '">' +
        '<div class="it-top"><span class="tag">#' + it.hotspot + '</span><span class="tag">' +
        I.esc((I.DOMAIN_MAP[it.domain] || {}).zh || it.domain) + '</span><span>' + I.esc(it.source_name) +
        '</span><span>' + I.esc(I.ago(it.published_at)) + '</span></div>' +
        '<div class="it-title">' + I.esc(it.title_zh || it.title) + '</div>' +
        '<div class="it-sum">' + I.esc((it.summary_zh || it.summary || '').slice(0, 160)) + '</div></article>';
    }).join('') || '<div class="hint">该领域暂无条目。</div>';
  }

  function boot() {
    I.initTheme();
    I.fillNav('domains.html');
    modal = I.bindModal(I.$('modal'));
    cur = I.qs('domain') || 'all';
    I.$('refreshBtn').addEventListener('click', function () { I.loadAll(); });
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
