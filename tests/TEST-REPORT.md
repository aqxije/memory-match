# 自动化测试运行报告（TEST-REPORT）

## v6 单文件手机版（`dino-game.html` 同步护栏）· 2026-12-23

| 项目 | 内容 |
|---|---|
| 任务 | v6 单文件手机版 · 静态/同步护栏（test-engineer） |
| 分支/基线 | `feat/dino-theme`（main）；实现 **`fd9f359`** `feat(mobile): add single-file dino-game.html (v5b flip fix + inline assets) + deterministic builder; README mobile/offline guide`（`dino-game.html`、`tools/build-standalone.js`、`README.md`；未改 tests/ 已核）；测试提交 `test(mobile): guard single-file standalone sync + v5 markers`（HEAD） |
| 环境 | Node.js v26.13.0；仓库根 `/home/l/文档/deepseek-harness/default-workspace` |
| 命令 | `node --test tests/` |
| 结果 | **tests 223 / pass 223 / fail 0 / cancelled 0 / skipped 0 / todo 0**，退出码 **0**；干净副本（`git archive HEAD`，含 `dino-game.html`+`tools/`+`assets/dino`+`src/dino-assets.js`、无 `docs/`/`reviews/`）同 **223/223、exit 0** |
| 首屏 | **不变：293,782 B = 286.90 KiB ≤ 300 KiB**（余量 13,418 B；index 14,240 + CSS 27,235 + 23 scripts 252,307）；**standalone 单独：293,246 B = 286.37 KiB ≤ 300 KiB**（不计入首屏预算）；md5 `7b6e6b26a4307f7c2e3e0585df134f09` |
| 统计 | 用例 **223** / 20 用例文件 + 5 helpers / `[L] 72` / `[M] 17`（wiring 14→15；+1 同步护栏；不新增 AC；M8 N/A 不变） |
| 约束 | 无 DOM/真实 sleep/网络；行为测试零改动；`repo.test` 8/8 不变（根单文件不在 index+src 扫描面） |

### 运行证据

```text
$ node --test tests/
ℹ tests 223
ℹ pass 223
ℹ fail 0
$ echo $?
0
```

- 逐文件用例数（合计 223）：cards 8、catalog 13、config 8、dex 14、events 11、game-seams 11、leaderboard 14、meta-coverage 11、related-deck 8、render-model 21、render-model-dino 18、repo 8、scoring 7、settings 8、stars 6、state-machine 17、storage-redirect 10、theme-copy 6、timer 9、**wiring 15**；测试文件 20 + helpers 5；AC-COVERAGE 统计 `用例数 223 / 20 个用例文件 + 5 个 helpers / [L] AC 72 / [M] AC 17`。

### 背景与修复（Lead 生产 `fd9f359`）

- **用户实情**：他手机测的是 21:36 通过微信发过去的旧单文件 `dino-game.html`（v4 快照，**无 v5 翻牌修复**）→ 看到牌背残留；GitHub Pages 上的 v5b 正常（此前 v5 修复本身有效）。
- **Lead 更新**：① 根 `dino-game.html` 更新为 v5b 单文件离线手机版（0.14 visibility 切换 + `@supports not` 回退 + 全部 CSS/JS/19 张 WebP data URI 内联，**293,246B**，md5 `7b6e6b26a4307f7c2e3e0585df134f09`；随 Pages 提供 `…/dino-game.html`）；② `tools/build-standalone.js`（CJS 可选生成器：`buildStandalone()` 从 `index.html` + `styles/*.css` + `src/*.js` 确定性生成、固定 STAMP 注释、剥离 CSS `?v=`；`node tools/build-standalone.js` 写根）；③ 副本 `reviews/dino/standalone/dino-game.html`、`/home/l/桌面/dino-game.html`（微信发送用；不入仓）；④ README「方式四：单文件手机版」+ 目录树/说明。
- **口径**：首屏预算与实测**不变**（293,782B=286.90KiB；standalone 不计入首屏）；standalone 单独 ≤300KiB（实测 293,246B）。`reviews/`、桌面副本、`翻卡.html` 不入仓/不参与测试。

### v6 测试变更（仅 `tests/**`；+1 同步护栏；行为测试零改动）

- `wiring.test.js`（14→15；新 test 映射到 TH-10/REG-05，`[L] 72/[M] 17` 不变）：
  `TH-10/REG-05 v6 单文件手机版同步护栏`：
  1. **存在性**：根 `dino-game.html` 与 `tools/build-standalone.js` 必须存在；
  2. **逐字节同步**：`require('../tools/build-standalone.js').buildStandalone()` 两次调用确定性一致，且与 `dino-game.html` **逐字节相等**（不一致报当前/生成字节与 md5，并提示「重跑 `node tools/build-standalone.js`」）；`≤300KiB`；含 `STAMP`、STAMP 位于 `<html>` 前、`<title>恐龙翻翻乐…</title>`；
  3. **自包含**：无 `<link>`、无 `<script src=>`、无 `<img src="assets/…">`、无 `href="styles/…"`/`src="src/…"`/`src="assets/…"`；去注释与启动错误提示文案（仅文本「请确认 src/ 与 styles/ 目录完整」）后无 `styles/`、`src/`、`assets/` 引用；去注释后无 `src/dino-assets.js` 残留；无 `<use>/<symbol>/<image>`；`data:image/webp;base64,UklGR`（真实 WebP URI）**恰 19**、完整 data URI **恰 19**、`data:image/webp;base64` 前缀 19 或 20（20 = 19 URI + `glyph-view.js` 注释 1 处文字提及，非 URI）；`data-dino=` **恰 2**（`.title__mascot` + `.dex-empty__art` 各 `mascot-jiao`）；v5 标记：`is-face-up .card__face--back { visibility: hidden`、`calc(var(--dur-flip) * 0.14)` 恰 2 处、`visibility: visible; transition: opacity var(--dur-fast) linear`、`@supports not (transform-style: preserve-3d)`、`@media (prefers-reduced-motion: reduce)`、`.card__face { transition: none; }`；
  4. **生成器安全**：`tools/build-standalone.js` 仅 `require('fs')`/`require('path')`；无 `eval(`/`new Function`/`innerHTML`/`fetch(`/`XMLHttpRequest`/`import(`/`child_process`/`exec(`/`spawn(`/`http(s)://`/`type="module"`；导出 `buildStandalone` + `STAMP`；
  5. **repo 扫描面**：`index.html` 仍为源入口；根 `dino-game.html`（生成物）不在 `repo.test` 的 index+src+styles 扫描面 → repo 8/8 无需改动（已确认）。
- `AC-COVERAGE.md`：TH-10 行加 v6 关键用例、REG-05 行扩为含 v6 生成器安全/同步/扫描面；§5 增 v6 登记；统计 222→223；`[L] 72/[M] 17`、M8 N/A 不变。
- `repo.test.js`/`meta-coverage.test.js`：无需改动（repo 8/8；meta 统计随 AC 223 通过）。
- 行为测试零改动；`assets/dino` 19 WebP 84,504B、`src/dino-assets.js` 114,403B、首屏 293,782B 校验不变。

### 验证

- **本机**：`node --test tests/` = **223/223、fail 0、exit 0**（`fd9f359` 工作树 + 本测试提交）。
- **干净副本**：`git archive HEAD | tar -x -C /tmp/mm-clean-v6 && cd /tmp/mm-clean-v6 && node --test tests/` → **223/223、exit 0**；归档含 `dino-game.html`（293,246B，md5 `7b6e6b26a4307f7c2e3e0585df134f09`，与根一致）、`tools/build-standalone.js`、`assets/dino` 19 WebP（84,504B）、`src/dino-assets.js`（114,403B）；无 `docs/`/`reviews/`/`翻卡.html`。
- **standalone `file://` 直载验证**（Chrome headless，干净归档 `/tmp/mm-clean-v6/dino-game.html`，无服务器/无相对资源）：`MM.DinoAssets` 19 键；菜单角角/图鉴空态 img 注入 data URI 且 144×144；点击开始后 `.glyph__img` 全部 144×144、0 坏图；`use/symbol/image`=0；无 JS error；单文件含 v5 `visibility` 0.14 切换 + `@supports not` 回退 CSS。
- **首屏/行数**：首屏不变 293,782B=286.90KiB（余量 13,418B）；standalone 293,246B ≤300KiB；render.js 499、index 238、dino-assets 40（均 ≤500）。
- **失败归因**：新护栏首跑 1 红为检测口径——`styles/`/`src/` 文本出现在 STAMP 注释、启动错误提示文案、JS 注释（非运行时引用）→ 改为「去注释 + 去启动提示文案」后断言；随后 15/15、全量 223/223；**实现侧零缺陷**（md5/字节与 Lead 一致）。
- **备注**：`data:image/webp;base64` 前缀总出现 20 次 = 19 条真实 URI + `glyph-view.js` 注释 1 处文字提及；按 Lead 口径断言 `data:image/webp;base64,UklGR` 恰 19 与完整 URI 恰 19。

### README / 待办

- README 由 Lead 更新为 223/单文件手机版说明（方式四、目录树、`dino-game.html`/`tools/build-standalone.js`）；`TH-09 README 同步` 沿用保留关键词（`内联 WebP`/`data URI`/`图片`/`DSH`/`300 KiB` 等）仍绿；如需加单文件关键词（`dino-game.html`/`单文件`/`离线`）可再补（不新增 AC）。
- 单文件手机版真机验证由用户/Lead 执行（微信发送 `/home/l/桌面/dino-game.html`）；`reviews/dino/standalone/` 为副本归档（不入仓）。

---

## v5 手机翻牌修复（牌背图案残留：正反面 visibility 硬切换）· 2026-12-23

