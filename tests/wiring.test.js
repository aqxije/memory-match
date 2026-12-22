'use strict';

/**
 * 静态接线/工程约束：TH-09/TH-10、SYM-03、REG-05（Phase 1：主题+M1；Phase 2 增 M3 脚本/提示；Phase 3 增 daily）
 * 权威：docs/spec/SPEC-dino.md §3.5、§4；docs/arch/dino-design.md §2.2–§2.3、§3.9
 * 纯静态扫描（Node 无 DOM、无网络）。
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const Config = require('../src/core/config.js');
const Catalog = require('../src/core/catalog.js');

const ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT, 'src');
const INDEX_PATH = path.join(ROOT, 'index.html');
const MAIN_PATH = path.join(SRC_DIR, 'main.js');
const README_PATH = path.join(ROOT, 'README.md');

const HTML_RAW = fs.readFileSync(INDEX_PATH, 'utf8');
const HTML = HTML_RAW.replace(/<!--[\s\S]*?-->/g, '');
const MAIN = fs.readFileSync(MAIN_PATH, 'utf8');
const README = fs.readFileSync(README_PATH, 'utf8');

// 最终（Phase 3）脚本序；Phase 1 子集须按此相对顺序出现（P2/P3 模块可后补）
const FINAL_ORDER = [
  'src/core/rng.js',
  'src/core/catalog.js',
  'src/core/config.js',
  'src/core/deck.js',
  'src/core/related-deck.js',
  'src/core/scoring.js',
  'src/core/timer.js',
  'src/core/leaderboard.js',
  'src/core/settings.js',
  'src/core/event-bus.js',
  'src/core/game.js',
  'src/core/dex.js',
  'src/core/daily.js',
  'src/render-model.js',
  'src/storage.js',
  'src/audio.js',
  'src/fx.js',
  'src/glyph-view.js',
  'src/render.js',
  'src/hint-view.js',
  'src/dex-view.js',
  'src/input.js',
  'src/main.js',
];

const PHASE2_REQUIRED = [
  'src/core/rng.js', 'src/core/catalog.js', 'src/core/config.js', 'src/core/deck.js',
  'src/core/related-deck.js', 'src/core/scoring.js', 'src/core/timer.js', 'src/core/leaderboard.js', 'src/core/settings.js',
  'src/core/event-bus.js', 'src/core/game.js', 'src/core/dex.js', 'src/render-model.js',
  'src/storage.js', 'src/audio.js', 'src/fx.js', 'src/glyph-view.js', 'src/render.js', 'src/hint-view.js',
  'src/dex-view.js', 'src/input.js', 'src/main.js',
];

// 脚本 → main.js boot 缺断言的模块名（main 自身无需 boot 断言）
const SCRIPT_TO_MODULE = {
  'src/core/rng.js': 'Rng',
  'src/core/catalog.js': 'Catalog',
  'src/core/config.js': 'Config',
  'src/core/deck.js': 'Deck',
  'src/core/related-deck.js': 'RelatedDeck',
  'src/core/scoring.js': 'Scoring',
  'src/core/timer.js': 'Timer',
  'src/core/leaderboard.js': 'Leaderboard',
  'src/core/settings.js': 'Settings',
  'src/core/event-bus.js': 'EventBus',
  'src/core/game.js': 'Game',
  'src/core/dex.js': 'Dex',
  'src/core/daily.js': 'Daily',
  'src/render-model.js': 'RenderModel',
  'src/storage.js': 'Storage',
  'src/audio.js': 'Audio',
  'src/fx.js': 'Fx',
  'src/glyph-view.js': 'GlyphView',
  'src/render.js': 'Render',
  'src/hint-view.js': 'HintView',
  'src/dex-view.js': 'DexView',
  'src/input.js': 'Input',
};

function stripJsComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function listFilesRecursive(dir, predicate) {
  const result = [];
  if (!fs.existsSync(dir)) return result;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules') continue;
      result.push.apply(result, listFilesRecursive(full, predicate));
    } else if (predicate(full)) {
      result.push(full);
    }
  }
  return result;
}

function scriptSrcs() {
  const out = [];
  const re = /<script\b([^>]*)>/g;
  let m;
  while ((m = re.exec(HTML)) !== null) {
    const srcMatch = m[1].match(/\bsrc="([^"]+)"/);
    if (srcMatch) out.push(srcMatch[1]);
  }
  return out;
}

function bootModules(source) {
  const names = [];
  const re = /\[((?:\s*'[A-Za-z]+'\s*,?)+)\]/g;
  let m;
  while ((m = re.exec(source)) !== null) {
    const inner = m[1].match(/'([A-Za-z]+)'/g) || [];
    for (const token of inner) names.push(token.replace(/'/g, ''));
  }
  return names;
}

function extractSymbols(html) {
  const symbols = [];
  const re = /<symbol\b([^>]*)>([\s\S]*?)<\/symbol>/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const idMatch = m[1].match(/\bid="([^"]+)"/);
    symbols.push({ id: idMatch ? idMatch[1] : null, attrs: m[1], body: m[2], raw: m[0] });
  }
  return symbols;
}

test('TH-10/M3-05 脚本序=期望序（Phase 2 子集按最终序）：catalog 先于 config、related-deck 在 deck 后、event-bus 先于 game、glyph-view 先于 render、hint-view 在 render 后 dex-view 前；新文件均存在并被加载', function () {
  const scripts = scriptSrcs();
  const unknown = scripts.filter(function (s) { return FINAL_ORDER.indexOf(s) === -1; });
  assert.deepEqual(unknown, [], 'index.html 出现未登记脚本: ' + unknown.join(', '));

  const missing = PHASE2_REQUIRED.filter(function (s) { return scripts.indexOf(s) === -1; });
  assert.deepEqual(missing, [], 'Phase 2 必需脚本未加载: ' + missing.join(', '));

  // 已出现脚本必须符合最终相对顺序（允许 P2/P3 模块尚未出现）
  const presentFinal = FINAL_ORDER.filter(function (s) { return scripts.indexOf(s) !== -1; });
  assert.deepEqual(scripts.filter(function (s) { return FINAL_ORDER.indexOf(s) !== -1; }), presentFinal, '脚本相对顺序必须符合 design §2.3 期望序');

  const pos = function (s) { return scripts.indexOf(s); };
  assert.ok(pos('src/core/catalog.js') < pos('src/core/config.js'), 'catalog 必须先于 config');
  assert.ok(pos('src/core/deck.js') < pos('src/core/related-deck.js') && pos('src/core/related-deck.js') < pos('src/core/scoring.js'), 'related-deck 必须在 deck 之后、scoring 之前');
  assert.ok(pos('src/core/event-bus.js') < pos('src/core/game.js'), 'event-bus 必须先于 game');
  assert.ok(pos('src/core/dex.js') < pos('src/render-model.js'), 'dex 必须先于 render-model');
  assert.ok(pos('src/glyph-view.js') < pos('src/render.js'), 'glyph-view 必须先于 render');
  assert.ok(pos('src/render.js') < pos('src/hint-view.js') && pos('src/hint-view.js') < pos('src/dex-view.js'), 'hint-view 必须在 render 之后、dex-view 之前');
  assert.ok(pos('src/render.js') < pos('src/dex-view.js'), 'dex-view 必须在 render 之后');
  assert.ok(pos('src/dex-view.js') < pos('src/input.js'), 'dex-view 必须在 input 之前');
  assert.equal(pos('src/main.js'), scripts.length - 1, 'main.js 必须最后加载');

  // 每个被加载的脚本文件必须真实存在
  for (const script of scripts) {
    assert.ok(fs.existsSync(path.join(ROOT, script)), '脚本文件不存在: ' + script);
  }
});

test('TH-10/M3-05 boot 清单一致：main.js 启动缺失断言覆盖所有已加载模块（含 Catalog/RelatedDeck/EventBus/Dex/GlyphView/HintView/DexView）', function () {
  const scripts = scriptSrcs();
  const names = bootModules(MAIN);
  assert.ok(names.length >= 10, 'main.js 应保留启动模块断言清单，实际解析到 ' + names.length + ' 项');

  for (const script of scripts) {
    const mod = SCRIPT_TO_MODULE[script];
    if (!mod) continue; // main.js 自身
    assert.ok(names.indexOf(mod) !== -1, 'main.js boot 清单缺少模块: ' + mod + '（对应 ' + script + '）');
  }
  // 关键新增模块显式断言
  for (const mod of ['Catalog', 'RelatedDeck', 'EventBus', 'Dex', 'GlyphView', 'HintView', 'DexView', 'RenderModel']) {
    assert.ok(names.indexOf(mod) !== -1, 'boot 清单必须含 ' + mod);
  }
  // 依赖断言：render.js 需 GlyphView；game.js 需 EventBus（源码级存在即可）
  assert.ok(MAIN.includes('GlyphView') || fs.readFileSync(path.join(SRC_DIR, 'render.js'), 'utf8').includes('GlyphView'), '应存在 GlyphView 依赖断言');
});

test('SYM-03 sprite 覆盖：18 个 dino-<id> symbol（id=Catalog.SPECIES.symbolId、viewBox 0 0 64 64、aria-hidden）；sprite 无 script/foreignObject/image/外部 href；emoji 面不走 SVG', function () {
  const symbols = extractSymbols(HTML);
  const expectedIds = Catalog.SPECIES.map(function (s) { return s.symbolId; });
  // 只锁 18 个恐龙 symbol；允许额外吉祥物（mascot-*）symbol（SPEC：吉祥物 1 SVG，aria-hidden）
  const dinoSymbols = symbols.filter(function (s) { return s.id && s.id.indexOf('dino-') === 0; });
  const otherSymbols = symbols.filter(function (s) { return !(s.id && s.id.indexOf('dino-') === 0); });
  assert.equal(dinoSymbols.length, 18, 'sprite 必须含 18 个 dino-<id> <symbol>，实际 ' + dinoSymbols.length);
  assert.deepEqual(dinoSymbols.map(function (s) { return s.id; }).sort(), expectedIds.slice().sort(), 'dino symbol id 必须与 18 个恐龙 symbolId 一一对应');
  for (const extra of otherSymbols) {
    assert.match(extra.id || '', /^mascot-/, 'sprite 额外 symbol 仅允许吉祥物 mascot-*: ' + extra.id);
  }

  for (const symbol of symbols) {
    assert.match(symbol.attrs, /viewBox="0 0 64 64"/, symbol.id + ' 必须 viewBox="0 0 64 64"');
    assert.equal(/<script\b/i.test(symbol.raw), false, symbol.id + ' 不得含 <script>');
    assert.equal(/<foreignObject\b/i.test(symbol.raw), false, symbol.id + ' 不得含 <foreignObject>');
    assert.equal(/<image\b/i.test(symbol.raw), false, symbol.id + ' 不得含 <image>');
    assert.equal(/\bhref\s*=\s*["']https?:/i.test(symbol.raw), false, symbol.id + ' 不得含外部 href');
    assert.equal(/\bxlink:href\s*=\s*["']https?:/i.test(symbol.raw), false, symbol.id + ' 不得含外部 xlink:href');
  }

  // sprite 容器：class 含 sprite + aria-hidden + 包含全部 symbol（Safari/读屏不读装饰图形）
  const spriteMatch = HTML.match(/<svg\b[^>]*class="[^"]*sprite[^"]*"[^>]*>[\s\S]*?<\/svg>/);
  assert.ok(spriteMatch, 'index.html 必须含内联 SVG sprite 容器（<svg class="sprite" ...>）');
  const sprite = spriteMatch[0];
  assert.match(sprite, /aria-hidden="true"/, 'sprite 根元素必须 aria-hidden="true"');
  assert.equal(/<script\b|<foreignObject\b|<image\b/i.test(sprite), false, 'sprite 内不得有 script/foreignObject/image');
  for (const id of expectedIds) {
    assert.ok(sprite.includes('id="' + id + '"'), 'sprite 缺少 symbol: ' + id);
  }
  // emoji 面不得画成 SVG symbol（6 环境 + 4 关联）
  for (const emojiFaceId of ['egg', 'palm', 'leaf', 'fish', 'meat', 'bone', 'flower', 'shield', 'track', 'grass']) {
    assert.equal(HTML.includes('id="' + emojiFaceId + '"'), false, 'emoji 面不应作为 SVG symbol: ' + emojiFaceId);
  }
});

test('TH-10 体积/行数：首屏（index+css+脚本）≤200KB（Lead 2026-12-22 修订自 170KB）、sprite ≤60KB、每 symbol ≤3KB；src/**/*.js 与 index.html 单文件 ≤500 行', function () {
  // Lead 2026-12-22 裁决：首屏未压缩预算 170KiB → 200KiB（204,800B）；测量口径不变
  // （index.html + styles/*.css + 全部 <script src> 未压缩字节；sprite ≤60KB / 每只 ≤3KB / 单文件 ≤500 行不变）。
  const scripts = scriptSrcs();
  const cssFiles = listFilesRecursive(path.join(ROOT, 'styles'), function (f) { return f.endsWith('.css'); });
  let firstScreenBytes = Buffer.byteLength(HTML_RAW, 'utf8');
  for (const css of cssFiles) firstScreenBytes += fs.statSync(css).size;
  for (const script of scripts) firstScreenBytes += fs.statSync(path.join(ROOT, script)).size;
  assert.ok(firstScreenBytes <= 200 * 1024, '首屏未压缩体积超预算（Lead 2026-12-22 修订为 200KB）：' + firstScreenBytes + ' bytes > ' + (200 * 1024));

  const spriteMatch = HTML.match(/<svg\b[^>]*class="[^"]*sprite[^"]*"[^>]*>[\s\S]*?<\/svg>/);
  assert.ok(spriteMatch, '缺少 sprite 容器');
  const spriteBytes = Buffer.byteLength(spriteMatch[0], 'utf8');
  assert.ok(spriteBytes <= 60 * 1024, 'sprite 体积超预算：' + spriteBytes + ' bytes > ' + (60 * 1024));

  for (const symbol of extractSymbols(HTML)) {
    const bytes = Buffer.byteLength(symbol.raw, 'utf8');
    assert.ok(bytes <= 3 * 1024, symbol.id + ' 单只 SVG 超 3KB：' + bytes + ' bytes');
  }

  // 单文件 ≤500 行：src 下所有 JS + index.html
  const jsFiles = listFilesRecursive(SRC_DIR, function (f) { return f.endsWith('.js'); });
  const overLimit = [];
  for (const file of jsFiles.concat([INDEX_PATH])) {
    const lines = fs.readFileSync(file, 'utf8').split('\n').length;
    if (lines > 500) overLimit.push(path.relative(ROOT, file) + '=' + lines);
  }
  assert.deepEqual(overLimit, [], '单文件超过 500 行：' + overLimit.join(', '));
});

