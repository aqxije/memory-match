'use strict';

/**
 * AC 覆盖自检（Phase 2 终态；M8 未交付 N/A）：交付口径 72 [L] 行 + 17 [M] 行；
 * 1) 旧 39 条 [L] AC 全部保留；Phase 1/2 新增 [L]/[L+M] AC 均有映射（72 行 = 最终 77 − M8 N/A 5）；
 * 2) 映射文件存在且文件内含该 AC 编号；关键用例名与真实 test() 一致（支持「…」前缀）；
 * 3) [M]/[L+M] 人工核验映射独立成表（17 行：10 [M] + 7 [L+M]；M8-05/06 未交付 N/A），V# 合法、唯一、覆盖 V1–V15，不混入 [L] 主表；
 *    repo 精简版不含 docs/（.gitignore 排除）：REG-07 自包含；本地存在 docs/arch/dino-verification.md 时附加核对 V# 存在；
 * 4) AC-COVERAGE 顶部统计（用例数/文件数/helpers/[L] AC/[M] AC）与实际一致；
 * 5) REG-02：行为断言基线保护（既有测试文件用例数不减少、既有「配对失败」用例名保留）。
 * M8 未交付（终态）：M8-01..06 标 N/A，不纳入 REQUIRED_* / 统计；若未来交付 M8 再扩展 NEW_L_ACS、EXPECTED_FILES 与统计并移除 N/A 护栏。
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const TESTS_DIR = __dirname;
const COVERAGE_PATH = path.join(TESTS_DIR, 'AC-COVERAGE.md');
const VERIFICATION_PATH = path.join(ROOT, 'docs', 'arch', 'dino-verification.md');

// 旧 39 条 [L] AC（v1.0，不丢失）
const LEGACY_L_ACS = [
  'AC-01', 'AC-02', 'AC-03', 'AC-04',
  'AC-06', 'AC-07', 'AC-08', 'AC-09', 'AC-10', 'AC-11', 'AC-12', 'AC-13', 'AC-14',
  'AC-15', 'AC-16', 'AC-17', 'AC-18', 'AC-19',
  'AC-20', 'AC-21', 'AC-22', 'AC-23',
  'AC-25', 'AC-26', 'AC-27', 'AC-28', 'AC-29', 'AC-30', 'AC-31',
  'AC-33', 'AC-34',
  'AC-36', 'AC-37', 'AC-38', 'AC-39',
  'AC-56', 'AC-57', 'AC-58', 'AC-63',
];

// SPEC §4 49 条（TH 10 / SYM 8 / M1 9 / M3 8 / M8 6 / REG 8）
const ALL_SPEC_ACS = [
  'TH-01', 'TH-02', 'TH-03', 'TH-04', 'TH-05', 'TH-06', 'TH-07', 'TH-08', 'TH-09', 'TH-10',
  'SYM-01', 'SYM-02', 'SYM-03', 'SYM-04', 'SYM-05', 'SYM-06', 'SYM-07', 'SYM-08',
  'M1-01', 'M1-02', 'M1-03', 'M1-04', 'M1-05', 'M1-06', 'M1-07', 'M1-08', 'M1-09',
  'M3-01', 'M3-02', 'M3-03', 'M3-04', 'M3-05', 'M3-06', 'M3-07', 'M3-08',
  'M8-01', 'M8-02', 'M8-03', 'M8-04', 'M8-05', 'M8-06',
  'REG-01', 'REG-02', 'REG-03', 'REG-04', 'REG-05', 'REG-06', 'REG-07', 'REG-08',
];

// 已映射的新增 [L]/[L+M] AC（Phase 1：23 条 + Phase 2：10 条 = 33 条；Phase 3 加 M8 5 条 → 38）
const NEW_L_ACS = [
  'TH-01', 'TH-02', 'TH-03', 'TH-04', 'TH-05', 'TH-09', 'TH-10',
  'SYM-01', 'SYM-02', 'SYM-03', 'SYM-04', 'SYM-07', 'SYM-08',
  'M1-01', 'M1-02', 'M1-03', 'M1-04', 'M1-05', 'M1-06',
  'M3-01', 'M3-02', 'M3-03', 'M3-04', 'M3-05', 'M3-06', 'M3-08',
  'REG-01', 'REG-02', 'REG-03', 'REG-04', 'REG-05', 'REG-06', 'REG-08',
];

// M8 本版不交付（N/A）：M8-01..06 仅列于 AC-COVERAGE §4 N/A 表，不纳入任何 REQUIRED 常量/统计
const M8_ACS = ['M8-01', 'M8-02', 'M8-03', 'M8-04', 'M8-05', 'M8-06'];
// [M] 独立项（10）与 [L+M] 双表项（7）= [M] 表 17 行（M8-05/06 未交付 → N/A）
const M_ONLY_ACS = ['TH-06', 'TH-07', 'TH-08', 'SYM-05', 'SYM-06', 'M1-07', 'M1-08', 'M1-09', 'M3-07', 'REG-07'];
const DUAL_ACS = ['TH-01', 'TH-03', 'TH-05', 'TH-10', 'SYM-03', 'M3-05', 'REG-08'];

const REQUIRED_L_ACS = LEGACY_L_ACS.concat(NEW_L_ACS);
const REQUIRED_M_ACS = M_ONLY_ACS.concat(DUAL_ACS);

const EXPECTED_FILES = [
  'tests/cards.test.js', 'tests/catalog.test.js', 'tests/config.test.js', 'tests/dex.test.js',
  'tests/events.test.js', 'tests/game-seams.test.js', 'tests/leaderboard.test.js', 'tests/meta-coverage.test.js',
  'tests/related-deck.test.js',
  'tests/render-model.test.js', 'tests/render-model-dino.test.js', 'tests/repo.test.js',
  'tests/scoring.test.js', 'tests/settings.test.js', 'tests/stars.test.js',
  'tests/state-machine.test.js', 'tests/storage-redirect.test.js', 'tests/theme-copy.test.js',
  'tests/timer.test.js', 'tests/wiring.test.js',
];
const EXPECTED_HELPERS = ['fake-clock.js', 'fake-storage.js', 'seeded-rng.js', 'recorder.js', 'harness.js'];

function readCoverage() {
  assert.ok(fs.existsSync(COVERAGE_PATH), 'tests/AC-COVERAGE.md 必须存在');
  return fs.readFileSync(COVERAGE_PATH, 'utf8');
}

/** repo 精简版不含 docs/；本地存在时返回文档内容附加核对，不存在时返回 null（REG-07 仍自包含通过） */
function readVerificationOptional() {
  return fs.existsSync(VERIFICATION_PATH) ? fs.readFileSync(VERIFICATION_PATH, 'utf8') : null;
}