| 项目 | 内容 |
|---|---|
| 任务 | v5 手机翻牌兼容修复 · 静态 CSS 护栏（test-engineer） |
| 分支/基线 | `feat/dino-theme`；实现 **`cf21595`** `fix(mobile): eliminate card-back bleed on 3D flip — swap face visibility at edge-on, add webkit 3D prefixes, cache-bust CSS (?v=20261223)` + **v5 评审小修 `39cccb7`** `fix(mobile): tune flip face swap to 77°→105° (0.14) and restore old-browser crossfade; bump CSS cache key`（quality V5-01/V5-02：`0.18→0.14`、`@supports not` 回退块、`?v=20261223b`；`styles/components.css`、`styles/motion.css`、`index.html`、`README.md`；未改 tests/ 已核）；测试提交 `test(mobile): tune flip visibility swap (0.14) and guard old-browser fallback`；README 由 Lead 同步 |
| 环境 | Node.js v26.13.0；仓库根 `/home/l/文档/deepseek-harness/default-workspace` |
| 命令 | `node --test tests/` |
| 结果 | **tests 222 / pass 222 / fail 0 / cancelled 0 / skipped 0 / todo 0**，退出码 **0**；干净副本（`git archive HEAD`，含 `assets/dino` + `src/dino-assets.js`、无 `docs/`/`reviews/`）同 **222/222、exit 0** |
| 首屏 | **293,782 B = 286.90 KiB** ≤ **300 KiB（307,200 B）**，余量 **13,418 B**；构成：index 14,240 + CSS 27,235 + 23 scripts 252,307（`dino-assets.js` 114,403）；较 v4 终态 292,775B +1,007B（index +48B `?v=20261223b`、翻牌/回退 CSS +959B） |
| 统计 | 用例 **222** / 20 用例文件 + 5 helpers / `[L] 72` / `[M] 17`（wiring 13→14；+1 静态护栏；不新增 AC；M8 N/A 不变） |
| 约束 | 无 DOM/真实 sleep/网络；行为测试零改动；`assets/dino` 19 WebP 84,504B ≤86,000B 校验不变 |

### 运行证据

```text
$ node --test tests/
ℹ tests 222
ℹ pass 222
ℹ fail 0
$ echo $?
0
```

- 逐文件用例数（合计 222）：cards 8、catalog 13、config 8、dex 14、events 11、game-seams 11、leaderboard 14、meta-coverage 11、related-deck 8、render-model 21、render-model-dino 18、repo 8、scoring 7、settings 8、stars 6、state-machine 17、storage-redirect 10、theme-copy 6、timer 9、**wiring 14**；测试文件 20 + helpers 5；AC-COVERAGE 统计 `用例数 222 / 20 个用例文件 + 5 个 helpers / [L] AC 72 / [M] AC 17`。

### 根因与修复（Lead 生产）

- **根因**：用户手机实测翻卡后牌背裂纹/圆点图案残留；移动端 WebKit 下 3D 翻牌 `backface-visibility` 偶发失效 / 正反面共面 z-fighting（`overflow:hidden` + `preserve-3d` 常见），导致背面花纹透出/残留。
- **修复**：① `styles/components.css`：`.card` 增 `-webkit-perspective: 800px`；`.card__inner` 增 `-webkit-transform-style: preserve-3d` 与 `-webkit-transition: -webkit-transform …`；`.card__face` 保留 `backface-visibility: hidden`/`-webkit-backface-visibility: hidden`，增 `transition: visibility 0s linear calc(var(--dur-flip) * 0.14)`（+ `-webkit-transition`；**V5-01：0.18→0.14**）；`.card__face--front { visibility: hidden }`；`.card.is-face-up .card__face--front { visibility: visible }`；`.card.is-face-up .card__face--back { visibility: hidden }` —— 翻到约 90° 侧立时硬切换正反面，任一时刻仅一个面参与渲染（**V5-01 实测：切换在相邻帧 77°→105° 之间（t≈51ms），可见面始终朝观众，无空白帧、无镜像背帧；回翻 103°→back 75°；reduced-motion 40ms 内切换**；matched/mismatch 回翻/重置正常）；② `styles/motion.css`：`@media (prefers-reduced-motion: reduce)` 内加 `.card__face { transition: none; }`（避免延迟）；**V5-02**：新增 `@supports not (transform-style: preserve-3d)` 回退块——`.card__face { backface-visibility: visible; -webkit-backface-visibility: visible; visibility: visible; transition: opacity var(--dur-fast) linear; }`、`.card__face--front { transform: none; opacity: 0; transition: opacity … }`、`.card.is-face-up .card__face--front { opacity: 1; visibility: visible; }`、`.card.is-face-up .card__face--back { opacity: 0; visibility: visible; }`（旧浏览器恢复 opacity 交叉淡化，覆盖 visibility 隐藏，不再出现 ~50ms 双面全隐/重叠；强制回退实测 hiddenFrames=0/blankFrames=0）；③ `index.html`：4 个 CSS `<link>` 加 `?v=20261223` 缓存破坏（GitHub Pages `max-age=600`；`file://` 已实测可用；query 不计入文件字节）；**v5 小修再改为 `?v=20261223b`**（再次改 CSS 破缓存）。

### v5 测试变更（仅 `tests/**`；+1 静态护栏 [L]；行为测试零改动）

- `wiring.test.js`（13→14）：新增 `TH-06/TH-07/TH-08 3D 翻牌正反面 visibility 硬切换静态护栏（手机 WebKit 牌背残留）…`（`[M]` TH-06/TH-07/TH-08 行加 [L] 静态证据；不新增 AC）：
  - `.card` 块含 `-webkit-perspective: 800px` + 标准 `perspective`；`.card__inner` 块含 `-webkit-transform-style: preserve-3d` + 标准 `transform-style` + `-webkit-transition: -webkit-transform…`；
  - `.card__face` 块含 `backface-visibility: hidden`/`-webkit-backface-visibility: hidden` + `transition: visibility 0s linear calc(var(--dur-flip) * 0.14)`（+ `-webkit-transition` 同款；V5-01 由 0.18 调为 0.14）；
  - `.card__face--front` 初始 `visibility: hidden`（且不含 visible）；`.card.is-face-up .card__face--front` `visibility: visible`；`.card.is-face-up .card__face--back` `visibility: hidden`；`.card__face--back` 初始不得 hidden（未翻开显示牌背）；`.card.is-face-up .card__inner` 含 `rotateY(180deg)` 驱动翻面；
  - `motion.css` `@media (prefers-reduced-motion: reduce)` 内 `.card__face { transition: none; }`（且 `.card__inner { transition: none; }` 保留）；断言在 media 块内而非普通规则；**V5-02 回退断言（同一测试内）**：`@supports not (transform-style: preserve-3d)` 块（按花括号配对提取）含 `.card__face` `visibility: visible` + `transition: opacity var(--dur-fast) linear` + `backface-visibility: visible`；`.card__face--front` 初始 `opacity: 0`；`.card.is-face-up .card__face--front` `opacity: 1` + `visibility: visible`；`.card.is-face-up .card__face--back` `opacity: 0` + `visibility: visible`；回退块内不得出现 `visibility: hidden`（防双面全隐/重叠）；
  - `index.html` 恰 4 个 CSS `<link rel="stylesheet">`：`styles/tokens|layout|components|motion.css?v=YYYYMMDD[b]`、均为 **`?v=20261223b`** 同版本、无缺 `?v=`。
- `AC-COVERAGE.md`：TH-06/TH-07/TH-08 `[M]` 行补 v5 [L] 静态证据（含 0.14/77°→105°、`@supports not` 回退、`?v=20261223b`）；§5 增 v5 登记（含 V5-01/V5-02 小修）；统计 221→222；`[L] 72/[M] 17`、M8 N/A 不变；小修不新增用例（仍 222、wiring 14）。
- `repo.test.js`：**无需改动**——`styles/*.css?v=20261223` 以 `styles/` 本地相对前缀通过 href 白名单（index 仅 `#`/`styles/`/`src/`），8/8 通过；`?v=` 亦不触发外链/协议相对检查。`翻卡.html`（Lead 本机复现页）未提交、不入仓（tarball/clean 不含）。
- 行为测试（cards/config/render-model/dex/catalog/state-machine/events/scoring/stars/leaderboard/settings/timer/theme-copy/game-seams/related-deck/storage-redirect）零改动；`assets/dino`/`dino-assets.js` 校验不变（v4 的 SYM-03/TH-10 仍绿，首屏 293,498B ≤300KiB）。

### 验证

- **本机**：`node --test tests/` = **222/222、fail 0、exit 0**（Lead v5 生产 + 小修工作树 + 本测试提交）。
- **干净副本**：`git archive HEAD | tar -x -C /tmp/mm-clean-v5b && cd /tmp/mm-clean-v5b && node --test tests/` → **222/222、exit 0**；归档含 `assets/dino` 19 WebP（84,504B）与 `src/dino-assets.js`（114,403B），无 `docs/`/`reviews/`/`翻卡.html`。
- **DSH 预览模拟复跑**（干净归档；CSS/JS 全内联 → blob iframe + `sandbox="allow-scripts"` → Chrome headless；`?v=20261223b` 由模拟器按 URL 取资源）：`MM.DinoAssets` 19 键、mascot/dexArt 144×144、`.glyph__img` 全部 144×144、`use/symbol/image`=0、无 JS error；翻牌 `visibility` 硬切换/回退 CSS 内联后仍生效。
- **首屏/行数**：**293,782B=286.90KiB**（余量 13,418B；index 14,240 + CSS 27,235 + JS 252,307）；render.js 499、index 238、dino-assets 40（均 ≤500）；assets 源文件 84,504B ≤86,000B。
- **失败归因**：新护栏首跑 1 红为测试断言误写（把 `.card.is-face-up .card__inner` 的 `rotateY(180deg)` 断言误加进 `.card__inner` 块）→ 修正后 wiring 14/14、全量 222/222；V5-01/V5-02 小修后同一护栏更新（0.14/20261223b/fallback）一次通过；**实现侧零缺陷**。Meta/AC 统计保持 222（不新增用例）。

### README / 待办