test('TH-10/REG-05 依赖与键：新 core 模块 Node 可 require；无 mm.v1.dino.*；STORAGE_KEYS 仍两键；mm.v1.dex 仅由 dex.js 定义、未进 config', function () {
  const catalog = require('../src/core/catalog.js');
  const eventBus = require('../src/core/event-bus.js');
  const dex = require('../src/core/dex.js');
  assert.equal(typeof catalog.getFace, 'function');
  assert.equal(typeof eventBus.createEventBus, 'function');
  assert.equal(typeof dex.createDex, 'function');

  assert.deepEqual(Config.CONSTANTS.STORAGE_KEYS, {
    leaderboard: 'mm.v1.leaderboard',
    settings: 'mm.v1.settings',
  }, 'CONSTANTS.STORAGE_KEYS 必须仍恰两键（新键不进 config）');

  const allFiles = [INDEX_PATH, MAIN_PATH].concat(listFilesRecursive(SRC_DIR, function (f) { return f.endsWith('.js'); }));
  const joined = allFiles.map(function (f) { return stripJsComments(fs.readFileSync(f, 'utf8')); }).join('\n');
  assert.equal(joined.includes('mm.v1.dino.'), false, '不得出现 mm.v1.dino.* 键体系');
  const configText = stripJsComments(fs.readFileSync(path.join(SRC_DIR, 'core', 'config.js'), 'utf8'));
  for (const key of ['mm.v1.dex', 'mm.v1.leaderboard.assoc', 'mm.v1.daily']) {
    assert.equal(configText.includes(key), false, '新键不得写进 config.js: ' + key);
  }
  const dexText = stripJsComments(fs.readFileSync(path.join(SRC_DIR, 'core', 'dex.js'), 'utf8'));
  assert.ok(dexText.includes('mm.v1.dex'), 'dex.js 必须定义/使用 mm.v1.dex');
});

