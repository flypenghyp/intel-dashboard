/* intel-core.js — live intel-feeds loader, schema normalize, inference */
(function (global) {
  'use strict';

  var CDN = 'https://cdn.jsdelivr.net/gh/flypenghyp/intel-feeds@main/data/';
  var RAW = 'https://raw.githubusercontent.com/flypenghyp/intel-feeds/main/data/';
  var REFRESH_MS = 10 * 60 * 1000;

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
    if (m < 1) return '刚刚';
    if (m < 60) return m + ' 分钟前';
    if (m < 1440) return Math.floor(m / 60) + ' 小时前';
    return Math.floor(m / 1440) + ' 天前';
  }
  function fmtTime(s) {
    var d = parseT(s); if (!d) return s || '—';
    return d.toISOString().replace('T', ' ').replace('.000Z', 'Z').replace('Z', ' UTC');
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
        cross_domain: src.cross_domain || '',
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
      title_zh: String(it.title_zh || '').replace(/^\[[^\]]+\]\s*/, ''),
      url: it.url || '',
      summary: it.summary || '',
      summary_zh: it.summary_zh || '',
      published_at: published,
      domain: domain,
      category_hint: it.category_hint || '',
      score_hint: +(it.score_hint || it.score || 0),
      signal_level: signal,
      retention: retention,
      expires_at: expires,
      region: geo.region,
      place: geo.place,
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
      items: items
    };
  }

  function bust(url) {
    var bucket = Math.floor(Date.now() / REFRESH_MS);
    return url + (url.indexOf('?') >= 0 ? '&' : '?') + 'v=' + bucket;
  }

  function fetchJson(url, timeoutMs) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeoutMs || 12000);
    return fetch(bust(url), { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .finally(function () { clearTimeout(timer); });
  }

  function loadOne(file) {
    return fetchJson(CDN + file).then(function (j) {
      return { data: j, source: 'jsDelivr' };
    }).catch(function () {
      return fetchJson(RAW + file).then(function (j) {
        return { data: j, source: 'GitHub Raw' };
      });
    });
  }

  function snapshotBundle() {
    var snap = global.__INTEL_SNAPSHOT__ || {};
    if (snap.latest || snap.timeline) return snap;
    if (snap.items) return { latest: snap, timeline: { items: [] } };
    return { latest: { items: [] }, timeline: { items: [] } };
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
    status: { latest: '加载中', timeline: '加载中', mode: '' },
    listeners: [],
    timer: null
  };

  function emit() {
    state.listeners.forEach(function (fn) {
      try { fn(state); } catch (e) { console.error(e); }
    });
  }

  function loadAll() {
    state.status.mode = 'refreshing';
    var latestP = loadOne('latest.json').catch(function () { return null; });
    var timelineP = loadOne('timeline.json').catch(function () { return null; });
    return Promise.all([latestP, timelineP]).then(function (pair) {
      var snap = snapshotBundle();
      var latestSrc = pair[0];
      var timelineSrc = pair[1];
      if (latestSrc && latestSrc.data) {
        state.latest = normalizePayload(latestSrc.data, false);
        state.status.latest = latestSrc.source;
      } else {
        state.latest = normalizePayload(snap.latest || snap, false);
        state.status.latest = '本地快照';
      }
      if (timelineSrc && timelineSrc.data && ((timelineSrc.data.items && timelineSrc.data.items.length) || Array.isArray(timelineSrc.data))) {
        state.timeline = normalizePayload(timelineSrc.data, true);
        state.status.timeline = timelineSrc.source;
      } else if (snap.timeline && snap.timeline.items && snap.timeline.items.length) {
        state.timeline = normalizePayload(snap.timeline, true);
        state.status.timeline = '本地快照';
      } else {
        state.timeline = deriveTimeline(state.latest);
        state.status.timeline = 'timeline.json 未发布 · 高优条目暂代';
      }
      enrichLatestFromTimeline();
      state.status.mode = 'ready';
      emit();
      return state;
    }).catch(function (err) {
      var snap = snapshotBundle();
      state.latest = normalizePayload(snap.latest || snap, false);
      state.timeline = (snap.timeline && snap.timeline.items && snap.timeline.items.length)
        ? normalizePayload(snap.timeline, true)
        : deriveTimeline(state.latest);
      state.status.latest = '本地快照';
      state.status.timeline = '本地快照';
      enrichLatestFromTimeline();
      state.status.mode = 'offline';
      state.status.error = String(err && err.message || err);
      emit();
      return state;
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
      if (src.title_zh) it.title_zh = src.title_zh;
      if (src.summary_zh) it.summary_zh = src.summary_zh;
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
      '<span>生成 <b>' + esc(fmtTime(latest.generated_at) || '—') + '</b></span>' +
      '<span>实时条目 <b>' + (latest.items || []).length + '</b></span>' +
      '<span>永久时间链 <b>' + (timeline.items || []).length + '</b></span>' +
      '<span>latest：<b>' + esc(state.status.latest) + '</b></span>' +
      '<span>timeline：<b>' + esc(state.status.timeline) + '</b></span>';
  }

  function modalHTML(it, opts) {
    opts = opts || {};
    var title = it.title_zh || it.title;
    var sum = it.summary_zh || it.summary;
    var ai = it.ai_analysis || {};
    var src = it.url && /^https?:/.test(it.url)
      ? '<a href="' + esc(it.url) + '" target="_blank" rel="noopener">打开原文</a>' : '无链接';
    var ret = it.retention === 'permanent'
      ? '<span class="badge perm">永久保留</span>'
      : '<span class="badge exp">180天保留 · 到期 ' + esc(it.expires_at || '—') + '</span>';
    var jump = opts.jump === 'map'
      ? '<a class="btn primary" href="index.html?event=' + encodeURIComponent(it.id) + '">跳转地图热点 #' + it.hotspot + '</a>'
      : '<a class="btn primary" href="assets.html?event=' + encodeURIComponent(it.id) + '">查看金融市场传导</a>';
    return '' +
      '<div class="modal-card" role="dialog" aria-modal="true">' +
        '<button class="modal-x" type="button" aria-label="关闭">×</button>' +
        '<div class="modal-kicker">热点 #' + it.hotspot + ' · ' + esc((DOMAIN_MAP[it.domain] || {}).zh || it.domain) +
          ' · ' + esc(it.signal_level) + ' ' + ret + '</div>' +
        '<h2>' + esc(title) + '</h2>' +
        (it.title_zh && it.title && it.title_zh !== it.title ? '<div class="orig">' + esc(it.title) + '</div>' : '') +
        '<div class="modal-meta">' + esc(it.source_name) + ' · ' + esc(fmtTime(it.published_at)) +
          ' · ' + esc(ago(it.published_at)) + ' · ' + src + '</div>' +
        '<p class="modal-sum">' + esc(sum || '暂无摘要') + '</p>' +
        '<div class="modal-grid">' +
          '<div><h3>位置</h3><p>' + esc(it.place || '未定位') +
            (it.lat != null ? '（' + Number(it.lat).toFixed(2) + ', ' + Number(it.lng).toFixed(2) + '）' : '') +
            '</p></div>' +
          '<div><h3>保留策略</h3><p>' + (it.retention === 'permanent' ? '永久保留' : ('常规条目，' + esc(it.expires_at || '') + ' 后到期')) + '</p></div>' +
        '</div>' +
        '<div class="ai-box"><h3>AI 深度分析</h3>' +
          '<p><b>影响</b>：' + esc(ai.impact || '—') + '</p>' +
          '<p><b>方向</b>：' + esc(ai.direction || '—') + '</p>' +
          '<p><b>跨域</b>：' + esc(ai.cross_domain || '—') + '</p>' +
          '<p><b>行动</b>：' + esc(ai.action || '—') + '</p>' +
          (it.inferred ? '<p class="hint">当前源字段不完整，领域 / 坐标 / 金融链接由前端规则推断。</p>' : '') +
        '</div>' +
        '<div class="fin-box"><h3>金融市场传导链</h3>' +
          '<p>' + esc(it.financial_impact || '—') + '</p>' +
          '<div class="asset-pills">' + (it.financial_assets || []).map(function (a) {
            return '<span>' + esc(a) + '</span>';
          }).join('') + '</div>' +
        '</div>' +
        '<div class="modal-actions">' + jump +
          '<a class="btn" href="domains.html?domain=' + encodeURIComponent(it.domain) + '">该领域列表</a>' +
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
      },
      close: close
    };
  }

  function syncThemeBtn(btn) {
    if (!btn) return;
    var light = document.documentElement.getAttribute('data-theme') === 'light';
    btn.textContent = light ? '深色' : '浅色';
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
      ['index.html', '视角一 · 全球态势地图'],
      ['assets.html', '视角二 · 金融市场影响与传导研判'],
      ['domains.html', '九大领域']
    ];
    nav.innerHTML = links.map(function (x) {
      return '<a class="nav-link' + (active === x[0] ? ' on' : '') + '" href="' + x[0] + '">' + x[1] + '</a>';
    }).join('');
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
    onUpdate: function (fn) { state.listeners.push(fn); }
  };
})(window);
