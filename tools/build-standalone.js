/* 恐龙翻翻乐 · 单文件手机版生成器（可选工具；运行时零构建）
 * 用法：node tools/build-standalone.js
 * 从 index.html + styles/*.css + src/*.js 生成 dino-game.html：CSS / JS / 19 张 3D 图片（data URI）全部内联，
 * 单文件离线可玩，含 v5 翻牌修复（visibility 侧立切换 + @supports not 回退）。生成物请勿手改。 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const STAMP = '<!-- 恐龙翻翻乐 · 单文件手机版 · 由 tools/build-standalone.js 从 index.html + styles/ + src/ 生成；请勿手改 -->';

function buildStandalone() {
  let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  html = html.replace(/<link rel="stylesheet" href="([^"?]+)(?:\?[^"]*)?">/g, function (m, href) {
    return '<style>\n' + fs.readFileSync(path.join(ROOT, href), 'utf8') + '\n</style>';
  });
  html = html.replace(/<script src="([^"]+)"><\/script>/g, function (m, src) {
    return '<script>\n' + fs.readFileSync(path.join(ROOT, src), 'utf8') + '\n</script>';
  });
  return html.replace('<!DOCTYPE html>', '<!DOCTYPE html>\n' + STAMP);
}

if (require.main === module) {
  const out = path.join(ROOT, 'dino-game.html');
  const html = buildStandalone();
  fs.writeFileSync(out, html);
  console.log('wrote', out, fs.statSync(out).size + 'B');
}
module.exports = { buildStandalone: buildStandalone, STAMP: STAMP };