test('TH-09 README 同步：主名/副标/24 池构成（18 恐龙 SVG + 6 环境 emoji）/图鉴/新键/艺术化非科学复原/Emoji 11.0/已知限制/非目标句保留', function () {
  const required = [
    '恐龙翻翻乐',
    '翻开恐龙蛋，记住它在哪里',
    '18',
    '6 个环境',
    '图鉴',
    'mm.v1.dex',
    '艺术化',
    '非科学复原',
    'Emoji 11.0',
    'Safari',
    'Firefox',
    'file://',
    '无倒计时',
    '无失败',
    '无扣分',
    'node --test tests/',
  ];
  const missing = required.filter(function (text) { return !README.includes(text); });
  assert.deepEqual(missing, [], 'README 缺少主题/测试/已知限制/非目标关键信息: ' + missing.join('、'));
});

test('TH-04 非目标清理：index/src 无 M4 限时/M2 双人/M5 闯关/M6 道具/M7 三张 入口与文案；index 无内联 script/on* 事件', function () {
  const jsFiles = listFilesRecursive(SRC_DIR, function (f) { return f.endsWith('.js'); });
  const userText = HTML + '\n' + jsFiles.map(function (f) { return stripJsComments(fs.readFileSync(f, 'utf8')); }).join('\n');
  const forbidden = ['限时', '倒计时', '火山挑战', '生命值', '双人', '闯关', '三张配对', '道具'];
  for (const word of forbidden) {
    assert.equal(userText.includes(word), false, '范围外功能不应出现在 index/src 用户可见文案: ' + word);
  }
  // index 不得有内联脚本或内联事件属性（外部 <script src> 除外）
  const inlineScript = /<script(?![^>]*\bsrc=)[^>]*>/i.test(HTML);
  assert.equal(inlineScript, false, 'index.html 不得含内联 <script>');
  const inlineHandler = /\son[a-z]+\s*=\s*["']/i.test(HTML);
  assert.equal(inlineHandler, false, 'index.html 不得含内联 on* 事件属性');
});

test('M3-07 配对提示静态结构：HUD 内 #assoc-rule + #btn-assoc-hint（aria-expanded=false/aria-controls）；#assoc-hint 在 .board-wrap 内、10 对文本=buildHintViewModel、含 #btn-assoc-hint-close；CSS 绝对定位不参与布局；默认隐藏；非模态', function () {
  const RM = require('../src/render-model.js');
  const stylesDir = path.join(ROOT, 'styles');
  const css = listFilesRecursive(stylesDir, function (f) { return f.endsWith('.css'); })
    .map(function (f) { return fs.readFileSync(f, 'utf8'); }).join('\n');

  // 规则行（HUD 内，默认隐藏）+ 提示按钮
  const ruleTag = HTML.match(/<div\b[^>]*id="assoc-rule"[^>]*>/);
  assert.ok(ruleTag, 'index 必须含 #assoc-rule 规则行');
  assert.match(ruleTag[0], /\bhidden\b/, '#assoc-rule 默认 hidden（仅 assoc+playing/paused 显示）');
  const ruleBlock = HTML.match(/<div\b[^>]*id="assoc-rule"[^>]*>[\s\S]*?<\/div>/);
  assert.ok(ruleBlock && ruleBlock[0].includes('恐龙和它的宝贝是一对'), '#assoc-rule 必须含规则行文本「恐龙和它的宝贝是一对」');
  assert.ok(ruleBlock[0].includes('id="btn-assoc-hint"'), '#btn-assoc-hint 应在 HUD 规则行内');

  const btnTag = HTML.match(/<button\b[^>]*id="btn-assoc-hint"[^>]*>/);
  assert.ok(btnTag, 'index 必须含 #btn-assoc-hint 按钮');
  assert.match(btnTag[0], /type="button"/, '提示按钮必须是 button');
  assert.match(btnTag[0], /aria-expanded="false"/, '提示按钮默认 aria-expanded="false"');
  assert.match(btnTag[0], /aria-controls="assoc-hint"/, '提示按钮 aria-controls 指向 #assoc-hint');
  const btnBlock = HTML.match(/<button\b[^>]*id="btn-assoc-hint"[^>]*>[\s\S]*?<\/button>/);
  assert.ok(btnBlock && btnBlock[0].includes('配对提示'), '提示按钮文本=配对提示');

  // 覆盖层：位于 .board-wrap 内、默认 hidden、非模态、含 10 对与收起按钮
  assert.match(HTML, /<div class="board-wrap">[\s\S]*?id="assoc-hint"[\s\S]*?id="board"/, '#assoc-hint 必须位于 .board-wrap 内、棋盘之前');
  const hintTag = HTML.match(/<div\b[^>]*id="assoc-hint"[^>]*>/);
  assert.ok(hintTag, 'index 必须含 #assoc-hint 覆盖层');
  assert.match(hintTag[0], /\bhidden\b/, '#assoc-hint 默认 hidden（默认收起）');
  assert.equal(/role="dialog"/.test(hintTag[0]), false, '提示层非模态：不得 role="dialog"');
  assert.equal(/aria-modal/.test(hintTag[0]), false, '提示层非模态：不得 aria-modal');
  assert.equal(/\binert\b/.test(HTML), false, 'index 不得对提示层/背景使用 inert（非模态）');
  const hintViewSrc = fs.readFileSync(path.join(SRC_DIR, 'hint-view.js'), 'utf8');
  assert.equal(/aria-modal|role="dialog"/.test(hintViewSrc), false, 'hint-view 不得设置 dialog/aria-modal（非模态）');
  assert.equal(/\.inert\b|setAttribute\(['"]inert/.test(hintViewSrc), false, 'hint-view 不得 inert 背景');

  // 10 对静态文本与 VM 完全一致（顺序=RELATION_PAIRS；不泄露牌位）
  const listMatch = HTML.match(/<ul\b[^>]*id="assoc-hint-pairs"[^>]*>([\s\S]*?)<\/ul>/);
  assert.ok(listMatch, 'index 必须含 #assoc-hint-pairs 容器');
  const liTexts = [];
  const liRe = /<li\b[^>]*>([\s\S]*?)<\/li>/g;
  let mm;
  while ((mm = liRe.exec(listMatch[1])) !== null) liTexts.push(mm[1].replace(/<[^>]+>/g, '').trim());
  const vmTexts = RM.buildHintViewModel({ expanded: true }).pairs.map(function (p) { return p.text; });
  assert.deepEqual(liTexts, vmTexts, '#assoc-hint-pairs 10 对文本/顺序必须与 buildHintViewModel().pairs 一致');
  assert.equal(liTexts.length, 10);
  assert.equal(liTexts.some(function (t) { return /card|位置|第\s*\d+\s*张/.test(t); }), false, '提示文案不得泄露牌位');

  const closeTag = HTML.match(/<button\b[^>]*id="btn-assoc-hint-close"[^>]*>/);
  assert.ok(closeTag, 'index 必须含 #btn-assoc-hint-close 收起按钮');
  assert.match(closeTag[0], /type="button"/, '收起按钮必须是 button');
  const closeBlock = HTML.match(/<button\b[^>]*id="btn-assoc-hint-close"[^>]*>[\s\S]*?<\/button>/);
  assert.ok(closeBlock && closeBlock[0].includes('收起'), '收起按钮文本=收起');

  // CSS：覆盖层绝对定位覆盖 .board-wrap（不参与布局/不挤压棋盘）；.board-wrap 为定位上下文
  assert.match(css, /\.assoc-hint\s*\{[^}]*position:\s*absolute/, '.assoc-hint 必须 position:absolute（覆盖层，不参与布局）');
  assert.match(css, /\.assoc-hint\s*\{[^}]*inset:\s*0/, '.assoc-hint 必须 inset:0 覆盖棋盘区域');
  assert.match(css, /\.board-wrap\s*\{[^}]*position:\s*relative/, '.board-wrap 必须 position:relative（覆盖层定位上下文）');
  assert.equal(/\.board-wrap\s*\{[^}]*flex:\s*0/.test(css), false, '.board-wrap 不应因提示层改变 flex 布局');
});

test('M3-05/M3-07 关联入口/D4/模式宿主静态：index 含 #btn-start-assoc（aria-label/aria-describedby、无 disabled）与 #assoc-note D4 文案；main 含 supportsPairs D4 守卫/aria-disabled/assoc 重定向/activeMode/RelatedDeck/HintView；Esc hint 路由', function () {
  const D4_NOTE = '关联配对先开放 简单 / 普通 / 困难，挑战难度以后再来';
  // 入口：真实 button、可聚焦（不用 disabled），D4 用 aria-disabled 动态守卫
  const startAssocTag = HTML.match(/<button\b[^>]*id="btn-start-assoc"[^>]*>/);
  assert.ok(startAssocTag, 'index 必须含 #btn-start-assoc 入口');
  assert.match(startAssocTag[0], /type="button"/, '关联入口必须是真实 button');
  assert.match(startAssocTag[0], /aria-label="关联配对：恐龙找蛋"/, '关联入口 aria-label=关联配对：恐龙找蛋');
  assert.match(startAssocTag[0], /aria-describedby="assoc-note"/, '关联入口 aria-describedby=assoc-note');
  assert.equal(/\sdisabled(\s|=|>)/.test(startAssocTag[0]), false, '关联入口不得静态 disabled（D4 用 aria-disabled + no-op，保持 Tab 可达）');
  assert.equal(/aria-disabled="true"/.test(startAssocTag[0]), false, '静态 HTML 不应预设 aria-disabled=true（由 main 按难度动态设置）');
  const noteBlock = HTML.match(/<p\b[^>]*id="assoc-note"[^>]*>([\s\S]*?)<\/p>/);
  assert.ok(noteBlock, 'index 必须含 #assoc-note');
  assert.equal(noteBlock[1].trim(), D4_NOTE, '#assoc-note 文本=D4 提示（SPEC §2.3 原文）');
  assert.match(noteBlock[0], /\bhidden\b/, '#assoc-note 默认 hidden（仅 D4 时显示）');
  const assocBtnBlock = HTML.match(/<button\b[^>]*id="btn-start-assoc"[^>]*>[\s\S]*?<\/button>/);
  assert.ok(assocBtnBlock && assocBtnBlock[0].includes('恐龙找蛋'));

  // main：mode host / D4 守卫 / assoc 独立榜重定向 / 提示接线
  assert.ok(MAIN.includes('RelatedDeck'), 'main 必须使用 RelatedDeck（牌组/D4 守卫）');
  assert.ok(MAIN.includes('supportsPairs'), 'main 必须用 RelatedDeck.supportsPairs 做 D4 守卫');
  assert.ok(MAIN.includes('aria-disabled'), 'main 必须动态设置 aria-disabled（D4 禁用态）');
  assert.ok(MAIN.includes(D4_NOTE), 'main 必须含 D4 提示文案（点击 no-op 时播报）');
  assert.ok(MAIN.includes('mm.v1.leaderboard.assoc'), 'main 必须把 assoc 榜重定向到 mm.v1.leaderboard.assoc');
  assert.ok(MAIN.includes('createKeyRedirectStorage'), 'main 必须用 createKeyRedirectStorage 做模式隔离');
  assert.ok(MAIN.includes('activeMode'), 'main 必须维护 activeMode（assoc 返回菜单保持/每日重置 classic 由宿主控制）');
  assert.ok(MAIN.includes('HintView'), 'main 必须装配 HintView');
  assert.ok(MAIN.includes('hintView') && /hintView\.close\(true\)/.test(MAIN), 'main 必须在重开/切模式/结算/暂停等事件静默自动收起提示（close(true)）');
  assert.ok(MAIN.includes('buildHintAnnouncement') || MAIN.includes('hintView'), '提示展开/收起播报由 main/hint-view 接线');

  // render/input/hint-view：getTopmostModal 含 hint；Esc 优先级 confirm>dex>hint>FSM；hint-view 非模态导出
  const renderSrc = fs.readFileSync(path.join(SRC_DIR, 'render.js'), 'utf8');
  assert.ok(renderSrc.includes('getTopmostModal'), 'render 必须暴露 getTopmostModal');
  assert.ok(renderSrc.includes('resolveModal') && renderSrc.includes('hintOpen'), 'getTopmostModal 必须基于 RM.resolveModal({confirm,dex,hint})');
  const inputSrc = fs.readFileSync(path.join(SRC_DIR, 'input.js'), 'utf8');
  assert.ok(inputSrc.includes('getTopmostModal'), 'input 必须使用 renderer.getTopmostModal 决定 Esc 优先级');
  assert.ok(/top === 'hint'/.test(inputSrc), 'input 必须在 Esc 中优先关闭 hint（confirm>dex>hint>FSM）');
  assert.ok(inputSrc.includes('closeHint'), 'input 必须调用 actions.closeHint（hint 打开时 Esc 不暂停）');
  const hintViewSrc = fs.readFileSync(path.join(SRC_DIR, 'hint-view.js'), 'utf8');
  assert.ok(hintViewSrc.includes('createHintView'), 'hint-view.js 必须导出 createHintView');
  assert.ok(hintViewSrc.includes('MM.Platform.HintView'), 'hint-view.js 必须挂 MM.Platform.HintView');
  assert.ok(/sync\s*:/.test(hintViewSrc) && /close\s*:/.test(hintViewSrc) && /isOpen\s*:/.test(hintViewSrc), 'hint-view 必须提供 sync/close/isOpen（自动收起与 Esc 判定）');
  assert.ok(hintViewSrc.includes('aria-expanded'), 'hint-view 必须同步 aria-expanded');
});