- README 由 Lead 同步 v5（手机翻牌修复说明、`?v=20261223`、字节 293,498B/286.6KiB）；`TH-09 README 同步` 沿用保留关键词（`内联 WebP`/`data URI`/`图片`/`DSH`/`300 KiB` 等）应仍通过；若需加 `?v=`/`visibility` 等 v5 关键词可再补（不新增 AC）。
- `[M]` 人工核验：手机 WebKit 真机复验由 Lead/用户执行（Chrome 时序证据由 Lead 提供）；`reviews/dino/` 归档。

---

## v4 兼容性修复（DSH HTML 预览：内联 data URI 图片字形）· 2026-12-23

| 项目 | 内容 |
|---|---|
| 任务 | T14 测试同步 · DSH HTML 预览兼容修复（test-engineer） |
| 分支/基线 | `feat/dino-theme`；实现 **`271472b`** `fix(compat): inline 3D sprites as data-URI <img> — works in DSH preview (blob/sandbox), mobile & desktop web; drop SVG sprite/<use>`（index/glyph-view/main/styles + `src/dino-assets.js`）→ v4 评审小修 `c3282dd`（触屏长按图片 callout 禁用：`-webkit-touch-callout:none; pointer-events:none`）→ `dda6d2e`（删死 `.sprite` CSS；README 160px 预算措辞与 v4 字节数）；测试提交 `test(compat): v4 inline data-URI image glyphs (DSH preview/mobile/desktop; 300KiB budget)`；README/docs 由 Lead 同步更新 |
| 环境 | Node.js v26.13.0；仓库根 `/home/l/文档/deepseek-harness/default-workspace` |
| 命令 | `node --test tests/` |
| 结果 | **tests 221 / pass 221 / fail 0 / cancelled 0 / skipped 0 / todo 0**，退出码 **0**；干净副本（`git archive HEAD`，含 `assets/` 与 `src/dino-assets.js`、无 `docs/`/`reviews/`）同 **221/221、exit 0** |
| 首屏 | **292,775 B = 285.91 KiB** ≤ **300 KiB（307,200 B；Lead 2026-12-23 修订）**，余量 **14,425 B**；构成：index 14,192 + CSS 26,276 + 23 scripts 252,307（其中 `src/dino-assets.js` 114,403，内联 data URI 计入；README 同步数字 292,775B/285.9KiB/余量 14,425B） |
| 素材 | 源文件 `assets/dino` 19 个 WebP（18 恐龙 + `mascot-jiao`）共 **84,504 B ≤ 86,000 B**（保留为源，不再作运行时相对引用）；内联解码总量 = 84,504 B，与源逐字节一致；单只最大 `theri.webp` 5,498 B；全部 VP8X 144×144 + alpha |
| 约束 | 无 jsdom/无真实 sleep/无网络（glyph-view 用 Node 假 DOM）；行为测试零改动；`[L] 72 / [M] 17` 不变；M8 N/A 不变；用例/文件数 221 / 20 用例文件 + 5 helpers（wiring 11→13） |

### 运行证据

```text
$ node --test tests/
ℹ tests 221
ℹ pass 221
ℹ fail 0
$ echo $?
0
```

- 实现提交 `271472b`（仅 `index.html`/`src/glyph-view.js`/`src/main.js`/`src/dino-assets.js`/`styles/components.css`；未改 tests/README 已核；`assets/dino` 19 张源文件保留自 `cdc4632`）；v4 评审小修 `c3282dd`（`styles/components.css` 触屏长按/选择保护 + README）与 `dda6d2e`（`styles/layout.css` 删死 `.sprite` 规则 + README 160px 预算说明/字节数；未改 tests/ 已核）。
- 逐文件用例数（合计 221）：cards 8、catalog 13、config 8、dex 14、events 11、game-seams 11、leaderboard 14、meta-coverage 11、related-deck 8、render-model 21、render-model-dino 18、repo 8、scoring 7、settings 8、stars 6、state-machine 17、storage-redirect 10、theme-copy 6、timer 9、**wiring 13**；测试文件 20 + helpers 5；AC-COVERAGE 统计 `用例数 221 / 20 个用例文件 + 5 个 helpers / [L] AC 72 / [M] AC 17`。

### 根因与修复（Lead 生产，测试同步）

- **根因**：用户实测 DSH HTML 预览器内恐龙图全空白。DSH 预览只内联 `script[src]`/`link[stylesheet]`（转 blob URL）并把页面放进 `sandbox="allow-scripts"` 的 blob iframe；**相对路径图片 `assets/dino/*.webp` 与 `<use><image href>` 在 blob/沙箱里无法加载**（此前仅测 `file://` 与本地 HTTP，漏测 DSH 预览）。
- **修复（`271472b`）**：① 19 张 WebP 以 base64 **data URI 内联**进 `src/dino-assets.js`（`MM.DinoAssets` 19 键：18 `dino-<id>` + `mascot-jiao`；含 `img[data-dino]` 自动注入；Node 可 require）；② 彻底去掉 sprite/`<symbol>`/`<use>`/`<image>`：index 删除 `<svg class="sprite">` 与 19 symbol；菜单角角 `img.title__mascot[data-dino="mascot-jiao"]`、图鉴空态 `img.dex-empty__art[data-dino="mascot-jiao"]`（`alt=""`、`aria-hidden="true"`、`draggable="false"`，CSS 64px/84px + `object-fit:contain`）；③ `glyph-view.js` 改创建 `<img class="glyph__img" src="data:…" data-glyph-ref="dino-…" alt="" aria-hidden="true" draggable="false">`（emoji 不变；缺资产兜底 `'?'`；无 innerHTML/`<use>`/createElementNS）；④ 脚本序新增 `src/dino-assets.js`（在 `glyph-view.js` 前；23 脚本）；`main` boot 断言 `MM.DinoAssets`；⑤ CSS `.card__symbol .glyph__img`/`.dex-slot__art .glyph__img` 改 `object-fit:contain`；⑥ **首屏预算 260→300 KiB（307,200B）**（首屏 = index+styles+全部 script，内联 data 计入；`assets/dino` 源文件仍校验 ≤86,000B/单只≤6,000B/19 个）。

### v4 测试变更（仅 `tests/**`；行为测试零改动；用例数/文件数/[L]/[M] 不变）

- `wiring.test.js`（11→13 条：4 条重写/更新 + **+2 条 glyph-view 假 DOM 行为用例**）：
  - 脚本序/boot：`FINAL_ORDER`/`PHASE2_REQUIRED` 增 `src/dino-assets.js`（fx 后、glyph-view 前）；脚本序断言 `fx < dino-assets < glyph-view`；boot 断言 `MM.DinoAssets`（全局映射非模块数组，main 独立断言）。
  - **SYM-03 内联图片字形**：`src/dino-assets.js` 19 键（=18 `Catalog.SPECIES.symbolId` + `mascot-jiao`）；值为 `data:image/webp;base64,`；base64 解码与 `assets/dino/<file>.webp` **逐字节一致**；总量 = 源文件总量 84,504B ≤86,000B、单只 ≤6,000B；所有 `data:` 仅 `data:image/webp;base64,`；无 http(s)/协议相对/javascript:/assets 路径/innerHTML；`MM.DinoAssets` + `img[data-dino]` 自动注入（`querySelectorAll('img[data-dino]')`→`setAttribute('src', …)`，DOM 就绪兼容）；index 无 `<symbol>`/`.sprite`/`<use>`/`<image>`/`xlink:href`/`assets/`/`data:`；加载 `src/dino-assets.js`。
  - **素材源文件**：`assets/dino` 恰 19 个 `.webp`（18 物种 + `mascot-jiao`；无多余/缺失/孤儿）；RIFF/WEBP/VP8X、offset 24/27 三字节 LE+1 = 144×144、flags 0x10（alpha）、非空、单只 ≤6,000B、总 ≤86,000B；每个源文件在 DinoAssets 有对应键且逐字节一致、键数=文件数。
  - **TH-10 300KiB**：首屏 = index + `styles/*.css` + 全部 `<script src>`（含 `dino-assets.js` 内联 data）≤ **300 KiB（307,200B）**（注明旧 260KiB/200KiB/内联 sprite≤60KB/每 symbol≤3KB 口径废弃）；`assets/dino` 源文件预算独立校验；`src/**/*.js` 与 `index.html` 单文件 ≤500 行（render.js 499、index 238、dino-assets.js 40）。
  - **glyph-view 假 DOM 行为 [L]（V4-02 评审 follow-up，+2 条；无需 jsdom）**：`SYM-03 glyph-view 内联图片字形行为（假 DOM）`——`kind:'svg'`+`DinoAssets[ref]` → `<img class="glyph__img" src=data URI alt="" aria-hidden="true" draggable="false" data-glyph-ref=ref>`、恰 1 子节点；同 ref 重复 `apply` 幂等（复用节点/不新增 createElement）；切换不同 ref → 旧图替换、唯一子节点；图片↔emoji↔图片清空残留。`SYM-03/TH-03 glyph-view 兜底与 emoji 行为（假 DOM）`——未知 ref / 空 ref / 缺 ref / `DinoAssets={}` / 缺 `MM.DinoAssets` → 文本 `'?'` 不抛错且幂等；emoji（`kind:'emoji'`）与字符串 → 文本节点、同文本幂等；空文本/空 glyph 清空且不新增节点；图片→缺资产替换为 `'?'`；`apply(null/undefined)` 不抛错。假 DOM 按 glyph-view 实际 API（firstChild/ownerDocument.createElement/createTextNode/appendChild/removeChild/textContent）构造；`globalThis.MM = {Platform:{}, DinoAssets}` 后 `require` glyph-view，结束清理。
