'use strict';

/**
 * 静态接线/工程约束：TH-09/TH-10、TH-03/SYM-03、REG-05（Phase 1：主题+M1；Phase 2 增 M3 脚本/提示；M8 未交付 N/A；v4 兼容性修复：内联 data URI 图片字形（DSH HTML 预览 blob/沙箱兼容），Lead 2026-12-23）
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

// v3 真 3D 素材（Lead 2026-12-23）：19 张本地 WebP 图片精灵（18 恐龙 + 吉祥物），首屏含 assets 预算 260 KiB
const ASSETS_DIR = path.join(ROOT, 'assets', 'dino');
const BUDGET_FIRST_SCREEN_V3 = 260 * 1024; // 266,240 B；旧 200KiB（Lead 2026-12-22）随 v3 素材修订
const ASSETS_TOTAL_MAX = 86000;
const SINGLE_ASSET_MAX = 6000;
const ASSET_COUNT = 19;

function assetFiles() {
  if (!fs.existsSync(ASSETS_DIR)) return [];
  return fs.readdirSync(ASSETS_DIR).sort();
}

function assetBytesTotal() {
  return assetFiles().reduce(function (sum, f) { return sum + fs.statSync(path.join(ASSETS_DIR, f)).size; }, 0);
}

/** 读取 WebP VP8X 头：RIFF/WEBP/VP8X、flags（offset 20，含 alpha 0x10）、宽高（offset 24/27 各 3 字节 LE +1） */
function webpInfo(file) {
  const buf = fs.readFileSync(file);
  const info = {
    file: path.basename(file),
    bytes: buf.length,
    riff: buf.toString('ascii', 0, 4),
    webp: buf.toString('ascii', 8, 12),
    chunk: buf.toString('ascii', 12, 16),
    flags: buf.length > 20 ? buf[20] : 0,
    width: null,
    height: null,
  };
  if (buf.length >= 30) {
    info.width = buf.readUIntLE(24, 3) + 1;
    info.height = buf.readUIntLE(27, 3) + 1;
  }
  return info;
}

/** index 中所有 <image href="..."> 引用（v3 图片精灵） */
function assetImageRefs() {
  const refs = [];
  const re = /<image\b[^>]*\bhref="([^"]+)"/g;
  let m;
  while ((m = re.exec(HTML_RAW)) !== null) refs.push(m[1]);
  return refs;
}

// 交付口径脚本序（23 脚本）；v4 新增 src/dino-assets.js（内联 WebP data URI，须在 glyph-view 之前）；未来 M8 若交付再补 src/core/daily.js（当前 N/A、无此文件，不列入）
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
  'src/render-model.js',
  'src/storage.js',
  'src/audio.js',
  'src/fx.js',
  'src/dino-assets.js',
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
  'src/storage.js', 'src/audio.js', 'src/fx.js', 'src/dino-assets.js', 'src/glyph-view.js', 'src/render.js', 'src/hint-view.js',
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

