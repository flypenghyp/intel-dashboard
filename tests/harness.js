'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');

function createStorage() {
  const map = new Map();
  return {
    getItem(key) { return map.has(key) ? map.get(key) : null; },
    setItem(key, value) { map.set(String(key), String(value)); },
    removeItem(key) { map.delete(key); },
    clear() { map.clear(); },
    _map: map
  };
}

function createClassList(el) {
  const set = new Set();
  return {
    add() { Array.prototype.forEach.call(arguments, (c) => set.add(c)); el.className = Array.from(set).join(' '); },
    remove() { Array.prototype.forEach.call(arguments, (c) => set.delete(c)); el.className = Array.from(set).join(' '); },
    toggle(c, force) {
      if (force === true) set.add(c);
      else if (force === false) set.delete(c);
      else if (set.has(c)) set.delete(c);
      else set.add(c);
      el.className = Array.from(set).join(' ');
      return set.has(c);
    },
    contains(c) { return set.has(c); }
  };
}

function createEl(tag, id) {
  const el = {
    tagName: String(tag || 'div').toUpperCase(),
    id: id || '',
    className: '',
    innerHTML: '',
    textContent: '',
    value: '',
    disabled: false,
    children: [],
    attributes: {},
    style: {},
    parentNode: null,
    _listeners: {},
    setAttribute(name, value) {
      this.attributes[name] = String(value);
      if (name === 'id') this.id = String(value);
      if (name === 'class') this.className = String(value);
    },
    getAttribute(name) {
      if (name === 'id') return this.id || null;
      if (name === 'class') return this.className || null;
      return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null;
    },
    addEventListener(type, fn) {
      (this._listeners[type] || (this._listeners[type] = [])).push(fn);
    },
    removeEventListener() {},
    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
      if (child.id) this._ownerDocument && this._ownerDocument._index(child);
      return child;
    },
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    },
    querySelectorAll(sel) {
      const out = [];
      const walk = (node) => {
        (node.children || []).forEach((child) => {
          if (matches(child, sel)) out.push(child);
          walk(child);
        });
      };
      walk(this);
      return out;
    },
    closest() { return null; },
    scrollIntoView() {}
  };
  el.classList = createClassList(el);
  return el;
}

function matches(el, sel) {
  if (!sel) return false;
  if (sel.charAt(0) === '#') return el.id === sel.slice(1);
  if (sel.charAt(0) === '.') return String(el.className || '').split(/\s+/).indexOf(sel.slice(1)) >= 0;
  if (sel.charAt(0) === '[') {
    const m = sel.match(/^\[([^=\]]+)(?:=['"]?([^'"\]]+)['"]?)?\]$/);
    if (!m) return false;
    const val = el.getAttribute(m[1]);
    return m[2] == null ? val != null : val === m[2];
  }
  return el.tagName === sel.toUpperCase();
}

function createDocument() {
  const elements = new Map();
  const listeners = {};
  const doc = {
    documentElement: createEl('html'),
    body: createEl('body'),
    head: createEl('head'),
    _index(el) { if (el && el.id) elements.set(el.id, el); },
    getElementById(id) {
      if (elements.has(id)) return elements.get(id);
      return null;
    },
    querySelector(sel) {
      if (sel === '[data-intel-nav]') return elements.get('intelNav') || doc._nav;
      const all = doc.querySelectorAll(sel);
      return all[0] || null;
    },
    querySelectorAll(sel) {
      const out = [];
      elements.forEach((el) => { if (matches(el, sel)) out.push(el); });
      return out;
    },
    createElement(tag) {
      const el = createEl(tag);
      el._ownerDocument = doc;
      return el;
    },
    createElementNS(_ns, tag) { return doc.createElement(tag); },
    addEventListener(type, fn) {
      (listeners[type] || (listeners[type] = [])).push(fn);
    },
    dispatch(type, event) {
      (listeners[type] || []).forEach((fn) => fn(event || { type }));
    },
    ensure(id, tag) {
      if (elements.has(id)) return elements.get(id);
      const el = createEl(tag || 'div', id);
      el._ownerDocument = doc;
      elements.set(id, el);
      return el;
    }
  };
  doc.documentElement.setAttribute = function (name, value) {
    this.attributes[name] = String(value);
    if (name === 'data-theme') this.dataset = this.dataset || {};
    if (name === 'lang') this.lang = value;
    if (name === 'dir') this.dir = value;
  };
  doc.documentElement.getAttribute = function (name) {
    return this.attributes[name] || null;
  };
  doc._nav = doc.ensure('intelNav', 'nav');
  doc._nav.setAttribute('data-intel-nav', '');
  [
    'statusBar', 'freshStamp', 'langSwitch', 'trBadge', 'origBtn', 'themeBtn', 'refreshBtn',
    'feed', 'feedCount', 'timeline', 'map', 'viewLabel', 'viewLatest', 'viewTimeline',
    'domainChips', 'regionChips', 'signalChips', 'zoomChips', 'q', 'sourceFilterBar', 'modal',
    'assetGrid', 'resetGroup', 'domainFilter', 'matrixCount', 'matrixBody',
    'domainGrid', 'domainCount',
    'oppGrid', 'vcFilters', 'vcGrid', 'platformFilters', 'launchGrid'
  ].forEach((id) => doc.ensure(id));
  doc.ensure('map').querySelectorAll = function () { return []; };
  return doc;
}

function jsonResponse(data, status) {
  return {
    ok: (status || 200) >= 200 && (status || 200) < 300,
    status: status || 200,
    json: async () => data
  };
}

