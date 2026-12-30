/* intel-core.js — live intel-feeds loader, schema normalize, inference */
(function (global) {
  'use strict';

  var CDN_MAIN = 'https://cdn.jsdelivr.net/gh/flypenghyp/intel-feeds@main/data/';
  var CDN_FASTLY = 'https://fastly.jsdelivr.net/gh/flypenghyp/intel-feeds@main/data/';
  var CDN_GCORE = 'https://gcore.jsdelivr.net/gh/flypenghyp/intel-feeds@main/data/';
  var RAW = 'https://raw.githubusercontent.com/flypenghyp/intel-feeds/main/data/';
  var GH_COMMIT = 'https://api.github.com/repos/flypenghyp/intel-feeds/commits/main';
  var REFRESH_MS = 10 * 60 * 1000;
  var forceNonce = 0;

  var DOMAINS = [
    { id: 'cyber', zh: '网络安全', color: '#22d3ee' },
    { id: 'military', zh: '军事冲突', color: '#ef4444' },
    { id: 'ai', zh: 'AI', color: '#a78bfa' },
    { id: 'tech', zh: '科技', color: '#60a5fa' },
    { id: 'finance', zh: '金融', color: '#34d399' },
    { id: 'resources', zh: '资源', color: '#f59e0b' },
    { id: 'weather', zh: '天气', color: '#38bdf8' },
    { id: 'trade', zh: '外贸', color: '#fb7185' },
    { id: 'supply', zh: '供应链', color: '#c084fc' }
  ];
  var DOMAIN_MAP = {};
  DOMAINS.forEach(function (d) { DOMAIN_MAP[d.id] = d; });

  var REGIONS = [
    { id: 'all', zh: '全球' },
    { id: 'mideast', zh: '中东与红海' },
    { id: 'eastasia', zh: '东亚与印太' },
    { id: 'europe', zh: '欧洲与俄乌' },
    { id: 'namerica', zh: '北美' },
    { id: 'latam_africa', zh: '拉美与非洲' },
    { id: 'oceania', zh: '大洋洲' }
  ];

  var ZOOM = {
    all: { x: 0, y: 0, w: 1000, h: 500 },
    mideast: { x: 540, y: 95, w: 220, h: 170 },
    eastasia: { x: 720, y: 90, w: 250, h: 210 },
    europe: { x: 455, y: 35, w: 210, h: 160 },
    namerica: { x: 80, y: 40, w: 280, h: 200 },
    latam_africa: { x: 230, y: 160, w: 420, h: 280 },
    oceania: { x: 780, y: 280, w: 220, h: 180 }
  };

  var CHOKEPOINTS = [
    { name: '霍尔木兹', lat: 26.57, lng: 56.25 },
    { name: '曼德海峡', lat: 12.58, lng: 43.33 },
    { name: '苏伊士', lat: 30.45, lng: 32.35 },
    { name: '马六甲', lat: 2.5, lng: 101.2 },
    { name: '台湾海峡', lat: 24.0, lng: 119.5 },
    { name: '直布罗陀', lat: 35.96, lng: -5.5 },
    { name: '巴拿马', lat: 9.08, lng: -79.68 },
    { name: '好望角', lat: -34.36, lng: 18.47 },
    { name: '博斯普鲁斯', lat: 41.12, lng: 29.07 },
    { name: '红海', lat: 20.0, lng: 38.5 }
  ];

  var ASSET_GROUPS = [
    { id: 'cyberfin', zh: '网络安全与金融基础设施风险', keys: ['网络安全基础设施', '银行系统', '支付清算', '交易所', '云服务'] },
    { id: 'oil', zh: '原油与能源', keys: ['WTI原油', '布伦特原油', '天然气', '成品油'] },
    { id: 'gold', zh: '黄金与避险', keys: ['黄金', '白银', '瑞郎', '日元避险'] },
    { id: 'fx', zh: '外汇市场', keys: ['美元指数', '欧元', '日元', '人民币', '新兴市场货币'] },
    { id: 'rates', zh: '利率与债市', keys: ['美债收益率', '联邦基金利率', '欧债', '信用利差'] },
    { id: 'equity', zh: '全球主要股指', keys: ['标普500', '纳斯达克', '道琼斯', '恒生指数', '上证指数', '日经225'] },
    { id: 'aisemi', zh: 'AI 与半导体', keys: ['英伟达', '半导体', '台积电', 'AI算力'] },
    { id: 'freight', zh: '海运运价', keys: ['集装箱运价', '波罗的海干散货', '油轮运价'] },
    { id: 'minerals', zh: '关键矿产', keys: ['铜', '锂', '稀土', '镍', '铁矿石'] }
  ];

  /* place gazetteer: longer names first at runtime */
  var PLACES = [
    ['strait of hormuz', '霍尔木兹海峡', 26.57, 56.25, 'mideast'],
    ['bab el-mandeb', '曼德海峡', 12.58, 43.33, 'mideast'],
    ['bab al-mandab', '曼德海峡', 12.58, 43.33, 'mideast'],
    ['red sea', '红海', 20.0, 38.5, 'mideast'],
    ['suez', '苏伊士', 30.45, 32.35, 'mideast'],
    ['gaza', '加沙', 31.5, 34.47, 'mideast'],
    ['west bank', '约旦河西岸', 31.95, 35.2, 'mideast'],
    ['tel aviv', '特拉维夫', 32.08, 34.78, 'mideast'],
    ['jerusalem', '耶路撒冷', 31.77, 35.21, 'mideast'],
    ['hezbollah', '黎巴嫩', 33.85, 35.86, 'mideast'],
    ['beirut', '贝鲁特', 33.89, 35.5, 'mideast'],
    ['lebanon', '黎巴嫩', 33.85, 35.86, 'mideast'],
    ['israel', '以色列', 31.4, 34.9, 'mideast'],
    ['israeli', '以色列', 31.4, 34.9, 'mideast'],
    ['iranian', '伊朗', 32.4, 53.7, 'mideast'],
    ['palestine', '巴勒斯坦', 31.9, 35.2, 'mideast'],
    ['hamas', '加沙', 31.5, 34.47, 'mideast'],
    ['iran', '伊朗', 32.4, 53.7, 'mideast'],
    ['tehran', '德黑兰', 35.69, 51.39, 'mideast'],
    ['iraq', '伊拉克', 33.3, 44.4, 'mideast'],
    ['baghdad', '巴格达', 33.3, 44.4, 'mideast'],
    ['syria', '叙利亚', 35.0, 38.5, 'mideast'],
    ['damascus', '大马士革', 33.51, 36.29, 'mideast'],
    ['yemen', '也门', 15.55, 48.52, 'mideast'],
    ['houthi', '也门', 15.55, 48.52, 'mideast'],
    ['saudi', '沙特', 24.0, 45.0, 'mideast'],
    ['riyadh', '利雅得', 24.71, 46.67, 'mideast'],
    ['uae', '阿联酋', 24.3, 54.4, 'mideast'],
    ['dubai', '迪拜', 25.2, 55.27, 'mideast'],
    ['qatar', '卡塔尔', 25.3, 51.2, 'mideast'],
    ['kuwait', '科威特', 29.3, 47.5, 'mideast'],
    ['oman', '阿曼', 21.5, 57.0, 'mideast'],
    ['bahrain', '巴林', 26.07, 50.55, 'mideast'],
    ['jordan', '约旦', 31.2, 36.5, 'mideast'],
    ['turkey', '土耳其', 39.0, 35.0, 'mideast'],
    ['ankara', '安卡拉', 39.93, 32.86, 'mideast'],
    ['istanbul', '伊斯坦布尔', 41.01, 28.98, 'mideast'],
    ['egypt', '埃及', 26.8, 30.8, 'mideast'],
    ['cairo', '开罗', 30.04, 31.24, 'mideast'],
    ['ukrainian', '乌克兰', 49.0, 32.0, 'europe'],
    ['ukraine', '乌克兰', 49.0, 32.0, 'europe'],
    ['kyiv', '基辅', 50.45, 30.52, 'europe'],
    ['kiev', '基辅', 50.45, 30.52, 'europe'],
    ['odesa', '敖德萨', 46.48, 30.73, 'europe'],
    ['odessa', '敖德萨', 46.48, 30.73, 'europe'],
    ['zaporizhzhia', '扎波罗热', 47.84, 35.14, 'europe'],
    ['kharkiv', '哈尔科夫', 49.99, 36.23, 'europe'],
    ['donbas', '顿巴斯', 48.0, 37.8, 'europe'],
    ['crimea', '克里米亚', 45.3, 34.4, 'europe'],
    ['russian', '俄罗斯', 55.75, 37.62, 'europe'],
    ['russia', '俄罗斯', 55.75, 37.62, 'europe'],
    ['moscow', '莫斯科', 55.75, 37.62, 'europe'],
    ['putin', '俄罗斯', 55.75, 37.62, 'europe'],
    ['zelensky', '乌克兰', 50.45, 30.52, 'europe'],
    ['finland', '芬兰', 64.0, 26.0, 'europe'],
    ['sweden', '瑞典', 62.0, 15.0, 'europe'],
    ['norway', '挪威', 64.0, 11.0, 'europe'],
    ['poland', '波兰', 52.1, 19.4, 'europe'],
    ['germany', '德国', 51.2, 10.4, 'europe'],
    ['berlin', '柏林', 52.52, 13.4, 'europe'],
    ['france', '法国', 46.2, 2.2, 'europe'],
    ['paris', '巴黎', 48.86, 2.35, 'europe'],
    ['britain', '英国', 54.0, -2.0, 'europe'],
    ['united kingdom', '英国', 54.0, -2.0, 'europe'],
    ['london', '伦敦', 51.51, -0.13, 'europe'],
    ['uk ', '英国', 54.0, -2.0, 'europe'],
    ['italy', '意大利', 42.8, 12.8, 'europe'],
    ['spain', '西班牙', 40.4, -3.7, 'europe'],
    ['nato', '欧洲', 50.85, 4.35, 'europe'],
    ['brussels', '布鲁塞尔', 50.85, 4.35, 'europe'],
    ['eu ', '欧盟', 50.85, 4.35, 'europe'],
    ['european union', '欧盟', 50.85, 4.35, 'europe'],
    ['taiwan', '台湾', 23.7, 121.0, 'eastasia'],
    ['taipei', '台北', 25.03, 121.57, 'eastasia'],
    ['chinese', '中国', 35.0, 105.0, 'eastasia'],
    ['china', '中国', 35.0, 105.0, 'eastasia'],
    ['beijing', '北京', 39.9, 116.4, 'eastasia'],
    ['shanghai', '上海', 31.23, 121.47, 'eastasia'],
    ['hong kong', '香港', 22.32, 114.17, 'eastasia'],
    ['south china sea', '南海', 12.0, 114.0, 'eastasia'],
    ['japan', '日本', 36.2, 138.3, 'eastasia'],
    ['tokyo', '东京', 35.68, 139.69, 'eastasia'],
    ['korea', '朝鲜半岛', 37.5, 127.0, 'eastasia'],
    ['seoul', '首尔', 37.57, 126.98, 'eastasia'],
    ['pyongyang', '平壤', 39.03, 125.75, 'eastasia'],
    ['north korea', '朝鲜', 40.0, 127.0, 'eastasia'],
    ['south korea', '韩国', 36.5, 127.9, 'eastasia'],
    ['philippines', '菲律宾', 12.8, 122.0, 'eastasia'],
    ['manila', '马尼拉', 14.6, 120.98, 'eastasia'],
    ['vietnam', '越南', 16.0, 108.0, 'eastasia'],
    ['thailand', '泰国', 15.0, 101.0, 'eastasia'],
    ['myanmar', '缅甸', 21.0, 96.0, 'eastasia'],
    ['singapore', '新加坡', 1.35, 103.82, 'eastasia'],
    ['malaysia', '马来西亚', 4.2, 102.0, 'eastasia'],
    ['indonesia', '印度尼西亚', -2.5, 118.0, 'eastasia'],
    ['india', '印度', 22.0, 79.0, 'eastasia'],
    ['pakistan', '巴基斯坦', 30.4, 69.3, 'eastasia'],
    ['afghanistan', '阿富汗', 33.9, 67.7, 'eastasia'],
    ['bangladesh', '孟加拉国', 23.7, 90.4, 'eastasia'],
    ['sri lanka', '斯里兰卡', 7.9, 80.7, 'eastasia'],
    ['australia', '澳大利亚', -25.0, 134.0, 'oceania'],
    ['sydney', '悉尼', -33.87, 151.21, 'oceania'],
    ['new zealand', '新西兰', -41.0, 174.0, 'oceania'],
    ['united states', '美国', 39.8, -98.6, 'namerica'],
    ['washington', '华盛顿', 38.9, -77.04, 'namerica'],
    ['white house', '华盛顿', 38.9, -77.04, 'namerica'],
    ['pentagon', '华盛顿', 38.87, -77.06, 'namerica'],
    ['new york', '纽约', 40.71, -74.01, 'namerica'],
    ['california', '加利福尼亚', 36.8, -119.4, 'namerica'],
    ['texas', '得克萨斯', 31.0, -99.0, 'namerica'],
    ['canada', '加拿大', 56.1, -106.3, 'namerica'],
    ['mexico', '墨西哥', 23.6, -102.5, 'namerica'],
    ['cuba', '古巴', 21.5, -79.0, 'latam_africa'],
    ['haiti', '海地', 19.0, -72.3, 'latam_africa'],
    ['venezuela', '委内瑞拉', 7.1, -66.0, 'latam_africa'],
    ['brazil', '巴西', -10.0, -52.0, 'latam_africa'],
    ['argentina', '阿根廷', -34.6, -64.0, 'latam_africa'],
    ['colombia', '哥伦比亚', 4.6, -74.1, 'latam_africa'],
    ['chile', '智利', -33.4, -70.6, 'latam_africa'],
    ['peru', '秘鲁', -9.2, -75.0, 'latam_africa'],
    ['cameroon', '喀麦隆', 5.7, 12.7, 'latam_africa'],
    ['nigeria', '尼日利亚', 9.1, 8.7, 'latam_africa'],
    ['south africa', '南非', -29.0, 24.0, 'latam_africa'],
    ['sudan', '苏丹', 15.5, 32.5, 'latam_africa'],
    ['ethiopia', '埃塞俄比亚', 9.1, 40.5, 'latam_africa'],
    ['somalia', '索马里', 5.2, 46.2, 'latam_africa'],
    ['kenya', '肯尼亚', 0.0, 37.9, 'latam_africa'],
    ['congo', '刚果', -2.9, 23.6, 'latam_africa'],
    ['libya', '利比亚', 27.0, 17.0, 'latam_africa'],
    ['morocco', '摩洛哥', 31.8, -7.1, 'latam_africa'],
    ['algeria', '阿尔及利亚', 28.0, 2.6, 'latam_africa'],
    ['sahel', '萨赫勒', 15.0, 0.0, 'latam_africa'],
    ['africa', '非洲', 1.0, 20.0, 'latam_africa'],
    ['serbian', '塞尔维亚', 44.0, 21.0, 'europe'],
    ['serbia', '塞尔维亚', 44.0, 21.0, 'europe'],
    ['belgrade', '贝尔格莱德', 44.82, 20.46, 'europe'],
    ['cameroon', '喀麦隆', 5.7, 12.7, 'latam_africa'],
    ['greenland', '格陵兰', 72.0, -40.0, 'namerica'],
    ['arctic', '北极', 80.0, 0.0, 'europe'],
    ['antarctica', '南极', -80.0, 0.0, 'oceania']
  ];
  PLACES.sort(function (a, b) { return b[0].length - a[0].length; });

  var KW = {
    cyber: ['cyber', 'hack', 'ransomware', 'malware', 'breach', 'ddos', 'phishing', 'zero-day', 'cisa', 'data leak', 'cyberattack', 'cyber attack'],
    military: ['missile', 'drone', 'troops', 'airstrike', 'air strike', 'ceasefire', 'military', 'navy', 'shelling', 'offensive', 'invasion', 'artillery', 'airstrike'],
    ai: ['artificial intelligence', ' openai', 'chatgpt', 'generative ai', 'anthropic', 'deepmind', 'large language', ' ai ', 'ai projects', 'ai applications'],
    tech: ['semiconductor', 'software', 'quantum computing', 'smartphone', 'startup'],
    finance: ['interest rate', 'inflation', 'federal reserve', 'earnings', 'nasdaq', 's&p', 'stock market'],
    resources: ['brent', 'opec', 'natural gas', 'crude', 'lithium', 'mining'],
    weather: ['hurricane', 'typhoon', 'earthquake', 'drought', 'wildfire', 'cyclone', 'heatwave', 'flooding'],
    trade: ['tariff', 'trade war', 'import ban', 'sanction'],
    supply: ['supply chain', 'container', 'logistics', 'red sea', 'hormuz', 'tanker', 'freight']
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function hashId(s) {
    var h = 2166136261;
    s = String(s || '');
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return ('0000000' + (h >>> 0).toString(16)).slice(-8);
  }
  function parseT(s) {
    if (!s) return null;
    var d = new Date(String(s).replace(' ', 'T'));
    return isNaN(d.getTime()) ? null : d;
  }
  function ago(s) {
    var d = parseT(s); if (!d) return '';
    var m = Math.floor((Date.now() - d.getTime()) / 60000);
    if (m < 1) return t('justNow');
    if (m < 60) return m + t('minutesAgo');
    if (m < 1440) return Math.floor(m / 60) + t('hoursAgo');
    return Math.floor(m / 1440) + t('daysAgo');
  }
  function fmtTime(s) {
    var d = parseT(s); if (!d) return s || '—';
    try {
      return d.toLocaleString(i18n.lang || undefined, { hour12: false });
    } catch (e) {
      return d.toISOString().replace('T', ' ').replace('.000Z', 'Z').replace('Z', ' UTC');
    }
  }
  function addDays(iso, days) {
    var d = parseT(iso) || new Date();
    d = new Date(d.getTime() + days * 86400000);
    return d.toISOString().slice(0, 10);
  }
  function textOf(it) {
    return ((it.title || '') + ' ' + (it.summary || '') + ' ' + (it.title_zh || '') + ' ' + (it.summary_zh || '')).toLowerCase();
  }
  function hasAny(text, words) {
    for (var i = 0; i < words.length; i++) if (text.indexOf(words[i]) >= 0) return true;
    return false;
  }
  function titleText(it) {
    return (' ' + (it.title || '') + ' ' + (it.title_zh || '') + ' ').toLowerCase();
  }

  function inferDomain(it) {
    if (it.domain && DOMAIN_MAP[it.domain]) return it.domain;
    var title = titleText(it);
    var t = textOf(it);
    if (hasAny(title, KW.cyber) || hasAny(t, KW.cyber)) return 'cyber';
    if (hasAny(title, KW.ai) || hasAny(t, KW.ai)) return 'ai';
    if (hasAny(title, KW.supply) || hasAny(t, KW.supply)) return 'supply';
    if (hasAny(title, KW.resources) || /\boil\b|\bgold\b|\bcopper\b/.test(title)) return 'resources';
    if (hasAny(title, KW.weather)) return 'weather';
    if (hasAny(title, KW.trade) || hasAny(t, KW.trade)) return 'trade';
    if (hasAny(title, KW.military) || /\bstrike\b|\bwar\b|\barmy\b/.test(title) || it.category_hint === 'military' && hasAny(t, KW.military)) return 'military';
    if (hasAny(title, KW.tech) || it.category_hint === 'other') return 'tech';
    if (hasAny(title, KW.finance) || it.category_hint === 'economy') return 'finance';
    if (it.category_hint === 'policy') return 'trade';
    return 'finance';
  }

  function inferPlace(it) {
    function findIn(text) {
      var best = null, bestScore = -1e9;
      for (var i = 0; i < PLACES.length; i++) {
        var name = PLACES[i][0];
        var idx = text.indexOf(name);
        if (idx < 0) continue;
        var before = idx === 0 ? ' ' : text.charAt(idx - 1);
        var after = text.charAt(idx + name.length) || ' ';
        if (/[a-z]/.test(before) || /[a-z]/.test(after)) continue;
        var possessive = text.indexOf(name + "'s") >= 0 || text.indexOf(name + "’s") >= 0;
        var adjective = /(ian|ish|ese|ic)$/.test(name) || name === 'russian' || name === 'serbian';
        var inLoc = text.indexOf(' in ' + name) >= 0 || text.indexOf(' at ' + name) >= 0;
        var score = (adjective ? 0 : 400) + (inLoc ? 200 : 0) + (possessive ? 80 : 0) + name.length - idx;
        if (score > bestScore) { best = PLACES[i]; bestScore = score; }
      }
      return best;
    }
    var titleHit = findIn(' ' + titleText(it) + ' ');
    if (titleHit) return { place: titleHit[1], lat: titleHit[2], lng: titleHit[3], region: titleHit[4] };
    if (it.lat != null && it.lng != null && !isNaN(+it.lat) && !isNaN(+it.lng)) {
      return {
        place: it.place || it.region || '已定位',
        lat: +it.lat,
        lng: +it.lng,
        region: it.region || regionFromLatLng(+it.lat, +it.lng)
      };
    }
    var hit = findIn(' ' + textOf(it) + ' ');
    if (hit) return { place: hit[1], lat: hit[2], lng: hit[3], region: hit[4] };
    return { place: it.place || '未定位', lat: null, lng: null, region: it.region || 'all' };
  }

  function regionFromLatLng(lat, lng) {
    if (lat >= 10 && lat <= 42 && lng >= 25 && lng <= 65) return 'mideast';
    if (lng >= 90 && lng <= 150 && lat >= -12 && lat <= 55) return 'eastasia';
    if (lng >= -12 && lng <= 50 && lat >= 35 && lat <= 72) return 'europe';
    if (lng >= -140 && lng <= -50 && lat >= 15 && lat <= 72) return 'namerica';
    if (lng >= 110 && lat <= -8) return 'oceania';
    if ((lng >= -90 && lng <= -30 && lat < 15) || (lng >= -20 && lng <= 52 && lat < 35 && lat > -40)) return 'latam_africa';
    return 'all';
  }

  function inferSignal(it) {
    if (it.signal_level === 'high' || it.signal_level === 'medium' || it.signal_level === 'normal') return it.signal_level;
    var s = +(it.score_hint || it.score || 0);
    if (s >= 60) return 'high';
    if (s >= 50) return 'medium';
    return 'normal';
  }

  function inferAssets(it, domain) {
    if (Array.isArray(it.financial_assets) && it.financial_assets.length) return it.financial_assets.slice();
    var t = textOf(it);
    var out = [];
    function add(arr) { arr.forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); }); }
    if (domain === 'cyber' || hasAny(t, KW.cyber)) add(['网络安全基础设施', '银行系统', '支付清算']);
    if (domain === 'resources' || hasAny(t, ['oil', 'brent', 'opec', 'crude', 'gas', 'lng'])) add(['WTI原油', '布伦特原油', '天然气']);
    if (hasAny(t, ['gold', 'safe haven', '避险']) || domain === 'military') add(['黄金']);
    if (domain === 'finance' || hasAny(t, ['dollar', 'yen', 'euro', 'yuan', 'fx', 'currency'])) add(['美元指数', '外汇']);
    if (hasAny(t, ['fed', 'rate', 'yield', 'bond', 'treasury', 'inflation'])) add(['美债收益率', '联邦基金利率']);
    if (domain === 'finance' || domain === 'military' || hasAny(t, ['stock', 'equity', 'nasdaq'])) add(['标普500', '纳斯达克']);
    if (domain === 'ai' || domain === 'tech' || hasAny(t, ['nvidia', 'semiconductor', 'chip', 'tsmc'])) add(['英伟达', '半导体']);
    if (domain === 'supply' || hasAny(t, KW.supply)) add(['集装箱运价', '油轮运价']);
    if (hasAny(t, ['copper', 'lithium', 'rare earth', 'nickel', 'iron ore'])) add(['铜', '锂', '稀土']);
    if (domain === 'trade') add(['美元指数', '上证指数', '恒生指数']);
    if (domain === 'weather') add(['天然气', '农产品']);
    if (!out.length) add(['标普500']);
    return out;
  }

  function inferImpact(it, domain, assets) {
    if (it.financial_impact) return it.financial_impact;
    var dir = inferDirection(it, domain);
    return '该事件归属「' + ((DOMAIN_MAP[domain] || {}).zh || domain) + '」，可能通过 ' +
      assets.slice(0, 3).join('、') + ' 传导，方向偏向' + dir + '。此为规则推断，非投资建议。';
  }

  function inferDirection(it, domain) {
    var t = textOf(it);
    if (hasAny(t, ['surge', 'soar', 'rally', 'jump', 'rise', 'gain'])) return '上行';
    if (hasAny(t, ['plunge', 'slump', 'fall', 'drop', 'crash', 'cut'])) return '下行';
    if (domain === 'military' || domain === 'cyber' || domain === 'supply') return '避险上行 / 风险资产承压';
    if (domain === 'resources') return '能源价格波动';
    return '分化观察';
  }

  function inferAI(it, domain, assets) {
    var src = it.ai_analysis;
    if (src && typeof src === 'object') {
      return {
        impact: src.impact || '',
        direction: src.direction || '',
        cross_domain: Array.isArray(src.cross_domain) ? src.cross_domain.join(' / ') : (src.cross_domain || ''),
        action: src.action || ''
      };
    }
    if (typeof src === 'string' && src) {
      return { impact: src, direction: inferDirection(it, domain), cross_domain: '', action: '' };
    }
    var zh = (DOMAIN_MAP[domain] || {}).zh || domain;
    return {
      impact: (it.summary_zh || it.summary || it.title || '').slice(0, 220),
      direction: inferDirection(it, domain),
      cross_domain: zh + ' → ' + assets.slice(0, 3).join(' / '),
      action: '对照地图热点与资产页传导链，跟踪后续官方通报与价格反应。非投资建议。'
    };
  }

  function normalizeItem(raw, idx, fromTimeline) {
    var it = raw || {};
    var domain = inferDomain(it);
    var geo = inferPlace(it);
    var assets = inferAssets(it, domain);
    var signal = inferSignal(it);
    var retention = it.retention || (fromTimeline ? 'permanent' : '180d');
    var published = it.published_at || it.fetched_at || '';
    var id = it.id != null && it.id !== '' ? String(it.id) : ('inf-' + hashId((it.url || '').split('?')[0] || ((it.title || '') + '|' + (it.source || ''))));
    var expires = it.expires_at || (retention === 'permanent' ? '' : addDays(published, 180));
    return {
      id: id,
      source: it.source || '',
      source_name: it.source_name || it.source || '',
      title: it.title || '',
      title_zh: usableZh(it.title_zh),
      url: it.url || '',
      summary: it.summary || '',
      summary_zh: usableZh(it.summary_zh) || (looksChinese(it.summary_zh) ? it.summary_zh : ''),
      published_at: published,
      domain: domain,
      category_hint: it.category_hint || '',
      score_hint: +(it.score_hint || it.score || 0),
      signal_level: signal,
      retention: retention,
      expires_at: expires,
      region: mapRegion(it.region || geo.region, geo.lat, geo.lng),
      place: geo.place || it.place || '',
      lat: geo.lat,
      lng: geo.lng,
      financial_assets: assets,
      financial_impact: inferImpact(it, domain, assets),
      ai_analysis: inferAI(it, domain, assets),
      ai_enriched: !!it.ai_enriched,
      inferred: !(it.domain && it.lat != null),
      hotspot: idx + 1,
      raw: it
    };
  }

  function normalizePayload(payload, fromTimeline) {
    var items = [];
    var list = [];
    if (!payload) return { generated_at: '', count: 0, items: [], errors: [], ok_sources: 0, fresh: 0 };
    if (Array.isArray(payload)) list = payload;
    else if (Array.isArray(payload.items)) list = payload.items;
    else if (payload.latest && Array.isArray(payload.latest.items)) list = payload.latest.items;
    list.forEach(function (raw, i) { items.push(normalizeItem(raw, i, fromTimeline)); });
    items.sort(function (a, b) {
      return String(b.published_at || '').localeCompare(String(a.published_at || ''));
    });
    items.forEach(function (it, i) { it.hotspot = i + 1; });
    return {
      generated_at: (payload && payload.generated_at) || '',
      count: items.length,
      fresh: (payload && payload.fresh) || 0,
      ok_sources: (payload && payload.ok_sources) || 0,
      errors: (payload && payload.errors) || [],
      sources_meta: (payload && payload.sources_meta) || null,
      items: items
    };
  }

  function mapRegion(region, lat, lng) {
    var raw = String(region || '').toLowerCase();
    var table = {
      'middle east': 'mideast', mideast: 'mideast',
      'east asia': 'eastasia', 'south asia': 'eastasia', 'southeast asia': 'eastasia', eastasia: 'eastasia',
      europe: 'europe',
      'north america': 'namerica', namerica: 'namerica',
      americas: 'latam_africa', africa: 'latam_africa', 'latin america': 'latam_africa', latam_africa: 'latam_africa',
      oceania: 'oceania'
    };
    if (table[raw]) return table[raw];
    if (lat != null && lng != null) return regionFromLatLng(lat, lng);
    return 'all';
  }

  function withTs(url) {
    var ts = forceNonce || Date.now();
    return url + (url.indexOf('?') >= 0 ? '&' : '?') + 't=' + ts;
  }

  function fetchJson(url, timeoutMs) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeoutMs || 12000);
    return fetch(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .finally(function () { clearTimeout(timer); });
  }

  var cachedSha = '';
  function githubSha() {
    if (cachedSha) return Promise.resolve(cachedSha);
    return fetchJson(withTs(GH_COMMIT), 4000).then(function (j) {
      cachedSha = (j && j.sha) || '';
      if (!cachedSha) throw new Error('no sha');
      return cachedSha;
    });
  }

  function parseStamp(value) {
    if (!value) return 0;
    var t = Date.parse(String(value).replace(' ', 'T'));
    return isNaN(t) ? 0 : t;
  }

  function maxItemStamp(list) {
    var best = 0;
    if (!Array.isArray(list)) return 0;
    for (var i = 0; i < list.length; i++) {
      var it = list[i] || {};
      var t = parseStamp(it.published_at || it.fetched_at || it.updated_at || it.generated_at);
      if (t > best) best = t;
    }
    return best;
  }

  /* Freshness key: generated_at on latest.json / timeline.json / opportunities.json.
     Fallback when that field is missing: newest item published_at / fetched_at. */
  function stampOf(data) {
    if (!data) return 0;
    if (Array.isArray(data)) return maxItemStamp(data);
    var t = parseStamp(data.generated_at || data.updated_at || data.fetched_at);
    if (t) return t;
    var best = 0;
    ['items', 'opportunities', 'vc_signals', 'community_projects', 'insights', 'launches', 'projects'].forEach(function (key) {
      var s = maxItemStamp(data[key]);
      if (s > best) best = s;
    });
    return best;
  }

  function knownStamp(statePayload, cachePayload) {
    return Math.max(stampOf(statePayload), stampOf(cachePayload));
  }

  function canAccept(incoming, statePayload, cachePayload) {
    var known = knownStamp(statePayload, cachePayload);
    var inc = stampOf(incoming);
    if (!known) return true;
    if (!inc) return false;
    return inc >= known;
  }

  function isBetterPayload(candidate, incumbent) {
    if (!incumbent) return true;
    return stampOf(candidate) > stampOf(incumbent);
  }

  function raceFirstThenUpgrade(tasks, onData) {
    return new Promise(function (resolve, reject) {
      var pending = tasks.length;
      var best = null;
      function consider(res) {
        if (!res || res.data == null) return;
        if (!best) {
          best = res;
          if (typeof onData === 'function') onData(best);
          return;
        }
        if (isBetterPayload(res.data, best.data)) {
          best = res;
          if (typeof onData === 'function') onData(best);
        }
      }
      tasks.forEach(function (task) {
        task.then(consider).catch(function () {}).then(function () {
          pending--;
          if (pending === 0) {
            if (best) resolve(best);
            else reject(new Error('all sources failed'));
          }
        });
      });
    });
  }

  function loadOne(file, onData) {
    function from(base, timeoutMs, source) {
      return fetchJson(withTs(base + file), timeoutMs).then(function (j) {
        return { data: j, source: source };
      });
    }
    var fastly = from(CDN_FASTLY, 15000, 'jsDelivr Fastly');
    var gcore = from(CDN_GCORE, 15000, 'jsDelivr Gcore');
    var cdn = from(CDN_MAIN, 15000, 'jsDelivr@main');
    var raw = from(RAW, 6000, 'GitHub Raw');
    var pinned = githubSha().then(function (sha) {
      return fetchJson(withTs('https://fastly.jsdelivr.net/gh/flypenghyp/intel-feeds@' + sha + '/data/' + file), 15000).then(function (j) {
        return { data: j, source: 'jsDelivr@' + sha.slice(0, 7) };
      });
    });
    return raceFirstThenUpgrade([fastly, gcore, cdn, raw, pinned], onData);
  }

  function snapshotBundle() {
    var snap = global.__INTEL_SNAPSHOT__ || {};
    if (snap.latest || snap.timeline) return snap;
    if (snap.items) return { latest: snap, timeline: { items: [] } };
    return { latest: { items: [] }, timeline: { items: [] } };
  }

  function loadSnapshotScript() {
    if (global.__INTEL_SNAPSHOT__) return Promise.resolve(snapshotBundle());
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'snapshot-data.js';
      s.onload = function () { resolve(snapshotBundle()); };
      s.onerror = function () { reject(new Error('snapshot failed')); };
      document.head.appendChild(s);
    });
  }

  function compactItem(it) {
    return {
      id: it.id, source: it.source, source_name: it.source_name,
      title: it.title, title_zh: it.title_zh, url: it.url,
      summary: String(it.summary || '').slice(0, 280),
      summary_zh: String(it.summary_zh || '').slice(0, 280),
      published_at: it.published_at, domain: it.domain, category_hint: it.category_hint,
      score_hint: it.score_hint, signal_level: it.signal_level, retention: it.retention,
      expires_at: it.expires_at, region: it.region, place: it.place, lat: it.lat, lng: it.lng,
      financial_assets: it.financial_assets, financial_impact: it.financial_impact,
      ai_analysis: it.ai_analysis, ai_enriched: it.ai_enriched
    };
  }

  function writeLiveCache(key, payload, limit) {
    if (!payload) return false;
    var existing = readLiveCache(key);
    if (existing && !canAccept(payload, existing, existing)) return false;
    var list = Array.isArray(payload) ? payload : (payload.items || []);
    var items = list.slice().sort(function (a, b) {
      return String(b.published_at || '').localeCompare(String(a.published_at || ''));
    }).slice(0, limit || 180).map(compactItem);
    var packed = {
      generated_at: payload.generated_at || '',
      count: items.length,
      fresh: payload.fresh || 0,
      ok_sources: payload.ok_sources || 0,
      errors: payload.errors || [],
      sources_meta: payload.sources_meta || null,
      items: items
    };
    try { localStorage.setItem(key, JSON.stringify(packed)); } catch (e) {
      try {
        packed.items = items.slice(0, 60);
        packed.count = packed.items.length;
        localStorage.setItem(key, JSON.stringify(packed));
      } catch (e2) {}
    }
    return true;
  }

  function readLiveCache(key) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function hydrateFeedCache() {
    var latest = readLiveCache('intel_swr_latest');
    if (!latest || !latest.items || !latest.items.length) return false;
    state.latest = normalizePayload(latest, false);
    state.status.latest = '本地缓存';
    var timeline = readLiveCache('intel_swr_timeline');
    if (timeline && timeline.items && timeline.items.length) {
      state.timeline = normalizePayload(timeline, true);
      state.status.timeline = '本地缓存';
    } else {
      state.timeline = deriveTimeline(state.latest);
      state.status.timeline = '等待时间链';
    }
    enrichLatestFromTimeline();
    state.sources = buildSources(state.latest);
    state.status.mode = 'cached';
    emit();
    return true;
  }

  function applyTimelineSource(src) {
    if (!src || !src.data) return false;
    if (!((src.data.items && src.data.items.length) || Array.isArray(src.data))) return false;
    var cached = readLiveCache('intel_swr_timeline');
    if (!canAccept(src.data, state.timeline, cached)) return false;
    state.timeline = normalizePayload(src.data, true);
    state.status.timeline = src.source;
    writeLiveCache('intel_swr_timeline', src.data, 120);
    enrichLatestFromTimeline();
    emit();
    return true;
  }

  var timelineLoading = null;
  var timelineLoadSeq = 0;
  function loadTimelineSoon() {
    if (timelineLoading) return timelineLoading;
    var seq = ++timelineLoadSeq;
    timelineLoading = loadOne('timeline.json', function (src) {
      if (seq !== timelineLoadSeq) return;
      applyTimelineSource(src);
    }).then(function (src) {
      if (seq !== timelineLoadSeq) return state.timeline;
      if (!applyTimelineSource(src) && (!state.timeline || !state.timeline.items || !state.timeline.items.length)) {
        state.timeline = deriveTimeline(state.latest || { items: [] });
        state.status.timeline = 'timeline.json 未发布 · 高优条目暂代';
        enrichLatestFromTimeline();
        emit();
      }
      return state.timeline;
    }).catch(function () {
      timelineLoading = null;
      return state.timeline;
    });
    return timelineLoading;
  }

  function deriveTimeline(latestNorm) {
    var items = (latestNorm.items || []).filter(function (it) {
      return it.retention === 'permanent' || it.signal_level === 'high' || it.score_hint >= 60;
    }).slice(0, 180);
    items = items.map(function (it, i) {
      var c = Object.assign({}, it);
      c.retention = 'permanent';
      c.expires_at = '';
      c.hotspot = i + 1;
      c.fromDerivedTimeline = true;
      return c;
    });
    return {
      generated_at: latestNorm.generated_at,
      count: items.length,
      items: items,
      derived: true
    };
  }

  var state = {
    latest: null,
    timeline: null,
    opportunities: null,
    opportunitiesSource: '',
    opportunitiesResult: null,
    sources: [],
    sourceFilter: '',
    status: { latest: '加载中', timeline: '加载中', mode: '' },
    listeners: [],
    timer: null
  };

  function emit() {
    state.listeners.forEach(function (fn) {
      try { fn(state); } catch (e) { console.error(e); }
    });
  }

  function applyLatestSource(latestSrc) {
    if (!latestSrc || !latestSrc.data) return false;
    var cached = readLiveCache('intel_swr_latest');
    if (!canAccept(latestSrc.data, state.latest, cached)) return false;
    state.latest = normalizePayload(latestSrc.data, false);
    state.status.latest = latestSrc.source;
    writeLiveCache('intel_swr_latest', latestSrc.data, 220);
    if (!state.timeline || state.status.timeline === '等待时间链' || state.status.timeline === '本地缓存') {
      if (state.status.timeline !== '本地缓存') state.timeline = deriveTimeline(state.latest);
    }
    enrichLatestFromTimeline();
    state.sources = buildSources(state.latest);
    state.status.mode = 'ready';
    emit();
    scheduleTranslate();
    return true;
  }

  var latestLoadSeq = 0;
  function loadAll(opts) {
    opts = opts || {};
    var seq = ++latestLoadSeq;
    if (opts.force) {
      forceNonce = Date.now();
      cachedSha = '';
      timelineLoading = null;
    }
    var showingLive = !!(state.latest && state.latest.items && state.latest.items.length);
    var hadCache = false;
    if (!opts.force && !showingLive) hadCache = hydrateFeedCache();
    else if (showingLive) hadCache = true;
    if (opts.force || showingLive) timelineLoading = null;
    state.status.mode = hadCache ? 'cached' : 'refreshing';
    emit();
    var painted = false;
    return loadOne('latest.json', function (latestSrc) {
      if (seq !== latestLoadSeq) return;
      if (applyLatestSource(latestSrc)) {
        painted = true;
        forceNonce = 0;
        state.refreshOk = true;
        loadTimelineSoon();
      }
    }).catch(function () { return null; }).then(function (latestSrc) {
      if (seq !== latestLoadSeq) return state;
      if (latestSrc && latestSrc.data && applyLatestSource(latestSrc)) {
        painted = true;
        forceNonce = 0;
        state.refreshOk = true;
        loadTimelineSoon();
        return state;
      }
      if (painted || hadCache || (state.latest && state.latest.items && state.latest.items.length)) {
        if (!painted) state.status.mode = 'cached';
        forceNonce = 0;
        emit();
        state.refreshOk = painted || !!(state.latest && state.latest.items && state.latest.items.length);
        loadTimelineSoon();
        return state;
      }
      return loadSnapshotScript().then(function (snap) {
        state.latest = normalizePayload(snap.latest || snap, false);
        state.timeline = (snap.timeline && snap.timeline.items && snap.timeline.items.length)
          ? normalizePayload(snap.timeline, true)
          : deriveTimeline(state.latest);
        state.status.latest = '本地快照';
        state.status.timeline = '本地快照';
        enrichLatestFromTimeline();
        state.sources = buildSources(state.latest);
        state.status.mode = 'offline';
        forceNonce = 0;
        emit();
        state.refreshOk = false;
        return state;
      }).catch(function () {
        state.latest = normalizePayload({ items: [] }, false);
        state.timeline = { items: [], generated_at: '', count: 0 };
        state.status.latest = '离线';
        state.status.timeline = '离线';
        state.status.mode = 'offline';
        forceNonce = 0;
        emit();
        state.refreshOk = false;
        return state;
      });
    });
  }

  function startAutoRefresh() {
    if (state.timer) clearInterval(state.timer);
    state.timer = setInterval(function () { loadAll(); }, REFRESH_MS);
  }

  function canonUrl(u) {
    return String(u || '').split('?')[0];
  }

  function findById(id) {
    id = String(id || '');
    var pools = [(state.latest && state.latest.items) || [], (state.timeline && state.timeline.items) || []];
    var i, p;
    for (p = 0; p < pools.length; p++) {
      for (i = 0; i < pools[p].length; i++) if (String(pools[p][i].id) === id) return pools[p][i];
    }
    var url = canonUrl(id);
    for (p = 0; p < pools.length; p++) {
      for (i = 0; i < pools[p].length; i++) {
        if (canonUrl(pools[p][i].url) === url || String(pools[p][i].url) === id) return pools[p][i];
      }
    }
    return null;
  }

  function enrichLatestFromTimeline() {
    if (!state.latest || !state.timeline) return;
    var byUrl = {};
    (state.timeline.items || []).forEach(function (it) {
      var k = canonUrl(it.url);
      if (k) byUrl[k] = it;
    });
    (state.latest.items || []).forEach(function (it) {
      var src = byUrl[canonUrl(it.url)];
      if (!src) return;
      if (src.domain) it.domain = src.domain;
      if (src.lat != null) { it.lat = src.lat; it.lng = src.lng; it.place = src.place || it.place; it.region = src.region || it.region; }
      if (usableZh(src.title_zh)) it.title_zh = usableZh(src.title_zh);
      if (usableZh(src.summary_zh)) it.summary_zh = usableZh(src.summary_zh);
      if (src.financial_assets && src.financial_assets.length) it.financial_assets = src.financial_assets;
      if (src.financial_impact) it.financial_impact = src.financial_impact;
      if (src.ai_analysis) it.ai_analysis = src.ai_analysis;
      if (src.signal_level) it.signal_level = src.signal_level;
      it.id = src.id || it.id;
      it.inferred = false;
    });
  }

  function project(lat, lng, W, H) {
    return { x: (lng + 180) / 360 * W, y: (90 - lat) / 180 * H };
  }

  function applyTheme(theme) {
    var t = theme || 'dark';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('intel_theme', t); } catch (e) {}
  }
  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem('intel_theme'); } catch (e) {}
    applyTheme(saved || 'dark');
  }
  function toggleTheme() {
    var cur = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    applyTheme(cur);
    return cur;
  }

  function qs(name) {
    try { return new URLSearchParams(location.search).get(name); } catch (e) { return null; }
  }

  function renderStatusBar(el) {
    if (!el) return;
    var latest = state.latest || { items: [], generated_at: '' };
    var timeline = state.timeline || { items: [] };
    el.innerHTML =
      '<span>' + t('generated') + ' <b>' + esc(fmtTime(latest.generated_at) || '—') + '</b></span>' +
      '<span>' + t('freshness') + ' <b>' + esc(ago(latest.generated_at) || '—') + '</b></span>' +
      '<span>' + t('liveItems') + ' <b>' + (latest.items || []).length + '</b></span>' +
      '<span>' + t('timelineItems') + ' <b>' + (timeline.items || []).length + '</b></span>' +
      '<span>latest：<b>' + esc(state.status.latest) + '</b></span>' +
      '<span>timeline：<b>' + esc(state.status.timeline) + '</b></span>';
    var fresh = document.getElementById('freshStamp');
    if (fresh) {
      fresh.textContent = (fmtTime(latest.generated_at) || '—') + ' · ' + (ago(latest.generated_at) || '');
    }
  }

  function modalHTML(it, opts) {
    opts = opts || {};
    var title = displayTitle(it);
    var sum = displaySummary(it);
    var ai = displayAI(it);
    var src = it.url && /^https?:/.test(it.url)
      ? '<a href="' + esc(it.url) + '" target="_blank" rel="noopener">' + t('openSource') + '</a>' : t('noLink');
    var ret = it.retention === 'permanent'
      ? '<span class="badge perm">' + t('permanent') + '</span>'
      : '<span class="badge exp">' + t('retain180') + ' · ' + t('expires') + ' ' + esc(it.expires_at || '—') + '</span>';
    var jump = opts.jump === 'map'
      ? '<a class="btn primary" href="index.html?event=' + encodeURIComponent(it.id) + '">' + t('jumpMap') + ' #' + it.hotspot + '</a>'
      : '<a class="btn primary" href="assets.html?event=' + encodeURIComponent(it.id) + '">' + t('jumpAssets') + '</a>';
    return '' +
      '<div class="modal-card" role="dialog" aria-modal="true">' +
        '<button class="modal-x" type="button" aria-label="' + t('close') + '">×</button>' +
        '<div class="modal-kicker">' + t('hotspot') + ' #' + it.hotspot + ' · ' + esc(domainName(it.domain)) +
          ' · ' + esc(signalName(it.signal_level)) + ' ' + ret +
          ' ' + translationBadge(it) +
          ' <button class="btn" type="button" data-toggle-original>' + (i18n.showOriginal ? t('showTranslated') : t('showOriginal')) + '</button></div>' +
        '<h2>' + esc(title) + '</h2>' +
        (!i18n.showOriginal && it.title && title !== it.title ? '<div class="orig">' + esc(it.title) + '</div>' : '') +
        '<div class="modal-meta">' + esc(it.source_name) + ' · ' + esc(fmtTime(it.published_at)) +
          ' · ' + esc(ago(it.published_at)) + ' · ' + src + '</div>' +
        '<p class="modal-sum">' + esc(sum || t('noSummary')) + '</p>' +
        '<div class="modal-grid">' +
          '<div><h3>' + t('location') + '</h3><p>' + esc(it.place || t('unlocated')) +
            (it.lat != null ? '（' + Number(it.lat).toFixed(2) + ', ' + Number(it.lng).toFixed(2) + '）' : '') +
            '</p></div>' +
          '<div><h3>' + t('retention') + '</h3><p>' + (it.retention === 'permanent' ? t('permanent') : (t('regularItem') + '，' + esc(it.expires_at || '') + ' ' + t('expiresAfter'))) + '</p></div>' +
        '</div>' +
        '<div class="ai-box"><h3>' + t('aiAnalysis') + '</h3>' +
          '<p><b>' + t('impact') + '</b>：' + esc(ai.impact || '—') + '</p>' +
          '<p><b>' + t('direction') + '</b>：' + esc(ai.direction || '—') + '</p>' +
          '<p><b>' + t('crossDomain') + '</b>：' + esc(ai.cross_domain || '—') + '</p>' +
          '<p><b>' + t('action') + '</b>：' + esc(ai.action || '—') + '</p>' +
          (it.inferred ? '<p class="hint">' + t('inferredHint') + '</p>' : '') +
        '</div>' +
        '<div class="fin-box"><h3>' + t('finChain') + '</h3>' +
          '<p>' + esc(displayImpact(it) || '—') + '</p>' +
          '<div class="asset-pills">' + (it.financial_assets || []).map(function (a) {
            return '<span>' + esc(a) + '</span>';
          }).join('') + '</div>' +
        '</div>' +
        '<div class="modal-actions">' + jump +
          '<a class="btn" href="domains.html?domain=' + encodeURIComponent(it.domain) + '">' + t('domainList') + '</a>' +
        '</div>' +
      '</div>';
  }

  function bindModal(host, onClose) {
    if (!host) return;
    function close() {
      host.classList.add('hidden');
      host.innerHTML = '';
      if (typeof onClose === 'function') onClose();
    }
    host.addEventListener('click', function (e) {
      if (e.target === host || e.target.classList.contains('modal-x')) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !host.classList.contains('hidden')) close();
    });
    return {
      open: function (it, opts) {
        host.innerHTML = modalHTML(it, opts);
        host.classList.remove('hidden');
        host._last = { it: it, opts: opts };
        var tog = host.querySelector('[data-toggle-original]');
        if (tog) tog.addEventListener('click', function () {
          setShowOriginal(!i18n.showOriginal);
          host.innerHTML = modalHTML(it, opts);
          host.classList.remove('hidden');
          var tog2 = host.querySelector('[data-toggle-original]');
          if (tog2) tog2.addEventListener('click', function () {
            setShowOriginal(!i18n.showOriginal);
            modalReopen(host);
          });
        });
        ensureItemTranslation(it);
      },
      close: close
    };
  }

  function syncThemeBtn(btn) {
    if (!btn) return;
    var light = document.documentElement.getAttribute('data-theme') === 'light';
    btn.textContent = light ? t('themeDark') : t('themeLight');
  }

  function mergeItems(primary, secondary) {
    var seen = {}, out = [];
    function key(it) {
      var url = (it.url || '').split('?')[0].replace(/\/$/, '');
      var title = String(it.title || '').toLowerCase().replace(/\s+/g, ' ').trim();
      return url || title || it.id;
    }
    var titles = {};
    (primary || []).concat(secondary || []).forEach(function (it) {
      var k = key(it);
      var title = String(it.title || '').toLowerCase().replace(/\s+/g, ' ').trim();
      if (seen[k] || (title && titles[title])) return;
      seen[k] = 1;
      if (title) titles[title] = 1;
      out.push(it);
    });
    return out;
  }

  function fillNav(active) {
    var nav = document.querySelector('[data-intel-nav]');
    if (!nav) return;
    var links = [
      ['index.html', t('navMap')],
      ['assets.html', t('navAssets')],
      ['domains.html', t('navDomains')],
      ['opportunities.html', t('navOpps')]
    ];
    nav.innerHTML = links.map(function (x) {
      return '<a class="nav-link' + (active === x[0] ? ' on' : '') + '" href="' + x[0] + '">' + x[1] + '</a>';
    }).join('') +
      '<button class="nav-link" type="button" data-open-sources>' + t('navSources') + '</button>';
    var srcBtn = nav.querySelector('[data-open-sources]');
    if (srcBtn) srcBtn.addEventListener('click', openSourcesPanel);
  }

  global.Intel = {
    DOMAINS: DOMAINS,
    DOMAIN_MAP: DOMAIN_MAP,
    REGIONS: REGIONS,
    ZOOM: ZOOM,
    CHOKEPOINTS: CHOKEPOINTS,
    ASSET_GROUPS: ASSET_GROUPS,
    REFRESH_MS: REFRESH_MS,
    state: state,
    $: $,
    esc: esc,
    ago: ago,
    fmtTime: fmtTime,
    qs: qs,
    feedStamp: stampOf,
    loadAll: loadAll,
    startAutoRefresh: startAutoRefresh,
    findById: findById,
    project: project,
    initTheme: initTheme,
    toggleTheme: toggleTheme,
    renderStatusBar: renderStatusBar,
    bindModal: bindModal,
    fillNav: fillNav,
    syncThemeBtn: syncThemeBtn,
    mergeItems: mergeItems,
    t: t,
    domainName: domainName,
    displayTitle: displayTitle,
    displaySummary: displaySummary,
    usableZh: usableZh,
    translateText: translateText,
    translationBadge: translationBadge,
    loadOpportunities: loadOpportunities,
    readOpportunitiesCache: readOpportunitiesCache,
    loadTimelineSoon: loadTimelineSoon,
    applyI18n: applyI18n,
    bootChrome: bootChrome,
    setRefreshHandler: setRefreshHandler,
    openSourcesPanel: openSourcesPanel,
    onUpdate: function (fn) { state.listeners.push(fn); }
  };

  function modalReopen(host) {
    if (!host || !host._last) return;
    var it = host._last.it, opts = host._last.opts;
    host.innerHTML = modalHTML(it, opts);
    host.classList.remove('hidden');
    var tog = host.querySelector('[data-toggle-original]');
    if (tog) tog.addEventListener('click', function () {
      setShowOriginal(!i18n.showOriginal);
      modalReopen(host);
    });
  }

  var LANGS = [
    { id: 'zh-CN', label: '简体中文' },
    { id: 'zh-TW', label: '繁體中文' },
    { id: 'en', label: 'English' },
    { id: 'ja', label: '日本語' },
    { id: 'ko', label: '한국어' },
    { id: 'es', label: 'Español' },
    { id: 'fr', label: 'Français' },
    { id: 'ar', label: 'العربية' }
  ];
  var I18N = {
    'zh-CN': {
      brand: '全球态势感知', navMap: '视角一 · 全球态势地图', navAssets: '视角二 · 金融市场影响与传导研判',
      navDomains: '九大领域', navOpps: 'AI 创业机会', navSources: '多源信源 / Sources', refresh: '立即刷新', refreshing: '刷新中...', refreshed: '已刷新', refreshFailed: '刷新失败，已保留当前数据', themeLight: '浅色', themeDark: '深色',
      badgeTranslated: '译文', badgeOriginal: '原文', badgePending: '待译',
      generated: '生成', freshness: '新鲜度', liveItems: '实时条目', timelineItems: '永久时间链',
      justNow: '刚刚', minutesAgo: ' 分钟前', hoursAgo: ' 小时前', daysAgo: ' 天前',
      connecting: '正在连接 intel-feeds…', dataView: '数据视图', viewLatest: '实时情报流 (latest)', viewTimeline: '永久数据时间链 (timeline)',
      domains: '九大领域', all: '全部', domain_cyber: '网络安全', domain_military: '军事冲突', domain_ai: 'AI',
      domain_tech: '科技', domain_finance: '金融', domain_resources: '资源', domain_weather: '天气',
      domain_trade: '外贸', domain_supply: '供应链', region: '区域', region_all: '全球', region_mideast: '中东与红海',
      region_eastasia: '东亚与印太', region_europe: '欧洲与俄乌', region_namerica: '北美',
      region_latam_africa: '拉美与非洲', region_oceania: '大洋洲', signal: '信号级别', signal_high: '高优',
      signal_medium: '中', signal_normal: '常规', keyword: '关键词', searchPh: '标题 / 地点 / 资产',
      mapHint: '地图使用内联 SVG 矢量底图，不加载外部瓦片。', zoom: '区域缩放', highSignal: '高优信号',
      otherDomains: '其他领域', feed: '情报流', timelineNodes: '时间链节点',
      timelineHint: '常规条目显示 180 天到期日；时间链条目显示「永久保留」。',
      emptyFeed: '没有符合筛选的情报。', emptyTimeline: '暂无时间链节点。', showing: '显示', itemsUnit: '条',
      permanent: '永久保留', expires: '到期', retain180: '180天保留', openSource: '打开原文', noLink: '无链接',
      noSummary: '暂无摘要', location: '位置', unlocated: '未定位', retention: '保留策略', regularItem: '常规条目',
      expiresAfter: '后到期', aiAnalysis: 'AI 深度分析', impact: '影响', direction: '方向', crossDomain: '跨域',
      action: '行动', inferredHint: '当前源字段不完整，领域 / 坐标 / 金融链接由前端规则推断。',
      finChain: '金融市场传导链', jumpMap: '跳转地图热点', jumpAssets: '查看金融市场传导', domainList: '该领域列表',
      hotspot: '热点', close: '关闭', showOriginal: '原文', showTranslated: '译文',
      disclaimerTitle: '非投资建议。', disclaimerBody: '本页仅汇总公开情报与规则/模型推断的可能传导路径，不构成买卖、持仓或风险管理建议。市场有风险，决策请独立判断。',
      assetsHero: '事件 → 资产传导', assetsHint: '卡片按实时 intel-feeds 动态聚合关联事件。点击卡片可筛选下方矩阵。',
      resetGroup: '显示全部资产组', linkedEvents: '关联实时/时间链事件', noLinked: '暂无关联事件',
      transmissions: '条传导', emptyMatrix: '没有符合筛选的传导记录。', mapHotspot: '地图热点', assetDomain: '领域',
      event: '事件', linkedAssets: '关联资产', jumpBack: '回跳', allDomains: '全部领域',
      domainFeed: '领域情报', emptyDomain: '该领域暂无条目。', sourcesTitle: '多源信息来源',
      sourcesHint: '按领域分组。点击信源可筛选地图与情报流。', clearSource: '清除信源筛选',
      statusOk: '正常', statusErr: '异常', sourceCount: '条', latestItem: '最新', autoLang: '自动',
      originalMode: '原文', translatedMode: '译文', footer: '数据每 10 分钟自动刷新 · 优先 GitHub Raw · 非投资建议',
      asset_cyberfin: '网络安全与金融基础设施风险', asset_oil: '原油与能源', asset_gold: '黄金与避险',
      asset_fx: '外汇市场', asset_rates: '利率与债市', asset_equity: '全球主要股指',
      asset_aisemi: 'AI 与半导体', asset_freight: '海运运价', asset_minerals: '关键矿产',
      oppDisclaimer: '本页汇总公开融资信号与社区项目，仅供研究参考，不构成投资建议。',
      oppSection1: '本季 AI 创业机会洞察', oppSection1Hint: 'DeepSeek AI 交叉研判 · 投资巨头信号 × 社区验证',
      oppSection2: '投资巨头季度风向', oppSection2Hint: 'VC Giants & Funding Radar',
      oppSection3: '各大平台与社区新项目雷达', oppSection3Hint: 'GitHub / Show HN / Hugging Face / Product Hunt',
      oppLoading: '正在加载创业机会…', oppEmpty: '暂无数据。opportunities.json 尚未生成或当前筛选为空。',
      oppMissing: 'opportunities.json 尚未发布，页面保持空状态。',
      vcBacking: '投资巨头信号', communitySignal: '社区验证信号', targetMvp: '目标客户与切入 MVP', riskHint: '竞争与风险提示'
    },
    'zh-TW': {
      brand: '全球態勢感知', navMap: '視角一 · 全球態勢地圖', navAssets: '視角二 · 金融市場影響與傳導研判',
      navDomains: '九大領域', navOpps: 'AI 創業機會', navSources: '多源信源 / Sources', refresh: '立即重新整理', themeLight: '淺色', themeDark: '深色',
      badgeTranslated: '譯文', badgeOriginal: '原文',
      generated: '產生', freshness: '新鮮度', liveItems: '即時條目', timelineItems: '永久時間鏈',
      justNow: '剛剛', minutesAgo: ' 分鐘前', hoursAgo: ' 小時前', daysAgo: ' 天前',
      connecting: '正在連線 intel-feeds…', dataView: '資料視圖', viewLatest: '即時情報流 (latest)', viewTimeline: '永久資料時間鏈 (timeline)',
      domains: '九大領域', all: '全部', domain_cyber: '網路安全', domain_military: '軍事衝突', domain_ai: 'AI',
      domain_tech: '科技', domain_finance: '金融', domain_resources: '資源', domain_weather: '天氣',
      domain_trade: '外貿', domain_supply: '供應鏈', region: '區域', region_all: '全球', region_mideast: '中東與紅海',
      region_eastasia: '東亞與印太', region_europe: '歐洲與俄烏', region_namerica: '北美',
      region_latam_africa: '拉美與非洲', region_oceania: '大洋洲', signal: '信號級別', signal_high: '高優',
      signal_medium: '中', signal_normal: '常規', keyword: '關鍵詞', searchPh: '標題 / 地點 / 資產',
      mapHint: '地圖使用內聯 SVG 向量底圖，不載入外部圖磚。', zoom: '區域縮放', highSignal: '高優信號',
      otherDomains: '其他領域', feed: '情報流', timelineNodes: '時間鏈節點',
      timelineHint: '常規條目顯示 180 天到期日；時間鏈條目顯示「永久保留」。',
      emptyFeed: '沒有符合篩選的情報。', emptyTimeline: '暫無時間鏈節點。', showing: '顯示', itemsUnit: '條',
      permanent: '永久保留', expires: '到期', retain180: '180天保留', openSource: '打開原文', noLink: '無連結',
      noSummary: '暫無摘要', location: '位置', unlocated: '未定位', retention: '保留策略', regularItem: '常規條目',
      expiresAfter: '後到期', aiAnalysis: 'AI 深度分析', impact: '影響', direction: '方向', crossDomain: '跨域',
      action: '行動', inferredHint: '目前來源欄位不完整，領域 / 座標 / 金融連結由前端規則推斷。',
      finChain: '金融市場傳導鏈', jumpMap: '跳轉地圖熱點', jumpAssets: '查看金融市場傳導', domainList: '該領域列表',
      hotspot: '熱點', close: '關閉', showOriginal: '原文', showTranslated: '譯文',
      disclaimerTitle: '非投資建議。', disclaimerBody: '本頁僅彙總公開情報與規則/模型推斷的可能傳導路徑，不構成買賣、持倉或風險管理建議。',
      assetsHero: '事件 → 資產傳導', assetsHint: '卡片按即時資料聚合關聯事件。', resetGroup: '顯示全部資產組',
      linkedEvents: '關聯即時/時間鏈事件', noLinked: '暫無關聯事件', transmissions: '條傳導',
      emptyMatrix: '沒有符合篩選的傳導記錄。', mapHotspot: '地圖熱點', assetDomain: '領域', event: '事件',
      linkedAssets: '關聯資產', jumpBack: '回跳', allDomains: '全部領域', domainFeed: '領域情報',
      emptyDomain: '該領域暫無條目。', sourcesTitle: '多源資訊來源', sourcesHint: '按領域分組。點擊信源可篩選。',
      clearSource: '清除信源篩選', statusOk: '正常', statusErr: '異常', sourceCount: '條', latestItem: '最新',
      autoLang: '自動', originalMode: '原文', translatedMode: '譯文', footer: '資料每 10 分鐘自動刷新 · 非投資建議'
    },
    en: {
      brand: 'Global Situation Room', navMap: 'View 1 · Global Situation Map', navAssets: 'View 2 · Financial Market Impact',
      navDomains: 'Nine Domains', navOpps: 'AI Startup Opportunities', navSources: 'Sources', refresh: 'Refresh now', refreshing: 'Refreshing...', refreshed: 'Refreshed', refreshFailed: 'Refresh failed; keeping current data', themeLight: 'Light', themeDark: 'Dark',
      badgeTranslated: 'Translated', badgeOriginal: 'Original', badgePending: 'Pending',
      generated: 'Generated', freshness: 'Age', liveItems: 'Live items', timelineItems: 'Permanent timeline',
      justNow: 'just now', minutesAgo: ' min ago', hoursAgo: ' h ago', daysAgo: ' d ago',
      connecting: 'Connecting to intel-feeds…', dataView: 'Data view', viewLatest: 'Live feed (latest)', viewTimeline: 'Permanent timeline',
      domains: 'Nine domains', all: 'All', domain_cyber: 'Cyber', domain_military: 'Military', domain_ai: 'AI',
      domain_tech: 'Tech', domain_finance: 'Finance', domain_resources: 'Resources', domain_weather: 'Weather',
      domain_trade: 'Trade', domain_supply: 'Supply chain', region: 'Region', region_all: 'World',
      region_mideast: 'Middle East & Red Sea', region_eastasia: 'East Asia & Indo-Pacific',
      region_europe: 'Europe & Russia-Ukraine', region_namerica: 'North America',
      region_latam_africa: 'LatAm & Africa', region_oceania: 'Oceania', signal: 'Signal', signal_high: 'High',
      signal_medium: 'Medium', signal_normal: 'Normal', keyword: 'Keyword', searchPh: 'Title / place / asset',
      mapHint: 'Inline SVG vector map. No external tiles.', zoom: 'Region zoom', highSignal: 'High signal',
      otherDomains: 'Other domains', feed: 'Feed', timelineNodes: 'Timeline nodes',
      timelineHint: 'Regular items show a 180-day expiry; timeline items are marked permanent.',
      emptyFeed: 'No items match the current filters.', emptyTimeline: 'No timeline nodes yet.',
      showing: 'Showing', itemsUnit: 'items', permanent: 'Permanent', expires: 'Expires', retain180: '180-day retention',
      openSource: 'Open source', noLink: 'No link', noSummary: 'No summary', location: 'Location', unlocated: 'Unlocated',
      retention: 'Retention', regularItem: 'Regular item', expiresAfter: 'until expiry', aiAnalysis: 'AI analysis',
      impact: 'Impact', direction: 'Direction', crossDomain: 'Cross-domain', action: 'Action',
      inferredHint: 'Some fields were inferred on the client because the source payload was incomplete.',
      finChain: 'Financial transmission', jumpMap: 'Open map hotspot', jumpAssets: 'Open financial transmission',
      domainList: 'Domain list', hotspot: 'Hotspot', close: 'Close', showOriginal: 'Original', showTranslated: 'Translated',
      disclaimerTitle: 'Not investment advice.', disclaimerBody: 'This page only aggregates public intelligence and inferred transmission paths. It is not a buy, sell, or risk-management recommendation.',
      assetsHero: 'Event → asset transmission', assetsHint: 'Cards aggregate live linked events. Click a card to filter the matrix.',
      resetGroup: 'Show all asset groups', linkedEvents: 'Linked live/timeline events', noLinked: 'No linked events',
      transmissions: 'transmissions', emptyMatrix: 'No transmission rows match the filters.', mapHotspot: 'Map hotspot',
      assetDomain: 'Domain', event: 'Event', linkedAssets: 'Linked assets', jumpBack: 'Jump', allDomains: 'All domains',
      domainFeed: 'Domain feed', emptyDomain: 'No items in this domain.', sourcesTitle: 'Multi-source feeds',
      sourcesHint: 'Grouped by domain. Click a source to filter the map and feed.', clearSource: 'Clear source filter',
      statusOk: 'OK', statusErr: 'Error', sourceCount: 'items', latestItem: 'Latest', autoLang: 'auto',
      originalMode: 'Original', translatedMode: 'Translated', footer: 'Auto-refresh every 10 minutes · GitHub Raw first · Not investment advice',
      asset_cyberfin: 'Cyber and financial infrastructure risk', asset_oil: 'Crude oil and energy', asset_gold: 'Gold and safe havens',
      asset_fx: 'FX market', asset_rates: 'Rates and bonds', asset_equity: 'Major equity indices',
      asset_aisemi: 'AI and semiconductors', asset_freight: 'Shipping rates', asset_minerals: 'Critical minerals',
      oppDisclaimer: 'This page aggregates public funding signals and community launches for research only. It is not investment advice.',
      oppSection1: 'This quarter’s AI startup opportunities', oppSection1Hint: 'DeepSeek cross-check of VC bets and community projects',
      oppSection2: 'VC giants and funding radar', oppSection2Hint: 'Recent funding signals from major investors and deal trackers',
      oppSection3: 'Community and platform launch radar', oppSection3Hint: 'GitHub / Show HN / Hugging Face / Product Hunt',
      oppLoading: 'Loading startup opportunities…', oppEmpty: 'No data yet. opportunities.json is unpublished or the filter is empty.',
      oppMissing: 'opportunities.json is not published yet. This page stays empty until it appears.',
      vcBacking: 'VC backing', communitySignal: 'Community signal', targetMvp: 'Target users and MVP', riskHint: 'Competition and risk'
    }
  };
    I18N.ja = Object.assign({}, I18N.en, {
    location: '位置', retention: '保持方針', aiAnalysis: 'AI分析', impact: '影響', direction: '方向',
    crossDomain: '横断領域', action: '行動', finChain: '金融市場への波及', unlocated: '位置不明',
    brand: 'グローバル情勢', navMap: '視点1 · 世界情勢マップ', navAssets: '視点2 · 金融市場への影響',
    navDomains: '9分野', navOpps: 'AIスタートアップ機会', navSources: '情報源', refresh: '今すぐ更新', themeLight: 'ライト', themeDark: 'ダーク',
    generated: '生成', freshness: '経過', liveItems: '速報件数', timelineItems: '恒久タイムライン',
    justNow: 'たった今', minutesAgo: ' 分前', hoursAgo: ' 時間前', daysAgo: ' 日前',
    viewLatest: 'ライブフィード', viewTimeline: '恒久タイムライン', all: 'すべて',
    domain_cyber: 'サイバー', domain_military: '軍事', domain_finance: '金融', domain_resources: '資源',
    domain_weather: '気象', domain_trade: '貿易', domain_supply: '供給網', region: '地域', signal: '信号',
    keyword: 'キーワード', feed: 'フィード', disclaimerTitle: '投資助言ではありません。',
    showOriginal: '原文', showTranslated: '訳文', sourcesTitle: 'マルチソース', clearSource: '情報源フィルタ解除',
    autoLang: '自動', footer: '10分ごとに自動更新 · 投資助言ではありません'
  });
  I18N.ko = Object.assign({}, I18N.en, {
    brand: '글로벌 상황실', navMap: '보기 1 · 세계 상황 지도', navAssets: '보기 2 · 금융시장 영향',
    navDomains: '9대 분야', navOpps: 'AI 창업 기회', navSources: '정보원', refresh: '지금 새로고침', themeLight: '라이트', themeDark: '다크',
    generated: '생성', freshness: '경과', liveItems: '실시간 항목', timelineItems: '영구 타임라인',
    justNow: '방금', minutesAgo: '분 전', hoursAgo: '시간 전', daysAgo: '일 전',
    all: '전체', domain_cyber: '사이버', domain_military: '군사', domain_finance: '금융',
    disclaimerTitle: '투자 권유가 아닙니다.', showOriginal: '원문', showTranslated: '번역',
    sourcesTitle: '다중 정보원', clearSource: '정보원 필터 해제', autoLang: '자동',
    footer: '10분마다 자동 새로고침 · 투자 권유 아님'
  });
  I18N.es = Object.assign({}, I18N.en, {
    brand: 'Sala de situación global', navMap: 'Vista 1 · Mapa de situación', navAssets: 'Vista 2 · Impacto financiero',
    navDomains: 'Nueve ámbitos', navOpps: 'Oportunidades de startups de IA', navSources: 'Fuentes', refresh: 'Actualizar ahora', themeLight: 'Claro', themeDark: 'Oscuro',
    generated: 'Generado', freshness: 'Antigüedad', liveItems: 'Ítems en vivo', timelineItems: 'Línea permanente',
    justNow: 'ahora', minutesAgo: ' min', hoursAgo: ' h', daysAgo: ' d', all: 'Todo',
    domain_cyber: 'Ciber', domain_military: 'Militar', domain_finance: 'Finanzas',
    disclaimerTitle: 'No es consejo de inversión.', showOriginal: 'Original', showTranslated: 'Traducido',
    sourcesTitle: 'Fuentes múltiples', clearSource: 'Quitar filtro de fuente', autoLang: 'auto',
    footer: 'Actualización cada 10 minutos · No es consejo de inversión'
  });
  I18N.fr = Object.assign({}, I18N.en, {
    brand: 'Salle de situation mondiale', navMap: 'Vue 1 · Carte de situation', navAssets: 'Vue 2 · Impact financier',
    navDomains: 'Neuf domaines', navOpps: 'Opportunités startup IA', navSources: 'Sources', refresh: 'Actualiser', themeLight: 'Clair', themeDark: 'Sombre',
    generated: 'Généré', freshness: 'Âge', liveItems: 'Éléments live', timelineItems: 'Chronologie permanente',
    justNow: 'à l’instant', minutesAgo: ' min', hoursAgo: ' h', daysAgo: ' j', all: 'Tous',
    domain_cyber: 'Cyber', domain_military: 'Militaire', domain_finance: 'Finance',
    disclaimerTitle: 'Pas un conseil en investissement.', showOriginal: 'Original', showTranslated: 'Traduit',
    sourcesTitle: 'Sources multiples', clearSource: 'Effacer le filtre source', autoLang: 'auto',
    footer: 'Actualisation toutes les 10 minutes · Pas un conseil en investissement'
  });
    I18N.ar = Object.assign({}, I18N.en, {
    location: 'الموقع', retention: 'سياسة الاحتفاظ', aiAnalysis: 'تحليل الذكاء الاصطناعي',
    impact: 'الأثر', direction: 'الاتجاه', crossDomain: 'عبر المجالات', action: 'الإجراء',
    finChain: 'انتقال الأثر المالي', unlocated: 'غير محدد',
    disclaimerBody: 'تعرض هذه الصفحة معلومات عامة ومسارات انتقال مستنتجة فقط، وليست توصية بالشراء أو البيع.',
    brand: 'غرفة الوضع العالمي', navMap: 'المنظور 1 · خريطة الوضع', navAssets: 'المنظور 2 · أثر الأسواق',
    navDomains: 'المجالات التسعة', navOpps: 'فرص شركات الذكاء الاصطناعي', navSources: 'المصادر', refresh: 'تحديث الآن', themeLight: 'فاتح', themeDark: 'داكن',
    generated: 'أُنشئ', freshness: 'العمر', liveItems: 'العناصر الحية', timelineItems: 'الجدول الدائم',
    justNow: 'الآن', minutesAgo: ' د', hoursAgo: ' س', daysAgo: ' ي', all: 'الكل',
    domain_cyber: 'سيبراني', domain_military: 'عسكري', domain_finance: 'مالية',
    disclaimerTitle: 'ليست نصيحة استثمارية.', showOriginal: 'الأصل', showTranslated: 'المترجم',
    sourcesTitle: 'مصادر متعددة', clearSource: 'مسح تصفية المصدر', autoLang: 'تلقائي',
    footer: 'تحديث كل 10 دقائق · ليست نصيحة استثمارية'
  });

  var i18n = { lang: 'zh-CN', auto: true, showOriginal: false, country: '', tz: '' };

  function t(key) {
    var pack = I18N[i18n.lang] || I18N.en;
    return pack[key] || I18N.en[key] || I18N['zh-CN'][key] || key;
  }
  function domainName(id) { return t('domain_' + id) || id; }
  function signalName(id) { return t('signal_' + id) || id; }

  function detectInstantLang() {
    var tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    i18n.tz = tz;
    var langs = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'en'];
    var joined = langs.join(',').toLowerCase();
    if (/zh-tw|zh-hk|zh-mo|zh-hant/.test(joined) || /Taipei|Hong_Kong|Macau/.test(tz)) return 'zh-TW';
    if (/^zh/.test(joined) || /Shanghai|Chongqing|Urumqi|Harbin/.test(tz)) return 'zh-CN';
    if (/^ja/.test(joined) || tz === 'Asia/Tokyo') return 'ja';
    if (/^ko/.test(joined) || tz === 'Asia/Seoul') return 'ko';
    if (/^es/.test(joined)) return 'es';
    if (/^fr/.test(joined)) return 'fr';
    if (/^ar/.test(joined)) return 'ar';
    if (/^en/.test(joined)) return 'en';
    return 'en';
  }
  function langFromCountry(cc) {
    cc = String(cc || '').toUpperCase();
    if (cc === 'CN' || cc === 'SG') return 'zh-CN';
    if (cc === 'TW' || cc === 'HK' || cc === 'MO') return 'zh-TW';
    if (cc === 'JP') return 'ja';
    if (cc === 'KR') return 'ko';
    if (['ES', 'MX', 'AR', 'CO', 'CL', 'PE', 'UY'].indexOf(cc) >= 0) return 'es';
    if (['FR', 'BE', 'CH'].indexOf(cc) >= 0) return 'fr';
    if (['AE', 'SA', 'EG', 'QA', 'KW', 'BH', 'OM'].indexOf(cc) >= 0) return 'ar';
    return '';
  }

  function applyLang(lang, auto) {
    if (!I18N[lang]) lang = 'en';
    i18n.lang = lang;
    i18n.auto = !!auto;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    applyI18n();
    renderLangBadge();
    emit();
    scheduleTranslate();
  }
  function setLangManual(lang) {
    try {
      localStorage.setItem('intel_lang', lang);
      localStorage.setItem('intel_lang_manual', '1');
    } catch (e) {}
    applyLang(lang, false);
  }
  function setShowOriginal(on) {
    i18n.showOriginal = !!on;
    try { localStorage.setItem('intel_show_original', on ? '1' : '0'); } catch (e) {}
    var btn = document.getElementById('origBtn');
    if (btn) btn.textContent = on ? t('translatedMode') : t('originalMode');
    emit();
  }

  function applyI18n() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n]'), function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-placeholder]'), function (el) {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-title]'), function (el) {
      el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
    });
    var refresh = document.getElementById('refreshBtn');
    if (refresh && !refresh.disabled) refresh.textContent = t('refresh');
    var theme = document.getElementById('themeBtn');
    if (theme) syncThemeBtn(theme);
    var orig = document.getElementById('origBtn');
    if (orig) orig.textContent = i18n.showOriginal ? t('translatedMode') : t('originalMode');
    var badge = document.getElementById('trBadge');
    if (badge) badge.textContent = i18n.showOriginal ? t('badgeOriginal') : t('badgeTranslated');
  }

  function renderLangBadge() {
    var host = document.getElementById('langSwitch');
    if (!host) return;
    var label = (LANGS.filter(function (x) { return x.id === i18n.lang; })[0] || {}).label || i18n.lang;
    host.innerHTML = '<span class="lang-badge">🌐 ' + esc(label) + (i18n.auto ? ' (' + t('autoLang') + ')' : '') +
      (i18n.country ? ' · ' + esc(i18n.country) : '') + '</span>' +
      '<select id="langSelect" aria-label="language">' + LANGS.map(function (x) {
        return '<option value="' + x.id + '"' + (x.id === i18n.lang ? ' selected' : '') + '>' + x.label + '</option>';
      }).join('') + '</select>';
    var sel = document.getElementById('langSelect');
    if (sel) sel.addEventListener('change', function () { setLangManual(sel.value); });
  }

  function geoLookup() {
    function fromIpwho() {
      return fetchJson('https://ipwho.is/', 2500).then(function (j) {
        return j && (j.country_code || j.country);
      });
    }
    function fromIpapi() {
      return fetchJson('https://ipapi.co/json/', 2500).then(function (j) {
        return j && j.country_code;
      });
    }
    return fromIpwho().catch(fromIpapi).catch(function () { return ''; });
  }

  function bootI18n() {
    var manual = false, saved = '';
    try {
      manual = localStorage.getItem('intel_lang_manual') === '1';
      saved = localStorage.getItem('intel_lang') || '';
      i18n.showOriginal = localStorage.getItem('intel_show_original') === '1';
    } catch (e) {}
    if (manual && saved) applyLang(saved, false);
    else applyLang(detectInstantLang(), true);
    if (!manual) {
      geoLookup().then(function (cc) {
        if (!cc) return;
        i18n.country = String(cc).toUpperCase();
        var mapped = langFromCountry(i18n.country);
        if (mapped) applyLang(mapped, true);
        else renderLangBadge();
      });
    }
  }

  function cacheKey(id, lang, field) { return 'intel_tr_' + id + '_' + lang + '_' + field; }
  function readCache(id, lang, field) {
    try { return localStorage.getItem(cacheKey(id, lang, field)); } catch (e) { return null; }
  }
  function writeCache(id, lang, field, val) {
    try { localStorage.setItem(cacheKey(id, lang, field), val); } catch (e) {}
  }

  function looksChinese(s) {
    return /[\u4e00-\u9fff]/.test(String(s || ''));
  }
  function usableZh(s) {
    var cleaned = String(s || '').replace(/^\[[^\]]+\]\s*/, '').trim();
    return looksChinese(cleaned) ? cleaned : '';
  }
  function displayTitle(it) {
    if (!it) return '';
    if (i18n.showOriginal) return it.title || it.title_zh || '';
    if (i18n.lang === 'zh-CN' && it.title_zh) return it.title_zh;
    var cached = readCache(it.id, i18n.lang, 'title');
    if (cached) return cached;
    if (i18n.lang === 'en') return it.title || it.title_zh || '';
    if (i18n.lang === 'zh-CN') return it.title_zh || it.title || '';
    return it.title_zh || it.title || '';
  }
  function displaySummary(it) {
    if (!it) return '';
    if (i18n.showOriginal) return it.summary || it.summary_zh || '';
    if (i18n.lang === 'zh-CN' && it.summary_zh) return it.summary_zh;
    var cached = readCache(it.id, i18n.lang, 'summary');
    if (cached) return cached;
    if (i18n.lang === 'en') return it.summary || it.summary_zh || '';
    if (i18n.lang === 'zh-CN') return it.summary_zh || it.summary || '';
    return it.summary_zh || it.summary || '';
  }
  function translationBadge(it) {
    if (i18n.showOriginal) return '<span class="badge exp">' + t('badgeOriginal') + '</span>';
    var translated = false;
    if (i18n.lang === 'zh-CN') translated = !!(it && (usableZh(it.title_zh) || looksChinese(readCache(it.id, 'zh-CN', 'title'))));
    else if (i18n.lang !== 'en') translated = !!(it && readCache(it.id, i18n.lang, 'title'));
    else translated = true;
    var label = translated ? t('badgeTranslated') : t('badgePending');
    return '<span class="badge ' + (translated ? 'perm' : 'exp') + '">' + label + '</span>';
  }
  function displayImpact(it) {
    if (!it) return '';
    if (i18n.showOriginal) return it.financial_impact || '';
    var cached = readCache(it.id, i18n.lang, 'impact');
    return cached || it.financial_impact || '';
  }
  function displayAI(it) {
    var ai = (it && it.ai_analysis) || {};
    if (i18n.showOriginal || i18n.lang === 'zh-CN') return ai;
    return {
      impact: readCache(it.id, i18n.lang, 'ai_impact') || ai.impact || '',
      direction: ai.direction || '',
      cross_domain: ai.cross_domain || '',
      action: readCache(it.id, i18n.lang, 'ai_action') || ai.action || ''
    };
  }

  var trQueue = [], trActive = 0, trStopped = false;
  try { trStopped = sessionStorage.getItem('intel_tr_stopped') === '1'; } catch (e) {}
  function stopTranslators() {
    trStopped = true;
    trQueue = [];
    try { sessionStorage.setItem('intel_tr_stopped', '1'); } catch (e) {}
  }
  function googleTranslate(text, lang) {
    var tl = lang === 'zh-CN' ? 'zh-CN' : (lang === 'zh-TW' ? 'zh-TW' : lang);
    var url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=' +
      encodeURIComponent(tl) + '&dt=t&q=' + encodeURIComponent(String(text).slice(0, 450));
    return fetchJson(url, 2000).then(function (j) {
      if (!j || !j[0]) throw new Error('empty google');
      var out = j[0].map(function (row) { return row && row[0] ? row[0] : ''; }).join('');
      if (!out) throw new Error('empty google');
      return out;
    });
  }
  function myMemoryTranslate(text, lang) {
    var target = lang === 'zh-CN' ? 'zh-CN' : (lang === 'zh-TW' ? 'zh-TW' : lang);
    var source = looksChinese(text) ? 'zh-CN' : 'en';
    if (source === target) return Promise.resolve(text);
    var url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(String(text).slice(0, 450)) +
      '&langpair=' + encodeURIComponent(source + '|' + target);
    return fetchJson(url, 4000).then(function (j) {
      var out = j && j.responseData && j.responseData.translatedText;
      if (!out || /MYMEMORY WARNING/i.test(out)) throw new Error('mymemory empty');
      return out;
    });
  }
  function translateText(text, lang) {
    if (!text) return Promise.resolve('');
    if (trStopped) return Promise.resolve(text);
    var first = (lang === 'zh-CN') ? myMemoryTranslate(text, lang) : googleTranslate(text, lang);
    var second = (lang === 'zh-CN') ? function () { return googleTranslate(text, lang); } : function () { return myMemoryTranslate(text, lang); };
    return first.catch(function () { return second(); }).catch(function () {
      stopTranslators();
      return text;
    });
  }
  function pumpTranslate() {
    while (trActive < 1 && trQueue.length && !trStopped) {
      (function (job) {
        trActive++;
        translateText(job.text, job.lang).then(function (out) {
          var ok = out && out !== job.text;
          if (ok && job.lang === 'zh-CN') ok = looksChinese(out);
          if (ok) writeCache(job.id, job.lang, job.field, out);
        }).then(function () {
          trActive--;
          if (!trQueue.length && trActive === 0) emit();
          else pumpTranslate();
        });
      })(trQueue.shift());
    }
  }
  function enqueueTranslate(it, field, text) {
    if (!it || !text || i18n.showOriginal || trStopped) return;
    if (i18n.lang === 'zh-CN') {
      if (field === 'title' && usableZh(it.title_zh)) return;
      if (field === 'summary' && usableZh(it.summary_zh)) return;
      if (field === 'ai_impact' || field === 'ai_action' || field === 'impact') {
        if (looksChinese(text)) return;
      }
    }
    if (i18n.lang === 'en' && field !== 'ai_impact' && field !== 'ai_action' && field !== 'impact') return;
    if (readCache(it.id, i18n.lang, field)) return;
    trQueue.push({ id: it.id, lang: i18n.lang, field: field, text: text });
  }
  function ensureItemTranslation(it) {
    if (!it) return;
    enqueueTranslate(it, 'title', it.title || it.title_zh);
    enqueueTranslate(it, 'summary', it.summary || it.summary_zh);
    enqueueTranslate(it, 'impact', it.financial_impact);
    if (it.ai_analysis) {
      enqueueTranslate(it, 'ai_impact', it.ai_analysis.impact);
      enqueueTranslate(it, 'ai_action', it.ai_analysis.action);
    }
    pumpTranslate();
  }
  var translateScheduled = false;
  function scheduleTranslate() {
    if (trStopped || translateScheduled) return;
    translateScheduled = true;
    var items = ((state.latest && state.latest.items) || []).slice(0, 40);
    items.forEach(ensureItemTranslation);
    setTimeout(function () { translateScheduled = false; }, 1500);
  }

  function writeOpportunitiesCache(data) {
    var cached = readLiveCache('intel_swr_opps');
    if (cached && !canAccept(data, cached, cached)) return cached;
    try { localStorage.setItem('intel_swr_opps', JSON.stringify(data || {})); } catch (e) {}
    return data;
  }

  function applyOpportunitiesSource(res) {
    if (!res || !res.data) return null;
    var cached = readLiveCache('intel_swr_opps');
    if (!canAccept(res.data, state.opportunities, cached)) {
      var keep = state.opportunities || cached;
      if (!keep) return null;
      var kept = { ok: true, source: state.opportunitiesSource || '本地缓存', data: keep, stale: true };
      state.opportunities = keep;
      state.opportunitiesSource = kept.source;
      state.opportunitiesResult = kept;
      emit();
      return kept;
    }
    var stored = writeOpportunitiesCache(res.data || {});
    var applied = { ok: true, source: res.source, data: stored || res.data || {} };
    state.opportunities = applied.data;
    state.opportunitiesSource = applied.source;
    state.opportunitiesResult = applied;
    emit();
    return applied;
  }

  var opportunitiesLoadSeq = 0;
  function loadOpportunities(opts) {
    opts = opts || {};
    var seq = ++opportunitiesLoadSeq;
    if (opts.force) {
      forceNonce = Date.now();
      cachedSha = '';
    }
    var cached = readLiveCache('intel_swr_opps');
    if (cached && !state.opportunities) {
      state.opportunities = cached;
      state.opportunitiesSource = '本地缓存';
      state.opportunitiesResult = { ok: true, source: '本地缓存', data: cached, stale: true };
    }
    return loadOne('opportunities.json', function (res) {
      if (seq !== opportunitiesLoadSeq) return;
      applyOpportunitiesSource(res);
    }).then(function (res) {
      if (seq !== opportunitiesLoadSeq) return state.opportunitiesResult;
      forceNonce = 0;
      return applyOpportunitiesSource(res) || state.opportunitiesResult || { ok: false, source: '', data: null };
    }).catch(function () {
      forceNonce = 0;
      var fallback = readLiveCache('intel_swr_opps');
      if (fallback) {
        var cachedRes = { ok: true, source: '本地缓存', data: fallback, stale: true };
        state.opportunities = fallback;
        state.opportunitiesSource = '本地缓存';
        state.opportunitiesResult = cachedRes;
        emit();
        return cachedRes;
      }
      return { ok: false, source: '', data: null };
    });
  }

  function readOpportunitiesCache() {
    return readLiveCache('intel_swr_opps');
  }

  function originOf(url) {
    try { return new URL(url).origin; } catch (e) { return ''; }
  }
  function buildSources(latest) {
    latest = latest || { items: [], errors: [], sources_meta: null };
    var map = {};
    function touch(key, name) {
      if (!map[key]) map[key] = { id: key, name: name || key, domain: 'trade', count: 0, latest: '', url: '', status: 'ok', error: '' };
      return map[key];
    }
    var meta = latest.sources_meta;
    if (meta && typeof meta === 'object') {
      var list = Array.isArray(meta) ? meta : Object.keys(meta).map(function (k) {
        var row = meta[k] || {};
        row.id = row.id || k;
        return row;
      });
      list.forEach(function (row) {
        var s = touch(row.id || row.source || row.name, row.name || row.source_name || row.id);
        s.domain = row.domain || s.domain;
        s.metaCount = row.count || row.items || 0;
        s.latest = row.latest || row.latest_at || s.latest;
        s.url = row.url || row.homepage || s.url;
        s.status = row.status === 'error' || row.ok === false ? 'error' : 'ok';
        s.error = row.error || '';
      });
    }
    Object.keys(map).forEach(function (k) { map[k].count = 0; });
    (latest.items || []).forEach(function (it) {
      var s = touch(it.source || it.source_name, it.source_name || it.source);
      s.count += 1;
      if (it.published_at && (!s.latest || String(it.published_at) > String(s.latest))) s.latest = it.published_at;
      if (!s.url) s.url = originOf(it.url);
      s._domains = s._domains || {};
      s._domains[it.domain] = (s._domains[it.domain] || 0) + 1;
    });
    (latest.errors || []).forEach(function (err) {
      var name = String(err).split(':')[0].trim();
      var found = null;
      Object.keys(map).forEach(function (k) {
        if (map[k].name === name || k === name) found = map[k];
      });
      var s = found || touch(name, name);
      s.status = 'error';
      s.error = String(err);
    });
    return Object.keys(map).map(function (k) {
      var s = map[k];
      if (s._domains) {
        var best = s.domain, n = 0;
        Object.keys(s._domains).forEach(function (d) {
          if (s._domains[d] > n) { n = s._domains[d]; best = d; }
        });
        s.domain = best;
      }
      if (!s.latest && s.count) s.latest = latest.generated_at || '';
      return s;
    }).sort(function (a, b) { return b.count - a.count; });
  }

  function openSourcesPanel() {
    var host = document.getElementById('sourcesPanel');
    if (!host) {
      host = document.createElement('div');
      host.id = 'sourcesPanel';
      host.className = 'modal';
      document.body.appendChild(host);
      host.addEventListener('click', function (e) {
        if (e.target === host || e.target.classList.contains('modal-x')) host.classList.add('hidden');
        var row = e.target.closest('[data-source-id]');
        if (row) {
          state.sourceFilter = row.getAttribute('data-source-id');
          host.classList.add('hidden');
          emit();
        }
      });
    }
    var groups = {};
    (state.sources || []).forEach(function (s) {
      var d = s.domain || 'trade';
      if (!groups[d]) groups[d] = [];
      groups[d].push(s);
    });
    var html = '<div class="modal-card sources-card"><button class="modal-x" type="button">×</button>' +
      '<h2>' + t('sourcesTitle') + '</h2><p class="hint">' + t('sourcesHint') + '</p>';
    DOMAINS.forEach(function (d) {
      var rows = groups[d.id] || [];
      if (!rows.length) return;
      html += '<h3>' + esc(domainName(d.id)) + ' · ' + rows.length + '</h3><div class="source-list">';
      rows.forEach(function (s) {
        html += '<div class="source-row" data-source-id="' + esc(s.id) + '">' +
          '<div><b>' + esc(s.name) + '</b> <span class="tag">' + esc(domainName(s.domain)) + '</span> ' +
          '<span class="badge ' + (s.status === 'error' ? 'exp' : 'perm') + '">' +
          (s.status === 'error' ? t('statusErr') : t('statusOk')) + '</span></div>' +
          '<div class="hint">' + s.count + ' ' + t('sourceCount') + ' · ' + t('latestItem') + ' ' +
          esc(s.latest ? ago(s.latest) : '—') +
          (s.url ? ' · <a href="' + esc(s.url) + '" target="_blank" rel="noopener" onclick="event.stopPropagation()">' + esc(s.url) + '</a>' : '') +
          (s.error ? '<div class="hint">' + esc(s.error) + '</div>' : '') +
          '</div></div>';
      });
      html += '</div>';
    });
    html += '</div>';
    host.innerHTML = html;
    host.classList.remove('hidden');
  }

  var refreshHandler = null;
  function setRefreshHandler(fn) { refreshHandler = fn; }

  function showToast(msg, bad) {
    var el = document.getElementById('refreshToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'refreshToast';
      el.className = 'refresh-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.toggle('bad', !!bad);
    el.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () { el.classList.remove('show'); }, 3000);
  }

  function refreshFeedbackTime() {
    var stamp = '';
    if (document.body && document.body.getAttribute('data-page') === 'opportunities') {
      var oppStamp = (document.getElementById('freshStamp') || {}).textContent || '';
      return oppStamp ? (t('refreshed') + ' · ' + oppStamp) : t('refreshed');
    }
    var generated = state.latest && state.latest.generated_at;
    if (!generated) return stamp;
    var d = parseT(generated);
    var hhmm = d ? d.toLocaleTimeString(i18n.lang || undefined, { hour: '2-digit', minute: '2-digit', hour12: false }) : '';
    return t('refreshed') + ' · ' + t('generated') + ' ' + hhmm + ' (' + ago(generated) + ')';
  }

  function runManualRefresh() {
    var btn = document.getElementById('refreshBtn');
    if (btn && btn.disabled) return;
    if (btn) {
      btn.disabled = true;
      btn.textContent = t('refreshing');
    }
    state.status.mode = 'refreshing';
    emit();
    var job = refreshHandler ? refreshHandler() : loadAll({ force: true });
    Promise.resolve(job).then(function (res) {
      var failed = !res || res.ok === false || res.refreshOk === false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = t('refresh');
      }
      showToast(failed ? t('refreshFailed') : refreshFeedbackTime(), failed);
    }).catch(function () {
      if (btn) {
        btn.disabled = false;
        btn.textContent = t('refresh');
      }
      showToast(t('refreshFailed'), true);
    });
  }

  function bootChrome() {
    var orig = document.getElementById('origBtn');
    if (orig && !orig._bound) {
      orig._bound = true;
      orig.addEventListener('click', function () { setShowOriginal(!i18n.showOriginal); });
    }
    var refresh = document.getElementById('refreshBtn');
    if (refresh && !refresh._forceBound) {
      refresh._forceBound = true;
      refresh.addEventListener('click', runManualRefresh);
    }
    applyI18n();
    renderLangBadge();
  }

  bootI18n();
})(window);
