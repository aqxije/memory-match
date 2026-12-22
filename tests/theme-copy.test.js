'use strict';

/**
 * 主题文案与音频静态契约：TH-01/TH-02/TH-04/TH-05
 * 口径（Lead C6 / SPEC TH-04）：负向词只约束用户可见文案（index.html + src/**\/*.js 去注释）；
 * 不扫 tests/、不扫 README（README 新增/改写段由人工复核；既有规则/非目标句豁免）。
 * 权威：docs/spec/SPEC-dino.md §2.4、§4.1；docs/arch/dino-verification.md §2/§5.3。
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT, 'src');
const INDEX_PATH = path.join(ROOT, 'index.html');
const AUDIO_PATH = path.join(SRC_DIR, 'audio.js');

function stripJsComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function stripHtmlComments(source) {
  return source.replace(/<!--[\s\S]*?-->/g, '');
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

/** 用户可见文案扫描面：index.html（去 HTML 注释）+ src/**\/*.js（去 JS 注释） */
function userVisibleText() {
  const html = stripHtmlComments(fs.readFileSync(INDEX_PATH, 'utf8'));
  const jsFiles = listFilesRecursive(SRC_DIR, function (file) { return file.endsWith('.js'); });
  const js = jsFiles.map(function (file) { return stripJsComments(fs.readFileSync(file, 'utf8')); }).join('\n');
  return html + '\n' + js;
}

const HTML = stripHtmlComments(fs.readFileSync(INDEX_PATH, 'utf8'));
const USER_TEXT = userVisibleText();

test('TH-01 品牌：title/meta description/h1/副标/启动错误页含《恐龙翻翻乐》与副标；无「记忆翻牌」残留', function () {
  assert.match(HTML, /<title>[^<]*恐龙翻翻乐[^<]*<\/title>/, '<title> 必须含《恐龙翻翻乐》');
  assert.match(HTML, /<meta[^>]*name="description"[^>]*content="[^"]*恐龙翻翻乐[^"]*"/, 'meta description 必须含《恐龙翻翻乐》');
  assert.match(HTML, /<h1[^>]*>[\s\S]*?恐龙翻翻乐[\s\S]*?<\/h1>/, 'h1 必须含《恐龙翻翻乐》');
  assert.ok(HTML.includes('翻开恐龙蛋，记住它在哪里'), '首页副标必须为「翻开恐龙蛋，记住它在哪里」');
  assert.ok(HTML.includes('小恐龙还没醒来'), '启动错误页标题必须为「小恐龙还没醒来」');

  for (const oldBrand of ['记忆翻牌', '🧠']) {
    assert.equal(USER_TEXT.includes(oldBrand), false, '用户可见文案不得残留旧品牌: ' + oldBrand);
  }
});

test('TH-04 负向词扫描（C6）：index+src 去注释后无 失败/输了/输掉/惩罚/扣分/未通过/淘汰；不扫 tests/README', function () {
  const forbidden = ['失败', '输了', '输掉', '惩罚', '扣分', '未通过', '淘汰'];
  const hits = [];
  for (const word of forbidden) {
    if (USER_TEXT.includes(word)) {
      const idx = USER_TEXT.indexOf(word);
      hits.push(word + ' @ …' + USER_TEXT.slice(Math.max(0, idx - 30), idx + 30).replace(/\s+/g, ' ') + '…');
    }
  }
  assert.deepEqual(hits, [], '用户可见文案出现负向词（tests/README 豁免；若为注释请检查剥离逻辑）: ' + hits.join(' | '));
});

test('TH-04/TH-01/SYM-08 旧主题词与旧符号扫描：无水果/动物旧符号名与 emoji；旧 fish（🐟）复用为环境面、⭐ 评分合法复用除外（Q-10 nit）', function () {
  const oldNames = ['苹果', '香蕉', '葡萄', '草莓', '橘子', '西瓜', '胡萝卜', '玉米', '小狗', '小猫', '小兔', '熊猫', '狐狸', '青蛙', '猴子', '狮子', '水果',
    // Q-10 nit：非恐龙主题的通用旧符号名（不冲突项；「星星」仅作为旧符号词，⭐ 评分合法复用除外）
    '星星', '月亮', '太阳', '彩虹', '气球', '礼物', '汽车'];
  const oldEmojis = ['🍎', '🍌', '🍇', '🍓', '🍊', '🍉', '🥕', '🌽', '🐶', '🐱', '🐰', '🐼', '🦊', '🐸', '🐵', '🦁',
    '🌙', '☀', '🌈', '🎈', '🎁', '🚗']; // ⭐ 为结算/榜星级合法复用，不纳入旧符号扫描
  for (const word of oldNames) {
    assert.equal(USER_TEXT.includes(word), false, '用户可见文案残留旧主题词: ' + word);
  }
  for (const emoji of oldEmojis) {
    assert.equal(USER_TEXT.includes(emoji), false, '用户可见文案残留旧符号 emoji: ' + emoji);
  }
  // 旧主题牌面应全部换为恐龙/环境面：不得有旧 24 符号 id 作为卡片 symbolId 出现在源码数据中
  assert.ok(USER_TEXT.includes('dino-trex'), '新恐龙面 symbol 数据应存在于源码/页面');
  // ⭐ 仅允许出现在评分/星级语境（结算/榜）；旧符号不得作为卡片面数据
  assert.equal(USER_TEXT.includes('⭐'), true, '⭐ 评分合法复用应存在（结算/榜星级）');
});