const ROW_RE = /^\|\s*((?:AC|TH|SYM|M1|M3|M8|REG)-\d{2})\s*\|/;

/** 按 ## 标题分区解析：[L] 主表与 [M] 人工表（[L+M] 双表出现） */
function parseCoverage() {
  const text = readCoverage();
  const main = [];
  const mRows = [];
  let section = null;
  for (const line of text.split('\n')) {
    if (/^##\s+/.test(line)) {
      if (/\[L\]/.test(line)) section = 'L';
      else if (/\[M\]/.test(line)) section = 'M';
      else section = null;
      continue;
    }
    const rowMatch = line.match(ROW_RE);
    if (!rowMatch || !section) continue;
    const cells = line.split('|').map(function (cell) { return cell.trim(); });
    const ac = cells[1];
    if (section === 'L') {
      const files = (cells[3] || '').match(/tests\/[A-Za-z0-9._/-]+\.test\.js/g) || [];
      const caseNames = [];
      const namePattern = /「([^」]+)」/g;
      let mm;
      while ((mm = namePattern.exec(cells[4] || '')) !== null) caseNames.push(mm[1]);
      main.push({ ac: ac, files: files, caseNames: caseNames, line: line });
    } else {
      const vText = cells[3] || '';
      const vs = vText.match(/\bV\d{1,2}\b/g) || [];
      mRows.push({ ac: ac, vs: vs, vText: vText, line: line });
    }
  }
  return { text: text, main: main, mRows: mRows };
}