- **菜单/图鉴/glyph-view 静态**：h1 文本严格=「恐龙翻翻乐」；`.title__mascot` 为 `<img data-dino="mascot-jiao" alt="" aria-hidden="true" draggable="false">`（无静态 `src`/assets 路径）+ CSS 64px + `object-fit:contain`；`.dex-empty__art` 同（object-fit contain）；`.dex-slot__art` 64px/锁定 44px；`.card__symbol .glyph__img`/`.dex-slot__art .glyph__img` object-fit contain；glyph-view 去注释后：`createElement('img')`、`glyph__img`、读 `DinoAssets`、`data-glyph-ref`、`alt=""`/`aria-hidden`/`draggable`、缺图 `createTextNode('?')`、emoji 路径保留；无 `createElementNS`/`'use'`/`xlink:href`/`innerHTML`/`assets/`/`.webp`/`data:image` 硬编码；index 无 `<img src="assets/…">`；src 运行时无 `assets/dino`。
- `repo.test.js`（8 条不变；`S-05/Q-11/TH-10/SYM-03` 重写为 v4 内联素材约束）：index 仅 `#`/`styles/`/`src/` 相对引用，无 http(s)/协议相对/`data:`/`javascript:`/`assets/`；`data:image/webp;base64,` **仅允许**在 `src/dino-assets.js`（恰 19 条且全为 webp base64）；其余 src 无 `data:`、无外部 URL（w3 命名空间除外）、无 `javascript:`；index/src 运行时无 `assets/dino`；`assets/dino` 源文件保留 19 个 WebP 且非 HTML/脚本伪装；`dino-assets.js` 无 http(s)（base64 不误报）。
- `meta-coverage.test.js`：M8 N/A 护栏扫描前剥离 `data:image/…;base64,…`（防 base64 随机子串误报 `daily`/`Daily`/`createRng` 等）；其余统计/基线不变（219、repo 8、[L]72/[M]17）。
- `AC-COVERAGE.md`：TH-03/SYM-03/TH-10 行口径/关键用例、`[M]` TH-03/TH-10/SYM-03 证据更新为 v4；§5 增 v4 兼容修复登记（预算 300KiB、旧 260KiB/200KiB/内联 sprite 口径废弃、DSH 预览验证）；`[L] 72 / [M] 17`、M8 N/A、统计 219 不变。
- `theme-copy`/行为测试（cards/config/render-model/dex/catalog/state-machine/events/scoring/stars/leaderboard/settings/timer）**零改动**；`getSymbol` 仍返回 `glyph.ref`（`dino-*`）→ glyph-view 用映射取 data URI。

### 验证与干净副本

- **本机**：`node --test tests/` = **221/221、fail 0、exit 0**（实现 `271472b` + 本测试提交）。
- **干净副本**：`git archive HEAD | tar -x -C /tmp/mm-clean-v4c && cd /tmp/mm-clean-v4c && node --test tests/` → **221/221、exit 0**；归档含 `assets/dino` 19 WebP（84,504B）与 `src/dino-assets.js`（114,403B），无 `docs/`/`reviews/`。
- **DSH 预览模拟验证（test-engineer，`/tmp/dsh-preview-sim.mjs`）**：把 index 的 CSS/JS 全部内联为单文件 → 放入 `blob:` URL iframe + `sandbox="allow-scripts"`（等价 DSH 预览：无相对资源解析）→ Chrome headless 156 实测：`MM.DinoAssets` 19 键；`.title__mascot`/`.dex-empty__art` 注入 data URI 且 144×144 加载（alt=""/aria-hidden="true"/draggable="false"）；点击开始后 12 卡、10 个 `.glyph__img` 全部 144×144、0 坏图；`use/symbol/image` 计数 0；相对 `assets/` 图片 0；无 JS error。`file://`、本地 HTTP、手机/电脑复验由 Lead/implementer 同步进行。
- **行数/预算**：首屏 **292,775B=285.91KiB**（余量 14,425B；`c3282dd` 触屏保护 + `dda6d2e` 删死 `.sprite` 后 CSS 26,276B，较 `271472b` 的 292,684B 净 +91B）；较 v3（264,670B=258.47KiB，含外部 assets）口径变化：去 sprite/index 41,387→14,192、CSS 25,758→26,276、scripts 137,479→252,307（+114,828，dino-assets 内联）、不再把 assets 计入首屏 → 净 +28,105B；若仍按旧 260KiB 会超 26,535B，按 300KiB 通过；assets 源文件仍 84,504B ≤86,000B。

### 失败归因（v4）

- 实现 `271472b` 落盘前测试按目标形态先行改写（旧 v3 断言预期红）；实现落盘后首次全量 **219/219 一次通过**，无实现缺陷红项；V4-02 follow-up 增 2 条 glyph-view 假 DOM 行为用例后 **221/221**。
- 元数据/静态校准（非实现缺陷）：dino-assets.js 被 M8 护栏原样扫描存在 base64 随机子串风险 → 护栏剥离 base64 data URI；AC-COVERAGE 关键用例/统计随重写同步；`repo` 素材约束从「index 19 个 assets 引用」改为「data URI 仅 dino-assets.js + 源文件保留」。
- `271472b` 未改 tests/README 已核；`[L] 72 / [M] 17`、M8 N/A、行为测试零改动。

### README / 待办

- README 由 Lead 更新为 v4（`2516fba`：内联 WebP data-URI 图片字形、DSH 预览兼容、300KiB 预算、`assets/dino` 源文件、`src/dino-assets.js`）。**V4-02 评审小修**：`TH-09 README 同步` 标题改为「18 内联 WebP / data URI 图片字形 + 6 个环境 emoji」，required 增 `内联 WebP`、`data URI`、`图片`、`DSH`、`300 KiB`（并保留原有关键词 `18`、`6 个环境`、`图鉴`、`mm.v1.dex`、`艺术化`、`非科学复原`、`Emoji 11.0`、`Safari`、`Firefox`、`file://`、`无倒计时`、`无失败`、`无扣分`、`node --test tests/`），可捕获「内联 SVG→内联 WebP 图片」措辞漂移；无新增用例（219/20+5/[L]72/[M]17 不变）；旧「18 恐龙 SVG」标题已修正。
- `[M]` 人工核验按 `dino-verification.md` V1–V15；DSH 预览/blob 沙箱验证证据由 Lead/implementer 归档（`reviews/dino/`）。

---

## v3 真 3D 素材（2026-12-23；T13 测试同步）

| 项目 | 内容 |
|---|---|
| 任务 | T13 测试同步 · v3 真 3D 素材（test-engineer） |
| 分支/基线 | `feat/dino-theme`；实现 `cdc4632 feat(dino): v3 3D-rendered dinosaur sprites (local WebP), menu mascot, larger dex art`（T12：19 WebP 图片精灵 + 菜单角角 64px + 图鉴 art 64/44px）；测试提交 `test(dino): v3 3D sprite tests (TH-10 260KiB + assets, SYM-03 image sprites, 219 tests)`（HEAD）；README/SPEC 由 Lead 并行更新 |
| 环境 | Node.js v26.13.0；仓库根 `/home/l/文档/deepseek-harness/default-workspace` |
| 命令 | `node --test tests/` |
| 结果 | **tests 219 / pass 219 / fail 0 / cancelled 0 / skipped 0 / todo 0**，退出码 **0**；干净副本（`git archive HEAD`，含 `assets/`、无 `docs/`/`reviews/`）同 **219/219、exit 0** |
| 首屏 | **264,670 B = 258.47 KiB** ≤ **260 KiB（266,240 B；Lead 2026-12-23 修订）**，余量 **1,570 B**；构成：index 16,728 + CSS 25,959 + 22 scripts 137,479 + assets 84,504 |
| 素材 | 来源：用户 17 张 3D 图 → Lead 管线产出 **19 张 144px WebP**（18 恐龙 + `mascot-jiao`）；`assets/dino` 恰 **19** 个 `.webp`，总 **84,504 B ≤ 86,000 B**；单只最大 `theri.webp` **5,498 B ≤ 6,000 B**；全部 VP8X、**144×144**、含 alpha（flags 0x10） |
| 约束 | 无 DOM、无真实 sleep、无网络；假时钟/固定种子/fake storage；零第三方依赖；行为测试零改动 |

### 运行证据

```text
$ node --test tests/
ℹ tests 221
ℹ pass 221
ℹ fail 0
$ echo $?
0
```

- 逐文件用例数（合计 219）：cards 8、catalog 13、config 8、dex 14、events 11、game-seams 11、leaderboard 14、meta-coverage 11、related-deck 8、render-model 21、render-model-dino 18、**repo 8**、scoring 7、settings 8、stars 6、state-machine 17、storage-redirect 10、theme-copy 6、timer 9、**wiring 11**；测试文件 20 + helpers 5；AC-COVERAGE 统计 `用例数 219 / 20 个用例文件 + 5 个 helpers / [L] AC 72 / [M] AC 17`（不新增 AC 编号）。
- 实现提交 `cdc4632`：`index.html`（19 symbol 改为 `<symbol id="…" viewBox="0 0 128 128"><image href="assets/dino/<file>.webp" width="128" height="128"/></symbol>`；h1 内 `.title__mascot` 64px + `<use #mascot-jiao>`，h1 文本=恐龙翻翻乐；sprite 容器不变；旧 `defs/paths` 删除）、`styles/components.css`（`.title__mascot` 64px、`.dex-slot__art` 54→64px/锁定 44px）、`assets/dino/*.webp`（19 张随仓入档）；未改 `tests/`/`README`/`glyph-view.js` 已核。

### v3 测试变更（仅 `tests/**`；行为测试零改动）

