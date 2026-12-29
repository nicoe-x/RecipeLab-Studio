/* Core Module 1:
 * - RecipeLab Format 1/2/3 YAML & Share Link v1/v2 (100% byte-compatible with RecipeLab 1.17.1)
 * - Sony .ARW / TIFF / JPEG EXIF & Embedded Full-Res Preview Extractor
 * - 33x33x33 .CUBE 3D LUT Generator
 */
(function (root) {
  'use strict';

  var STYLES = [
    { key: 'standard',   label: '标准 Standard',   cn: '标准' },
    { key: 'vivid',      label: '生动 Vivid',      cn: '生动' },
    { key: 'neutral',    label: '中性 Neutral',    cn: '中性' },
    { key: 'portrait',   label: '人像 Portrait',   cn: '人像' },
    { key: 'landscape',  label: '风光 Landscape',  cn: '风光' },
    { key: 'mono',       label: '黑白 B&W',        cn: '黑白' },
    { key: 'clear',      label: '清澈 Clear',      cn: '清澈' },
    { key: 'deep',       label: '深色 Deep',       cn: '深色' },
    { key: 'light',      label: '淡色 Light',      cn: '淡色' },
    { key: 'sunset',     label: '日落 Sunset',     cn: '日落' },
    { key: 'night',      label: '夜景 Night',      cn: '夜景' },
    { key: 'red-leaves', label: '红叶 Autumn',     cn: '红叶' },
    { key: 'sepia',      label: '褐色 Sepia',      cn: '褐色' }
  ];

  var EFFECTS = [
    { key: 'off',           label: '关闭',          subs: null },
    { key: 'toy-camera',    label: '玩具相机',      subs: [['normal', '标准'], ['cool', '冷'], ['warm', '暖'], ['green', '绿'], ['magenta', '洋红']] },
    { key: 'pop-color',     label: '流行色',        subs: null },
    { key: 'posterization', label: '色调分离',      subs: [['posterization-color', '彩色'], ['posterization-bw', '黑白']] },
    { key: 'retro-photo',   label: '复古照片',      subs: null },
    { key: 'soft-high-key', label: '柔光亮调',      subs: [['blue', '蓝'], ['pink', '粉'], ['green', '绿']] },
    { key: 'part-color',    label: '局部彩色',      subs: [['red', '红'], ['green', '绿'], ['blue', '蓝'], ['yellow', '黄']] },
    { key: 'rough-mono',    label: '强反差单色',    subs: null },
    { key: 'soft-focus',    label: '柔焦',          subs: null },
    { key: 'hdr-art',       label: 'HDR 绘画',      subs: null },
    { key: 'richtone-mono', label: '丰富色调黑白',  subs: null },
    { key: 'miniature',     label: '微缩景观',      subs: null },
    { key: 'illust',        label: '插图',          subs: null },
    { key: 'watercolor',    label: '水彩画',        subs: null }
  ];

  // IspProfiles exact arrays from RecipeLab.apk v1.17.1
  var CURVES = [
    { key: 'off',        label: '关闭 (仅创意风格)' },
    { key: 's-log2',     label: 'S-Log2' },
    { key: 's-log3',     label: 'S-Log3' },
    { key: 'itu709',     label: 'ITU709' },
    { key: 'hlg',        label: 'HLG' },
    { key: 'movie',      label: 'Movie' },
    { key: 'still',      label: 'Still' },
    { key: 'cine1',      label: 'Cine1' },
    { key: 'cine2',      label: 'Cine2' },
    { key: 'cine3',      label: 'Cine3' },
    { key: 'cine4',      label: 'Cine4' },
    { key: 'itu709-800', label: 'ITU709 (800%)' }
  ];

  var GAMUTS = [
    { key: 'camera',        label: 'ITU709 Matrix (相机标准)' },
    { key: 's-gamut3',      label: 'S-Gamut3' },
    { key: 's-gamut3-cine', label: 'S-Gamut3.Cine' },
    { key: 'bt2020',        label: 'BT.2020' }
  ];

  var BG_RANGES = [
    { key: 'narrow', label: '窄 Narrow' },
    { key: 'middle', label: '中 Middle' },
    { key: 'wide',   label: '宽 Wide' }
  ];

  var KELVINS = [];
  for (var k = 2500; k <= 9900; k += 100) KELVINS.push(k);

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function evLabel(ev) {
    if (ev === 0) return '0';
    var a = Math.abs(ev);
    var frac = a % 3 === 0 ? '.0' : a % 3 === 1 ? '.3' : '.7';
    return (ev > 0 ? '+' : '-') + Math.floor(a / 3) + frac;
  }

  function findIdx(arr, key) {
    for (var i = 0; i < arr.length; i++) if (arr[i].key === key) return i;
    return -1;
  }
  function styleIndex(key) { return findIdx(STYLES, key); }
  function effectIndex(key) {
    if (typeof key === 'number') return (key >= 0 && key < EFFECTS.length) ? key : 0;
    return findIdx(EFFECTS, key);
  }
  function effectByKey(key) { var i = effectIndex(key); return i < 0 ? null : EFFECTS[i]; }
  function curveIndex(key) { return findIdx(CURVES, key); }
  function gamutIndex(key) { return findIdx(GAMUTS, key); }
  function rangeIndex(key) { return findIdx(BG_RANGES, key); }

  var NAME_OK = /^[A-Za-z0-9 \-.'()&+]{1,24}$/;
  function hasNonCameraChars(s) {
    if (!s) return false;
    return !/^[A-Za-z0-9 \-.'()&+]+$/.test(s);
  }
  function studioTitleProblem(title) {
    if (!title || !title.trim()) return '名字不能为空';
    if (title.trim().length > 32) return '名字最多 32 个字符';
    return null;
  }

  var CN_PHOTO_DICT = [
    ['王家卫', 'WKW'], ['新海诚', 'Shinkai'], ['滨田英明', 'Hamada'], ['森山大道', 'Moriyama'],
    ['小红书', 'XHS'], ['冷白皮', 'ColdSkin'], ['镰仓', 'Kamakura'], ['京都', 'Kyoto'],
    ['东京', 'Tokyo'], ['香港', 'HK'], ['重庆', 'Chungking'], ['古巴', 'Cuban'],
    ['富士', 'Fuji'], ['柯达', 'Kodak'], ['索尼', 'Sony'], ['理光', 'Ricoh'], ['徕卡', 'Leica'],
    ['佳能', 'Canon'], ['哈苏', 'Hassel'], ['禄来', 'Rollei'], ['奥林巴斯', 'Olympus'],
    ['伊尔福', 'Ilford'], ['爱克发', 'Agfa'], ['宝丽来', 'Polaroid'], ['拍立得', 'Instant'],
    ['经典负片', 'ClassicNeg'], ['经典正片', 'Chrome'], ['负片', 'Neg'], ['正片', 'Slide'],
    ['胶片', 'Film'], ['胶卷', 'Roll'], ['电影', 'Cine'], ['人像', 'Portrait'],
    ['风光', 'Landscape'], ['风景', 'Scenery'], ['街拍', 'Street'], ['人文', 'Docu'],
    ['夜景', 'Night'], ['暗夜', 'Dark'], ['黑白', 'Mono'], ['单色', 'BW'],
    ['日系', 'AiryJP'], ['港风', 'HKRetro'], ['复古', 'Vintage'], ['怀旧', 'Nostalgic'],
    ['清新', 'Fresh'], ['通透', 'Clear'], ['奶油', 'Creamy'], ['柔和', 'Soft'],
    ['空气感', 'Airy'], ['浓郁', 'Rich'], ['高反差', 'HiCon'], ['低饱和', 'Muted'],
    ['青橙', 'TealOrange'], ['赛博', 'Cyber'], ['霓虹', 'Neon'], ['黑金', 'BlackGold'],
    ['夏日', 'Summer'], ['夏天', 'Summer'], ['秋枫', 'Maple'], ['秋天', 'Autumn'],
    ['春日', 'Spring'], ['春天', 'Spring'], ['冬日', 'Winter'], ['雪', 'Snow'],
    ['海风', 'Breeze'], ['海岸', 'Coast'], ['海', 'Sea'], ['晴空', 'Sky'],
    ['落日', 'Sunset'], ['夕阳', 'Sunset'], ['日落', 'Sunset'], ['晨光', 'Dawn'],
    ['雨夜', 'RainNight'], ['雨', 'Rain'], ['森林', 'Forest'], ['森系', 'Wood'],
    ['咖啡', 'Cafe'], ['集市', 'Market'], ['街头', 'Alley'], ['日常', 'Daily'],
    ['我的', 'My'], ['自定', 'Custom'], ['专属', 'Own'], ['配方', 'Recipe'],
    ['滤镜', 'Look'], ['调色', 'Grade'], ['暖', 'Warm'], ['冷', 'Cool'],
    ['青', 'Cyan'], ['蓝', 'Blue'], ['绿', 'Green'], ['黄', 'Gold'], ['红', 'Red'],
    ['橙', 'Amber'], ['紫', 'Violet'], ['粉', 'Pink'], ['金', 'Gold'], ['灰', 'Matte'],
    ['一', '1'], ['二', '2'], ['三', '3'], ['四', '4'], ['五', '5'],
    ['六', '6'], ['七', '7'], ['八', '8'], ['九', '9'], ['零', '0']
  ];

  function toCameraAsciiName(rawTitle) {
    var src = String(rawTitle || '').trim();
    if (!src) return 'My Recipe';
    if (NAME_OK.test(src)) return src;
    var work = src;
    for (var i = 0; i < CN_PHOTO_DICT.length; i++) {
      var k = CN_PHOTO_DICT[i][0], v = CN_PHOTO_DICT[i][1];
      if (work.indexOf(k) >= 0) work = work.split(k).join(' ' + v + ' ');
    }
    // Check if any untranslated CJK chars remain so we append a short deterministic 3-char code
    var remHash = 0, hasRem = false;
    for (var j = 0; j < work.length; j++) {
      var code = work.charCodeAt(j);
      if (code > 127) {
        hasRem = true;
        remHash = ((remHash * 33) ^ code) >>> 0;
      }
    }
    var ascii = work
      .replace(/[（【\[]/g, '(')
      .replace(/[）】\]]/g, ')')
      .replace(/[·・、，,_/]+/g, ' ')
      .replace(/[^A-Za-z0-9 \-.'()&+]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    var tag = hasRem ? ((remHash % 46656).toString(36).toUpperCase()) : '';
    if (!ascii) {
      ascii = 'Recipe ' + (tag || '01');
    } else if (hasRem && ascii.length + 1 + tag.length <= 24) {
      ascii = ascii + ' ' + tag;
    }
    ascii = ascii.slice(0, 24).trim();
    return ascii || 'My Recipe';
  }

  function nameProblem(name) {
    if (!name || !name.trim()) return '相机英文标识不能为空';
    if (name.length > 24) return '相机英文标识最多 24 个字符';
    if (!NAME_OK.test(name)) return '相机英文标识只能用英文字母、数字、空格和 - . \' ( ) & +';
    if (name !== name.trim()) return '名字不能以空格开头或结尾';
    return null;
  }

  function fileNameFor(name) {
    var s = (name || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!s || s === 'IDQJPG') s = 'RECIPE';
    return s.slice(0, 8);
  }

  function uniqueFileNameFor(name, existing) {
    var base = fileNameFor(name);
    if (!existing) return base;
    function isTaken(stem) {
      var low = stem.toLowerCase();
      if (typeof existing.has === 'function') return existing.has(low) || existing.has(low + '.yml');
      return !!(existing[low] || existing[low + '.yml']);
    }
    if (!isTaken(base)) return base;
    for (var n = 2; n < 1000; n++) {
      var suf = String(n);
      var cand = base.slice(0, Math.max(1, 8 - suf.length)) + suf;
      if (cand !== 'IDQJPG' && !isTaken(cand)) return cand;
    }
    return base;
  }

  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  var PREFIX = 'https://recipelab.io/r#';

  function b64urlEncode(bytes) {
    var out = '', i;
    for (i = 0; i + 2 < bytes.length; i += 3) {
      var n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
      out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63];
    }
    var left = bytes.length - i;
    if (left === 1) {
      var a = bytes[i] << 16;
      out += B64[(a >> 18) & 63] + B64[(a >> 12) & 63];
    } else if (left === 2) {
      var b = (bytes[i] << 16) | (bytes[i + 1] << 8);
      out += B64[(b >> 18) & 63] + B64[(b >> 12) & 63] + B64[(b >> 6) & 63];
    }
    return out;
  }

  function b64urlDecode(s) {
    var bin = [], buf = 0, bits = 0;
    for (var i = 0; i < s.length; i++) {
      var v = B64.indexOf(s.charAt(i));
      if (v < 0) return null;
      buf = (buf << 6) | v; bits += 6;
      if (bits >= 8) { bits -= 8; bin.push((buf >> bits) & 255); }
    }
    if (bits > 0 && (buf & ((1 << bits) - 1)) !== 0) return null;
    return bin;
  }

  function normalizeLook(look) {
    if (!look || !look.gamma || look.gamma === 'off') {
      return {
        gamma: 'off', colorMode: 'camera', blackLevel: 0, blackGamma: 0,
        blackGammaRange: 'middle', knee: 'off', kneeSlope: 0,
        colorSat: 0, colorPhase: 0, sCurve: 0
      };
    }
    var ci = curveIndex(look.gamma);
    var gi = gamutIndex(look.colorMode);
    var ri = rangeIndex(look.blackGammaRange);
    var kn = 'off';
    if (look.knee !== undefined && look.knee !== 'off' && look.knee !== 74 && look.knee !== 0) {
      kn = clamp(parseInt(look.knee, 10) || 95, 75, 105);
    }
    return {
      gamma: ci > 0 ? CURVES[ci].key : 'off',
      colorMode: gi >= 0 ? GAMUTS[gi].key : 'camera',
      blackLevel: clamp(look.blackLevel | 0, -15, 15),
      blackGamma: clamp(look.blackGamma | 0, -7, 7),
      blackGammaRange: ri >= 0 ? BG_RANGES[ri].key : 'middle',
      knee: kn,
      kneeSlope: clamp(look.kneeSlope | 0, -5, 5),
      colorSat: clamp(look.colorSat | 0, -32, 32),
      colorPhase: clamp(look.colorPhase | 0, -7, 7),
      sCurve: clamp(look.sCurve | 0, -7, 7)
    };
  }

  function normalize(r) {
    var peIdx = effectIndex(r.pe);
    var peKey = peIdx >= 0 ? EFFECTS[peIdx].key : 'off';
    var rawName = (r.name || '').trim();
    var rawCn = (r.cn || '').trim();
    if (rawName && hasNonCameraChars(rawName)) {
      if (!rawCn) rawCn = rawName;
      rawName = toCameraAsciiName(rawName);
    }
    var out = {
      name: rawName,
      style: styleIndex(r.style) < 0 ? 'standard' : r.style,
      sat: clamp(r.sat | 0, -3, 3),
      con: clamp(r.con | 0, -3, 3),
      sharp: clamp(r.sharp | 0, -3, 3),
      wb: r.wb || 'auto',
      ab: clamp(r.ab | 0, -7, 7),
      gm: clamp(r.gm | 0, -7, 7),
      ev: clamp(r.ev | 0, -15, 15),
      dro: clamp(r.dro === undefined ? 6 : r.dro | 0, 0, 6),
      pe: peKey,
      sub: clamp(r.sub | 0, 0, 9),
      look: normalizeLook(r.look)
    };
    if (rawCn && rawCn !== out.name) out.cn = rawCn;
    if (r.src) out.src = r.src;
    if (r.cat) out.cat = r.cat;
    return RLPortraitRecipe.withPortraitRecipe(r, out);
  }

  function hasProfile(r) {
    return !!(r && r.look && r.look.gamma && r.look.gamma !== 'off');
  }

  function encodeLink(input) {
    var r = normalize(input);
    var bad = nameProblem(r.name);
    if (bad) return { error: bad };
    if (r.wb !== 'auto' && r.wb !== 'keep' && (typeof r.wb !== 'number' || r.wb < 2500 || r.wb > 9900 || r.wb % 100 !== 0))
      return { error: '白平衡色温要在 2500K .. 9900K，100K 一档' };
    var pe = effectIndex(r.pe), st = styleIndex(r.style);
    var subs = EFFECTS[pe].subs;
    var sub = subs ? clamp(r.sub | 0, 0, subs.length - 1) : 0;
    var wbByte = r.wb === 'auto' ? 0 : r.wb === 'keep' ? 1 : Math.round((r.wb | 0) / 100);
    var isV2 = hasProfile(r);
    var bytes = [
      isV2 ? 2 : 1,
      0,
      st,
      r.sat + 3, r.con + 3, r.sharp + 3,
      wbByte,
      r.ab + 7, r.gm + 7,
      r.ev + 15,
      r.dro,
      pe,
      sub
    ];
    if (isV2) {
      var lk = r.look;
      bytes.push(
        curveIndex(lk.gamma),
        gamutIndex(lk.colorMode),
        lk.blackLevel + 15,
        lk.blackGamma + 7,
        rangeIndex(lk.blackGammaRange),
        lk.knee === 'off' ? 0 : (lk.knee | 0),
        lk.kneeSlope + 5,
        lk.colorSat + 32,
        lk.colorPhase + 7,
        lk.sCurve + 7
      );
    }
    for (var i = 0; i < r.name.length; i++) bytes.push(r.name.charCodeAt(i) & 255);
    return { link: PREFIX + b64urlEncode(bytes), bytes: bytes, version: isV2 ? 2 : 1 };
  }

  function fromBytes(b) {
    var ver = b[0];
    if (ver !== 1 && ver !== 2) return { error: '链接版本 ' + ver + ' 暂不支持' };
    var hdrLen = ver === 2 ? 23 : 13;
    if (b.length <= hdrLen) return { error: '链接里没有完整的配方数据' };
    if (b[1] !== 0) return { error: '相机家族代码 ' + b[1] + ' 不受支持' };
    var st = b[2], pe = b[11];
    if (st >= STYLES.length) return { error: '风格代码超出范围' };
    if (pe >= EFFECTS.length) return { error: '效果代码超出范围' };
    var sat = b[3] - 3, con = b[4] - 3, sharp = b[5] - 3;
    if (sat < -3 || sat > 3 || con < -3 || con > 3 || sharp < -3 || sharp > 3) return { error: '饱和度/对比度/锐度超出 ±3' };
    var wbByte = b[6], wb;
    if (wbByte === 0) wb = 'auto';
    else if (wbByte === 1) wb = 'keep';
    else if (wbByte >= 25 && wbByte <= 99) wb = wbByte * 100;
    else return { error: '白平衡代码超出范围' };
    var ab = b[7] - 7, gm = b[8] - 7;
    if (ab < -7 || ab > 7 || gm < -7 || gm > 7) return { error: '白平衡微调超出 ±7' };
    var ev = b[9] - 15;
    if (ev < -15 || ev > 15) return { error: '曝光补偿超出 ±5.0' };
    var dro = b[10];
    if (dro > 6) return { error: 'DRO 代码超出范围' };
    var subs = EFFECTS[pe].subs, sub = b[12];
    if (subs) { if (sub >= subs.length) return { error: '效果参数代码超出范围' }; }
    else if (sub !== 0) return { error: '效果无子参数但编码非 0' };

    var look = null;
    if (ver === 2) {
      var cIdx = b[13], gIdx = b[14], blk = b[15], bg = b[16], rIdx = b[17],
          kn = b[18], slp = b[19], csat = b[20], ph = b[21], sc = b[22];
      if (cIdx < 1 || cIdx >= CURVES.length) return { error: '图片配置文件 gamma 代码超出范围' };
      if (gIdx >= GAMUTS.length) return { error: '色彩模式代码超出范围' };
      if (blk > 30 || bg > 14 || rIdx >= BG_RANGES.length) return { error: '黑色电平/伽马超出范围' };
      if (kn !== 0 && (kn < 75 || kn > 105)) return { error: '拐点 (knee) 超出范围' };
      if (slp > 10 || csat > 64 || ph > 14 || sc > 14) return { error: '图片配置文件色彩/曲线超出范围' };
      look = {
        gamma: CURVES[cIdx].key,
        colorMode: GAMUTS[gIdx].key,
        blackLevel: blk - 15,
        blackGamma: bg - 7,
        blackGammaRange: BG_RANGES[rIdx].key,
        knee: kn === 0 ? 'off' : kn,
        kneeSlope: slp - 5,
        colorSat: csat - 32,
        colorPhase: ph - 7,
        sCurve: sc - 7
      };
    }

    var name = '';
    for (var i = hdrLen; i < b.length; i++) {
      if (b[i] < 0x20 || b[i] > 0x7e) return { error: '名字里有非 ASCII 字符' };
      name += String.fromCharCode(b[i]);
    }
    var np = nameProblem(name);
    if (np) return { error: np };
    return {
      recipe: normalize({
        name: name, style: STYLES[st].key,
        sat: sat, con: con, sharp: sharp,
        wb: wb, ab: ab, gm: gm, ev: ev,
        dro: dro, pe: EFFECTS[pe].key, sub: subs ? sub : 0,
        look: look
      })
    };
  }

  function decodeLink(link) {
    if (!link) return { error: '空链接' };
    var s = String(link).trim();
    var m = /^https?:\/\/(?:www\.)?recipelab\.io\/r#([A-Za-z0-9\-_]+)$/.exec(s);
    if (!m) return { error: '不是 Recipe Lab 配方链接（应形如 recipelab.io/r#...）' };
    var b = b64urlDecode(m[1]);
    if (!b) return { error: '链接里的编码不是合法 base64url' };
    return fromBytes(b);
  }

  var HEADER = [
    '# Recipe Lab custom recipe. Keep it in the RECIPES folder of a memory card, under a name of',
    '# up to eight letters or digits and .YML: the camera reads no longer file names. Its own name is below.',
    '# Edit with care: a value outside the range beside it makes the app skip this file.'
  ];

  function padLine(key, value, comment) {
    var s = key + ': ' + value;
    if (comment) {
      while (s.length < 28) s += ' ';
      s += ' # ' + comment;
    }
    return s;
  }
  function quoted(v) { return '"' + String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"'; }
  function signed(v) { return v > 0 ? '+' + v : String(v); }

  function writeYaml(input, madeOn) {
    var r = normalize(input);
    var isF3 = hasProfile(r);
    var pe = effectByKey(r.pe);
    var lines = HEADER.slice();
    if (r.cn) lines.push('# cn: ' + r.cn.replace(/[\r\n]+/g, ' '));
    lines.push(padLine('format', isF3 ? '3' : '2', null));
    lines.push(padLine('family', 'sony-creative-style', 'the cameras it is for'));
    lines.push(padLine('name', quoted(r.name), null));
    if (madeOn && String(madeOn).trim()) lines.push(padLine('made-on', quoted(String(madeOn).trim()), 'the camera it was saved on'));
    lines.push(padLine('style', r.style, STYLES.map(function (s) { return s.key; }).join(' ')));
    lines.push(padLine('saturation', signed(r.sat), '-3 .. +3'));
    lines.push(padLine('contrast', signed(r.con), '-3 .. +3'));
    lines.push(padLine('sharpness', signed(r.sharp), '-3 .. +3'));
    lines.push(padLine('effect', r.pe, EFFECTS.map(function (e) { return e.key; }).join(' ')));
    if (pe && pe.subs) {
      var subs = pe.subs.map(function (x) { return x[0]; });
      lines.push(padLine('effect-option', subs[clamp(r.sub, 0, subs.length - 1)], subs.join(' ')));
    }
    lines.push(padLine('white-balance', r.wb === 'auto' ? 'auto' : r.wb === 'keep' ? 'keep' : (r.wb | 0) + 'K',
      'auto, keep, or 2500K .. 9900K in 100K steps'));
    lines.push(padLine('amber-blue', signed(r.ab), '-7 (blue) .. +7 (amber)'));
    lines.push(padLine('green-magenta', signed(r.gm), '-7 (magenta) .. +7 (green)'));
    lines.push(padLine('exposure', r.ev === 0 ? '0' : evLabel(r.ev), '-5.0 .. +5.0 in thirds: .0 .3 .7'));
    lines.push(padLine('dro', r.dro === 6 ? 'auto' : r.dro === 0 ? 'off' : String(r.dro), 'off, auto, 1 .. 5'));

    if (isF3) {
      var lk = r.look;
      lines.push(padLine('gamma', lk.gamma, CURVES.map(function (c) { return c.key; }).join(' ')));
      lines.push(padLine('color-mode', lk.colorMode, GAMUTS.map(function (g) { return g.key; }).join(' ')));
      lines.push(padLine('black-level', signed(lk.blackLevel), '-15 .. +15'));
      lines.push(padLine('black-gamma', signed(lk.blackGamma), '-7 .. +7'));
      lines.push(padLine('black-gamma-range', lk.blackGammaRange, BG_RANGES.map(function (x) { return x.key; }).join(' ')));
      lines.push(padLine('knee', lk.knee === 'off' ? 'off' : String(lk.knee), 'off, or the point in percent: 75 .. 105'));
      lines.push(padLine('knee-slope', signed(lk.kneeSlope), '-5 .. +5'));
      lines.push(padLine('color-saturation', signed(lk.colorSat), '-32 .. +32'));
      lines.push(padLine('color-phase', signed(lk.colorPhase), '-7 .. +7'));
      lines.push(padLine('s-curve', signed(lk.sCurve), '-7 .. +7'));
    }
    return lines.join('\n') + '\n';
  }

  function parseYaml(text) {
    if (!text) return { error: '内容为空' };
    var t = String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    var kv = {};
    var commentCn = '';
    var lines = t.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var cmMatch = /^\s*#\s*(?:cn|中文名)\s*:\s*(.+?)\s*$/i.exec(line);
      if (cmMatch) { commentCn = cmMatch[1]; continue; }
      if (!line.trim() || /^\s*#/.test(line) || /^\s*(---|\.\.\.)\s*$/.test(line)) continue;
      var m = /^\s*([A-Za-z][A-Za-z0-9_-]*)\s*:(?:\s+(.*))?$/.exec(line);
      if (!m) return { error: '第 ' + (i + 1) + ' 行不是 "键: 值" 形式' };
      var key = m[1].toLowerCase();
      var val = m[2] === undefined ? '' : m[2];
      if (val.charAt(0) === '"') {
        var out = '', j = 1;
        while (j < val.length) {
          var c = val.charAt(j);
          if (c === '\\') { out += val.charAt(j + 1); j += 2; continue; }
          if (c === '"') { j++; break; }
          out += c; j++;
        }
        val = out;
      } else if (val.charAt(0) === "'") {
        var e = val.indexOf("'", 1);
        val = e < 0 ? val.slice(1) : val.slice(1, e);
      } else {
        var h = val.search(/\s#/);
        if (h >= 0) val = val.slice(0, h);
        val = val.trim();
      }
      kv[key] = val;
    }

    if (kv.format && !/^\d{1,4}$/.test(kv.format)) return { error: 'format 不是数字：' + kv.format };
    var ver = kv.format ? parseInt(kv.format, 10) : 1;
    if (ver > 3) return { error: '配方版本 ' + ver + ' 比本工具新' };
    if (ver >= 2) {
      if (!kv.family) return { error: '文件缺少 family: sony-creative-style' };
      if (kv.family !== 'sony-creative-style') return { error: '不支持的相机家族：' + kv.family };
    }

    var name = kv.name || '';
    var np = nameProblem(name);
    if (np) return { error: np };

    var style = kv.style === undefined ? 'standard' : kv.style;
    if (styleIndex(style) < 0) return { error: '未知风格：' + style };

    function intIn(v, lo, hi) {
      if (v === undefined || v === '') return 0;
      if (!/^[+-]?\d+$/.test(v.trim())) return NaN;
      var n = parseInt(v, 10);
      if (n < lo || n > hi) return NaN;
      return n;
    }
    var sat = intIn(kv.saturation, -3, 3), con = intIn(kv.contrast, -3, 3), sharp = intIn(kv.sharpness, -3, 3);
    if (isNaN(sat) || isNaN(con) || isNaN(sharp)) return { error: '饱和度/对比度/锐度需在 -3 .. +3' };

    var pe = kv.effect === undefined ? 'off' : kv.effect;
    if (effectIndex(pe) < 0) return { error: '未知的 effect：' + pe };
    var subs = effectByKey(pe).subs, sub = 0;
    if (subs && kv['effect-option'] !== undefined) {
      var si = -1;
      for (var q = 0; q < subs.length; q++) if (subs[q][0] === kv['effect-option']) si = q;
      if (si < 0) return { error: '未知的 effect-option：' + kv['effect-option'] };
      sub = si;
    }

    var wb = 'auto';
    if (kv['white-balance'] !== undefined) {
      var w = kv['white-balance'].toLowerCase().replace(/\s/g, '');
      if (w === 'auto') wb = 'auto';
      else if (w === 'keep') wb = 'keep';
      else if (/^\d{4}k?$/.test(w)) {
        var kel = parseInt(w.replace('k', ''), 10);
        if (kel < 2500 || kel > 9900 || kel % 100 !== 0) return { error: '色温需在 2500K .. 9900K，100K 一档' };
        wb = kel;
      } else return { error: 'white-balance 格式错误' };
    }

    var ab = intIn(kv['amber-blue'], -7, 7), gm = intIn(kv['green-magenta'], -7, 7);
    if (isNaN(ab) || isNaN(gm)) return { error: '白平衡偏移需在 -7 .. +7' };

    var ev = 0;
    if (kv.exposure !== undefined && kv.exposure !== '') {
      var x = kv.exposure.trim();
      if (!/^[+-]?\d+(\.\d)?$/.test(x)) return { error: 'exposure 写法如 +0.7、-1.3、0' };
      var neg = x.charAt(0) === '-';
      var num = parseFloat(x.replace(/^[+-]/, ''));
      var whole = Math.floor(num + 1e-9);
      var fracDigit = Math.round((num - whole) * 10);
      var add = fracDigit === 0 ? 0 : fracDigit === 3 ? 1 : fracDigit === 7 ? 2 : -99;
      if (add === -99) return { error: 'exposure 只能是三分之一档：.0 .3 .7' };
      ev = (whole * 3 + add) * (neg ? -1 : 1);
      if (ev < -15 || ev > 15) return { error: 'exposure 需在 -5.0 .. +5.0' };
    }

    var dro = 6;
    if (kv.dro !== undefined) {
      var d = kv.dro.toLowerCase();
      if (d === 'auto') dro = 6;
      else if (d === 'off') dro = 0;
      else if (/^[1-5]$/.test(d)) dro = parseInt(d, 10);
      else return { error: 'dro 只能是 off、auto 或 1 .. 5' };
    }

    var look = null;
    if (ver === 3 && kv.gamma && kv.gamma.toLowerCase() !== 'off') {
      var gKey = kv.gamma.toLowerCase();
      if (gKey === 'logc3') gKey = 's-log3'; // legacy retired alias handled in RecipeFormatV3
      if (curveIndex(gKey) < 1) return { error: '未知的 gamma：' + kv.gamma };
      var cmKey = (kv['color-mode'] || 'camera').toLowerCase();
      if (cmKey === 'awg3') cmKey = 's-gamut3-cine';
      if (gamutIndex(cmKey) < 0) return { error: '未知的 color-mode：' + cmKey };
      var bgrKey = (kv['black-gamma-range'] || 'middle').toLowerCase();
      if (rangeIndex(bgrKey) < 0) return { error: '未知的 black-gamma-range：' + bgrKey };
      var bl = intIn(kv['black-level'], -15, 15);
      var bgv = intIn(kv['black-gamma'], -7, 7);
      var ks = intIn(kv['knee-slope'], -5, 5);
      var cs = intIn(kv['color-saturation'], -32, 32);
      var cp = intIn(kv['color-phase'], -7, 7);
      var scv = intIn(kv['s-curve'], -7, 7);
      if ([bl, bgv, ks, cs, cp, scv].some(isNaN)) return { error: '图片配置文件数值超出范围' };
      var knVal = 'off';
      if (kv.knee && kv.knee.toLowerCase() !== 'off') {
        var knNum = intIn(kv.knee, 75, 105);
        if (isNaN(knNum)) return { error: 'knee 必须是 off 或 75 .. 105' };
        knVal = knNum;
      }
      look = {
        gamma: gKey, colorMode: cmKey, blackLevel: bl, blackGamma: bgv,
        blackGammaRange: bgrKey, knee: knVal, kneeSlope: ks,
        colorSat: cs, colorPhase: cp, sCurve: scv
      };
    }

    return {
      recipe: normalize({
        name: name, cn: commentCn, style: style, sat: sat, con: con, sharp: sharp,
        wb: wb, ab: ab, gm: gm, ev: ev, dro: dro, pe: pe, sub: sub, look: look
      })
    };
  }

  function summary(input) {
    var r = normalize(input);
    var s = STYLES[styleIndex(r.style)].cn;
    if (r.pe !== 'off') {
      s += ' · ' + effectByKey(r.pe).label;
      var subs = effectByKey(r.pe).subs;
      if (subs) s += '(' + subs[clamp(r.sub, 0, subs.length - 1)][1] + ')';
    } else {
      s += ' ' + (r.sat > 0 ? '+' : '') + r.sat + '/' + (r.con > 0 ? '+' : '') + r.con + '/' + (r.sharp > 0 ? '+' : '') + r.sharp;
    }
    if (hasProfile(r)) {
      var ci = curveIndex(r.look.gamma);
      s += ' · PP:' + (ci > 0 ? CURVES[ci].label : r.look.gamma);
    }
    if (r.ev !== 0) s += ' · EV' + evLabel(r.ev);
    if (r.dro !== 6) s += ' · DRO ' + (r.dro === 0 ? '关' : r.dro);
    if (r.wb !== 'auto' && r.wb !== 'keep') s += ' · ' + r.wb + 'K';
    if (r.ab !== 0) s += ' ' + (r.ab > 0 ? 'A' + r.ab : 'B' + (-r.ab));
    if (r.gm !== 0) s += (r.gm > 0 ? 'G' + r.gm : 'M' + (-r.gm));
    return s;
  }

  // Inspects a JPEG byte buffer's own APP1 EXIF Orientation tag (returns 1..8, or 0 if absent)
  function peekJpegOrientation(u8) {
    if (!u8 || u8.length < 16 || u8[0] !== 0xff || u8[1] !== 0xd8) return 0;
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    var pos = 2;
    while (pos + 4 < u8.length && u8[pos] === 0xff) {
      var marker = u8[pos + 1];
      if (marker === 0xda || marker === 0xd9) break;
      var segLen = dv.getUint16(pos + 2, false);
      if (segLen < 2) break;
      if (marker === 0xe1 && pos + 18 <= u8.length &&
          u8[pos + 4] === 0x45 && u8[pos + 5] === 0x78 && u8[pos + 6] === 0x69 && u8[pos + 7] === 0x66) {
        var ts = pos + 10;
        var endian = dv.getUint16(ts, false);
        var le = endian === 0x4949;
        if (le || endian === 0x4d4d) {
          var ifd0 = ts + dv.getUint32(ts + 4, le);
          if (ifd0 + 2 <= u8.length) {
            var cnt = dv.getUint16(ifd0, le);
            for (var i = 0; i < cnt && ifd0 + 2 + (i + 1) * 12 <= u8.length; i++) {
              var ep = ifd0 + 2 + i * 12;
              if (dv.getUint16(ep, le) === 0x0112 && dv.getUint16(ep + 2, le) === 3) {
                return dv.getUint16(ep + 8, le) || 1;
              }
            }
          }
        }
        return 0;
      }
      pos += 2 + segLen;
    }
    return 0;
  }

  // Validates that a candidate byte range starting at startOff is a browser-decodable 8-bit DCT RGB/Gray JPEG (SOF0/SOF1/SOF2),
  // explicitly rejecting 12/14-bit Lossless Raw Bayer JPEG streams (SOF3 0xFFC3 in CR2/DNG/NEF) and stepping cleanly over APP1 inner thumbnails!
  function inspectDisplayableJpeg(u8, startOff, knownLen) {
    if (!u8 || startOff < 0 || startOff + 16 >= u8.length) return null;
    if (u8[startOff] !== 0xff || u8[startOff + 1] !== 0xd8 || u8[startOff + 2] !== 0xff) return null;
    var hardEnd = (knownLen > 0 && startOff + knownLen <= u8.length) ? (startOff + knownLen) : u8.length;
    var p = startOff + 2;
    var width = 0, height = 0, validSof = false;

    while (p + 2 <= hardEnd) {
      if (u8[p] !== 0xff) return null;
      while (p < hardEnd && u8[p] === 0xff) p++;
      if (p >= hardEnd) break;
      var marker = u8[p++];

      if (marker === 0xd9) { // EOI
        return validSof ? { offset: startOff, length: p - startOff, width: width, height: height, pixels: width * height } : null;
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (p + 2 > hardEnd) return null;
      var segLen = (u8[p] << 8) | u8[p + 1];
      if (segLen < 2 || p + segLen > hardEnd) return null;

      // Reject non-displayable lossless / 12-16bit raw SOF markers (SOF3 0xC3, SOF5..SOF15)
      if (marker === 0xc3 || (marker >= 0xc5 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc)) {
        return null;
      }
      // SOF0 (Baseline), SOF1 (Extended Sequential), SOF2 (Progressive)
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        if (segLen < 8) return null;
        var precision = u8[p + 2];
        var h = (u8[p + 3] << 8) | u8[p + 4];
        var w = (u8[p + 5] << 8) | u8[p + 6];
        var comps = u8[p + 7];
        if (precision !== 8 || w < 48 || h < 48 || (comps !== 1 && comps !== 3)) return null;
        width = w; height = h; validSof = true;
      }

      if (marker === 0xda) { // SOS (Start of Scan)
        if (!validSof) return null;
        if (knownLen > 0 && startOff + knownLen <= u8.length) {
          return { offset: startOff, length: knownLen, width: width, height: height, pixels: width * height };
        }
        // Unknown length: scan entropy-coded data skipping 0xFF00 stuffed bytes and RST0..RST7 markers until EOI or next scan marker
        p += segLen;
        while (p < hardEnd) {
          if (u8[p] !== 0xff) { p++; continue; }
          var nxt = p + 1 < hardEnd ? u8[p + 1] : 0;
          if (nxt === 0x00 || (nxt >= 0xd0 && nxt <= 0xd7)) { p += 2; continue; }
          if (nxt === 0xff) { p++; continue; }
          if (nxt === 0xd9) {
            return { offset: startOff, length: (p + 2) - startOff, width: width, height: height, pixels: width * height };
          }
          // Another JPEG marker (e.g. next DHT / SOS in a progressive JPEG) -> resume outer marker loop at p
          break;
        }
        continue;
      }
      p += segLen;
    }
    return null;
  }

  // ---- Universal Camera RAW (.ARW/.SR2/.DNG/.NEF/.CR2/.CR3/.RAF/.RW2/.ORF/.PEF) & JPEG EXIF Reader ----
  function parseExifAndArw(arrayBuffer) {
    var dv = new DataView(arrayBuffer);
    var u8 = new Uint8Array(arrayBuffer);
    var meta = {
      make: '', model: '', lens: '', focal: '', fNumber: '', shutter: '', iso: '', dateTime: '', orientation: 1,
      previewOrientation: 1, previewWidth: 0, previewHeight: 0, previewBlob: null, isRaw: false
    };
    if (u8.length < 16) return meta;

    var bestCand = null; // { offset, length, width, height, pixels }
    var bestRgbIfd = null; // fallback for uncompressed RGB DNG/TIFF without JPEG preview

    function addCandidate(absOff, len) {
      var info = inspectDisplayableJpeg(u8, absOff, len || 0);
      if (!info) return false;
      if (!bestCand || info.pixels > bestCand.pixels || (info.pixels === bestCand.pixels && info.length > bestCand.length)) {
        bestCand = info;
      }
      return true;
    }

    function parseJpegExifFromSlice(sliceStart, sliceLen) {
      var end = Math.min(u8.length, sliceStart + sliceLen);
      var pos = sliceStart + 2;
      while (pos + 4 < end && u8[pos] === 0xff) {
        var marker = u8[pos + 1];
        if (marker === 0xda || marker === 0xd9) break;
        var segLen = dv.getUint16(pos + 2, false);
        if (segLen < 2) break;
        if (marker === 0xe1 && pos + 10 < end &&
            u8[pos + 4] === 0x45 && u8[pos + 5] === 0x78 && u8[pos + 6] === 0x69 && u8[pos + 7] === 0x66) {
          parseTiff(pos + 10, false);
          break;
        }
        pos += 2 + segLen;
      }
    }

    function parseTiff(tiffStart, collectPreviews) {
      if (tiffStart + 8 > u8.length) return;
      var endian = dv.getUint16(tiffStart, false);
      var le = endian === 0x4949;
      if (!le && endian !== 0x4d4d) return;
      var magic = dv.getUint16(tiffStart + 2, le);
      // 42 = Standard TIFF/ARW/DNG/NEF/CR2/PEF, 85 (0x0055) = Panasonic RW2, 0x4F52 / 0x5352 = Olympus ORF
      if (magic !== 42 && magic !== 85 && magic !== 0x4f52 && magic !== 0x5352) return;
      var ifd0 = dv.getUint32(tiffStart + 4, le);
      var visited = {};

      function readAscii(off, count) {
        if (off < 0 || off + count > u8.length) return '';
        var s = '';
        for (var i = 0; i < count; i++) {
          var c = u8[off + i];
          if (c === 0) break;
          s += String.fromCharCode(c);
        }
        return s.trim();
      }
      function readRational(off) {
        if (off < 0 || off + 8 > u8.length) return null;
        var num = dv.getUint32(off, le), den = dv.getUint32(off + 4, le);
        return den ? (num / den) : null;
      }
      function readUIntValues(type, cnt, valOff, dataPos) {
        if (cnt <= 0 || cnt > 65536) return [];
        var out = [];
        if (type === 3) { // SHORT (uint16)
          var pos16 = (cnt * 2 <= 4) ? valOff : dataPos;
          for (var i = 0; i < cnt && pos16 + i * 2 + 2 <= u8.length; i++) out.push(dv.getUint16(pos16 + i * 2, le));
        } else if (type === 4 || type === 13) { // LONG / IFD (uint32)
          var pos32 = (cnt * 4 <= 4) ? valOff : dataPos;
          for (var j = 0; j < cnt && pos32 + j * 4 + 4 <= u8.length; j++) out.push(dv.getUint32(pos32 + j * 4, le));
        }
        return out;
      }

      function walkIfd(relOff) {
        if (!relOff || visited[relOff]) return;
        visited[relOff] = true;
        var p = tiffStart + relOff;
        if (p + 2 > u8.length) return;
        var count = dv.getUint16(p, le);
        if (count === 0 || count > 512) return;

        var jpegOff = 0, jpegLen = 0;
        var stripOffs = null, stripLens = null;
        var imgW = 0, imgH = 0, comp = 0, photo = -1, spp = 0, bps = 8;
        var subIfds = [];

        for (var i = 0; i < count; i++) {
          var ep = p + 2 + i * 12;
          if (ep + 12 > u8.length) break;
          var tag = dv.getUint16(ep, le);
          var type = dv.getUint16(ep + 2, le);
          var cnt = dv.getUint32(ep + 4, le);
          var valOff = ep + 8;
          var typeSize = (type === 1 || type === 2 || type === 6 || type === 7) ? 1
            : (type === 3 || type === 8) ? 2
            : (type === 4 || type === 9 || type === 11 || type === 13) ? 4
            : (type === 5 || type === 10 || type === 12) ? 8 : 1;
          var byteLen = cnt * typeSize;
          var dataPos = byteLen > 4 ? (tiffStart + dv.getUint32(valOff, le)) : valOff;
          if (dataPos < 0 || dataPos > u8.length) continue;

          if (tag === 0x010f && type === 2) meta.make = readAscii(dataPos, cnt) || meta.make;
          else if (tag === 0x0110 && type === 2) meta.model = readAscii(dataPos, cnt) || meta.model;
          else if (tag === 0x0112 && type === 3 && relOff === ifd0) meta.orientation = dv.getUint16(dataPos, le) || meta.orientation;
          else if ((tag === 0x0132 || tag === 0x9003) && type === 2 && !meta.dateTime) meta.dateTime = readAscii(dataPos, cnt);
          else if (tag === 0x0100) imgW = (type === 3 ? dv.getUint16(valOff, le) : dv.getUint32(valOff, le));
          else if (tag === 0x0101) imgH = (type === 3 ? dv.getUint16(valOff, le) : dv.getUint32(valOff, le));
          else if (tag === 0x0102) { var bArr = readUIntValues(type, Math.min(cnt, 4), valOff, dataPos); if (bArr.length) bps = bArr[0]; }
          else if (tag === 0x0103) comp = dv.getUint16(valOff, le);
          else if (tag === 0x0106) photo = dv.getUint16(valOff, le);
          else if (tag === 0x0115) spp = dv.getUint16(valOff, le);
          else if (tag === 0x829a && type === 5) { // ExposureTime
            if (dataPos + 8 <= u8.length) {
              var n = dv.getUint32(dataPos, le), d = dv.getUint32(dataPos + 4, le);
              if (n && d) meta.shutter = (n >= d) ? (Math.round((n / d) * 10) / 10 + 's') : ('1/' + Math.round(d / n) + 's');
            }
          } else if (tag === 0x829d && type === 5) { // FNumber
            var fn = readRational(dataPos);
            if (fn) meta.fNumber = 'f/' + (fn >= 10 ? Math.round(fn) : Math.round(fn * 10) / 10);
          } else if (tag === 0x8827) { // ISO
            meta.iso = 'ISO ' + (type === 3 ? dv.getUint16(dataPos, le) : dv.getUint32(dataPos, le));
          } else if (tag === 0x920a && type === 5) { // FocalLength
            var fl = readRational(dataPos);
            if (fl) meta.focal = Math.round(fl * 10) / 10 + 'mm';
          } else if (tag === 0xa434 && type === 2) { // LensModel
            meta.lens = readAscii(dataPos, cnt);
          } else if (collectPreviews && tag === 0x002e && byteLen > 1024) { // Panasonic RW2 JpgFromRaw
            addCandidate(dataPos, byteLen);
          } else if (collectPreviews && tag === 0x0111) { // StripOffsets
            stripOffs = readUIntValues(type, cnt, valOff, dataPos);
          } else if (collectPreviews && tag === 0x0117) { // StripByteCounts
            stripLens = readUIntValues(type, cnt, valOff, dataPos);
          } else if (collectPreviews && (tag === 0x0201 || tag === 0xc68b)) { // JPEGInterchangeFormat
            jpegOff = type === 3 ? dv.getUint16(valOff, le) : dv.getUint32(valOff, le);
          } else if (collectPreviews && (tag === 0x0202 || tag === 0xc68c)) { // JPEGInterchangeFormatLength
            jpegLen = type === 3 ? dv.getUint16(valOff, le) : dv.getUint32(valOff, le);
          } else if (tag === 0x8769) { // ExifIFD
            subIfds.push(dv.getUint32(valOff, le));
          } else if (tag === 0x014a) { // SubIFDs
            var subs = readUIntValues(type, cnt, valOff, dataPos);
            for (var s = 0; s < subs.length; s++) subIfds.push(subs[s]);
          } else if (collectPreviews && tag === 0x927c && byteLen > 16) { // MakerNote (Sony 0x2001 / Olympus Preview)
            // Sony MakerNote starts with "SONY DSC \0\0\0" (12 bytes) or directly an IFD
            var mnPos = dataPos;
            if (mnPos + 14 < u8.length && u8[mnPos] === 0x53 && u8[mnPos + 1] === 0x4f && u8[mnPos + 2] === 0x4e && u8[mnPos + 3] === 0x59) {
              mnPos += 12;
            }
            if (mnPos + 2 <= u8.length) {
              var mnCnt = dv.getUint16(mnPos, le);
              if (mnCnt > 0 && mnCnt < 256 && mnPos + 2 + mnCnt * 12 <= u8.length) {
                var mnJOff = 0, mnJLen = 0;
                for (var mi = 0; mi < mnCnt; mi++) {
                  var mep = mnPos + 2 + mi * 12;
                  var mtag = dv.getUint16(mep, le);
                  var mcnt = dv.getUint32(mep + 4, le);
                  var mval = dv.getUint32(mep + 8, le);
                  if (mtag === 0x2001 && mcnt > 1024) addCandidate(tiffStart + mval, mcnt);
                  if (mtag === 0x0101) mnJOff = mval;
                  if (mtag === 0x0102) mnJLen = mval;
                }
                if (mnJOff > 0 && mnJLen > 1024) addCandidate(tiffStart + mnJOff, mnJLen);
              }
            }
          }
        }

        if (collectPreviews) {
          if (jpegOff > 0 && jpegLen > 0) {
            addCandidate(tiffStart + jpegOff, jpegLen);
          }
          if (stripOffs && stripOffs.length && stripLens && stripLens.length === stripOffs.length) {
            if (stripOffs.length === 1) {
              addCandidate(tiffStart + stripOffs[0], stripLens[0]);
            } else {
              // Check if contiguous multi-strip JPEG
              var totalLen = 0, contig = true;
              for (var si = 0; si < stripOffs.length; si++) {
                if (si > 0 && stripOffs[si] !== stripOffs[si - 1] + stripLens[si - 1]) { contig = false; break; }
                totalLen += stripLens[si];
              }
              if (contig && totalLen > 0) addCandidate(tiffStart + stripOffs[0], totalLen);
            }
            // Record uncompressed 8-bit/16-bit RGB IFD (e.g. Linear DNG / TIFF without embedded JPEG)
            if (comp === 1 && photo === 2 && (spp === 3 || spp === 4) && (bps === 8 || bps === 16) && imgW >= 64 && imgH >= 64) {
              if (!bestRgbIfd || (imgW * imgH > bestRgbIfd.w * bestRgbIfd.h)) {
                bestRgbIfd = { w: imgW, h: imgH, spp: spp, bps: bps, le: le, offs: stripOffs, lens: stripLens, tiffStart: tiffStart };
              }
            }
          }
        }

        var nextPos = p + 2 + count * 12;
        if (nextPos + 4 <= u8.length) {
          var nextIfd = dv.getUint32(nextPos, le);
          if (nextIfd) subIfds.push(nextIfd);
        }
        for (var k = 0; k < subIfds.length; k++) walkIfd(subIfds[k]);
      }

      walkIfd(ifd0);
    }

    // Helper: scan raw container bytes for largest valid 8-bit SOF0/1/2 RGB JPEG (used for Canon .CR3 & fallback)
    function scanContainerForJpegs(startByte) {
      for (var i = startByte; i < u8.length - 32; i++) {
        if (u8[i] === 0xff && u8[i + 1] === 0xd8 && u8[i + 2] === 0xff) {
          var m3 = u8[i + 3];
          // Valid JPEG streams always begin with APP0..APP15 (E0..EF), DQT (DB), DHT (C4), SOF0..2 (C0..C2), or COM (FE)
          if ((m3 >= 0xe0 && m3 <= 0xef) || m3 === 0xdb || m3 === 0xc4 || m3 === 0xc0 || m3 === 0xc2 || m3 === 0xfe) {
            var info = inspectDisplayableJpeg(u8, i, 0);
            if (info) {
              if (!bestCand || info.pixels > bestCand.pixels || (info.pixels === bestCand.pixels && info.length > bestCand.length)) {
                bestCand = info;
              }
              // Advance past this outer JPEG stream!
              i = info.offset + info.length - 1;
            }
          }
        }
      }
    }

    // 1. Standard JPEG (0xFFD8) -> read EXIF metadata only (never overwrite image with APP1 thumbnail!)
    if (u8[0] === 0xff && u8[1] === 0xd8) {
      parseJpegExifFromSlice(0, u8.length);
      meta.orientation = 1;
      meta.previewOrientation = 1;
      return meta;
    }

    // 2. Fujifilm .RAF ("FUJIFILMCCD-RAW ")
    if (u8.length > 92 && u8[0] === 0x46 && u8[1] === 0x55 && u8[2] === 0x4a && u8[3] === 0x49) {
      meta.isRaw = true;
      meta.make = 'FUJIFILM';
      var rafOff = dv.getUint32(84, false);
      var rafLen = dv.getUint32(88, false);
      if (!addCandidate(rafOff, rafLen)) scanContainerForJpegs(92);
      if (bestCand) parseJpegExifFromSlice(bestCand.offset, bestCand.length);
    }
    // 3. Canon .CR3 (ISO BMFF "ftypcrx ")
    else if (u8.length > 32 && u8[4] === 0x66 && u8[5] === 0x74 && u8[6] === 0x79 && u8[7] === 0x70 &&
             u8[8] === 0x63 && u8[9] === 0x72 && u8[10] === 0x78) {
      meta.isRaw = true;
      meta.make = 'Canon';
      scanContainerForJpegs(24);
      if (bestCand) parseJpegExifFromSlice(bestCand.offset, bestCand.length);
    }
    // 4. TIFF-based RAW (.ARW, .SR2, .SRF, .DNG, .NEF, .NRW, .CR2, .RW2, .ORF, .PEF, .SRW, .3FR, .IIQ)
    else if ((u8[0] === 0x49 && u8[1] === 0x49) || (u8[0] === 0x4d && u8[1] === 0x4d)) {
      meta.isRaw = true;
      parseTiff(0, true);
      // If IFDs only yielded a tiny <400x300 thumbnail (or none), scan container safely with SOF0/1/2 validation
      if (!bestCand || bestCand.pixels < 120000) {
        scanContainerForJpegs(16);
      }
      // If Panasonic RW2 / Olympus ORF had EXIF inside the embedded JPEG rather than outer IFD, fill missing EXIF fields
      if (bestCand && (!meta.model || !meta.iso)) {
        var savedOri = meta.orientation;
        parseJpegExifFromSlice(bestCand.offset, bestCand.length);
        if (savedOri > 1) meta.orientation = savedOri;
      }
    }

    // Finalize best preview Blob (or render uncompressed RGB DNG/TIFF if higher-res than tiny thumbnail!)
    if (bestRgbIfd && (!bestCand || bestRgbIfd.w * bestRgbIfd.h > bestCand.pixels * 2) && typeof document !== 'undefined') {
      try {
        var rw = bestRgbIfd.w, rh = bestRgbIfd.h;
        var cv = document.createElement('canvas');
        cv.width = rw; cv.height = rh;
        var ctx = cv.getContext('2d');
        var imgData = ctx.createImageData(rw, rh);
        var dst = imgData.data;
        var dstPix = 0;
        for (var rs = 0; rs < bestRgbIfd.offs.length; rs++) {
          var sPos = bestRgbIfd.tiffStart + bestRgbIfd.offs[rs];
          var sEnd = Math.min(u8.length, sPos + bestRgbIfd.lens[rs]);
          var step = bestRgbIfd.spp * (bestRgbIfd.bps === 16 ? 2 : 1);
          for (var bp = sPos; bp + step <= sEnd && dstPix < rw * rh; bp += step) {
            var di = dstPix * 4;
            if (bestRgbIfd.bps === 16) {
              dst[di] = dv.getUint16(bp, bestRgbIfd.le) >> 8;
              dst[di + 1] = dv.getUint16(bp + 2, bestRgbIfd.le) >> 8;
              dst[di + 2] = dv.getUint16(bp + 4, bestRgbIfd.le) >> 8;
            } else {
              dst[di] = u8[bp]; dst[di + 1] = u8[bp + 1]; dst[di + 2] = u8[bp + 2];
            }
            dst[di + 3] = 255;
            dstPix++;
          }
        }
        ctx.putImageData(imgData, 0, 0);
        var dUrl = cv.toDataURL('image/jpeg', 0.95);
        var bStr = atob(dUrl.split('base64,')[1]);
        var outBytes = new Uint8Array(bStr.length);
        for (var qi = 0; qi < bStr.length; qi++) outBytes[qi] = bStr.charCodeAt(qi);
        meta.previewOrientation = meta.orientation || 1;
        meta.previewWidth = rw; meta.previewHeight = rh;
        meta.previewBlob = new Blob([outBytes], { type: 'image/jpeg' });
        return meta;
      } catch (e) {}
    }

    if (bestCand) {
      var subBytes = u8.subarray(bestCand.offset, bestCand.offset + bestCand.length);
      var innerOri = peekJpegOrientation(subBytes);
      meta.previewOrientation = (innerOri > 1) ? 1 : (meta.orientation || 1);
      meta.previewWidth = bestCand.width;
      meta.previewHeight = bestCand.height;
      meta.previewBlob = new Blob([subBytes], { type: 'image/jpeg' });
    }
    return meta;
  }

  root.RL = {
    STYLES: STYLES, EFFECTS: EFFECTS, CURVES: CURVES, GAMUTS: GAMUTS, BG_RANGES: BG_RANGES,
    KELVINS: KELVINS, PREFIX: PREFIX, clamp: clamp,
    normalize: normalize, normalizeLook: normalizeLook, hasProfile: hasProfile,
    evLabel: evLabel, nameProblem: nameProblem, studioTitleProblem: studioTitleProblem,
    hasNonCameraChars: hasNonCameraChars, toCameraAsciiName: toCameraAsciiName,
    fileNameFor: fileNameFor, uniqueFileNameFor: uniqueFileNameFor,
    encodeLink: encodeLink, decodeLink: decodeLink,
    writeYaml: writeYaml, parseYaml: parseYaml, summary: summary,
    styleIndex: styleIndex, effectIndex: effectIndex, effectByKey: effectByKey,
    curveIndex: curveIndex, gamutIndex: gamutIndex, rangeIndex: rangeIndex,
    peekJpegOrientation: peekJpegOrientation, parseExifAndArw: parseExifAndArw
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.RL;
})(typeof window !== 'undefined' ? window : globalThis);