function delay(ms, value) {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

function fileFromUrl(url) {
  const clean = String(url).split('?')[0];
  if (clean.endsWith('latest.json')) return 'latest.json';
  if (clean.endsWith('timeline.json')) return 'timeline.json';
  if (clean.endsWith('opportunities.json')) return 'opportunities.json';
  return '';
}

function sourceFromUrl(url) {
  const u = String(url);
  if (u.indexOf('gcore.jsdelivr.net') >= 0) return 'gcore';
  if (u.indexOf('fastly.jsdelivr.net') >= 0 && u.indexOf('@main') >= 0) return 'fastly';
  if (u.indexOf('fastly.jsdelivr.net') >= 0) return 'pinned';
  if (u.indexOf('cdn.jsdelivr.net') >= 0) return 'cdn';
  if (u.indexOf('raw.githubusercontent.com') >= 0) return 'raw';
  if (u.indexOf('api.github.com') >= 0) return 'github';
  if (u.indexOf('ipwho.is') >= 0 || u.indexOf('ipapi.co') >= 0) return 'geo';
  if (u.indexOf('translate.googleapis.com') >= 0 || u.indexOf('mymemory.translated.net') >= 0) return 'translate';
  return 'other';
}

function createHarness(options) {
  options = options || {};
  const localStorage = createStorage();
  const sessionStorage = createStorage();
  const document = createDocument();
  const intervals = [];
  const timeouts = [];
  const fetchLog = [];
  const routes = options.routes || {};

  const sandbox = {
    console,
    Promise,
    Date,
    JSON,
    Math,
    String,
    Number,
    Array,
    Object,
    Error,
    URL,
    URLSearchParams,
    Intl,
    AbortController,
    setTimeout(fn, ms) {
      const id = setTimeout(fn, ms);
      timeouts.push(id);
      return id;
    },
    clearTimeout,
    setInterval(fn, ms) {
      const id = setInterval(fn, ms);
      intervals.push(id);
      return id;
    },
    clearInterval,
    localStorage,
    sessionStorage,
    document,
    navigator: { languages: ['zh-CN'], language: 'zh-CN' },
    location: { search: '', href: 'http://localhost/index.html', pathname: '/index.html' },
    history: { replaceState() {} },
    CSS: { escape: (s) => String(s) },
    fetch: async (url) => {
      const href = String(url);
      fetchLog.push(href);
      const source = sourceFromUrl(href);
      const file = fileFromUrl(href);
      if (source === 'geo' || source === 'translate') {
        return jsonResponse({}, 500);
      }
      if (source === 'github') {
        if (routes.github === 'fail') throw new Error('github blocked');
        return jsonResponse({ sha: routes.sha || 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' });
      }
      const key = source + ':' + file;
      const route = routes[key] || routes[source] || routes[file];
      if (!route || route.fail) throw new Error('blocked ' + href);
      const wait = route.delay || 0;
      const payload = typeof route.data === 'function' ? route.data() : route.data;
      if (wait) await delay(wait);
      return jsonResponse(payload);
    }
  };
  sandbox.window = sandbox;
  sandbox.global = sandbox;
  sandbox.self = sandbox;
  sandbox.WORLD_MAP = { width: 1000, height: 500, countries: [] };

  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'intel-core.js'), 'utf8'), sandbox, { filename: 'intel-core.js' });

  function loadScript(name) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, name), 'utf8'), sandbox, { filename: name });
  }

  function cleanup() {
    intervals.forEach((id) => clearInterval(id));
    timeouts.forEach((id) => clearTimeout(id));
    if (sandbox.Intel && sandbox.Intel.state && sandbox.Intel.state.timer) {
      clearInterval(sandbox.Intel.state.timer);
      sandbox.Intel.state.timer = null;
    }
  }

  return {
    sandbox,
    Intel: sandbox.Intel,
    document,
    localStorage,
    fetchLog,
    loadScript,
    bootPage(page) {
      const map = {
        'index.html': 'situation.js',
        'assets.html': 'assets-view.js',
        'domains.html': 'domains-view.js',
        'opportunities.html': 'opportunities-view.js'
      };
      loadScript(map[page]);
      document.dispatch('DOMContentLoaded');
    },
    cleanup
  };
}

function latestPayload(generatedAt, title) {
  return {
    generated_at: generatedAt,
    count: 1,
    fresh: 1,
    ok_sources: 1,
    errors: [],
    items: [{
      id: 'item-' + generatedAt,
      source: 'test',
      source_name: 'Test',
      title: title || ('Latest ' + generatedAt),
      summary: 'summary',
      published_at: generatedAt,
      domain: 'tech',
      lat: 1,
      lng: 2
    }]
  };
}

function timelinePayload(generatedAt, title) {
  return {
    generated_at: generatedAt,
    count: 1,
    items: [{
      id: 'tl-' + generatedAt,
      source: 'test',
      source_name: 'Test',
      title: title || ('Timeline ' + generatedAt),
      summary: 'summary',
      published_at: generatedAt,
      domain: 'military',
      retention: 'permanent',
      lat: 3,
      lng: 4
    }]
  };
}

function opportunitiesPayload(generatedAt, title) {
  return {
    generated_at: generatedAt,
    quarter: '2026Q4',
    sources_status: [],
    opportunities: [{ id: 'opp-1', title: title || ('Opp ' + generatedAt), title_zh: title || ('机会 ' + generatedAt), track: 'AI' }],
    vc_signals: [{ title: 'VC ' + generatedAt, published_at: generatedAt, source_name: 'VC' }],
    community_projects: [{ name: 'Proj ' + generatedAt, published_at: generatedAt, platform: 'GitHub' }]
  };
}

module.exports = {
  ROOT,
  createHarness,
  latestPayload,
  timelinePayload,
  opportunitiesPayload,
  delay
};