test('TH-04/TH-02 主题/M1/经典文案表关键句（静态）与难度副标（蛋壳/小恐龙/大恐龙/恐龙之王 + diff__theme）', function () {
  const required = [
    // 暂停 / 重开确认 / 结算 / 鼓励 / 新纪录 / 空榜 / 清空
    '休息一下', '恐龙也要休息一下', '继续玩', '返回菜单',
    '当前进度会清空', '再想想',
    '所有恐龙都孵出来啦', '慢慢来，你已经很棒了', '很接近啦，再试一次', '太厉害啦', '恐龙新纪录', '本局新发现',
    '还没有小恐龙留下记录', '仅清空「', '其他难度不受影响',
    // 菜单 / 排行榜 / 图鉴
    '开始孵蛋', '恐龙排行榜', '恐龙图鉴', '还没有发现恐龙', '清空图鉴', '确定清空图鉴吗', '只会清空图鉴', '确定清空',
    // 播报/提示/错误/降级
    '发现新恐龙', '再试一次～', '差一点点！', '没关系，记住它们', '小恐龙还没醒来', '这台设备暂时存不了成绩和图鉴',
    '翻开恐龙蛋，记住它在哪里',
    // 难度副标（独立元素，不改主名）
    '蛋壳', '小恐龙', '大恐龙', '恐龙之王', 'diff__theme',
  ];
  const missing = required.filter(function (text) { return !USER_TEXT.includes(text); });
  assert.deepEqual(missing, [], '文案表关键句缺失（应出现在 index.html / src）：' + missing.join('、'));

  // 难度主名仍为 简单/普通/困难/挑战（副标独立，不写进 DIFFICULTIES.name）
  const Config = require('../src/core/config.js');
  assert.deepEqual(Config.DIFFICULTY_IDS.map(function (id) { return Config.getDifficulty(id).name; }), ['简单', '普通', '困难', '挑战']);
});

test('TH-05 音效静态契约：仅 WebAudio 合成（AudioContext/webkitAudioContext）、flip/match/mismatch/win/button 音效键、无外部音频文件或 URL', function () {
  const audio = stripJsComments(fs.readFileSync(AUDIO_PATH, 'utf8'));
  assert.ok(audio.includes('AudioContext') || audio.includes('webkitAudioContext'), 'audio.js 必须使用 WebAudio 合成');
  for (const name of ['flip', 'match', 'mismatch', 'win', 'button']) {
    assert.ok(
      new RegExp("['\"]" + name + "['\"]").test(audio),
      'audio.js 应保留音效键/分支: ' + name
    );
  }
  for (const forbidden of ['<audio', '.mp3', '.wav', '.ogg', 'new Audio(', 'createElement(\'audio\')', 'createElement("audio")']) {
    assert.equal(audio.includes(forbidden), false, 'audio.js 不得引用外部音频: ' + forbidden);
  }
  assert.equal(/https?:\/\//.test(audio), false, 'audio.js 不得含外部 URL');
  // 静音持久化（AC-39）由既有 tests/settings.test.js 覆盖；首次手势/降级/听觉主题映射为 [M]
  const settingsTests = fs.readFileSync(path.join(__dirname, 'settings.test.js'), 'utf8');
  assert.ok(settingsTests.includes('AC-39 静音持久化'), '静音持久化逻辑面应由既有 settings.test 覆盖');
});

test('TH-04/M3-07 关联/提示/D4 文案：规则行、配对提示/收起、展开/收起播报、关联错配 3 条、关联榜标题/空榜/清空确认、D4 提示、关联开始播报；无 M4 限时文案', function () {
  const required = [
    '关联配对：恐龙找蛋', '恐龙找蛋',
    '恐龙和它的宝贝是一对', '配对提示', '收起',
    '已展开配对提示', '已收起配对提示',
    '关联配对开始，恐龙和它的宝贝是一对',
    '关联配对先开放 简单 / 普通 / 困难，挑战难度以后再来',
    '恐龙排行榜 · 关联配对',
    '关联配对还没有记录，快来试试吧！',
    '仅清空「关联配对', '经典榜和其他记录不受影响',
    '关联配对 · ',
    '它们不是一家的哦～', '再找找它的宝贝！', '没关系，记住位置',
    '两张不是一对，再试一次',
  ];
  const missing = required.filter(function (text) { return !USER_TEXT.includes(text); });
  assert.deepEqual(missing, [], 'M3/提示/D4 文案关键句缺失: ' + missing.join('、'));

  // M4 限时挑战不做：无入口/文案（背景词与 README 非目标句不在扫描面）
  for (const word of ['限时', '倒计时', '火山挑战', '生命值']) {
    assert.equal(USER_TEXT.includes(word), false, '用户可见文案不得出现 M4 限时相关词: ' + word);
  }
  // 提示层文本不泄露牌位（静态 10 对只含配对文本）
  assert.equal(/第\s*\d+\s*张|位置\s*\d+/.test(USER_TEXT), false, '提示/文案不得泄露牌位');
});
