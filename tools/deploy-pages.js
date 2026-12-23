/* 恐龙翻翻乐 · 发布 GitHub Pages（gh-pages 分支 = 单文件手机版）
 * 用法：node tools/deploy-pages.js
 * 1) 用 tools/build-standalone.js 重新生成根 dino-game.html（确定性）；
 * 2) 把单文件内容写入 gh-pages 分支的 index.html + dino-game.html（+ .nojekyll），单提交孤儿分支并强推；
 * 3) Pages 源仓库需设为 gh-pages 分支根目录（只需设置一次；见 README）。
 * 这样 https://<user>.github.io/<repo>/ 与 /dino-game.html 都是单文件（手机弱网/离线友好，不依赖 23 个脚本请求）。 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { buildStandalone } = require('./build-standalone.js');

const ROOT = path.join(__dirname, '..');
const git = (args, input) => execFileSync('git', args, { cwd: ROOT, input: input, stdio: ['pipe', 'pipe', 'inherit'] }).toString();

const html = buildStandalone();
fs.writeFileSync(path.join(ROOT, 'dino-game.html'), html);
const blob = git(['hash-object', '-w', '--stdin'], html).trim();
const empty = git(['hash-object', '-w', '/dev/null']).trim();
const tree = git(['mktree'], [
  `100644 blob ${blob}\tindex.html`,
  `100644 blob ${blob}\tdino-game.html`,
  `100644 blob ${empty}\t.nojekyll`,
  ''
].join('\n')).trim();
const mainSha = git(['rev-parse', 'HEAD']).trim();
const msg = `deploy: single-file mobile build from main ${mainSha.slice(0, 7)}\n`;
const commit = git(['commit-tree', tree, '-m', msg]).trim();
git(['branch', '-f', 'gh-pages', commit]);
execFileSync('git', ['push', '-f', 'origin', 'gh-pages'], { cwd: ROOT, stdio: 'inherit' });
console.log('gh-pages updated: commit', commit.slice(0, 7), '| single-file bytes', Buffer.byteLength(html), '| from main', mainSha.slice(0, 7));
