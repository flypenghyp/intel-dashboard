(function () {
  'use strict';
  var I = window.Intel;
  var modal;
  var ui = { group: 'all', q: '', domain: 'all' };

  function allItems() {
    var a = (I.state.latest && I.state.latest.items) || [];
    var b = (I.state.timeline && I.state.timeline.items) || [];
    return I.mergeItems(b, a);
  }

  function matchGroup(it, group) {
    if (!group || group.id === 'all') return true;
    var assets = it.financial_assets || [];
    var hit = group.keys.some(function (k) {
      return assets.some(function (a) { return String(a).indexOf(k) >= 0 || k.indexOf(a) >= 0; });
    });
    if (hit) return true;
    if (group.id === 'cyberfin') return it.domain === 'cyber';
    if (group.id === 'oil') return it.domain === 'resources';
    if (group.id === 'gold') return it.domain === 'military' || (it.financial_assets || []).indexOf('黄金') >= 0;
    if (group.id === 'fx') return it.domain === 'finance' || it.domain === 'trade';
    if (group.id === 'rates') return /rate|yield|fed|债|利率/.test((it.title + it.summary).toLowerCase());
    if (group.id === 'equity') return it.domain === 'finance';
    if (group.id === 'aisemi') return it.domain === 'ai' || it.domain === 'tech';
    if (group.id === 'freight') return it.domain === 'supply';
    if (group.id === 'minerals') return /copper|lithium|rare earth|铜|锂|稀土/.test((it.title + it.summary).toLowerCase());
    return false;
  }

  function filtered() {
    var q = ui.q.trim().toLowerCase();
    var group = I.ASSET_GROUPS.filter(function (g) { return g.id === ui.group; })[0];
    return allItems().filter(function (it) {
      if (ui.domain !== 'all' && it.domain !== ui.domain) return false;
      if (ui.group !== 'all' && !matchGroup(it, group)) return false;
      if (q) {
        var blob = [it.title, it.summary, it.place, (it.financial_assets || []).join(' ')].join(' ').toLowerCase();
        if (blob.indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  function renderCards() {
    var host = I.$('assetGrid');
    var items = allItems();
    host.innerHTML = I.ASSET_GROUPS.map(function (g, idx) {
      var linked = items.filter(function (it) { return matchGroup(it, g); });
      var top = linked.slice(0, 3).map(function (it) { return '#' + it.hotspot + ' ' + (it.title_zh || it.title); }).join('； ');
      return '<article class="asset-card' + (idx === 0 ? ' featured' : '') + (ui.group === g.id ? ' on' : '') + '" data-group="' + g.id + '">' +
        '<h3>' + I.esc(g.zh) + '</h3>' +
        '<div class="n">' + linked.length + '</div>' +
        '<div class="hint">关联实时/时间链事件</div>' +
        '<div class="evs">' + I.esc(top || '暂无关联事件') + '</div>' +
        '</article>';
    }).join('');
  }

  function renderMatrix(items) {
    var host = I.$('matrixBody');
    I.$('matrixCount').textContent = '显示 ' + Math.min(250, items.length) + ' / ' + items.length + ' 条传导';
    if (!items.length) {
      host.innerHTML = '<tr><td colspan="6" class="hint">没有符合筛选的传导记录。</td></tr>';
      return;
    }
    host.innerHTML = items.slice(0, 250).map(function (it) {
      return '<tr data-id="' + I.esc(it.id) + '">' +
        '<td>#' + it.hotspot + '</td>' +
        '<td>' + I.esc((I.DOMAIN_MAP[it.domain] || {}).zh || it.domain) + '</td>' +
        '<td>' + I.esc(it.title_zh || it.title) + '</td>' +
        '<td>' + I.esc((it.financial_assets || []).slice(0, 4).join('、')) + '</td>' +
        '<td>' + I.esc((it.ai_analysis && it.ai_analysis.direction) || '—') + '</td>' +
        '<td><a href="index.html?event=' + encodeURIComponent(it.id) + '">地图热点</a></td>' +
        '</tr>';
    }).join('');
  }

  function renderAll() {
    I.renderStatusBar(I.$('statusBar'));
    renderCards();
    renderMatrix(filtered());
  }

  function openItem(it) {
    if (!it) return;
    modal.open(it, { jump: 'map' });
    try {
      var u = new URL(location.href);
      u.searchParams.set('event', it.id);
      history.replaceState(null, '', u.pathname + '?' + u.searchParams.toString());
    } catch (e) {}
  }

  function boot() {
    I.initTheme();
    I.fillNav('assets.html');
    modal = I.bindModal(I.$('modal'), function () {
      try {
        var u = new URL(location.href);
        u.searchParams.delete('event');
        var q = u.searchParams.toString();
        history.replaceState(null, '', u.pathname + (q ? '?' + q : ''));
      } catch (e) {}
    });
    I.$('refreshBtn').addEventListener('click', function () { I.loadAll(); });
    I.syncThemeBtn(I.$('themeBtn'));
    I.$('themeBtn').addEventListener('click', function () {
      I.toggleTheme();
      I.syncThemeBtn(I.$('themeBtn'));
    });
    I.$('q').addEventListener('input', function () { ui.q = I.$('q').value; renderAll(); });
    I.$('domainFilter').addEventListener('change', function () { ui.domain = I.$('domainFilter').value; renderAll(); });
    I.$('assetGrid').addEventListener('click', function (e) {
      var card = e.target.closest('.asset-card'); if (!card) return;
      ui.group = card.getAttribute('data-group');
      renderAll();
    });
    I.$('resetGroup').addEventListener('click', function () { ui.group = 'all'; renderAll(); });
    I.$('matrixBody').addEventListener('click', function (e) {
      if (e.target.closest('a')) return;
      var tr = e.target.closest('tr'); if (!tr) return;
      openItem(I.findById(tr.getAttribute('data-id')));
    });
    var sel = I.$('domainFilter');
    sel.innerHTML = '<option value="all">全部领域</option>' + I.DOMAINS.map(function (d) {
      return '<option value="' + d.id + '">' + d.zh + '</option>';
    }).join('');
    I.onUpdate(function () {
      renderAll();
      var eid = I.qs('event');
      if (eid) {
        var it = I.findById(eid);
        if (it) {
          modal.open(it, { jump: 'map' });
          var row = document.querySelector('tr[data-id="' + CSS.escape(it.id) + '"]');
          if (row) {
            row.classList.add('hl');
            row.scrollIntoView({ block: 'center' });
          }
        }
      }
    });
    I.loadAll();
    I.startAutoRefresh();
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