test('TH-10/M3-05 脚本序=期望序（Phase 2 子集按最终序）：catalog 先于 config、related-deck 在 deck 后、event-bus 先于 game、dino-assets 在 fx 后 glyph-view 前、glyph-view 先于 render、hint-view 在 render 后 dex-view 前；新文件均存在并被加载', function () {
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
  assert.ok(pos('src/fx.js') < pos('src/dino-assets.js') && pos('src/dino-assets.js') < pos('src/glyph-view.js'), 'dino-assets 必须在 fx 之后、glyph-view 之前（v4 内联 data URI 先于 glyph-view）');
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

test('TH-10/M3-05 boot 清单一致：main.js 启动缺失断言覆盖所有已加载模块（含 Catalog/RelatedDeck/EventBus/Dex/DinoAssets/GlyphView/HintView/DexView）', function () {
  const scripts = scriptSrcs();
  const names = bootModules(MAIN);
  assert.ok(names.length >= 10, 'main.js 应保留启动模块断言清单，实际解析到 ' + names.length + ' 项');

  for (const script of scripts) {
    if (script === 'src/dino-assets.js') {
      // v4：DinoAssets 为全局映射（非模块数组），main 用 MM.DinoAssets 独立断言
      assert.ok(MAIN.includes('DinoAssets'), 'main boot 清单必须含 DinoAssets（MM.DinoAssets）');
      continue;
    }
    const mod = SCRIPT_TO_MODULE[script];
    if (!mod) continue; // main.js 自身
    assert.ok(names.indexOf(mod) !== -1, 'main.js boot 清单缺少模块: ' + mod + '（对应 ' + script + '）');
  }
  assert.ok(MAIN.includes('MM.DinoAssets') || MAIN.includes('DinoAssets'), 'main 必须断言 MM.DinoAssets 存在');
  // 关键新增模块显式断言
  for (const mod of ['Catalog', 'RelatedDeck', 'EventBus', 'Dex', 'GlyphView', 'HintView', 'DexView', 'RenderModel']) {
    assert.ok(names.indexOf(mod) !== -1, 'boot 清单必须含 ' + mod);
  }
  // 依赖断言：render.js 需 GlyphView；game.js 需 EventBus（源码级存在即可）
  assert.ok(MAIN.includes('GlyphView') || fs.readFileSync(path.join(SRC_DIR, 'render.js'), 'utf8').includes('GlyphView'), '应存在 GlyphView 依赖断言');
});

test('SYM-03 内联图片字形：src/dino-assets.js 19 键（18 dino-<id>+mascot-jiao）、data:image/webp;base64 解码与 assets/dino/<file>.webp 逐字节一致、总≤86,000B/单只≤6,000B、无外链/协议相对/javascript:/非 webp data；MM.DinoAssets + img[data-dino] 自动注入；index 无 sprite/symbol/use/image/assets 运行时/data:', function () {
  const DinoAssets = require('../src/dino-assets.js');
  const srcPath = path.join(SRC_DIR, 'dino-assets.js');
  assert.ok(fs.existsSync(srcPath), 'src/dino-assets.js 必须存在（内联 WebP 映射，DSH 预览 blob/沙箱兼容）');
  const src = fs.readFileSync(srcPath, 'utf8');
  const srcNoComments = stripJsComments(src);

  // 19 键：18 dino-<id>（= Catalog.SPECIES.symbolId）+ mascot-jiao
  const expectedKeys = Catalog.SPECIES.map(function (s) { return s.symbolId; }).concat(['mascot-jiao']).sort();
  const keys = Object.keys(DinoAssets).sort();
  assert.equal(keys.length, ASSET_COUNT, 'MM.DinoAssets 必须恰 19 键（18 恐龙 + mascot-jiao），实际 ' + keys.length);
  assert.deepEqual(keys, expectedKeys, 'DinoAssets 键必须=18 恐龙 symbolId + mascot-jiao');

  let total = 0;
  let max = { key: '', bytes: 0 };
  for (const key of keys) {
    const value = DinoAssets[key];
    assert.equal(typeof value, 'string', key + ' 映射值必须为字符串 data URI');
    assert.ok(value.indexOf('data:image/webp;base64,') === 0, key + ' 必须为 data:image/webp;base64, 前缀');
    const b64 = value.slice('data:image/webp;base64,'.length);
    assert.match(b64, /^[A-Za-z0-9+/]+={0,2}$/, key + ' base64 负载必须合法');
    const decoded = Buffer.from(b64, 'base64');
    const file = key === 'mascot-jiao' ? 'mascot-jiao.webp' : key.replace(/^dino-/, '') + '.webp';
    const disk = fs.readFileSync(path.join(ASSETS_DIR, file));
    assert.ok(decoded.equals(disk), key + ' 内联解码必须与 assets/dino/' + file + ' 逐字节一致');
    assert.ok(decoded.length > 0, key + ' 解码不得为空');
    assert.ok(decoded.length <= SINGLE_ASSET_MAX, key + ' 解码超单只 ≤6,000B：' + decoded.length);
    total += decoded.length;
    if (decoded.length > max.bytes) max = { key: key, bytes: decoded.length };
  }
  assert.equal(total, assetBytesTotal(), 'DinoAssets 解码总量必须等于 assets/dino 源文件总量');
  assert.ok(total <= ASSETS_TOTAL_MAX, '内联 WebP 总量超 ≤86,000B：' + total + ' bytes（最大 ' + max.key + '=' + max.bytes + 'B）');
  assert.ok(max.bytes <= SINGLE_ASSET_MAX, '最大单只超 ≤6,000B：' + max.key + '=' + max.bytes);

  // 源码安全：无外链/协议相对/javascript:/常量数据路径；所有 data: 均为 webp base64；无 innerHTML
  assert.equal(/https?:\/\//i.test(src), false, 'dino-assets.js 不得含 http(s) 外链');
  assert.equal(/javascript:/i.test(src), false, 'dino-assets.js 不得含 javascript: URL');
  assert.equal(src.includes('assets/dino'), false, 'dino-assets.js 不得引用运行时 assets/dino 路径（纯内联）');
  assert.equal(src.includes('innerHTML'), false, 'dino-assets.js 不得使用 innerHTML');
  const dataTokens = src.match(/data:[a-z0-9+./;=,-]+/gi) || [];
  assert.ok(dataTokens.length >= ASSET_COUNT, 'dino-assets.js 必须含 19 个 data: URI');
  for (const token of dataTokens) {
    assert.ok(token.toLowerCase().indexOf('data:image/webp;base64,') === 0, 'dino-assets.js 的 data: 仅允许 data:image/webp;base64,：' + token.slice(0, 40));
  }
  // API + 自动注入：MM.DinoAssets 映射 + querySelectorAll('img[data-dino]') → setAttribute('src', …)
  assert.ok(src.includes('MM.DinoAssets'), 'dino-assets.js 必须挂 MM.DinoAssets');
  assert.ok(srcNoComments.includes('img[data-dino]') && srcNoComments.includes('querySelectorAll'), 'dino-assets.js 必须自动注入 img[data-dino]');
  assert.ok(/setAttribute\(\s*['"]src['"]/.test(srcNoComments) || /\.src\s*=\s*A\[/.test(srcNoComments), '自动注入必须设置 img.src = DinoAssets[key]');
  assert.ok(src.includes('DOMContentLoaded') || src.includes('readyState'), '自动注入需兼容 DOM 就绪时机（DOMContentLoaded/readyState）');

  // index：彻底去 sprite/symbol/use/image；无 assets/ 运行时引用；无 data:（静态 img 用 data-dino 注入）
  assert.equal(/<symbol\b/i.test(HTML), false, 'index 不得再含 <symbol>（v4 去 sprite）');
  assert.equal(/class="[^"]*\bsprite\b[^"]*"/.test(HTML), false, 'index 不得再含 .sprite 容器');
  assert.equal(/<use\b/i.test(HTML), false, 'index 不得再含 <use>（v4 去 sprite/<use>）');
  assert.equal(/<image\b/i.test(HTML), false, 'index 不得再含 <image>（v4 去 <image>）');
  assert.equal(/xlink:href/i.test(HTML), false, 'index 不得含 xlink:href');
  assert.equal(HTML.includes('assets/'), false, 'index 不得含 assets/ 运行时引用（素材由 src/dino-assets.js 内联注入）');
  assert.equal(/\bdata:[a-z]/i.test(HTML), false, 'index 不得内联 data: URI（静态 img 仅 data-dino，由 DinoAssets 注入）');
  // 脚本序：dino-assets 在 glyph-view 之前（脚本序测试另行断言）
  assert.ok(scriptSrcs().indexOf('src/dino-assets.js') !== -1, 'index 必须加载 src/dino-assets.js');
});

test('SYM-03/TH-10 v4 素材源文件：assets/dino 恰 19 个 .webp（18 物种+mascot-jiao；无多余/缺失/孤儿）；RIFF/WEBP/VP8X、144×144（offset 24/27 LE+1）、alpha flag 0x10；总 ≤86,000B、单只 ≤6,000B；全部逐字节内联于 dino-assets.js', function () {
  const DinoAssets = require('../src/dino-assets.js');
  assert.ok(fs.existsSync(ASSETS_DIR), 'assets/dino 源文件目录必须保留');
  const files = assetFiles();
  const expected = Catalog.SPECIES.map(function (s) { return s.id + '.webp'; }).concat(['mascot-jiao.webp']).sort();
  assert.equal(files.length, ASSET_COUNT, 'assets/dino 必须恰 19 个文件，实际 ' + files.length + '：' + files.join(','));
  assert.deepEqual(files.slice().sort(), expected, 'assets/dino 文件必须=18 恐龙（物种 id.webp）+ mascot-jiao.webp，无多余/缺失');
  assert.equal(files.every(function (f) { return f.endsWith('.webp'); }), true, 'assets/dino 仅允许 .webp 文件');

  let total = 0;
  let max = { file: '', bytes: 0 };
  for (const file of files) {
    const full = path.join(ASSETS_DIR, file);
    const st = fs.statSync(full);
    assert.ok(st.size > 0, file + ' 不得为空');
    assert.ok(st.size <= SINGLE_ASSET_MAX, file + ' 超单只 ≤6,000B：' + st.size);
    total += st.size;
    if (st.size > max.bytes) max = { file: file, bytes: st.size };
    const info = webpInfo(full);
    assert.equal(info.riff, 'RIFF', file + ' 必须 RIFF 容器（字节 0..3）');
    assert.equal(info.webp, 'WEBP', file + ' 必须 WEBP（字节 8..11）');
    assert.equal(info.chunk, 'VP8X', file + ' 必须 VP8X 扩展头（字节 12..15，含 alpha/尺寸）');
    assert.equal(info.flags & 0x10, 0x10, file + ' VP8X flags（offset 20）bit 0x10 必须置位（含 alpha）');
    assert.equal(info.width, 144, file + ' 必须宽 144（VP8X offset 24 三字节 LE +1）');
    assert.equal(info.height, 144, file + ' 必须高 144（VP8X offset 27 三字节 LE +1）');
    // 无孤儿/缺失：每个源文件必须逐字节内联于 DinoAssets，且无多余键
    const key = file === 'mascot-jiao.webp' ? 'mascot-jiao' : 'dino-' + file.replace(/\.webp$/, '');
    assert.ok(typeof DinoAssets[key] === 'string', 'assets/dino/' + file + ' 必须在 DinoAssets 中有对应键 ' + key + '（无孤儿文件）');
    const decoded = Buffer.from(DinoAssets[key].slice('data:image/webp;base64,'.length), 'base64');
    assert.ok(decoded.equals(fs.readFileSync(full)), file + ' 内联字节必须与源文件逐字节一致');
  }
  assert.ok(total <= ASSETS_TOTAL_MAX, 'assets/dino 总量超 ≤86,000B：' + total + ' bytes');
  assert.ok(total > 0, 'assets/dino 不得为空');
  assert.equal(Object.keys(DinoAssets).length, files.length, 'DinoAssets 键数必须等于 assets/dino 文件数（无缺失/无多余）');
});

test('TH-10 体积/行数：首屏（index+css+全部 script，含内联 WebP data URI）≤300KiB（Lead 2026-12-23 修订；旧 260KiB/200KiB/内联 sprite 口径废弃）、assets 源文件≤86,000B/单只≤6,000B/19 个；src/**/*.js 与 index.html 单文件 ≤500 行', function () {
  // Lead 2026-12-23 裁决（v4 兼容性修复）：DSH HTML 预览 blob/沙箱无法加载相对图片 →
  // 19 张 WebP 以 base64 data URI 内联进 src/dino-assets.js；首屏未压缩口径 = index.html + styles/*.css + 全部 <script src>（含 dino-assets.js 内联数据）≤ 300 KiB（307,200B）；
  // 旧 260KiB（Lead 2026-12-23 v3，含 assets 外部文件）/200KiB（2026-12-22）/内联 sprite ≤60KB/每 symbol ≤3KB 口径废弃；assets/dino 源文件保留并单独校验 ≤86,000B。
  const scripts = scriptSrcs();
  const cssFiles = listFilesRecursive(path.join(ROOT, 'styles'), function (f) { return f.endsWith('.css'); });
  const indexBytes = Buffer.byteLength(HTML_RAW, 'utf8');
  let cssBytes = 0;
  for (const css of cssFiles) cssBytes += fs.statSync(css).size;
  let scriptBytes = 0;
  for (const script of scripts) scriptBytes += fs.statSync(path.join(ROOT, script)).size;
  const dinoAssetsBytes = fs.statSync(path.join(SRC_DIR, 'dino-assets.js')).size;
  assert.ok(scripts.indexOf('src/dino-assets.js') !== -1, '首屏统计必须含 src/dino-assets.js（内联 data URI）');
  const firstScreenBytes = indexBytes + cssBytes + scriptBytes;
  assert.ok(
    firstScreenBytes <= 300 * 1024,
    '首屏未压缩体积（index+css+全部 script，含内联 data URI）超预算（Lead 2026-12-23 修订为 300KiB）：' + firstScreenBytes + ' bytes > ' + (300 * 1024) +
      '（index ' + indexBytes + ' + css ' + cssBytes + ' + scripts ' + scriptBytes + '，其中 dino-assets.js ' + dinoAssetsBytes + '）'
  );

  // 素材源文件预算（不重复计入首屏；运行时用内联副本）：19 个 webp；总 ≤86,000B；单只 ≤6,000B
  const files = assetFiles();
  assert.equal(files.length, ASSET_COUNT, 'assets/dino 必须恰 19 个 .webp，实际 ' + files.length);
  const assetsBytes = assetBytesTotal();
  assert.ok(assetsBytes <= ASSETS_TOTAL_MAX, 'assets/dino 总量超 ≤86,000B：' + assetsBytes + ' bytes');
  for (const file of files) {
    const size = fs.statSync(path.join(ASSETS_DIR, file)).size;
    assert.ok(size <= SINGLE_ASSET_MAX, file + ' 超单只 ≤6,000B：' + size);
  }

  // 单文件 ≤500 行：src 下所有 JS（含 dino-assets.js）+ index.html（render.js 499 行临界）
  const jsFiles = listFilesRecursive(SRC_DIR, function (f) { return f.endsWith('.js'); });
  const overLimit = [];
  for (const file of jsFiles.concat([INDEX_PATH])) {
    const lines = fs.readFileSync(file, 'utf8').split('\n').length;
    if (lines > 500) overLimit.push(path.relative(ROOT, file) + '=' + lines);
  }
  assert.deepEqual(overLimit, [], '单文件超过 500 行：' + overLimit.join(', '));
  assert.ok(fs.readFileSync(INDEX_PATH, 'utf8').split('\n').length <= 500, 'index.html 必须 ≤500 行');
  assert.ok(fs.readFileSync(path.join(SRC_DIR, 'render.js'), 'utf8').split('\n').length <= 500, 'render.js 必须 ≤500 行');
  assert.ok(fs.readFileSync(path.join(SRC_DIR, 'dino-assets.js'), 'utf8').split('\n').length <= 500, 'dino-assets.js 必须 ≤500 行');
});

test('TH-03/SYM-03/TH-10 菜单/图鉴/glyph-view 内联图片字形静态：.title__mascot img(data-dino=mascot-jiao; alt=""; aria-hidden; draggable=false)+64px；.dex-empty__art img；h1=恐龙翻翻乐；glyph-view 创建 <img class="glyph__img"> 读 MM.DinoAssets + data-glyph-ref + 缺图兜底 "?" + emoji 保留 + 无 <use>/innerHTML；CSS .glyph__img object-fit:contain；.dex-slot__art 64px/锁定 44px', function () {
  const css = listFilesRecursive(path.join(ROOT, 'styles'), function (f) { return f.endsWith('.css'); })
    .map(function (f) { return fs.readFileSync(f, 'utf8'); }).join('\n');

  // 菜单标题：h1 文本仍「恐龙翻翻乐」；角角为 <img data-dino> 装饰（64px + aria-hidden + alt=""）
  const h1 = HTML.match(/<h1\b[^>]*id="menu-title"[^>]*>([\s\S]*?)<\/h1>/);
  assert.ok(h1, 'index 必须含 #menu-title h1');
  const h1Text = h1[1].replace(/<[^>]+>/g, '').replace(/\s+/g, '');
  assert.equal(h1Text, '恐龙翻翻乐', 'h1 文本必须仍为「恐龙翻翻乐」（.title__mascot 为装饰 img，不计文本）');
  const mascotTag = HTML.match(/<img\b[^>]*class="[^"]*\btitle__mascot\b[^"]*"[^>]*>/);
  assert.ok(mascotTag, 'index 必须含 <img class="title__mascot">（菜单角角，v4 去 sprite/<use>）');
  assert.match(mascotTag[0], /data-dino="mascot-jiao"/, '.title__mascot 必须 data-dino="mascot-jiao"（由 DinoAssets 注入 data URI）');
  assert.match(mascotTag[0], /alt=""/, '.title__mascot 必须 alt=""（装饰图）');
  assert.match(mascotTag[0], /aria-hidden="true"/, '.title__mascot 必须 aria-hidden="true"');
  assert.match(mascotTag[0], /draggable="false"/, '.title__mascot 必须 draggable="false"');
  assert.equal(/\bsrc="assets\//.test(mascotTag[0]), false, '.title__mascot 不得静态引用 assets/ 相对路径（DSH 预览/沙箱加载不到）');
  assert.equal(/\bsrc=/.test(mascotTag[0]), false, '.title__mascot 静态不应写 src（由 DinoAssets 自动注入 data URI）');

  // 图鉴空态：<img class="dex-empty__art" data-dino="mascot-jiao" …>
  const dexEmptyTag = HTML.match(/<img\b[^>]*class="[^"]*\bdex-empty__art\b[^"]*"[^>]*>/);
  assert.ok(dexEmptyTag, '图鉴空态必须为 <img class="dex-empty__art">（v4 去 sprite/<use>）');
  assert.match(dexEmptyTag[0], /data-dino="mascot-jiao"/, '.dex-empty__art 必须 data-dino="mascot-jiao"');
  assert.match(dexEmptyTag[0], /alt=""/, '.dex-empty__art 必须 alt=""');
  assert.match(dexEmptyTag[0], /aria-hidden="true"/, '.dex-empty__art 必须 aria-hidden="true"');
  assert.match(dexEmptyTag[0], /draggable="false"/, '.dex-empty__art 必须 draggable="false"');
  assert.equal(/\bsrc="assets\//.test(dexEmptyTag[0]), false, '.dex-empty__art 不得静态引用 assets/ 相对路径');

  // CSS：mascot 64px；dex-empty/dex-slot art；.glyph__img object-fit:contain（卡片/图鉴）
  const titleCss = css.match(/\.title__mascot\s*\{[^}]*\}/);
  assert.ok(titleCss, 'CSS 必须定义 .title__mascot');
  assert.match(titleCss[0], /width:\s*64px/, '.title__mascot 宽必须 64px');
  assert.match(titleCss[0], /height:\s*64px/, '.title__mascot 高必须 64px');
  assert.match(titleCss[0], /object-fit:\s*contain/, '.title__mascot 必须 object-fit:contain（适配 img）');
  const artCss = css.match(/\.dex-slot__art\s*\{[^}]*\}/);
  assert.ok(artCss, 'CSS 必须定义 .dex-slot__art');
  assert.match(artCss[0], /width:\s*64px/, '.dex-slot__art 解锁宽必须 64px');
  assert.match(artCss[0], /height:\s*64px/, '.dex-slot__art 解锁高必须 64px');
  const lockedCss = css.match(/\.dex-slot\.is-locked\s+\.dex-slot__art\s*\{[^}]*\}/);
  assert.ok(lockedCss, 'CSS 必须定义 .dex-slot.is-locked .dex-slot__art');
  assert.match(lockedCss[0], /width:\s*44px/, '锁定态 .dex-slot__art 宽必须 44px');
  assert.match(lockedCss[0], /height:\s*44px/, '锁定态 .dex-slot__art 高必须 44px');
  const emptyArtCss = css.match(/\.dex-empty__art\s*\{[^}]*\}/);
  assert.ok(emptyArtCss, 'CSS 必须定义 .dex-empty__art（img 适配）');
  assert.match(emptyArtCss[0], /object-fit:\s*contain/, '.dex-empty__art 必须 object-fit:contain');
  const cardGlyphCss = css.match(/\.card__symbol\s+\.glyph__img\s*\{[^}]*\}/);
  assert.ok(cardGlyphCss, 'CSS 必须定义 .card__symbol .glyph__img');
  assert.match(cardGlyphCss[0], /object-fit:\s*contain/, '卡片 .glyph__img 必须 object-fit:contain');
  const dexGlyphCss = css.match(/\.dex-slot__art\s+\.glyph__img\s*\{[^}]*\}/);
  assert.ok(dexGlyphCss, 'CSS 必须定义 .dex-slot__art .glyph__img');
  assert.match(dexGlyphCss[0], /object-fit:\s*contain/, '图鉴 .glyph__img 必须 object-fit:contain');

  // glyph-view：创建 <img class="glyph__img" src=data URI data-glyph-ref=… alt="" aria-hidden draggable=false>；读 DinoAssets；缺图 '?'；emoji 保留；无 <use>/innerHTML
  const gv = fs.readFileSync(path.join(SRC_DIR, 'glyph-view.js'), 'utf8');
  const gvNo = stripJsComments(gv);
  assert.ok(/createElement\(\s*['"]img['"]\s*\)/.test(gvNo), 'glyph-view 必须 createElement("img") 创建图片字形');
  assert.ok(gvNo.includes("'glyph__img'") || gvNo.includes('"glyph__img"'), 'glyph-view 必须设置 class="glyph__img"');
  assert.ok(gvNo.includes('DinoAssets'), 'glyph-view 必须读取 MM.DinoAssets 内联映射');
  assert.ok(gvNo.includes('data-glyph-ref'), 'glyph-view 必须写 data-glyph-ref');
  assert.ok(/setAttribute\(\s*['"]alt['"]\s*,\s*['"]['"]\s*\)/.test(gvNo), 'glyph-view img 必须 alt=""');
  assert.ok(gvNo.includes('aria-hidden'), 'glyph-view img 必须 aria-hidden="true"');
  assert.ok(gvNo.includes('draggable'), 'glyph-view img 必须 draggable="false"');
  assert.ok(/createTextNode\(\s*['"]\?['"]\s*\)/.test(gvNo), 'glyph-view 缺资产兜底必须渲染 "?"');
  assert.ok(gvNo.includes('glyphText') && gvNo.includes('createTextNode'), 'glyph-view emoji 路径必须保留（文本节点）');
  assert.equal(/createElementNS/.test(gvNo), false, 'glyph-view 不得再使用 createElementNS（v4 去 SVG/<use>）');
  assert.equal(/['"]use['"]/.test(gvNo), false, 'glyph-view 不得再创建 <use>');
  assert.equal(/xlink:href/.test(gvNo), false, 'glyph-view 不得再写 xlink:href');
  assert.equal(/innerHTML/.test(gvNo), false, 'glyph-view 不得使用 innerHTML');
  assert.equal(/assets\/dino|\.webp/.test(gvNo), false, 'glyph-view 不得引用 assets/ 或 .webp 路径（应使用 DinoAssets 内联 data URI）');
  assert.equal(/data:image/.test(gvNo), false, 'glyph-view 不得硬编码 data URI（统一从 MM.DinoAssets 取）');

  // index/src 运行时不引用外部 assets 路径（assets 仅作源文件保留）
  assert.equal(/<img\b[^>]*\bsrc="assets\//i.test(HTML), false, 'index 不得以 <img src="assets/…"> 加载素材（DSH 预览不可用）');
  const srcJoined = listFilesRecursive(SRC_DIR, function (f) { return f.endsWith('.js'); })
    .map(function (f) { return stripJsComments(fs.readFileSync(f, 'utf8')); }).join('\n');
  assert.equal(srcJoined.includes('assets/dino'), false, 'src 运行时不得引用 assets/dino（素材已内联进 dino-assets.js）');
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

test('TH-09 README 同步：主名/副标/24 池构成（18 内联 WebP / data URI 图片字形 + 6 个环境 emoji）/图鉴/新键/艺术化非科学复原/Emoji 11.0/已知限制/非目标句/DSH 预览兼容/300 KiB 保留', function () {
  const required = [
    '恐龙翻翻乐',
    '翻开恐龙蛋，记住它在哪里',
    '18',
    '6 个环境',
    // v4（V4-02 评审小修）：24 池构成必须写明「内联 WebP / data URI 图片」而非旧「内联 SVG」；并锁定 DSH 预览兼容与 300 KiB 预算口径
    '内联 WebP',
    'data URI',
    '图片',
    'DSH',
    '300 KiB',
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

// ---------------------------------------------------------------------------
// v4 glyph-view 行为（Node 假 DOM；不依赖 jsdom）：内联图片字形 / 幂等 / 缺图兜底 / emoji
// ---------------------------------------------------------------------------

function makeGlyphDom() {
  const created = [];
  function makeEl(tag) {
    const el = {
      nodeType: 1,
      tagName: String(tag).toUpperCase(),
      className: '',
      attrs: {},
      nextSibling: null,
      setAttribute: function (k, v) { this.attrs[k] = String(v); },
      getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    };
    created.push(el);
    return el;
  }
  function makeText(t) {
    const n = { nodeType: 3, textContent: String(t), nextSibling: null };
    created.push(n);
    return n;
  }
  const doc = { createElement: makeEl, createTextNode: makeText, created: created };
  const container = {
    firstChild: null,
    ownerDocument: doc,
    _children: [],
    appendChild: function (n) {
      n.nextSibling = null;
      if (this.firstChild === null) {
        this.firstChild = n;
      } else {
        let cur = this.firstChild;
        while (cur.nextSibling) cur = cur.nextSibling;
        cur.nextSibling = n;
      }
      this._children.push(n);
      return n;
    },
    removeChild: function (n) {
      const i = this._children.indexOf(n);
      if (i >= 0) this._children.splice(i, 1);
      for (let idx = 0; idx < this._children.length; idx += 1) {
        this._children[idx].nextSibling = idx + 1 < this._children.length ? this._children[idx + 1] : null;
      }
      this.firstChild = this._children[0] || null;
      if (i >= 0) n.nextSibling = null;
      return n;
    },
    get textContent() {
      return this._children.map(function (c) { return c.nodeType === 3 ? c.textContent : ''; }).join('');
    },
  };
  return { container: container, doc: doc };
}

const GV_PATH = require.resolve('../src/glyph-view.js');
const REAL_DINO_ASSETS = require('../src/dino-assets.js');

function loadGlyphView(dinoAssets) {
  globalThis.MM = { Platform: {}, DinoAssets: dinoAssets };
  delete require.cache[GV_PATH];
  require('../src/glyph-view.js');
  return globalThis.MM.Platform.GlyphView;
}

function unloadGlyphView() {
  delete globalThis.MM;
  delete require.cache[GV_PATH];
}

test('SYM-03 glyph-view 内联图片字形行为（假 DOM）：DinoAssets[ref] → <img class="glyph__img" src=data URI alt="" aria-hidden="true" draggable="false" data-glyph-ref=ref>；同 ref 重复 apply 幂等不重建；切换 ref/emoji 清空后唯一子节点', function () {
  const GV = loadGlyphView(REAL_DINO_ASSETS);
  try {
    assert.equal(typeof GV.apply, 'function', 'GlyphView 必须暴露 apply(container, glyph)');
    const dom = makeGlyphDom();
    const c = dom.container;

    // ① 恐龙面（kind:'svg' + ref 存在于 MM.DinoAssets）→ <img> 内联 data URI
    GV.apply(c, { kind: 'svg', ref: 'dino-trex' });
    assert.equal(c._children.length, 1, '容器必须恰有 1 个子节点');
    const img = c.firstChild;
    assert.equal(img.nodeType, 1);
    assert.equal(img.tagName.toLowerCase(), 'img', '恐龙面必须渲染为 <img>（v4 去 SVG/<use>）');
    assert.equal(img.className, 'glyph__img', 'img 必须 class="glyph__img"');
    assert.equal(img.getAttribute('src'), REAL_DINO_ASSETS['dino-trex'], 'src 必须=MM.DinoAssets[ref]（data:image/webp;base64,…）');
    assert.equal(img.getAttribute('src').indexOf('data:image/webp;base64,'), 0, 'src 必须为内联 WebP data URI');
    assert.equal(img.getAttribute('alt'), '', 'img 必须 alt=""（装饰/信息由 aria-label 提供）');
    assert.equal(img.getAttribute('aria-hidden'), 'true', 'img 必须 aria-hidden="true"');
    assert.equal(img.getAttribute('draggable'), 'false', 'img 必须 draggable="false"');
    assert.equal(img.getAttribute('data-glyph-ref'), 'dino-trex', 'img 必须 data-glyph-ref=ref');
    assert.equal(img.nextSibling, null, '不得有重复/多余兄弟节点');
    assert.equal(c.textContent, '', '图片字形容器不应含文本节点');

    // ② 同 ref 重复 apply → 幂等复用（不重建、不重复节点、不新增 created）
    const createdBefore = dom.doc.created.length;
    GV.apply(c, { kind: 'svg', ref: 'dino-trex' });
    GV.apply(c, { kind: 'svg', ref: 'dino-trex' });
    assert.strictEqual(c.firstChild, img, '同 ref 重复 apply 必须复用既有 <img> 节点（幂等）');
    assert.equal(dom.doc.created.length, createdBefore, '幂等时不得再 createElement/createTextNode');
    assert.equal(c._children.length, 1, '幂等后仍唯一子节点');

    // ③ 切换到不同 ref → 清空旧内容并渲染新图（唯一子节点）
    GV.apply(c, { kind: 'svg', ref: 'dino-stego' });
    assert.equal(c._children.length, 1, '切换 ref 后仍唯一子节点');
    assert.notStrictEqual(c.firstChild, img, '切换 ref 必须替换旧 <img>');
    assert.equal(c.firstChild.getAttribute('data-glyph-ref'), 'dino-stego');
    assert.equal(c.firstChild.getAttribute('src'), REAL_DINO_ASSETS['dino-stego']);
    assert.equal(c.firstChild.getAttribute('alt'), '');
    assert.equal(c.firstChild.getAttribute('aria-hidden'), 'true');
    assert.equal(c.firstChild.getAttribute('draggable'), 'false');

    // ④ 图片 → emoji → 图片：清空后唯一子节点，不残留旧内容
    GV.apply(c, { kind: 'emoji', text: '🥚' });
    assert.equal(c._children.length, 1, '切到 emoji 后唯一子节点');
    assert.equal(c.firstChild.nodeType, 3, 'emoji 必须为文本节点');
    assert.equal(c.textContent, '🥚');
    assert.equal(c.firstChild.nextSibling, null);

    GV.apply(c, { kind: 'svg', ref: 'dino-trex' });
    assert.equal(c._children.length, 1, 'emoji → 图片后唯一子节点');
    assert.equal(c.firstChild.tagName.toLowerCase(), 'img');
    assert.equal(c.firstChild.getAttribute('data-glyph-ref'), 'dino-trex');
    assert.equal(c.textContent, '', '切回图片后不得残留 emoji 文本');
  } finally {
    unloadGlyphView();
  }
});

test('SYM-03/TH-03 glyph-view 兜底与 emoji 行为（假 DOM）：缺资产（未知 ref / DinoAssets 空 / 缺 MM.DinoAssets）→ 文本 "?" 不抛错且幂等；kind:"emoji" 与字符串 → 文本节点；空文本清空；图片↔emoji↔"?" 替换唯一子节点', function () {
  const GV = loadGlyphView(REAL_DINO_ASSETS);
  try {
    // ① 未知 ref（DinoAssets 无此键）→ 文本 '?'，不抛错；重复 apply 幂等复用
    const dom1 = makeGlyphDom();
    const c1 = dom1.container;
    assert.doesNotThrow(function () { GV.apply(c1, { kind: 'svg', ref: 'dino-nope' }); }, '未知 ref 不得抛错');
    assert.equal(c1._children.length, 1, '缺资产兜底必须恰 1 个文本节点');
    assert.equal(c1.firstChild.nodeType, 3, '缺资产兜底必须为文本节点（不产生坏 <img>）');
    assert.equal(c1.textContent, '?', '缺资产兜底文本必须为 "?"');
    assert.equal(c1.firstChild.getAttribute, undefined, '兜底不得为元素节点');
    const fallbackNode = c1.firstChild;
    const createdBefore1 = dom1.doc.created.length;
    GV.apply(c1, { kind: 'svg', ref: 'dino-nope' });
    assert.strictEqual(c1.firstChild, fallbackNode, '缺资产兜底重复 apply 必须幂等复用 "?" 文本节点');
    assert.equal(dom1.doc.created.length, createdBefore1, '幂等兜底不得再创建节点');
    assert.equal(c1._children.length, 1);

    // ② ref 为空 / 非字符串 → 同样兜底 '?'，不抛错
    GV.apply(c1, { kind: 'svg', ref: '' });
    assert.equal(c1.textContent, '?', '空 ref 必须兜底 "?"');
    GV.apply(c1, { kind: 'svg' });
    assert.equal(c1.textContent, '?', '缺 ref 必须兜底 "?"');

    // ③ DinoAssets 为空对象 → '?'；缺失 MM.DinoAssets → '?'（不抛错）
    const dom2 = makeGlyphDom();
    const c2 = dom2.container;
    globalThis.MM.DinoAssets = {};
    assert.doesNotThrow(function () { GV.apply(c2, { kind: 'svg', ref: 'dino-trex' }); }, 'DinoAssets 空对象不得抛错');
    assert.equal(c2.textContent, '?', 'DinoAssets 为空 → 兜底 "?"');
    delete globalThis.MM.DinoAssets;
    assert.doesNotThrow(function () { GV.apply(c2, { kind: 'svg', ref: 'dino-trex' }); }, '缺 MM.DinoAssets 不得抛错');
    assert.equal(c2.textContent, '?', '缺 MM.DinoAssets → 兜底 "?"');
    assert.equal(c2._children.length, 1, '兜底后仍唯一子节点');
    globalThis.MM.DinoAssets = REAL_DINO_ASSETS;

    // ④ 图片 → 缺资产：旧 <img> 必须被替换为 '?' 文本（不残留坏图）
    GV.apply(c2, { kind: 'svg', ref: 'dino-trex' });
    assert.equal(c2.firstChild.tagName.toLowerCase(), 'img');
    globalThis.MM.DinoAssets = {};
    GV.apply(c2, { kind: 'svg', ref: 'dino-trex' });
    assert.equal(c2._children.length, 1, '图片→缺图兜底后唯一子节点');
    assert.equal(c2.firstChild.nodeType, 3);
    assert.equal(c2.textContent, '?', '缺资产时必须替换旧图为 "?"');
    globalThis.MM.DinoAssets = REAL_DINO_ASSETS;

    // ⑤ emoji（kind:'emoji'）与字符串 glyph → 文本节点；同文本幂等；不同 emoji 替换
    const dom3 = makeGlyphDom();
    const c3 = dom3.container;
    GV.apply(c3, { kind: 'emoji', text: '🥚' });
    assert.equal(c3._children.length, 1);
    assert.equal(c3.firstChild.nodeType, 3);
    assert.equal(c3.textContent, '🥚', 'emoji 必须渲染为文本节点');
    const eggNode = c3.firstChild;
    const createdBefore3 = dom3.doc.created.length;
    GV.apply(c3, { kind: 'emoji', text: '🥚' });
    assert.strictEqual(c3.firstChild, eggNode, '同 emoji 重复 apply 必须幂等复用文本节点');
    assert.equal(dom3.doc.created.length, createdBefore3, '幂等 emoji 不得再创建节点');
    GV.apply(c3, '🐟');
    assert.equal(c3._children.length, 1, '切换 emoji 后唯一子节点');
    assert.equal(c3.firstChild.nodeType, 3);
    assert.equal(c3.textContent, '🐟', '字符串 glyph 必须作为文本渲染');
    assert.equal(c3.firstChild.nextSibling, null);

    // ⑥ 空文本/空 glyph：清空旧内容且不产生多余节点
    GV.apply(c3, { kind: 'emoji', text: '' });
    assert.equal(c3._children.length, 0, '空 emoji 文本必须清空旧内容且不新增节点');
    assert.equal(c3.firstChild, null);
    GV.apply(c3, '');
    assert.equal(c3._children.length, 0, '空字符串 glyph 保持空容器');
    GV.apply(c3, ''); // 幂等空
    assert.equal(c3._children.length, 0);
    GV.apply(c3, { kind: 'svg', ref: 'dino-trex' });
    assert.equal(c3._children.length, 1, '空 → 图片后唯一子节点');
    assert.equal(c3.firstChild.tagName.toLowerCase(), 'img');

    // ⑦ apply(null/undefined) 不抛错、不产生副作用
    assert.doesNotThrow(function () { GV.apply(null, { kind: 'svg', ref: 'dino-trex' }); }, 'apply(null) 不得抛错');
    assert.doesNotThrow(function () { GV.apply(undefined, { kind: 'emoji', text: '🥚' }); }, 'apply(undefined) 不得抛错');
  } finally {
    unloadGlyphView();
  }
});

test('TH-06/TH-07/TH-08 3D 翻牌正反面 visibility 硬切换静态护栏（手机 WebKit 牌背残留）：.card -webkit-perspective、.card__inner -webkit-transform-style/-webkit-transition、.card__face backface-visibility hidden + visibility 0s linear 0.18、front 初始 hidden / is-face-up front visible / back hidden；motion reduced-motion .card__face transition:none；@supports not 旧浏览器回退 opacity 交叉淡化（V5-02）；index 4 CSS link 均带 ?v= 缓存破坏', function () {
  function stripCssComments(src) { return src.replace(/\/\*[\s\S]*?\*\//g, ''); }
  const cssC = stripCssComments(fs.readFileSync(path.join(ROOT, 'styles', 'components.css'), 'utf8'));
  const cssM = stripCssComments(fs.readFileSync(path.join(ROOT, 'styles', 'motion.css'), 'utf8'));
  const block = function (css, selectorRe) {
    const m = css.match(new RegExp(selectorRe.source + '\\s*\\{[^}]*\\}', 'm'));
    return m ? m[0] : null;
  };

  // ① .card：WebKit 透视前缀（移动端 WebKit 3D 翻转稳定）
  const card = block(cssC, /\.card(?![-\w])/);
  assert.ok(card, 'components.css 必须定义 .card');
  assert.match(card, /-webkit-perspective:\s*\d+px/, '.card 必须含 -webkit-perspective（WebKit 3D 透视前缀）');
  assert.match(card, /(?:^|[;\s])perspective:\s*\d+px/, '.card 必须保留标准 perspective');

  // ② .card__inner：-webkit-transform-style: preserve-3d 与 -webkit-transition（WebKit 3D 翻转）
  const inner = block(cssC, /\.card__inner(?![-\w])/);
  assert.ok(inner, 'components.css 必须定义 .card__inner');
  assert.match(inner, /-webkit-transform-style:\s*preserve-3d/, '.card__inner 必须含 -webkit-transform-style: preserve-3d');
  assert.match(inner, /(?:^|[;\s])transform-style:\s*preserve-3d/, '.card__inner 必须保留标准 transform-style: preserve-3d');
  assert.match(inner, /-webkit-transition:\s*-webkit-transform\b/, '.card__inner 必须含 -webkit-transition（-webkit-transform 翻转）');

  // ③ .card__face：backface 隐藏 + visibility 延迟过渡（翻到约 90° 侧立时硬切换正反面，避免共面 z-fighting/牌背残留）
  const face = block(cssC, /\.card__face(?![-\w])/);
  assert.ok(face, 'components.css 必须定义 .card__face');
  assert.match(face, /(?:^|[;\s])backface-visibility:\s*hidden/, '.card__face 必须保留 backface-visibility: hidden');
  assert.match(face, /-webkit-backface-visibility:\s*hidden/, '.card__face 必须含 -webkit-backface-visibility: hidden');
  const visTrans = /transition:\s*visibility\s+0s\s+linear\s+calc\(\s*var\(--dur-flip\)\s*\*\s*0\.14\s*\)/;
  assert.match(face, visTrans, '.card__face 必须含 visibility 过渡（0s linear calc(var(--dur-flip) * 0.14)）：翻到约 90° 时切换正反面（V5-01：0.18→0.14，77°→105° 相邻帧切换，无空白/镜像帧）');
  assert.match(face, /-webkit-transition:\s*visibility\s+0s\s+linear\s+calc\(\s*var\(--dur-flip\)\s*\*\s*0\.14\s*\)/, '.card__face 必须含 -webkit-transition 的 visibility 过渡（WebKit；0.14）');

  // ④ 可见性硬切换：初始只显示背面；face-up 只显示正面（任一时刻仅一个面参与渲染）
  const front = block(cssC, /\.card__face--front/);
  assert.ok(front, 'components.css 必须定义 .card__face--front');
  assert.match(front, /visibility:\s*hidden/, '.card__face--front 初始必须 visibility: hidden（未翻开时不渲染正面）');
  assert.equal(/visibility:\s*visible/.test(front), false, '.card__face--front 初始规则不得含 visibility: visible');
  const frontUp = block(cssC, /\.card\.is-face-up\s+\.card__face--front/);
  assert.ok(frontUp, 'components.css 必须定义 .card.is-face-up .card__face--front');
  assert.match(frontUp, /visibility:\s*visible/, '.card.is-face-up .card__face--front 必须 visibility: visible（翻开后显示正面）');
  const backUp = block(cssC, /\.card\.is-face-up\s+\.card__face--back/);
  assert.ok(backUp, 'components.css 必须定义 .card.is-face-up .card__face--back');
  assert.match(backUp, /visibility:\s*hidden/, '.card.is-face-up .card__face--back 必须 visibility: hidden（翻开后不再渲染背面花纹 → 防残留）');
  // 背面初始不得隐藏（未翻开时可见）；正面翻转由 .card.is-face-up .card__inner rotateY(180deg) 驱动
  const back = block(cssC, /\.card__face--back(?![-\w])/);
  assert.ok(back, 'components.css 必须定义 .card__face--back');
  assert.equal(/visibility:\s*hidden/.test(back), false, '.card__face--back 初始不得 visibility: hidden（未翻开时应显示牌背）');
  assert.ok(/\.card\.is-face-up\s+\.card__inner\s*\{[^}]*rotateY\(180deg\)/.test(cssC), '.card.is-face-up .card__inner 必须 rotateY(180deg)');

  // ⑤ reduced-motion：.card__face 过渡关闭（避免 126ms 延迟；翻牌即时、无残留）
  const rmIdx = cssM.indexOf('@media (prefers-reduced-motion: reduce)');
  assert.ok(rmIdx !== -1, 'motion.css 必须含 @media (prefers-reduced-motion: reduce)');
  const reduced = cssM.slice(rmIdx);
  assert.match(reduced, /\.card__face\s*\{\s*transition:\s*none;?\s*\}/, 'reduced-motion 下 .card__face 必须 transition: none（避免 126ms visibility 延迟）');
  assert.match(reduced, /\.card__inner\s*\{\s*transition:\s*none;?\s*\}/, 'reduced-motion 下 .card__inner 必须保持 transition: none');

  // ⑤b @supports not (transform-style: preserve-3d) 旧浏览器回退（V5-02）：恢复 opacity 交叉淡化，两面始终可见
  //    （覆盖 v5 的 visibility 隐藏规则，否则回翻会短暂两面全隐/翻正重叠；强制回退实测 hiddenFrames=0/blankFrames=0）
  const supportsIdx = cssM.indexOf('@supports not (transform-style: preserve-3d)');
  assert.ok(supportsIdx !== -1, 'motion.css 必须含 @supports not (transform-style: preserve-3d) 旧浏览器回退块');
  const fbOpen = cssM.indexOf('{', supportsIdx);
  let fbDepth = 0;
  let fbEnd = -1;
  for (let i = fbOpen; i < cssM.length; i += 1) {
    if (cssM[i] === '{') fbDepth += 1;
    else if (cssM[i] === '}') { fbDepth -= 1; if (fbDepth === 0) { fbEnd = i; break; } }
  }
  assert.ok(fbOpen !== -1 && fbEnd > fbOpen, '无法解析 @supports not 回退块边界');
  const fb = cssM.slice(supportsIdx, fbEnd + 1);
  const fbFace = fb.match(/\.card__face\s*\{[^}]*\}/);
  assert.ok(fbFace, '回退块必须定义 .card__face');
  assert.match(fbFace[0], /visibility:\s*visible/, '回退块 .card__face 必须 visibility: visible（两面始终可见，覆盖 visibility 硬切换）');
  assert.match(fbFace[0], /transition:\s*opacity\s+var\(--dur-fast\)\s+linear/, '回退块 .card__face 必须 transition: opacity …（恢复交叉淡化）');
  assert.match(fbFace[0], /backface-visibility:\s*visible/, '回退块 .card__face 必须 backface-visibility: visible（旧浏览器不支持隐藏）');
  const fbFront = fb.match(/\.card__face--front\s*\{[^}]*\}/);
  assert.ok(fbFront, '回退块必须定义 .card__face--front');
  assert.match(fbFront[0], /opacity:\s*0/, '回退块 .card__face--front 初始必须 opacity: 0（交叉淡化起点）');
  const fbFrontUp = fb.match(/\.card\.is-face-up\s+\.card__face--front\s*\{[^}]*\}/);
  assert.ok(fbFrontUp, '回退块必须定义 .card.is-face-up .card__face--front');
  assert.match(fbFrontUp[0], /opacity:\s*1/, '回退块 face-up front 必须 opacity: 1');
  assert.match(fbFrontUp[0], /visibility:\s*visible/, '回退块 face-up front 必须 visibility: visible（不得被主规则 hidden 覆盖成空白）');
  const fbBackUp = fb.match(/\.card\.is-face-up\s+\.card__face--back\s*\{[^}]*\}/);
  assert.ok(fbBackUp, '回退块必须定义 .card.is-face-up .card__face--back');
  assert.match(fbBackUp[0], /opacity:\s*0/, '回退块 face-up back 必须 opacity: 0');
  assert.match(fbBackUp[0], /visibility:\s*visible/, '回退块 face-up back 必须 visibility: visible（不得被主规则 hidden 覆盖成空白）');
  assert.equal(/visibility:\s*hidden/.test(fb), false, '回退块内不得出现 visibility: hidden（否则回翻会短暂两面全隐/重叠）');

  // ⑥ index 4 个 CSS link 均带 ?v= 缓存破坏（GitHub Pages max-age=600）；版本一致（V5-01 小修：20261223b）
  const links = [];
  const linkRe = /<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g;
  let lm;
  while ((lm = linkRe.exec(HTML)) !== null) links.push(lm[1]);
  assert.equal(links.length, 4, 'index 必须恰 4 个 CSS <link rel="stylesheet">，实际 ' + links.length + '：' + links.join(', '));
  const expectedCss = ['tokens', 'layout', 'components', 'motion'];
  links.forEach(function (href, i) {
    assert.match(href, new RegExp('^styles/' + expectedCss[i] + '\\.css\\?v=\\d{8}[a-z]?$'), 'CSS link 必须为 styles/' + expectedCss[i] + '.css?v=YYYYMMDD[b]：' + href);
  });
  const versions = links.map(function (href) { return href.match(/\?v=(\d{8}[a-z]?)$/)[1]; });
  assert.equal(new Set(versions).size, 1, '4 个 CSS link 必须使用同一缓存破坏版本号：' + versions.join(', '));
  assert.equal(versions[0], '20261223b', 'v5 小修缓存破坏版本应为 20261223b（再次改 CSS 破缓存），实际 ' + versions[0]);
  // 脚本不加 ?v=（脚本由自身/构建管理；保持现状）
  const cssLinksWithoutV = links.filter(function (href) { return !/\?v=\d{8}[a-z]?$/.test(href); });
  assert.deepEqual(cssLinksWithoutV, [], '所有 CSS link 必须带 ?v= 缓存破坏：' + cssLinksWithoutV.join(', '));
});

test('TH-10/REG-05 v6 单文件手机版同步护栏：根 dino-game.html 存在且与 require(tools/build-standalone.js).buildStandalone() 逐字节一致（不一致请重跑 node tools/build-standalone.js）；无 link/script src/styles//src//assets/ 运行时引用；data:image/webp;base64,UklGR 恰 19、data-dino= 恰 2；v5 标记（face-up back hidden、0.14、回退 opacity、reduced-motion）、STAMP、title；≤300KiB；生成器仅 fs/path/require 无危险模式；repo 扫描（index+src）不受影响', function () {
  const standalonePath = path.join(ROOT, 'dino-game.html');
  const builderPath = path.join(ROOT, 'tools', 'build-standalone.js');
  assert.ok(fs.existsSync(standalonePath), '仓库根必须存在 dino-game.html（单文件离线手机版）');
  assert.ok(fs.existsSync(builderPath), 'tools/build-standalone.js 必须存在（CJS 可选生成器）');

  // ④ 生成器安全/依赖约束：仅 fs/path/require；无 eval/innerHTML/fetch/外链/子进程；确定性 buildStandalone + STAMP
  const builderSrc = fs.readFileSync(builderPath, 'utf8');
  const requires = (builderSrc.match(/require\(\s*['"]([^'"]+)['"]\s*\)/g) || []).map(function (s) { return s.replace(/^require\(\s*['"]|['"]\s*\)$/g, ''); });
  assert.deepEqual(requires.sort(), ['fs', 'path'], 'build-standalone.js 仅允许 require fs/path，实际：' + requires.join(', '));
  for (const forbidden of ['eval(', 'new Function', 'innerHTML', 'fetch(', 'XMLHttpRequest', 'import(', 'child_process', 'exec(', 'spawn(', 'https://', 'http://', 'type="module"']) {
    assert.equal(builderSrc.includes(forbidden), false, 'build-standalone.js 不得含危险/外部模式: ' + forbidden);
  }
  const builder = require('../tools/build-standalone.js');
  assert.equal(typeof builder.buildStandalone, 'function', 'build-standalone.js 必须导出 buildStandalone()');
  assert.equal(typeof builder.STAMP, 'string', 'build-standalone.js 必须导出 STAMP');
  const built = builder.buildStandalone();
  assert.equal(typeof built, 'string', 'buildStandalone() 必须返回 HTML 字符串');
  assert.equal(builder.buildStandalone(), built, 'buildStandalone() 必须确定性可复现（同输入同输出）');

  // ② 逐字节同步：dino-game.html === buildStandalone()（防漂移；不一致提示重跑生成器）
  const disk = fs.readFileSync(standalonePath);
  const builtBuf = Buffer.from(built, 'utf8');
  assert.equal(
    builtBuf.equals(disk),
    true,
    'dino-game.html 与 buildStandalone() 输出不一致（当前 ' + disk.length + 'B / 生成 ' + builtBuf.length + 'B，md5 ' + require('node:crypto').createHash('md5').update(disk).digest('hex') + '）：请重跑 `node tools/build-standalone.js` 后提交'
  );
  const standalone = disk.toString('utf8');
  assert.ok(disk.length <= 300 * 1024, 'dino-game.html 单文件必须 ≤300KiB：' + disk.length + 'B');
  assert.ok(disk.length > 0);
  // ① STAMP / title：生成物标记 + 页面标题
  assert.ok(standalone.includes(builder.STAMP), 'dino-game.html 必须含 buildStandalone() 的 STAMP 注释');
  assert.ok(standalone.includes('由 tools/build-standalone.js 从 index.html + styles/ + src/ 生成'), 'STAMP 文案必须说明生成来源');
  assert.equal(standalone.indexOf(builder.STAMP) < standalone.indexOf('<html'), true, 'STAMP 必须位于 <html> 之前（<!DOCTYPE html> 后）');
  assert.match(standalone, /<title>[^<]*恐龙翻翻乐[^<]*<\/title>/, 'dino-game.html 必须保留 <title>恐龙翻翻乐…</title>');

  // ③ 单文件自包含：无外部 link / script src / styles//src//assets/ 运行时引用
  assert.equal(/<link\b/i.test(standalone), false, '单文件版不得含 <link>（CSS 必须已内联）');
  assert.equal(/<script\b[^>]*\bsrc=/i.test(standalone), false, '单文件版不得含 <script src=>（JS 必须已内联）');
  assert.equal(/<img\b[^>]*\bsrc="assets\//i.test(standalone), false, '单文件版不得以 <img src="assets/…"> 加载素材');
  assert.equal(/href="styles\//.test(standalone), false, '单文件版不得含 href="styles/…"');
  assert.equal(/src="src\//.test(standalone), false, '单文件版不得含 src="src/…"');
  assert.equal(/src="assets\//.test(standalone), false, '单文件版不得含 src="assets/…"');
  // 仅启动错误提示文案允许出现「src/ 与 styles/ 目录完整」文字（非运行时引用）；其余不得出现 styles//src//assets/
  assert.ok(standalone.includes('请确认 src/ 与 styles/ 目录完整'), '启动错误提示文案应保留（仅文本，非资源引用）');
  // 去注释（STAMP/HTML/JS/CSS 注释）与启动错误提示文案后，不得再有 styles//src//assets/ 引用
  const withoutCommentsAndHint = standalone
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
    .replace(/<p class="boot-error__hint">[\s\S]*?<\/p>/g, '');
  assert.equal(withoutCommentsAndHint.includes('styles/'), false, '去注释与启动错误提示文案后，单文件版不得含 styles/ 引用');
  assert.equal(withoutCommentsAndHint.includes('src/'), false, '去注释与启动错误提示文案后，单文件版不得含 src/ 引用');
  assert.equal(withoutCommentsAndHint.includes('assets/'), false, '单文件版不得含 assets/ 引用（素材仅以 data URI 内联）');

  // ③ 计数：真实 WebP data URI 恰 19（全部以 UklGR 开头=RIFF）；data-dino= 恰 2（菜单角角 + 图鉴空态）
  const webpUris = standalone.match(/data:image\/webp;base64,UklGR/g) || [];
  assert.equal(webpUris.length, 19, 'data:image/webp;base64,UklGR（真实内联 WebP URI）必须恰 19 处，实际 ' + webpUris.length);
  const fullUris = standalone.match(/data:image\/webp;base64,[A-Za-z0-9+/=]{100,}/g) || [];
  assert.equal(fullUris.length, 19, '完整 base64 data URI 必须恰 19 条，实际 ' + fullUris.length);
  const prefixCount = (standalone.match(/data:image\/webp;base64/g) || []).length;
  assert.ok(prefixCount === 19 || prefixCount === 20, 'data:image/webp;base64 前缀应 19（或 20：glyph-view 注释另含 1 处文字提及，非 URI），实际 ' + prefixCount);
  assert.equal((standalone.match(/data-dino=/g) || []).length, 2, 'data-dino= 必须恰 2 处（菜单 .title__mascot + 图鉴 .dex-empty__art）');
  assert.ok(standalone.includes('class="title__mascot" data-dino="mascot-jiao"'), '单文件版应保留菜单角角 <img data-dino="mascot-jiao">');
  assert.ok(standalone.includes('class="dex-empty__art" data-dino="mascot-jiao"'), '单文件版应保留图鉴空态 <img data-dino="mascot-jiao">');

  // ③ v5 翻牌修复标记（0.14 侧立切换 + @supports not 回退 + reduced-motion）
  assert.ok(standalone.includes('.card.is-face-up .card__face--back { visibility: hidden'), '单文件版必须含 v5 标记：is-face-up .card__face--back { visibility: hidden }（牌背隐藏防残留）');
  assert.ok(standalone.includes('calc(var(--dur-flip) * 0.14)'), '单文件版必须含 v5 标记：calc(var(--dur-flip) * 0.14)（77°→105° 切换）');
  assert.equal((standalone.match(/calc\(var\(--dur-flip\) \* 0\.14\)/g) || []).length, 2, '0.14 过渡应 2 处（transition + -webkit-transition）');
  assert.ok(standalone.includes('visibility: visible; transition: opacity var(--dur-fast) linear'), '单文件版必须含 V5-02 回退标记：visibility: visible; transition: opacity var(--dur-fast) linear');
  assert.ok(standalone.includes('@supports not (transform-style: preserve-3d)'), '单文件版必须含 @supports not 回退块');
  assert.ok(standalone.includes('@media (prefers-reduced-motion: reduce)'), '单文件版必须含 reduced-motion 块');
  assert.ok(standalone.includes('.card__face { transition: none; }'), '单文件版 reduced-motion 必须含 .card__face { transition: none; }');
  assert.equal(/<use\b|<symbol\b|<image\b/i.test(standalone), false, '单文件版不得回退到 sprite/<use>/<image>');

  // ⑤ repo 全仓扫描（index.html + src/**/*.js + styles）不受根 dino-game.html 影响：
  //    根单文件为生成物，不在 index/src/styles 扫描面；repo.test 仍仅扫 index+src+styles（本次未改 repo.test，8/8 通过）。
  assert.equal(fs.existsSync(path.join(ROOT, 'index.html')), true, 'index.html 仍为源入口（repo 扫描面）');
  assert.equal(standalone.includes('src/dino-assets.js'), false, '单文件版不得保留 src/dino-assets.js 运行时引用（已内联）');
});