- `wiring.test.js`（9→11 条）：
  - **SYM-03 重写为图片精灵**：19 symbol = 18 `dino-<id>`（= `Catalog.SPECIES.symbolId`）+ `mascot-jiao`；每个 `viewBox="0 0 128 128"`、恰含 1 个 `<image href="assets/dino/<file>.webp" width="128" height="128">`、无其他子元素/旧 `<path>`；无 `script`/`foreignObject`/`http(s)`/`data:`/`xlink:href`；sprite 容器 `aria-hidden`、19 `<image>`、无外链/data:、无旧 64 viewBox；emoji 面不走 SVG；**glyph-view 不改**（去注释后仍 `createElementNS` + `<use href="#ref">` + `xlink:href` + `aria-hidden`，不引 assets/webp/img/innerHTML）。
  - **新增 v3 WebP 素材校验**：`assets/dino` 恰 19 个 `.webp`（=18 物种 `<id>.webp` + `mascot-jiao.webp`；无多余/缺失/孤儿）；index 恰 19 个 `<image href="assets/dino/…">` 一一对应；RIFF/WEBP/VP8X；flags offset 20 bit 0x10（alpha）；offset 24/27 各 3 字节 LE +1 = 144×144；非空；总 ≤86,000B、单只 ≤6,000B。
  - **TH-10 重写**：首屏 = `index.html + styles/*.css + 全部 <script src> + assets/dino/*.webp` ≤ **260 KiB（266,240B）**（Lead 2026-12-23 修订；旧 200KiB/内联 sprite ≤60KB/每 symbol ≤3KB/viewBox 64 口径注明废弃）；assets≤86,000B、单只≤6,000B、恰 19 个；`src/**/*.js` 与 `index.html` 单文件 ≤500 行（render.js 499、index 260）；index 引用的素材文件存在。
  - **新增菜单/图鉴 3D 素材静态**：`#menu-title` h1 文本（去标签/空白）严格=「恐龙翻翻乐」；`.title__mascot` 存在 + `aria-hidden="true"` + `<use href="#mascot-jiao">` + CSS width/height 64px；`.dex-slot__art` CSS 64px、`.dex-slot.is-locked .dex-slot__art` 44px；图鉴空态仍 `<use #mascot-jiao>`；index 无 `<img>`；`src` 不直接引用 `assets/dino`。
- `repo.test.js`（7→8 条，白名单工程文件）：新增 `S-05/Q-11/TH-10/SYM-03 v3 本地素材相对引用`——index 的 href/src 无 `http(s)`/协议相对/`data:`/`javascript:`；恰 19 个 `assets/` 引用且均为相对 `assets/dino/*.webp` 并存在；`assets/dino` 仅 19 个 WebP 且非 HTML/脚本伪装（RIFF/WEBP 头）；现有 S-05 全仓外部 URL 扫描（w3 白名单）对 v3 通过。
- `meta-coverage.test.js`：统计与 `repo.test.js` 基线 7→8 同步（白名单工程断言，行为断言零改动）；`[L] 72 / [M] 17`、`EXPECTED_FILES` 20、helpers 5 不变；M8 N/A 护栏不变。
- `theme-copy.test.js` 与行为测试（cards/config/render-model/dex/catalog/state-machine/events/scoring/stars/leaderboard/settings/timer）**零改动**；`getSymbol`/glyph-view `<use>` 行为不变。
- `AC-COVERAGE.md`：TH-03/SYM-03/TH-10 行口径与关键用例更新（图片精灵、WebP 资产、260KiB、菜单/图鉴）；TH-09 注明 v3 口径（README 待 Lead）；[M] TH-03/TH-10/SYM-03 证据更新；统计 216→219；白名单登记 repo 7→8 + v3 变更。

### 首屏/素材实测与预算口径（Lead 2026-12-23 修订）

- 旧口径（Lead 2026-12-22）：首屏 `index+css+scripts` ≤200KiB（204,800B）；v2 终态 204,624B。
- 新口径（Lead 2026-12-23）：首屏 `index+css+scripts+assets/dino/*.webp` ≤**260KiB（266,240B）**；assets ≤86,000B；单只 ≤6,000B；19 个 webp。
- 本版实测：index 16,728 + CSS 25,959 + scripts 137,479 + assets 84,504 = **264,670 B = 258.47 KiB**；余量 **1,570 B**。与 v2 终态（204,624B）相比：内联 SVG→`<image>` 使 index −24,659B、CSS +201B、scripts 不变、新增 assets +84,504B → 净 +60,046B；若仍按旧 200KiB 会超 60,046B，按 260KiB 通过。
- 素材：19 个 WebP（18 物种 + `mascot-jiao`）共 84,504B；最大 `theri.webp` 5,498B；全部 VP8X 144×144 + alpha。
- 行数：render.js 499、game.js 479、main 291、render-model 379、index 260（均 ≤500）。
- **干净副本验证**：`git archive HEAD | tar -x -C /tmp/mm-clean-v3 && cd /tmp/mm-clean-v3 && node --test tests/` → **219/219、fail 0、exit 0**；归档含 `assets/dino` 19 个 WebP（无 `docs/`、`reviews/`）；`file://` 加载由 implementer Chrome 实测（19/21 项 + 2 项脚本断言过严，非实现问题）。

### 失败归因（v3）

- 首次全量 3 红：① AC-COVERAGE 统计 216→219；② SYM-03 用例改名 + 新用例未映射（「关键用例名」）；③ `REG-02` repo 基线 7→8。均为测试/元数据同步，**非实现缺陷**；同步后 219/219 绿。
- wiring 首跑 1 红：`glyph-view.js` 注释含「innerHTML」字样被原样扫描 → 改为去注释后扫描（测试口径修正；glyph-view 实际未改、无 innerHTML 调用）。
- repo 新测试映射：测试名补 `TH-10/SYM-03`（白名单工程断言需文件含 AC 字面）→ 元测试通过。
- 实现侧零缺陷；`cdc4632` 未改 `tests/`/`README` 已核。

### README / 口径废弃 / 已知限制

- **README** 由 Lead 并行更新为 v3（含 `assets/dino`、`WebP`、`图片精灵`、`260 KiB`、`219`，并保留现有关键词）；`TH-09 README 同步` 沿用被保留的现有关键词（`18`、`6 个环境`、`图鉴`、`mm.v1.dex`、`艺术化`、`非科学复原`、`Emoji 11.0`、`Safari`、`Firefox`、`file://`、`无倒计时`、`无失败`、`无扣分`、`node --test tests/`）→ README 更新前后均通过，无需改断言；如后续要更严可加 `assets/dino`/`WebP`/`图片精灵`/`260 KiB`/`19`（不新增 AC、不改行为断言）。
- **旧口径废弃**：Lead 2026-12-22 的「首屏 ≤200KiB」「内联 sprite ≤60KB / 每 symbol ≤3KB / viewBox 64」随 v3 素材废弃，由「首屏含 assets ≤260KiB + assets ≤86,000B/单只 ≤6,000B + 19 个 WebP 144×144+alpha + symbol viewBox 128」替代（TH-10/SYM-03 已注明）。
- **已知限制沿用**：Safari / Firefox 真机未实测（Chrome headless 实测；3D 翻牌 `@supports` 回退、`<use href>`+`xlink:href` 双写保留；`file://` 下 WebP 素材相对路径加载由 implementer Chrome 实测）；Emoji 版本限制不变。
- `[M]` 人工核验按 `dino-verification.md` V1–V15（V1/V10/V13 的 Chrome 渲染证据由 implementer 截图 `reviews/dino/`，如 `v3-impl/` 20 张）；本测试侧不替代人工核验。

---

## v2.0 终态（Phase 2 M3 + Phase 1 评审修复；M8 每日挑战 N/A）· 2026-12-22

| 项目 | 内容 |
|---|---|
| 任务 | T10 测试实现 · Phase 2（test-engineer） |
| 分支/基线 | `feat/dino-theme`；实现 `0330205` → M8 清理 `54e79ed` → 评审修复 `b1cac96` → 终验 fix2 `cbb0d15`；README `5f2cf75`/`a054751`（Lead）；Phase 2 评审锚点 `5f2cf75`（范围 `1afb7e7..5f2cf75`）；终验锚点 `cbb0d15` + 最终测试提交（`test(dino): fix2 storage readback tests + final report`） |
| 环境 | Node.js v26.13.0；仓库根 `/home/l/文档/deepseek-harness/default-workspace` |
| 命令 | `node --test tests/` |
| 结果 | **tests 216 / pass 216 / fail 0 / cancelled 0 / skipped 0 / todo 0**，退出码 **0**；干净副本（无 `docs/`、无 `reviews/`）同 **216/216、exit 0** |
| 首屏 | **204,624 B = 199.83 KiB** ≤ 200 KiB（余量 176 B）；sprite 27,226 B ≤60KB；render.js 499 行 ≤500 |
| 约束 | 无 DOM、无真实 sleep、无网络；假时钟/固定种子/fake storage；零第三方依赖 |

### 运行证据

```text
$ node --test tests/
ℹ tests 216
ℹ pass 216
ℹ fail 0
$ echo $?
0
```

- 实现提交：`0330205 feat(dino): Phase 2 M3 related pairs + assoc leaderboard + hint overlay + mode host`（仅 `index.html`/`src/**`/`styles/**`，不含 tests/）→ M8 清理 `54e79ed chore(dino): drop M8-only code`（仅 `src/core/game.js`+`src/render-model.js`：移除 createRng/initialDifficulty/daily 分支/buildDailySummary；首屏 −1,022 B）→ 评审修复 `b1cac96 fix(dino): Phase 1 review fixes — merged final announcement, pause-safe hatches, dex typography/contrast, a11y/robustness`（仅 index/main/render-model/glyph-view/dex-view/styles；未改 tests/README）→ 终验 fix2 `cbb0d15 fix(dino): address Phase 2 review findings (menu reachability, hint focus, landscape assoc, shim readback)`（仅 index/hint-view/main/render-model/render/storage/styles；未改 tests/README）。
- 逐文件用例数（合计 216）：cards 8、catalog 13、config 8、dex 14、events 11、**game-seams 11**、leaderboard 14、meta-coverage 11、**related-deck 8**、render-model 21、render-model-dino **18**、repo 7、scoring 7、settings 8、stars 6、state-machine 17、**storage-redirect 10**、theme-copy 6、timer 9、wiring 9。
- 测试文件 20 + helpers 5；AC-COVERAGE 顶部统计 `用例数 216 / 20 个用例文件 + 5 个 helpers / [L] AC 72 / [M] AC 17`，与 meta 校验一致（评审修复 3 条 + 终验 fix2 storage 2 条均不新增 AC 编号，[L] 72/[M] 17 口径不变）。

### 新增测试（Phase 2：35 条 + M8 N/A 护栏 1 条 + 评审修复纯函数 3 条 + 终验 fix2 storage 2 条 = 41）