function listTestFiles() {
  return fs
    .readdirSync(TESTS_DIR)
    .filter(function (name) { return name.endsWith('.test.js'); })
    .map(function (name) { return path.join(TESTS_DIR, name); });
}

function countTestNamesInFile(filePath) {
  const source = fs.readFileSync(filePath, 'utf8');
  const pattern = /(?:^|\n)\s*test\(\s*(['"])((?:\\.|(?!\1)[^\\])*)\1/g;
  let count = 0;
  while (pattern.exec(source) !== null) count += 1;
  return count;
}

/** 收集真实 test('...') / test("...") 名称 */
function collectTestNames() {
  const names = new Set();
  const pattern = /(?:^|\n)\s*test\(\s*(['"])((?:\\.|(?!\1)[^\\])*)\1/g;
  for (const file of listTestFiles()) {
    const source = fs.readFileSync(file, 'utf8');
    let match;
    while ((match = pattern.exec(source)) !== null) names.add(match[2]);
  }
  return names;
}

test('AC-58 覆盖映射完整：旧 39 条 + Phase 1/2 新增 [L] AC 均有测试映射', function () {
  const rows = parseCoverage().main;
  const mapped = new Set(rows.map(function (row) { return row.ac; }));
  const missing = REQUIRED_L_ACS.filter(function (ac) { return !mapped.has(ac); });
  assert.deepEqual(missing, [], '缺少 [L] AC 映射: ' + missing.join(', '));
  assert.equal(LEGACY_L_ACS.length, 39, '旧 [L] AC 应为 39 条');
  assert.equal(REQUIRED_L_ACS.length, 72, 'Phase 2 映射应有 72 条 [L] AC（旧 39 + 新 33；最终 77）');
  assert.equal(rows.length, REQUIRED_L_ACS.length, '覆盖表 [L] 行数应等于常量数，实际 ' + rows.length);
});

test('AC-58 指定逻辑面均有映射（AC-06/07/09/10/12/15/16/17/20/21/22/23/25/26/27/33/37/38/63）', function () {
  const rows = parseCoverage().main;
  const mapped = new Set(rows.map(function (row) { return row.ac; }));
  const requiredFaces = [
    'AC-06', 'AC-07', 'AC-09', 'AC-10', 'AC-12', 'AC-15', 'AC-16', 'AC-17',
    'AC-20', 'AC-21', 'AC-22', 'AC-23', 'AC-25', 'AC-26', 'AC-27', 'AC-33',
    'AC-37', 'AC-38', 'AC-63',
  ];
  const missing = requiredFaces.filter(function (ac) { return !mapped.has(ac); });
  assert.deepEqual(missing, [], '缺少 AC-58 指定逻辑面映射: ' + missing.join(', '));
});

test('AC-58 映射的测试文件存在，且文件内确实出现该 AC 编号（I-07）', function () {
  const rows = parseCoverage().main;
  for (const row of rows) {
    assert.ok(row.files.length >= 1, row.ac + ' 未映射任何测试文件');
    for (const file of row.files) {
      const fullPath = path.join(ROOT, file);
      assert.ok(fs.existsSync(fullPath), row.ac + ' 映射的测试文件不存在: ' + file);
      const source = fs.readFileSync(fullPath, 'utf8');
      assert.ok(source.includes(row.ac), row.ac + ' 映射到 ' + file + '，但该文件未出现 ' + row.ac + ' 编号');
    }
  }
});

test('AC-58 覆盖表关键用例名与真实 test() 名称一致（支持省略号前缀，I-07）', function () {
  const rows = parseCoverage().main;
  const actualNames = Array.from(collectTestNames());
  assert.ok(actualNames.length >= 160, '应收集到 ≥160 个 test() 名称，实际 ' + actualNames.length);

  const missing = [];
  for (const row of rows) {
    for (const caseName of row.caseNames) {
      const isPrefix = caseName.endsWith('…');
      const target = isPrefix ? caseName.slice(0, -1) : caseName;
      const found = isPrefix
        ? actualNames.some(function (name) { return name.startsWith(target); })
        : actualNames.some(function (name) { return name === target; });
      if (!found) missing.push(row.ac + ' → 「' + caseName + '」');
    }
  }
  assert.deepEqual(missing, [], '映射的用例名不存在（改名/删除后需同步 AC-COVERAGE）: ' + missing.join('; '));
});

test('AC-58 AC-COVERAGE 顶部统计与实际一致（防 Q-12 复发）', function () {
  const text = readCoverage();
  const testFiles = listTestFiles();
  const helperFiles = fs
    .readdirSync(path.join(TESTS_DIR, 'helpers'))
    .filter(function (name) { return name.endsWith('.js'); });
  const actualCaseCount = collectTestNames().size;

  const caseCountMatch = text.match(/\|\s*用例数\s*\|\s*(\d+)/);
  assert.ok(caseCountMatch, 'AC-COVERAGE 缺少「用例数」统计行');
  assert.equal(Number(caseCountMatch[1]), actualCaseCount, 'AC-COVERAGE 用例数与实际 test() 数量不一致');

  const fileCountMatch = text.match(/\|\s*测试文件\s*\|\s*(\d+)\s*个用例文件\s*\+\s*(\d+)\s*个 helpers/);
  assert.ok(fileCountMatch, 'AC-COVERAGE 缺少「测试文件 | N 个用例文件 + N 个 helpers」统计行');
  assert.equal(Number(fileCountMatch[1]), testFiles.length, 'AC-COVERAGE 用例文件数与实际不一致');
  assert.equal(Number(fileCountMatch[2]), helperFiles.length, 'AC-COVERAGE helpers 数与实际不一致');

  const lMatch = text.match(/\|\s*\[L\] AC\s*\|\s*(\d+)/);
  assert.ok(lMatch, 'AC-COVERAGE 缺少「[L] AC」统计行');
  assert.equal(Number(lMatch[1]), REQUIRED_L_ACS.length, 'AC-COVERAGE [L] AC 数与常量不一致');

  const mMatch = text.match(/\|\s*\[M\] AC\s*\|\s*(\d+)/);
  assert.ok(mMatch, 'AC-COVERAGE 缺少「[M] AC」统计行');
  assert.equal(Number(mMatch[1]), REQUIRED_M_ACS.length, 'AC-COVERAGE [M] AC 数与常量不一致');
});

test('AC-58 用例文件齐全：Phase 2 测试文件与 helpers 均存在', function () {
  for (const file of EXPECTED_FILES) {
    assert.ok(fs.existsSync(path.join(ROOT, file)), '缺少测试文件: ' + file);
  }
  for (const helper of EXPECTED_HELPERS) {
    assert.ok(fs.existsSync(path.join(TESTS_DIR, 'helpers', helper)), '缺少 helper: ' + helper);
  }
});

test('AC-58/REG-06 新增 AC 收录完整：已映射新 AC 均在 SPEC 49 条内、编号唯一；[L] 行数=REQUIRED_L_ACS；[M] 表 17 行；旧 39 条不丢失；M8 未交付 N/A', function () {
  const parsed = parseCoverage();
  const mainIds = parsed.main.map(function (r) { return r.ac; });
  const mIds = parsed.mRows.map(function (r) { return r.ac; });
  const specSet = new Set(ALL_SPEC_ACS);

  assert.equal(ALL_SPEC_ACS.length, 49, 'SPEC §4 应为 49 条 AC');
  assert.equal(new Set(mainIds).size, mainIds.length, '[L] 主表 AC 编号不得重复');
  assert.equal(new Set(mIds).size, mIds.length, '[M] 表 AC 编号不得重复');
  for (const ac of mainIds) assert.ok(specSet.has(ac) || LEGACY_L_ACS.includes(ac), '[L] 表出现未知 AC: ' + ac);
  for (const ac of mIds) assert.ok(specSet.has(ac), '[M] 表出现未知 AC: ' + ac);
  for (const ac of LEGACY_L_ACS) assert.ok(mainIds.includes(ac), '旧 39 条 [L] AC 丢失: ' + ac);
  assert.equal(parsed.main.length, REQUIRED_L_ACS.length, '[L] 行数应等于 REQUIRED_L_ACS');
  assert.equal(parsed.mRows.length, REQUIRED_M_ACS.length, '[M] 表行数应等于 REQUIRED_M_ACS（17）');
  assert.equal(REQUIRED_M_ACS.length, 17);
  assert.deepEqual(mIds.sort(), REQUIRED_M_ACS.slice().sort(), '[M] 表应覆盖全部已交付 [M]/[L+M] AC');
  // M8 未交付：不得出现在 [L] 主表或 [M] 表；已交付新 AC = 49 − 6 = 43
  const mappedNew = new Set(mainIds.concat(mIds).filter(function (ac) { return !LEGACY_L_ACS.includes(ac); }));
  assert.equal(mappedNew.size, 43, '已交付新 AC 应 43 条（49 − M8 N/A 6）');
  for (const ac of M8_ACS) {
    assert.equal(mainIds.includes(ac), false, 'M8 AC 不得进入 [L] 主表（N/A）: ' + ac);
    assert.equal(mIds.includes(ac), false, 'M8 AC 不得进入 [M] 表（N/A）: ' + ac);
  }
  for (const ac of M_ONLY_ACS) assert.equal(mainIds.includes(ac), false, '[M]-only AC 不得混入 [L] 主表: ' + ac);
  // 已实现的 [L+M] 必须双表一致（Phase 2/3 补齐后 8 条全双表）
  for (const ac of DUAL_ACS) {
    if (mainIds.includes(ac)) assert.ok(mIds.includes(ac), '[L+M] AC 在 [M] 表缺失: ' + ac);
  }
  const implementedDual = DUAL_ACS.filter(function (ac) { return mainIds.includes(ac); });
  assert.equal(implementedDual.length, 7, '已交付 7 条 [L+M] 应双表（TH-01/03/05/10、SYM-03、M3-05、REG-08；M8-06 未交付 N/A）');
  assert.ok(mainIds.includes('M3-05'), 'M3-05 [L+M] 应在 Phase 2 进入 [L] 主表');
});

test('AC-58/REG-06 M8 未交付（N/A）护栏：M8-01..06 标 N/A 且不在 [L] 主表/[M] 表；无 src/core/daily.js 与 tests/daily.test.js；index/src 去注释后无「今日挑战」/daily 入口与 mm.v1.daily 读写；AC-COVERAGE 含 N/A 说明', function () {
  const parsed = parseCoverage();
  const text = parsed.text;
  const mainIds = parsed.main.map(function (r) { return r.ac; });
  const mIds = parsed.mRows.map(function (r) { return r.ac; });

  assert.equal(ALL_SPEC_ACS.length, 49, 'SPEC §4 仍 49 条（含 M8 N/A 6）');
  assert.equal(M8_ACS.length, 6);
  for (const ac of M8_ACS) {
    assert.equal(mainIds.includes(ac), false, ac + '（N/A）不得进入 [L] 主表');
    assert.equal(mIds.includes(ac), false, ac + '（N/A）不得进入 [M] 表');
    assert.ok(text.includes(ac + '（N/A）'), 'AC-COVERAGE §4 N/A 表必须显式标注 ' + ac + '（N/A）');
    assert.equal(REQUIRED_L_ACS.includes(ac), false, ac + ' 不得进 REQUIRED_L_ACS');
    assert.equal(REQUIRED_M_ACS.includes(ac), false, ac + ' 不得进 REQUIRED_M_ACS');
  }
  assert.ok(text.includes('M8 每日挑战未交付（N/A）'), 'AC-COVERAGE 必须含 M8 未交付说明章节');
  // 无 M8 代码/测试产物
  assert.equal(fs.existsSync(path.join(ROOT, 'src', 'core', 'daily.js')), false, 'M8 未交付：不得存在 src/core/daily.js');
  assert.equal(fs.existsSync(path.join(TESTS_DIR, 'daily.test.js')), false, 'M8 未交付：不得存在 tests/daily.test.js');
  // index + src（去注释）无 M8 入口/文案/键；tests/ 的无关键隔离断言（dex.test 的 mm.v1.daily）不计入
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const jsFiles = [];
  (function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.js')) jsFiles.push(full);
    }
  })(path.join(ROOT, 'src'));
  const joined = (html + '\n' + jsFiles.map(function (f) {
    return fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  }).join('\n')).replace(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]+/g, 'data:image/webp;base64,<inline>') // v4：内联 base64 不参与 M8 N/A 关键词扫描（避免随机子串误报）;

  for (const needle of ['今日挑战', '今日最佳', 'mm.v1.daily', 'src/core/daily.js', 'core/daily.js', 'Daily', 'createRng', 'initialDifficulty']) {
    assert.equal(joined.includes(needle), false, 'M8 未交付：index/src 不得残留 ' + needle);
  }
  assert.equal(/\bdaily\b/i.test(joined), false, 'M8 未交付：index/src 不得残留 daily 标识/入口');
  const scripts = html.match(/<script\b[^>]*\bsrc="([^"]+)"/g) || [];
  assert.equal(scripts.some(function (s) { return /daily/i.test(s); }), false, 'index 不得加载 daily 脚本');
});

test('AC-58/REG-07 [M] 人工映射有效（自包含）：[M]/[L+M] 行 V# 合法、唯一、覆盖 V1–V15；[M] 不混入 [L] 主表；[L+M] 双表一致；本地有 docs 时附加核对', function () {
  const parsed = parseCoverage();
  const verification = readVerificationOptional(); // 干净副本/CI 无 docs → null；本地工作树有 docs → 附加核对
  const validVs = [];
  for (let i = 1; i <= 15; i += 1) validVs.push('V' + i);
  assert.equal(parsed.mRows.length, 17, '[M] 表应 17 行（10 [M] + 7 [L+M]；M8-05/06 未交付 N/A）');

  for (const row of parsed.mRows) {
    assert.ok(row.vs.length >= 1, row.ac + ' 未列核验项（V#）');
    const seen = new Set();
    for (const v of row.vs) {
      assert.ok(validVs.includes(v), row.ac + ' 核验项非法（应 V1–V15 内）: ' + v);
      assert.equal(seen.has(v), false, row.ac + ' 核验项重复: ' + v);
      seen.add(v);
      if (verification !== null) {
        // 本地有 dino-verification.md 时附加核对（repo 精简版不含 docs/；不因 docs 缺失而红）
        assert.ok(
          new RegExp('\\|\\s*' + v + '\\s*\\|').test(verification),
          row.ac + ' 引用的核验项 ' + v + ' 不存在于 docs/arch/dino-verification.md（本地存在时附加核对）'
        );
      }
    }
  }
  // REG-07（浏览器人工核验）必须覆盖 V1–V15 全部且各一次（自包含清单）
  const reg07 = parsed.mRows.find(function (r) { return r.ac === 'REG-07'; });
  assert.ok(reg07, '缺少 REG-07 [M] 行');
  assert.deepEqual(reg07.vs.slice().sort(), validVs.slice().sort(), 'REG-07 应覆盖 V1–V15 全部核验项（各一次）');
  if (verification !== null) {
    for (const v of validVs) {
      assert.ok(new RegExp('\\|\\s*' + v + '\\s*\\|').test(verification), '本地 dino-verification.md 缺少核验项 ' + v);
    }
  }
});

test('AC-58/REG-08 强校验保持：旧 39 条 [L] 不丢失；新 [L] 行文件存在且含 AC 编号；关键用例名=真实 test()；统计（用例数/测试文件/helpers）一致；新增/修改不得放松既有断言', function () {
  const parsed = parseCoverage();
  const mainIds = new Set(parsed.main.map(function (r) { return r.ac; }));
  for (const ac of LEGACY_L_ACS) assert.ok(mainIds.has(ac), '旧 [L] AC 丢失: ' + ac);
  for (const row of parsed.main) {
    assert.ok(row.files.length >= 1, row.ac + ' 缺少映射文件');
    for (const file of row.files) {
      const fullPath = path.join(ROOT, file);
      assert.ok(fs.existsSync(fullPath), row.ac + ' 映射文件不存在: ' + file);
      assert.ok(fs.readFileSync(fullPath, 'utf8').includes(row.ac), row.ac + ' 未在 ' + file + ' 中出现');
    }
    assert.ok(row.caseNames.length >= 1, row.ac + ' 缺少关键用例名');
  }
  const actualNames = Array.from(collectTestNames());
  assert.ok(actualNames.length >= 200, '用例总数不得低于 Phase 2 基线（≥200），实际 ' + actualNames.length);
  assert.ok(listTestFiles().length >= 20, '测试文件数不得减少（应 ≥20）');
  const helpers = fs.readdirSync(path.join(TESTS_DIR, 'helpers')).filter(function (n) { return n.endsWith('.js'); });
  assert.equal(helpers.length, 5, 'helpers 数应保持 5');
});

test('REG-02 行为断言基线保护：state-machine 17/events 11/scoring 7/stars 6/leaderboard 14/settings 8/timer 9 用例数与基线一致；白名单文件仅 cards/config/render-model/repo/meta（+已登记）；既有「配对失败」用例名保留', function () {
  const baselineCounts = {
    'state-machine.test.js': 17,
    'events.test.js': 11,
    'scoring.test.js': 7,
    'stars.test.js': 6,
    'leaderboard.test.js': 14,
    'settings.test.js': 8,
    'timer.test.js': 9,
    'cards.test.js': 8,
    'config.test.js': 8,
    'render-model.test.js': 21,
    'repo.test.js': 8, // v3 素材：repo 白名单工程文件新增 1 条「S-05/Q-11 v3 本地素材相对引用」测试（7→8；行为断言文件零改动）
  };
  for (const [file, expected] of Object.entries(baselineCounts)) {
    assert.equal(
      countTestNamesInFile(path.join(TESTS_DIR, file)),
      expected,
      file + ' 用例数必须与 v1.0 基线一致（不得删除/合并行为断言）'
    );
  }
  const metaCount = countTestNamesInFile(path.join(TESTS_DIR, 'meta-coverage.test.js'));
  assert.ok(metaCount >= 11, 'meta-coverage 用例数应 ≥11（旧 6 + 新增 5），实际 ' + metaCount);

  // 既有「配对失败」用例名保留（TH-04 豁免：既有测试名不改）
  const failedNameCount = listTestFiles().reduce(function (sum, file) {
    const source = fs.readFileSync(file, 'utf8');
    return sum + (source.match(/test\(\s*['"][^'"]*配对失败[^'"]*['"]/g) || []).length;
  }, 0);
  assert.ok(failedNameCount >= 2, '既有「配对失败」用例名应保留（至少 state-machine/events 2 条），实际 ' + failedNameCount);

  // 白名单文件登记（AC-COVERAGE §4）：仅内容/工程断言与元测试联动；行为文件不属白名单
  const coverageText = readCoverage();
  const whitelistFiles = ['cards.test.js', 'config.test.js', 'render-model.test.js', 'repo.test.js', 'meta-coverage.test.js'];
  for (const file of whitelistFiles) {
    assert.ok(coverageText.includes(file), 'AC-COVERAGE 白名单未登记: ' + file);
  }
});