- 新 3 文件 27 条：`related-deck.test.js` 8（D1–D3 12/16/20 张、同 pair 异面同物种、20 面唯一、可复现、不改 RELATION_PAIRS、supportsPairs 1..10/18/非法、pairs>10 与非正整数 RangeError、rng 非函数 TypeError、自定义 relationPairs、经典牌组基线）、`storage-redirect.test.js` 8（storage UMD/Node 降级、精确映射、null 会话内存、isDegraded、assoc 榜隔离/清空/损坏/写失败、null 映射榜、键约束）、`game-seams.test.js` 11（默认 deckFactory 恒等/ctx={pairs,rng}、默认 vs 显式 classic 事件/快照一致、快照仅新增 mode、assoc 判定/错配 800ms/暂停/切后台/重开/结算、模式生命周期、经游戏实例 assoc 榜隔离、旧档+降级、core 不写 dex、关联对→图鉴）。
- 既有增补 8 条：`render-model-dino` +5（关联 aria/HUD/relationHint、提示 VM 10 对/默认收起/仅 playing 展开、关联播报+连击+首次发现合并+错配 3 条、关联榜/清空/提示播报文案、提示覆盖层布局不变量+自动收起）、`wiring` +2（提示静态结构/CSS 绝对定位/非模态/10 对文本=VM、D4 入口与模式宿主/Esc hint 路由静态）、`theme-copy` +1（关联/提示/D4 文案 + 无 M4 限时文案）。
- **评审修复纯度函数 3 条**（`render-model-dino` 15→18；C1/C2）：见下「Phase 1 评审修复」小节。
- **终验 fix2 storage shim 2 条**（`storage-redirect` 8→10；不新增 AC，M3-04 行）：见下「终验 fix2」小节。
- **M8 N/A 护栏 1 条**（meta-coverage 10→11）：`AC-58/REG-06 M8 未交付（N/A）护栏…`——M8-01..06 标 N/A 且不在 [L] 主表/[M] 表；无 `src/core/daily.js`、无 `tests/daily.test.js`；index/src 去注释后无「今日挑战/今日最佳/mm.v1.daily/daily 标识/createRng/initialDifficulty」、无 daily 脚本；AC-COVERAGE 含 §4 N/A 说明。
- 既有文件更新：`repo` AC-57 扩 related-deck + storage UMD；`helpers/harness.js` `requireCore` 增 relatedDeck；`meta-coverage` 常量/统计（REQUIRED_L_ACS 72、REQUIRED_M_ACS 17、DUAL_ACS 7、EXPECTED_FILES 20、M8_ACS N/A 护栏）；`AC-COVERAGE` 增 Phase 2 10 行、删 M8-05/06 [M] 行、新增 §4 M8 N/A 表。
- **M8 删除/改写明细**：删 `game-seams` M8-02 createRng、M8-02 initialDifficulty 两用例与 M3-05 的 daily 段（13→11）；删 `render-model-dino` M3-06 中 `buildStartAnnouncement('daily')` 断言（15 条不变）；`storage-redirect` 的 null 映射用例按通用 shim 契约保留并改标 M3-04（去掉 M8-04/daily 键引用，仍 8 条；`M3-04/REG-04 assoc 榜语义`）；`dex.test` 的 `mm.v1.daily` 无关键隔离断言保留（不依赖 M8 代码）。

### 白名单与行为断言（零放宽）

- **Phase 2 未修改任何既有行为断言**：`cards/config/render-model/state-machine/events/scoring/stars/leaderboard/settings/timer` 相对 Phase 1 零 diff；`REG-02` 基线保护（17/11/7/6/14/8/9 与既有「配对失败」用例名）仍绿；评审修复仅新增 3 条 [L] 纯函数用例与 theme-copy 扫描项。
- 白名单/工程变更（仅扩展）：`repo.test.js` AC-57 增加 related-deck/storage 断言；`helpers/harness.js` 仅 `requireCore` 增 1 项；`meta-coverage` 常量/统计/解析器随新 AC 与 M8 N/A 扩展；新增 3 文件与既有 VM/wiring/theme-copy 增补。

### 失败归因（过程中）

- 新 3 文件首次运行 29 条中 8 条红，**均为测试期待校准**（非实现缺陷）：fake-storage 缺键 `raw()` 返回 `null` 非 `undefined`；`getSettings()` 键为 `difficultyId`；错配停留期（LOCKED）点击返回 `locked`；快照卡片含 `faceUp/matched`；`supportsPairs` 按 design 1..10。实现侧无缺陷。
- 接入实现后 212 条中 2 条红均为 AC-COVERAGE 同步（TH-10 用例改名 `TH-10/M3-05 …`、统计 175→212）；同步后绿。
- M8 清理 `54e79ed` 后 4 条红**全为 M8 专属断言**（game-seams M3-05 daily 段、M8-02×2、render-model daily 播报）；按 Lead N/A 决策删改（见上），非实现缺陷；改后 **211/211 绿**。
- 评审修复 `b1cac96` 后：新 3 条纯函数用例（C1/C2）与 theme-copy nit **一次通过**；全量 **214/214、0 红**；实现侧无缺陷。
- 终验 fix2 预检：首屏 204,851 B > 204,800 B（超 51 B）→ wiring TH-10 红（唯一红，其余 215 绿）；已报 implementer/Lead，实现侧精简后 204,624 B、**216/216、0 红**（预算/测试未改）；新 storage 2 条用例按 shim 实际语义对齐（其中「base 缺 isDegraded 方法→false、base 不可用→true」按实现/契约校准，非缺陷）。

### 首屏体积与约束（最终态，实现 `cbb0d15`）

- 首屏 = `index.html`（41,387 B）+ `styles/*.css×4`（25,758 B）+ 22 个 `<script src>`（137,479 B）未压缩 = **204,624 B = 199.83 KiB**；Lead 修订预算 200 KiB（204,800 B）→ **余量 176 B**。演进：Phase 2 初 `0330205` 201,388 B → M8 清理 `54e79ed` 200,366 B → 评审修复 `b1cac96` 202,871 B → 终验 fix2 `cbb0d15` 204,624 B（预检 204,851 B 超 51 B，已报实现侧精简）；较 Phase 1 终态 `f38e076`（184,077 B）+20,547 B。
- 其他约束：sprite 27,226 B ≤60KB；单 symbol 最大 1,984 B ≤3KB；单文件最大 render.js 499、game.js 479、main 291、render-model 379、index 260（均 ≤500，wiring 口径 `split('\n').length`）；无 `mm.v1.dino.*`；`CONSTANTS.STORAGE_KEYS` 仍两键。
- **干净副本验证**：`git archive HEAD | tar -x -C /tmp/mm-clean-fix2 && cd /tmp/mm-clean-fix2 && node --test tests/` → **216/216、fail 0、exit 0**（无 `docs/`、无 `reviews/`；REG-07 自包含；M8 N/A 护栏绿）。

### Phase 1 评审修复（C1/C2 + 可访问性/排版；实现 `b1cac96`）

- **新增 [L] 纯函数用例 3 条**（`tests/render-model-dino.test.js`，函数导出 `MM.Core.RenderModel` / Node `require('../src/render-model.js')`，与实现一致）：
  - `M1-09 allCardsMatched`：`[]`→false；未全配→false；全配→true；`null`/非数组/缺 `matched`/`[{matched:true},null]` 等 false 值防御→false；单张全配→true；真实经典/关联快照全配结算→true。
  - `M1-09/TH-04 buildRoundEndAnnouncement`：`matchText` 非空 → `match；win`（全角分号，单条合并、不截断连击/首次发现）；空串/null/undefined → 仅 `win`（win 原样，含新纪录前缀）；双空→`''`。对应 **C1 最终对合并播报**。
  - `M1-05/REG-01 shouldClearRoundHatches`：`restart`→true；`state→menu`→true；`state→playing` 且 from 非 `paused`（menu/result/undefined）→true；`from 'paused'`→false；`state→paused`→false；`result`/`leaderboard`/其他事件→false；并模拟 main 生命周期（新局清空→match 入列→暂停/继续/结算保留→回菜单/新局/重开清空）。对应 **C2 暂停/继续不清 roundHatches**。
- **AC-COVERAGE 映射**（不新增 AC 编号；[L] 72 / [M] 17 口径不变；统计 211→214）：`M1-09` 为 [M] 行加 **[L] 证据**（`allCardsMatched`/`buildRoundEndAnnouncement`）；`M1-05` 与 `REG-01` 行加 `shouldClearRoundHatches` 关键用例（文件含 `render-model-dino.test.js`）；meta 强校验/旧 39 保真不变。
- **theme-copy Q-10 nit**：旧符号扫描补「星星/月亮/太阳/彩虹/气球/礼物/汽车」及 `🌙/☀/🌈/🎈/🎁/🚗`（`⭐` 为结算/榜星级合法复用除外；6 条不变）。
- 实现修复内容（`b1cac96`，仅记录不替代 [M] 人工核验）：C1 最终对合并播报、C2 暂停/继续保留 hatches、图鉴排版/对比度、a11y/健壮性；`GlyphView.create` 删除（仅 `{apply}`）。CDP 实测由 implementer 完成（截图 `reviews/dino/fixes/`）。
- 复测：`node --test tests/` = **214/214、exit 0**；新 3 条首跑 18/18 通过；主题/文案 6/6 通过；**无红项、实现侧无缺陷**。首屏随之 202,871 B = 198.12 KiB（+2,505 B vs `76324cf`；余量 1,929 B）。
- 实现侧 `b1cac96` 未改 `tests/`、`README.md`（已核 `git show --stat`）。

### 终验 fix2（评审发现修复；实现 `cbb0d15`）

- **实现修复**（仅 index/hint-view/main/render-model/render/storage/styles，未改 tests/README）：P1 320×568 菜单可达、P2-01 hint 焦点管理、640×360 关联模式可滚/覆盖层、assoc-note/hint 字号、storage shim 写失败读回（P2-04）；`#board` 外包 `.board-scroll`，`#assoc-hint` 仍在 `.board-wrap` 内、`#board` 之前（wiring M3-07 静态断言不变）；`render.js` 仍 499 行、`measureChrome` 计入 gap。
- **storage-redirect 增补 2 条 [L] 用例**（8→10；AC-COVERAGE M3-04 行加关键用例，不新增 AC；统计 214→216）：
  - `M3-04 重定向写失败读回`：`setItem` 抛错 → `mem` 读回（不返回 null，即使 base 为 null/旧值；failed 键 mem 优先）；写恢复成功 → 清 `failed/mem`，读 base；`base.getItem` 抛错 → 回退 mem/无 mem→null 不抛；`isDegraded` 透传不变（base false/true；不可用→true；仅缺 `isDegraded`→false）。
  - `M3-04 重定向生命周期`：写成功 → 外部写入/外部清空可见（不复活旧 mem）；`removeItem` 清 base+mem；写失败后 `removeItem` → 读回 null（不复活）；`base.removeItem` 抛错不抛、读回 null（不复活旧值）；恢复后可写；未命中键（settings）直通 base。
- **首屏预算预检**：fix2 工作树首次实测 **204,851 B > 204,800 B（超 51 B）** → wiring TH-10 红（其余全绿）；已即时报 implementer/Lead，实现侧精简后**终值 204,624 B = 199.83 KiB（余量 176 B）**，预算不改、测试不改。构成：index 41,387 + CSS 25,758 + 22 scripts 137,479。
- **nits 清理**：`meta-coverage` 头注释「[M] 19 行」→ 17 行（10 [M] + 7 [L+M]；M8-05/06 N/A）；`wiring` 的 `FINAL_ORDER`/`SCRIPT_TO_MODULE` 移除 `daily.js`/`Daily` 项（注释注明未来 M8 预留、当前无此文件；脚本序/boot/M8 N/A 护栏断言不变）；`[M]` 表 17 行不变。
- 复测：`node --test tests/` = **216/216、exit 0**；干净副本同 **216/216**；无红项、实现侧无缺陷（唯一过程红为 fix2 预检首屏超预算，实现侧已修）。

### M8 每日挑战未交付（N/A，终态）

- **Lead 决策 2026-12-22：M8 可选尾项本版不交付**。现状：无 `src/core/daily.js`、无 `tests/daily.test.js`；index/src 无「今日挑战/今日最佳/daily」入口/文案/`mm.v1.daily` 读写；无 daily 脚本；`game.js` 无 createRng/initialDifficulty/daily 分支，`render-model.js` 无 daily 分支/buildDailySummary（清理 commit `54e79ed`）。
- AC-COVERAGE：M8-01..06 标 **N/A**（§4 N/A 表），不纳入 `REQUIRED_L_ACS`/`M_ONLY_ACS`/`DUAL_ACS`/`EXPECTED_FILES`/统计；终态 **[L] 72（= 77 − 5）、[M] 17（= 19 − 2）、用例 216、20 用例文件 + 5 helpers**；已交付新 AC 43 条（49 − 6）。`dex.test.js` 的 `mm.v1.daily` 无关键隔离断言保留（不依赖 M8 代码）；storage 的 null 映射作为通用 shim 契约由 M3-04 测试保留（不涉 daily 键/入口）。
- 若未来恢复 M8：需新增 `daily.js`/`daily.test.js` + M8 [L] 5 行 + [M] 2 行（M8-05/06）+ VM/文案/wiring 用例，并同步删除 N/A 护栏断言与统计；README 已注明（Lead）。

## v2.0 Phase 1（归档 · 恐龙翻翻乐 · 主题 + M1 图鉴）· 2026-12-22

| 项目 | 内容 |
|---|---|
| 任务 | T8 测试实现 · Phase 1（test-engineer） |
| 分支/基线 | `feat/dino-theme`；Phase 0 `8e44fb2`（122/122）→ Phase 1 工作树 |
| 环境 | Node.js v26.13.0；仓库根 `/home/l/文档/deepseek-harness/default-workspace` |
| 命令 | `node --test tests/` |
| 结果 | **tests 175 / pass 175 / fail 0 / cancelled 0 / skipped 0 / todo 0**，退出码 **0**（Phase 1 全绿；首屏实测 184,077B=179.76KiB ≤ 200KiB 修订预算；干净副本无 docs/ 亦 175/175） |
| 约束 | 无 DOM、无真实 sleep、无网络；假时钟/固定种子/fake storage；零第三方依赖 |

### 运行证据

```text
$ node --test tests/
ℹ tests 175
ℹ pass 175
ℹ fail 0
$ echo $?
0
```

- Phase 0 纯搬移验收：`8e44fb2 refactor(dino): Phase 0 pure move — event-bus + glyph-view`；`git diff 2d64e6a..8e44fb2 -- tests/` 为空；`node --test tests/` → 122/122、exit 0。
- 逐文件用例数（合计 175）：cards 8、catalog 13、config 8、dex 14、events 11、leaderboard 14、meta-coverage 10、render-model 21、render-model-dino 10、repo 7、scoring 7、settings 8、stars 6、state-machine 17、theme-copy 5、timer 9、wiring 7。
- 复测时间：2026-12-22 21:35（Phase 1 终态 HEAD `f38e076`：`15cf728` 主体 + `9e54fd9` 复核记录 + `f38e076` 菜单 360×640 小修，仅 `styles/components.css`+`layout.css`；干净副本复核见文末「Phase 1 commit 复核」）。

### 既有 122 条影响（白名单 11–14 条；行为断言零放宽）

- **必改/扩展（10）**：`cards` AC-14 符号池 emoji→glyph 非空；`render-model`「初始 playing」（`glyph` + `emoji` 兼容 + 背面 aria「未翻开的恐龙蛋」）与「getSymbol」（trex/egg + 未知兜底）；`repo` AC-57（`requireCore` 扩 catalog/event-bus/dex + 新 core 导出断言）；`meta-coverage` 6→10 联动（新 AC 清单/parser/统计/文件/4 新用例）。
- **允许改（1，本 Phase 未改）**：`config`「符号池 24 个且 id/emoji/name 完整」保留（24 计数/id 唯一不动；glyph 断言归 cards/catalog）。
- **条件（3，预计不改，本 Phase 未改）**：`render-model` aria/disabled、HUD 更新、最佳分文案（SPEC 保留原口径）。
- **零修改（108）**：state-machine 17、events 11、scoring 7、stars 6、leaderboard 14、settings 8、timer 9、cards 其余 7、config 其余 7、render-model 其余 16、repo 其余 6。`REG-02` 元测试锁定上述文件用例数基线，并保留既有「配对失败」用例名（TH-04 豁免）。
- **测试侧校准（非放宽）**：`repo.test` 外部 URL 白名单修正为完整 `http(s)://www.w3.org/` 命名空间（原 allow 逻辑误伤 SVG `xmlns`；仍禁其他外链）；`wiring` SYM-03 允许吉祥物 `mascot-jiao`（只锁 18 个 `dino-*`）；`meta` 放行旧 `AC-xx` 行。

### 新增测试（6 个文件 53 条，含 meta 增补 4 条）

- 新 5 文件 49 条：`catalog.test.js` 13（18 物种/24 池/28 face/10 对/兜底/speciesIdsForCards）、`dex.test.js` 14（collect 单数/幂等/持久化/损坏/写失败/clear 隔离/降级）、`render-model-dino.test.js` 10（getSymbol/glyph+aria/buildDexViewModel/buildHatchSummary/播报纯函数/resolveModal/经典 VM）、`wiring.test.js` 7（脚本序/boot/sprite/体积行数/键/README/非目标）、`theme-copy.test.js` 5（品牌/负向词/旧词/文案表/音效静态）。
- `meta-coverage.test.js` 6→10：新 AC 收录（REG-06）、[M] V# 映射（REG-07，**自包含**：内置 V1–V15 清单；本地有 `docs/arch/dino-verification.md` 时附加核对，干净副本无 docs 仍通过）、强校验保持（REG-08）、行为断言基线保护（REG-02）。
- AC 映射见 `tests/AC-COVERAGE.md`：Phase 1 当前 **[L] 62 行**（旧 39 + 新 23）+ **[M] 19 行**；最终 [L] 77 行（旧 39 + [L] 30 + [L+M] 8）+ [M] 19 行；Phase 2（M3 7 + REG-01/03/04）与 Phase 3（M8 5）补齐。

### 体积预算裁决与失败归因（已解决）

- **Lead 裁决（2026-12-22）**：首屏未压缩预算由 **170 KiB 修订为 200 KiB（204,800 B）**；理由：18 只内联 SVG sprite 27.2KB + 图鉴/主题界面后 Phase 1 实测 174.7 KiB（+2.8%），Phase 2/3 预计再 +10–20KB；不牺牲 CSS/JS 注释与可读性。**测量口径不变**：`index.html + styles/*.css + 全部 <script src>` 未压缩字节；sprite ≤60KB、每只 ≤3KB、单文件 ≤500 行不变。
- **实测（Phase 1 终态 HEAD `f38e076`，21:35）**：**184,077 B = 179.76 KiB**；预算 204,800 B → 余量 **20,723 B（20.2 KiB）**。其中 index 39,885（sprite 27,226 + 非 sprite 12,659）、scripts 121,728、CSS 22,464（Phase 1 收尾补全图鉴/主题样式后较 Lead 裁决时 +5,197B；`f38e076` 菜单小修 +14B）。若仍按旧 170 KiB 会超 9,997 B；按 200 KiB 通过。其余 TH-10 项通过：sprite 27,226 ≤60,480 B、单 symbol 最大 1,984 ≤3,072 B、单文件最大 render.js 498 行 ≤500、index 240 行。
- **测试侧修改（仅阈值/说明）**：`tests/wiring.test.js` TH-10 用例：`170 * 1024` → `200 * 1024`；用例名/注释注明「Lead 2026-12-22 修订自 170KB」；其余断言（sprite/单 symbol/行数）不变。
- 过程中已解决（实现未完成，非逻辑缺陷）：缺 `src/dex-view.js`、main.js boot/接线、README 重写、4 句文案（确定清空图鉴吗/只会清空图鉴/确定清空/设备降级提示）；实现侧补齐后全绿。`catalog`/`dex` 契约首次运行即通过（catalog+dex 27/27；视图 66/66）；无实现逻辑缺陷。

### 待 Phase 2/3

- Phase 2（M3）：`related-deck.test.js`、`storage-redirect.test.js`、`game-seams.test.js` + `render-model-dino`/`wiring`/`theme-copy` 的 M3 用例 + AC-COVERAGE M3 7 行 + REG-01/03/04；Phase 3（M8）：`daily.test.js` + 相关用例 + M8 5 行（砍 M8 则 N/A）。
- `[M]` 人工核验：按 `docs/arch/dino-verification.md` V1–V15 执行；证据存 `reviews/dino/`（本测试侧不替代人工核验）。

### Phase 1 commit 复核（终态 `f38e076`，2026-12-22 21:35）

- 提交链：`8e44fb2`（Phase 0 纯搬移）→ `15cf728`（Phase 1 主题+M1 主体，含全部 tests 新文件/白名单/AC 文档）→ `9e54fd9`（仅 TEST-REPORT 复核记录）→ **`f38e076`**（菜单 360×640 小修，仅 `styles/components.css`+`layout.css`，Phase 1 终态 HEAD）；本报告随后的 REG-07 自包含修复提交见 `git log`（`test(dino): make meta REG-07 self-contained without docs`）。
- 复核：`node --test tests/` → **tests 175 / pass 175 / fail 0 / cancelled 0 / skipped 0 / todo 0**，exit 0；`f38e076` 相对 `9e54fd9` 仅 2 个 styles 文件（+4/−4 行），未触逻辑/测试。
- **干净副本验证（无 `docs/`、无 `reviews/`）**：`git archive HEAD | tar -x -C /tmp/mm-clean && cd /tmp/mm-clean && node --test tests/` → **175/175、fail 0、exit 0**。原因：`docs/` 被 `.gitignore` 排除，原 REG-07 依赖 `docs/arch/dino-verification.md` 会在干净副本红；已改为自包含（内置 V1–V15 清单校验：V# 合法/唯一/覆盖 V1–V15、REG-07 覆盖全部 15 项、[M] 不混入 [L]、[L+M] 双表一致；本地存在该文档时附加核对 V# 存在，不存在时跳过），未把 docs/ 纳入仓库。
- AC 统计一致：AC-COVERAGE `用例数 175` / `17 个用例文件 + 5 helpers` / `[L] AC 62` / `[M] AC 19`，元测试 10/10 通过（工作树与干净副本一致）。
- 体积/约束：首屏 184,077 B = 179.76 KiB ≤ 200 KiB（余量 20,723 B）；sprite 27,226 B ≤60KB；单 symbol 最大 1,984 B ≤3KB；单文件最大 render.js 498 行 ≤500。
- 行为断言零放宽：非白名单行为文件（state-machine/events/scoring/stars/leaderboard/settings/timer 等）在 `15cf728`/`f38e076` 中无 diff；`REG-02` 元测试锁定基线用例数与既有「配对失败」用例名。
- 结论：**Phase 1 验收通过**；M3（Phase 2）/M8（Phase 3）待后续。

---

# v1.0 归档 · T5/T11 自动化测试运行报告（TEST-REPORT）

| 项目 | 内容 |
|---|---|
| 任务 | T5 自动化测试 + T11 测试补齐与回归（test-engineer） |
| 日期 | 2026-11-09（T5）→ 2026-11-10（T11） |
| 环境 | Node.js v26.13.0（仓库根：/home/l/文档/deepseek-harness/default-workspace） |
| 命令 | `node --test tests/`（等价 `node --test`，自动发现 tests/**/*.test.js） |
| 结果 | **tests 122 / pass 122 / fail 0 / cancelled 0 / skipped 0 / todo 0**，退出码 **0** |
| 依赖 | 零第三方依赖；仅 node:test / node:assert/strict / node:fs / node:path |
| 约束 | 无 DOM、无真实 sleep、无网络；时间用假时钟推进，随机用固定种子 |

## 1. 运行证据

```text
$ node --test tests/
ℹ tests 122
ℹ suites 0
ℹ pass 122
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
$ echo $?
0
```

- 逐文件用例数：render-model 21、state-machine 17、leaderboard 14、events 11、timer 9、cards 8、config 8、settings 8、scoring 7、stars 6、repo 7、meta-coverage 6（合计 122）。
- 二次独立验证：`node --test`（无参数自动发现）同样全绿、退出码 0。
- T10（评审修复）完成后最终回归（2026-11-10）：`node --test tests/` → 122/122、退出码 0，无回归；T10 对 index.html/src/styles 的改动已通过全仓安全扫描与全部 core 用例。
- 口径演进：首轮 93（DEF-001 修复前，91 pass / 2 fail）→ T5 完成 97 → T11 补齐 122。

## 2. AC 覆盖

- 39 条 [L] AC 全部有映射：见 [AC-COVERAGE.md](./AC-COVERAGE.md)（39 行逐条映射；元测试自动校验 AC 编号、映射文件存在、文件内出现该 AC 编号、「关键用例」列用例名真实存在、顶部统计与实际一致）。
- AC-58 指定逻辑面（AC-06/07/09/10/12/15/16/17/20/21/22/23/25/26/27/33/37/38/63）全部覆盖。
- [M] 类 AC（AC-05/24/32/35/40~55/59~62 等）不在 node:test 范围，由 T7/T8 浏览器核验；T5/T11 已覆盖其可自动化的逻辑面（如 AC-28 最佳分、AC-32 clear API、AC-24 结算数据、AC-41/42 音频抑制仅逻辑契约）。
- T11 新增纯视图模型覆盖：src/render-model.js 的 computeLayout（AC-47/48 关键布局算法）与 buildViewModel（卡片 aria/disabled、HUD 文案、overlay、muted/liveText）。

## 3. 缺陷记录

### DEF-001（blocker，已修复并回归通过）

- 现象：start()/restart() 后 `getSnapshot().cards[i].faceUp/matched` 为 `undefined`（应为 `false`）。
- 违反：AC-03（16 张牌全部背面朝上）、AC-38（重开后牌全部背面）、logic.md §12.1（字段类型 boolean）。
- 复现：`node --test tests/state-machine.test.js` → AC-03、AC-38 失败。
- 证据：快照卡片 `{ id, pairId, symbolId, faceUp: undefined, matched: undefined }`；game.js 快照直接透传未初始化的内部字段。
- 修复（implementer）：resetRound 建局时显式初始化 `faceUp:false, matched:false`，快照以 `!!` 兜底。
- 回归：2026-11-09 全量重跑 97/97 通过，AC-03/AC-38 转绿，无回归。

### T11 期间

- 无新增缺陷；render-model 单测按 T10 最终契约（boardPad=2、hud.muted、buildViewModel(snapshot, env)）编写并全绿。

## 4. 测试工具（tests/helpers/）

| 文件 | 契约 |
|---|---|
| fake-clock.js | createFakeTimer()：now/setTimeout/clearTimeout/advance/pendingCount；advance(0) 执行 0ms 任务（logic.md §4.3） |
| fake-storage.js | createFakeStorage({initial,throwOnGet,throwOnSet,throwOnRemove,corrupt})：localStorage 兼容 + 断言辅助 |
| seeded-rng.js | 复用 core createSeededRng；独立 mulberry32 参考实现 |
| recorder.js | createRecorder(game)：subscribe('*') 收集事件，names/of/last/clear |
| harness.js | setup()（假时钟+种子随机+假 storage+固定 wallNow）、牌组操作、playAllPairs、expectedFullComboScore、requireCore；无兼容垫片，直接调用 logic.md 冻结签名 |

## 5. T11 补齐记录（评审问题 → 测试侧修复）

| 评审项 | 修复 |
|---|---|
| I-06 / Q-12 | AC-COVERAGE 统计更新为 122 用例 / 12 用例文件 / 5 helpers，注明首轮 93 为 DEF-001 修复前口径；元测试新增统计一致性校验防复发 |
| I-07 | 元测试解析「关键用例」列并与真实 test() 名称比对（支持「…」前缀）；校验映射文件内确实出现该 AC 编号 |
| I-08 / Q-27 | 新增 tests/render-model.test.js（21 条）：computeLayout 多视口/难度/安全区/boardPad/边界；buildViewModel 卡片 aria/disabled、HUD、overlay、muted、liveText；formatTime/getSymbol |
| S-05 / Q-11 | tests/repo.test.js 安全扫描扩到 index.html + src/**/*.js（排除注释）匹配 eval/new Function/innerHTML/fetch/XMLHttpRequest/import(/外部URL/type=module；styles 无外部 URL |
| I-15 / Q-28 | AC-07 用例加 recorder：未推进时钟无 match/mismatch；advance(0) 后恰好一次判定事件 |
| Q-13 | 删除 harness 兼容垫片（symbolList/createDeckCompat/addEntry），直接调用 createDeck({pairs,rng})、SYMBOLS、leaderboard.add(id,entry) |

## 6. 说明与已知边界

1. **假时钟语义**：按 logic.md §4.3「先 now += ms，再执行 at ≤ now 的任务」，长跳会合并周期性 tick（tick 仅用于 HUD 刷新，elapsedMs 仍精确）；涉及 tick 计数的用例按 250ms 步进推进。
2. **tick 事件**：错配停留（800ms）与配对动画期间秒表仍在走，事件序列中允许穿插 `tick`；业务事件顺序断言已过滤 tick。
3. **不测生产代码内部实现**：用例只依赖 logic.md/render.md 的公开接口与快照契约；不 mock 内部函数。
4. **未覆盖项**：DOM/渲染/音频/粒子/响应式/键盘/aria 等 [M] 类由 T7/T8 人工核验；render-model 纯函数已纳入（见 §5），但真实 DOM 布局/像素仍由浏览器核验。
5. **测试代码范围**：仅写 tests/（write_scopes），未修改 src/、index.html、styles/、README.md。
