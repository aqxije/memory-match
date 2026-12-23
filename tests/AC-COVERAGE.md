# T5/T8 自动化测试 · AC 覆盖映射（AC-COVERAGE）

> 交付：tests/（Node 内置 node:test，零第三方依赖，无 DOM）
> 权威：docs/spec/SPEC-dino.md v2.0 §4（49 条 AC：TH 10 / SYM 8 / M1 9 / M3 8 / M8 6 / REG 8；[L] 30 / [M] 11 / [L+M] 8）、docs/arch/dino-design.md、docs/arch/dino-verification.md
> 运行命令：`node --test tests/`（仓库根执行，退出码 0 即全绿）
> Phase 口径：v1.0 旧 39 条 [L] AC 全部保留；v2 Phase 1（主题+M1）+ Phase 2（M3）已交付：**当前 [L] 72 行（旧 39 + Phase 1 新增 23 + Phase 2 新增 10）与 [M] 17 行（10 [M] + 7 [L+M]）**。**M8 每日挑战本版不交付（Lead 2026-12-22 决策，N/A）**：M8-01..06 仅列于 §4 N/A 表，不纳入 `REQUIRED_L_ACS`/`M_ONLY_ACS`/`DUAL_ACS`/`EXPECTED_FILES`/统计，不得被误当已交付；若未来交付 M8 需恢复 M8 的 5 条 [L] 行 + 2 条 [M] 行（M8-05/06）与 daily 测试。
> 假 timer 口径：SPEC §13.1 I-01 / logic.md §7.2 —— 二翻后不推进时钟 → flipCount=2/LOCKED；advance(0) → 判定执行；AC-10 再 advance(800) → 翻回。

## 1. 覆盖总览

| 项目 | 值 |
|---|---|
| 用例数 | 223（旧 122 + Phase 1 新增 49 + meta 增补 4 + Phase 2 新增 35 + M8 N/A 护栏 1 + Phase 1 评审修复 C1/C2 纯函数 3 + 终验 fix2 storage shim 2 + v3 素材 3 + v4 glyph-view 行为 2 + v5 手机翻牌静态护栏 1 + v6 单文件同步护栏 1；M8 未交付 → 无 daily 用例） |
| 测试文件 | 20 个用例文件 + 5 个 helpers（M8 未交付 → 无 daily.test.js） |
| [L] AC | 72（旧 39 + Phase 1 新增 23 + Phase 2 新增 10；= 最终 77 − M8 未交付 N/A 5） |
| [M] AC | 17（10 [M] + 7 [L+M]；= 19 − M8-05/M8-06 N/A 2） |
| 断言方式 | 全部在 Node 无 DOM 环境；时间用假时钟推进，不依赖真实 sleep；随机用固定种子；存储用 fake storage |
| Phase 进度 | Phase 1：TH 7 / SYM 6 / M1 6 / REG 4；Phase 2：M3 7 + REG-01/03/04；**M8 未交付（M8-01..06 N/A；无 daily.js/daily.test.js/入口/键）** |

## 2. [L] 自动映射

### 2.1 旧 39 条 [L] AC（v1.0，全部保留；行为断言零修改）

| AC | 判定口径摘要 | 测试文件 | 关键用例 |
|---|---|---|---|
| AC-01 | 默认 easy / 静音关 / 各难度 best=0 / state=menu | tests/settings.test.js、tests/config.test.js | 「AC-01 默认配置…」「AC-01 默认难度为 easy…」 |
| AC-02 | MENU 选 hard → difficultyId=hard、仍 MENU、选中唯一 | tests/settings.test.js | 「AC-02 难度选择…」 |
| AC-03 | start() → playing、16 张全背面、计数归零、计时未启动 | tests/state-machine.test.js | 「AC-03 开局状态…」 |
| AC-04 | 选 hard 并开局 → 同 storage 重建 → 默认 hard | tests/settings.test.js | 「AC-04 难度记忆…」 |
| AC-06 | 首翻 faceUp=true、flipCount=1、moves=0、计时启动 | tests/state-machine.test.js | 「AC-06 翻牌…」 |
| AC-07 | 二翻 flipCount=2/LOCKED、第三张返回 locked、计数保持 2；未推进时钟无 match/mismatch 事件（I-15/Q-28） | tests/state-machine.test.js | 「AC-07 同时最多两张…」 |
| AC-08 | 重复点击同张 → card-face-up、moves/flipCount/combo 不变、计时不重置 | tests/state-machine.test.js | 「AC-08 重复点击同一张…」「AC-08 重复点击不打断连击…」 |
| AC-09 | 配对成功 → matched×2、moves=1、combo=1、score=100、flipCount=0、回 idle | tests/state-machine.test.js | 「AC-09 配对成功…」 |
| AC-10 | 错配 → moves=1、combo=0、score 不变、flipCount=0、locked；800ms 后翻回 | tests/state-machine.test.js | 「AC-10 配对失败…」「AC-10 mismatchHoldMs 可配置…」 |
| AC-11 | 点已配对牌 → card-matched、无状态变化 | tests/state-machine.test.js | 「AC-11 已配对牌不可点…」 |
| AC-12 | 最后一对 → result、计时停止、stars/score/moves/timeMs 一致 | tests/state-machine.test.js | 「AC-12 完成判定…」 |
| AC-13 | 同 seed 两次 deepEqual；每符号恰 2 张；长度=2×pairs；id 0..2n-1 | tests/cards.test.js | 「AC-13 同一种子两次生成牌组完全一致…」等 5 条 |
| AC-14 | D4 用 18 个互不相同符号；符号池 24≥18 | tests/cards.test.js、tests/config.test.js | 「AC-14 D4（18 对）…」「AC-14 符号池为 24 个…」 |
| AC-15 | combo 0 → 配对 → score+100、combo=1 | tests/scoring.test.js | 「AC-15 基础分…」 |
| AC-16 | n=2→150、3→200、4→250、5→300、≥6→300 | tests/scoring.test.js | 「AC-16 连击加成…」「AC-16 连续 6 次配对…」 |
| AC-17 | combo=3 → 错配 → combo=0、score 不变；下次成功 +100 | tests/scoring.test.js | 「AC-17 连击中断…」「AC-17 错配后续连击…」 |
| AC-18 | combo=2 → 暂停/恢复 → 成功 → combo=3 | tests/scoring.test.js | 「AC-18 暂停不打断连击…」 |
| AC-19 | Σ scoreDelta === 最终 score，且与 won 一致 | tests/scoring.test.js | 「AC-19 总分一致…」 |
| AC-20 | pairs=8、moves=12、time=80s → 3★ | tests/stars.test.js | 「AC-20 三星边界…」「AC-20/21 边界外…」「AC-20~23 集成…」 |
| AC-21 | pairs=8、moves=20、time=160s → 2★ | tests/stars.test.js | 「AC-21 二星边界…」 |
| AC-22 | pairs=6、moves=40、time=600s → 1★，无 0 星 | tests/stars.test.js | 「AC-22 一星保底…」 |
| AC-23 | pairs=6、moves=9、time=90s → 2★（取较低星） | tests/stars.test.js | 「AC-23 取较低星…」 |
| AC-25 | 空榜写入 → 条数 +1、字段完整、持久化 schema 正确 | tests/leaderboard.test.js | 「AC-25 记录写入…」 |
| AC-26 | score↓ → moves↑ → timeMs↑ → completedAt↑；Top 5；compareEntries/rankEntries | tests/leaderboard.test.js | 「AC-26 排序规则…」「AC-26 compareEntries…」「AC-26 rankEntries…」 |
| AC-27 | 第 6 位 → 榜单不变、rank=null、非新纪录；score>preBest → 更新且 true | tests/leaderboard.test.js | 「AC-27 淘汰与破纪录…」 |
| AC-28 | 第 1 名 1300 → best/getBestScore=1300；空榜 0 | tests/leaderboard.test.js | 「AC-28 最佳分展示…」 |
| AC-29 | 同 storage 重建 → 榜单/最佳分/muted/difficulty 一致 | tests/leaderboard.test.js | 「AC-29 持久化…」 |
| AC-30 | 非法 JSON/结构不符/version 不匹配 → 不抛、空榜、best=0、可 start | tests/leaderboard.test.js | 「AC-30 数据健壮性…」「AC-30 单条 completedAt 非法…」 |
| AC-31 | setItem/getItem 抛异常 → 不抛、榜单内存可见、degraded=true、结算正常 | tests/leaderboard.test.js | 「AC-31 存储降级…」「AC-31 getItem 抛异常…」 |
| AC-33 | 4 档 cols/rows/cards/pairs/阈值与 SPEC §6.2 完全一致 | tests/config.test.js | 「AC-33 四档难度…」「AC-33 3★/2★ 步数阈值…」「AC-33 3★/2★ 用时阈值…」等 5 条 |
| AC-34 | playing D2 已配对 3 对 → 切 hard：新局归零、不写榜 | tests/state-machine.test.js | 「AC-34 难度切换重开…」 |
| AC-36 | pause → paused、计时冻结、flip 返回 paused | tests/state-machine.test.js | 「AC-36 暂停…」 |
| AC-37 | 暂停 10s 不计入用时（误差 ≤100ms）；多次暂停累计正确 | tests/timer.test.js | 「AC-37 暂停不计时…」「AC-37 多次暂停/恢复…」 |
| AC-38 | restart → 同难度新局、全背面、计数归零、榜单/best 不变、pendingCount=0 | tests/state-machine.test.js | 「AC-38 重开…」 |
| AC-39 | toggleMute → muted=true 持久化；重建仍静音；任意状态可切换 | tests/settings.test.js | 「AC-39 静音持久化…」「AC-39 静音开关在任意状态…」 |
| AC-56 | 无 node_modules、无构建配置、package.json dependencies 为空、core 仅相对 require | tests/repo.test.js | 「AC-56 零依赖…」「AC-56 core 只 require 相对路径…」 |
| AC-57 | Node 无 DOM require 全部 core；导出完整；core 无 DOM 全局；冒烟全链路 | tests/repo.test.js | 「AC-57 Node 无 DOM 可加载…」「AC-57 core 源码不含 DOM…」「AC-57 冒烟…」 |
| AC-58 | 单条命令全绿 + 覆盖映射完整（本文件被元测试校验：AC 编号/文件/用例名/统计一致性） | tests/meta-coverage.test.js + 全量运行 | 「AC-58 覆盖映射完整…」「AC-58 映射的测试文件存在…」「AC-58 覆盖表关键用例名与真实 test() 名称一致…」「AC-58 AC-COVERAGE 顶部统计与实际一致…」 |
| AC-63 | playing + hidden → paused、计时冻结；visible 不自动继续 | tests/state-machine.test.js | 「AC-63 切后台自动暂停…」「AC-63 非 PLAYING 时切后台…」 |

### 2.2 新增 [L]/[L+M] 映射（Phase 1 + Phase 2：TH / SYM / M1 / M3 / REG；M8 未交付 N/A）

| AC | 判定口径摘要 | 测试文件 | 关键用例 |
|---|---|---|---|
| TH-01 | 品牌/标题/meta/首页/错误页/README 统一；用户可见文案无旧主题词/旧符号 | tests/theme-copy.test.js | 「TH-01 品牌：…」 |
| TH-02 | 难度主名/网格/阈值/满分不变；副标四值独立 `diff__theme` 不改 `DIFFICULTIES.name`/经典 HUD | tests/render-model-dino.test.js、tests/theme-copy.test.js | 「TH-02/TH-04 经典主题 VM…」「TH-04/TH-02 主题/M1/经典文案表关键句…」 |
| TH-03 | 24 池渲染为 face glyph（v4：18 内联图片字形 data URI `<img class="glyph__img">` + 6 emoji；无 sprite/`<use>`/`<image>`；`getSymbol`/glyph-view `<img>`；缺图兜底 '?'；DSH 预览 blob/沙箱兼容）；卡片 VM `glyph`+`emoji` 兼容；背面 aria；未知兜底非空；菜单 `.title__mascot`/图鉴空态 `<img data-dino>` 64px/h1 文本 | tests/render-model-dino.test.js、tests/wiring.test.js | 「TH-03 卡片 VM glyph/emoji 透传…」「TH-03/SYM-03/TH-10 菜单/图鉴/glyph-view 内联图片字形静态…」「SYM-03/TH-03 glyph-view 兜底与 emoji 行为（假 DOM）…」 |
| TH-04 | 用户可见文案（index+src 去注释）主题化且无负向词；文案表关键句；无 M4 入口/文案 | tests/theme-copy.test.js、tests/render-model-dino.test.js | 「TH-04 负向词扫描（C6）…」「TH-04/TH-01/SYM-08 旧主题词…」「TH-04/TH-02 主题/M1/经典文案表关键句…」「M3-06/TH-04 播报与文案纯函数…」 |
| TH-05 | 音效仅 WebAudio 合成（AudioContext/webkitAudioContext）；flip/match/mismatch/win/button 键；无外部音频；静音持久化沿用 AC-39 | tests/theme-copy.test.js | 「TH-05 音效静态契约：…」 |
| TH-09 | README 与实现一致（v4：18 内联 WebP / data URI 图片字形 + 6 环境 emoji；首屏 300KiB 口径；DSH 预览兼容说明；主名/副标/24 池/图鉴/新键/艺术化非科学复原/Emoji 11.0/已知限制/非目标句/测试命令；V4-02：required 增 `内联 WebP`/`data URI`/`图片`/`DSH`/`300 KiB`） | tests/wiring.test.js | 「TH-09 README 同步：…」 |
| TH-10 | 脚本序/boot 一致（含 dino-assets 在 glyph-view 前/DinoAssets 断言）；v4 内联图片字形（19 键 data URI 逐字节=assets 源文件）；首屏=index+css+scripts（含内联 data）≤300KiB（Lead 2026-12-23 修订；旧 260KiB/200KiB/内联 sprite 口径废弃）；assets 源文件≤86,000B/单只≤6,000B/19 个；行数；新键约束/无 mm.v1.dino.*；核心模块可 require | tests/wiring.test.js、tests/repo.test.js | 「TH-10/M3-05 脚本序=期望序…」「TH-10/M3-05 boot 清单一致…」「TH-10 体积/行数…」「SYM-03 内联图片字形…」「SYM-03/TH-10 v4 素材源文件…」「SYM-03 glyph-view 内联图片字形行为（假 DOM）…」「SYM-03/TH-03 glyph-view 兜底与 emoji 行为（假 DOM）…」「TH-03/SYM-03/TH-10 菜单/图鉴/glyph-view 内联图片字形静态…」「TH-10/REG-05 依赖与键…」「TH-10/REG-05 v6 单文件手机版同步护栏…」 |
| SYM-01 | 18 物种冻结内容/字段合法/事实红线；10 对覆盖 10 物种、其余 8 物种无关联面 | tests/catalog.test.js | 「SYM-01 18 物种与 SPEC §2.1 完全一致…」「SYM-01 物种字段合法…」「SYM-01 事实红线…」「SYM-01 10 对覆盖 10 个物种…」 |
| SYM-02 | FACES=28=18+6+4；face id 唯一/字段完整；CLASSIC_SYMBOLS=24 顺序；config.SYMBOLS 同引用；环境/关联面归属 emoji | tests/catalog.test.js | 「SYM-02 FACES=28…」「SYM-02 恐龙面与 18 物种一一对应…」「SYM-02 6 环境面归属与 emoji…」「SYM-02 4 新增关联面归属与 emoji…」「SYM-02 CLASSIC_SYMBOLS=24…」 |
| SYM-03 | v4 内联图片字形：`src/dino-assets.js` 19 键（18 dino-<id>+mascot-jiao）→ `data:image/webp;base64,` 解码与 `assets/dino/<file>.webp` 逐字节一致（总 84,504B≤86,000B/单只≤6,000B）；`MM.DinoAssets` + `img[data-dino]` 自动注入；index 无 sprite/symbol/`<use>`/`<image>`/`assets/` 运行时/data:；glyph-view 创建 `<img class="glyph__img" src=data URI data-glyph-ref>`（缺图 '?'；emoji 保留；无 innerHTML/use）；assets 19 WebP（RIFF/WEBP/VP8X、144×144+alpha；无孤儿/缺失） | tests/wiring.test.js、tests/repo.test.js | 「SYM-03 内联图片字形…」「SYM-03/TH-10 v4 素材源文件…」「SYM-03 glyph-view 内联图片字形行为（假 DOM）…」「SYM-03/TH-03 glyph-view 兜底与 emoji 行为（假 DOM）…」 |
| SYM-04 | RELATION_PAIRS=10 与 SPEC §2.3 一致；10 物种/10 关联面互异；6 环境+4 新增；每对两面互异同 speciesId | tests/catalog.test.js | 「SYM-04 RELATION_PAIRS=10 与 SPEC §2.3 完全一致…」 |
| SYM-07 | getFace/getSpecies 查表与未知兜底；getSymbol 全域查 + 未知兜底 glyph 非空 | tests/catalog.test.js、tests/render-model-dino.test.js | 「SYM-07 getFace/getSpecies…」「SYM-07 getSymbol 主题化…」 |
| SYM-08 | 旧 24 符号（除复用 fish）不在池/FACES；无旧主题词/旧水果动物 emoji；旧 fish 复用为环境面 | tests/catalog.test.js、tests/theme-copy.test.js | 「SYM-08 旧符号/旧主题词无残留…」「TH-04/TH-01/SYM-08 旧主题词与旧符号扫描…」 |
| M1-01 | collect(speciesId) 单数：首次 isNew/count=1/firstAt；重复 count+1；未知忽略；每 match +1、同对 1 次 | tests/dex.test.js | 「M1-01 初始/旧档…」「M1-01 首次收集…」「M1-01 重复收集幂等…」「M1-01 未知/非法…」 |
| M1-02 | 环境/关联面归属物种（6 环境+4 新增）；speciesIdsForCards 去重；环境元素不入库 | tests/catalog.test.js、tests/dex.test.js | 「M1-02/M3-08 speciesIdsForCards…」「M1-02/M3-08 环境/关联面归属…」 |
| M1-03 | 持久化 schema；损坏/版本/字段错/未知 id 清洗；写失败内存降级；get() 副本 | tests/dex.test.js | 「M1-03 持久化与 schema…」「M1-03 损坏 JSON/非对象…」「M1-03 单条非法…」「M1-03 写抛异常…」「M1-03 get() 返回副本…」 |
| M1-04 | clear 仅清 mm.v1.dex；经典/设置/assoc/daily 逐字节不变；removeItem 抛不抛；可重收 | tests/dex.test.js | 「M1-04/REG-03 clear…」「M1-04 clear 异常与重收…」 |
| M1-05 | storage 缺失/抛异常→内存收集不抛；不写任何排行榜/设置键；不改变计分/榜；roundHatches 仅 restart/新局/回菜单清空（暂停/继续保留） | tests/dex.test.js、tests/render-model-dino.test.js | 「M1-05 存储缺失/降级与隔离…」「M1-05/REG-01 shouldClearRoundHatches…」 |
| M1-06 | buildDexViewModel 严格 6 字段/18 槽/未发现不泄露/已发现 partner；18 全齐数据面 | tests/render-model-dino.test.js、tests/dex.test.js | 「M1-06 buildDexViewModel 初始…」「M1-06 buildDexViewModel 已发现/全齐…」「M1-06 buildDexViewModel 边界…」「M1-06 18 槽/全齐…」 |
| REG-02 | 既有 122 白名单/行为断言零放宽：基线用例数不减少、既有「配对失败」用例名保留、白名单登记 | tests/meta-coverage.test.js | 「REG-02 行为断言基线保护：…」 |
| REG-05 | 安全/工程：全仓扫描（repo 自动覆盖新文件）；新 core 可 require；脚本序/boot/键约束；v6 单文件生成器安全（仅 fs/path/require，无 eval/innerHTML/fetch/外链）与同步；repo 扫描（index+src）不受根 dino-game.html 影响 | tests/wiring.test.js | 「TH-10/REG-05 依赖与键…」「TH-10/REG-05 v6 单文件手机版同步护栏…」 |
| REG-06 | 新 AC 收录完整（[L] 行数/编号唯一/[M] 表 17 行/旧 39 不丢失；M8 未交付 N/A 护栏）；AC-COVERAGE/TEST-REPORT 更新 | tests/meta-coverage.test.js | 「AC-58/REG-06 新增 AC 收录完整：…」「AC-58/REG-06 M8 未交付（N/A）护栏…」 |
| REG-08 | 交付门槛：强校验保持、统计/用例名/文件/helpers 一致、全量 node --test 退出码 0 | tests/meta-coverage.test.js | 「AC-58/REG-08 强校验保持：…」 |

| M3-01 | 关联牌组结构/双射/supportsPairs/边界/自定义关系对；经典牌组回归 | tests/related-deck.test.js | 「M3-01 D1–D3 牌组结构…」「M3-01 同 pair 两面不同且同 speciesId…」「M3-01 同 seed 可复现…」「M3-01 supportsPairs…」「M3-01 边界…」「M3-01 自定义 relationPairs…」 |
| M3-02 | D1–D3 抽取：RELATION_PAIRS 副本 rng 洗牌取前 6/8/10；D3=全部 10 对；同 seed 同子集、多 seed 覆盖 10 对 | tests/related-deck.test.js | 「M3-02 抽取规则…」 |
| M3-03 | 关联模式判定按 pairId：同 pair 异面成功/错配 800ms/连击/计分/暂停/切后台/重开/结算同经典 | tests/game-seams.test.js | 「M3-03 assoc 判定…」「M3-03 assoc 暂停/切后台/重开/结算同经典…」 |
| M3-04 | storage 键重定向：精确映射/未命中透传/null 会话内存/isDegraded 透传；写失败读回（failed 键 mem 优先）/成功·remove·外部清空不复活；assoc 榜隔离/清空只清 assoc/损坏降级；键约束；经游戏实例隔离 | tests/storage-redirect.test.js、tests/game-seams.test.js | 「M3-04 storage.js UMD…」「M3-04 精确映射…」「M3-04 映射目标 null（会话内存）…」「M3-04 isDegraded 透传…」「M3-04 assoc 榜隔离…」「M3-04/REG-04 assoc 榜语义…」「M3-04 映射 null 的榜（会话内存）…」「M3-04/TH-10 键约束…」「M3-04 assoc 独立榜（经游戏实例）…」「M3-04 重定向写失败读回…」「M3-04 重定向生命周期…」 |
| M3-05 | 模式宿主/恒等：默认 classic；assoc 快照 mode；重开/返回/结算保持；脚本序/boot/入口/D4 静态；无定时器泄漏（M8 未交付：无 daily mode 断言） | tests/game-seams.test.js、tests/wiring.test.js | 「M3-05 mode 只读…」「M3-05 assoc 模式生命周期…」「TH-10/M3-05 脚本序=期望序…」「TH-10/M3-05 boot 清单一致…」「M3-05/M3-07 关联入口/D4/模式宿主静态…」 |
| M3-06 | 关联 aria/HUD/relationHint；提示 VM（10 对/默认收起/仅 playing 展开）；关联播报（是一对+连击+首次发现合并）；错配 3 条；关联榜/清空/提示播报文案 | tests/render-model-dino.test.js | 「M3-06 关联 aria/HUD…」「M3-06 配对提示 VM…」「M3-06 关联播报…」「M3-06/TH-04 关联榜/清空/提示播报文案…」 |
| M3-08 | 关联对/环境对→图鉴：speciesIdsForCards 两面去重同物种；D3 10 对 collect 各 +1；环境/关联元素不入库 | tests/game-seams.test.js、tests/catalog.test.js、tests/dex.test.js | 「M3-08 关联对→图鉴…」「M1-02/M3-08 speciesIdsForCards…」「M1-02/M3-08 环境/关联面归属…」 |
| REG-01 | 经典恒等：默认 deckFactory=Deck.createDeck；默认/显式 classic cards/事件/快照一致；快照仅新增 mode；固定 seed 经典牌组基线不变；暂停/继续不清 roundHatches | tests/game-seams.test.js、tests/related-deck.test.js、tests/render-model-dino.test.js | 「REG-01 默认 deckFactory 恒等…」「REG-01 默认 vs 显式 classic…」「REG-01 快照仅新增 mode…」「REG-01/M3-01 经典牌组回归…」「M1-05/REG-01 shouldClearRoundHatches…」 |
| REG-03 | 旧档兼容：预置 v1 经典键 → 读取原样、读不改旧键、无迁移/无新键；assoc 不污染经典 | tests/game-seams.test.js、tests/dex.test.js | 「REG-03 旧档兼容 + REG-04 降级…」「M1-04/REG-03 clear…」 |
| REG-04 | 降级：storage 抛异常（get/set/remove）→ 经典/assoc 创建、开局、结算、榜均不抛；写失败内存态；损坏键不拖垮经典 | tests/game-seams.test.js、tests/storage-redirect.test.js | 「REG-03 旧档兼容 + REG-04 降级…」「M3-04/REG-04 assoc 榜语义…」 |

## 3. [M] / [L+M] 人工核验映射（17 行：10 [M] + 7 [L+M]；M8-05/06 未交付 N/A）

| AC | 人工核验要点 | 核验清单项（V#） | 自动化辅助证据/备注 |
|---|---|---|---|
| TH-01 | 品牌/标题/meta/首页/错误页/README 新增改写段；无旧主题词；不出现 M4 文案 | V13、V14 | theme-copy [L]；README 人工复核（C6） |
| TH-03 | 24 池渲染为 face（v4：18 内联 data URI 图片字形 + 6 emoji）；大卡中文名；牌背蛋+深色「?」；未知兜底；无旧符号残留；菜单 `.title__mascot` 64px/图鉴空态 img；图鉴 art 64/44px | V1、V8、V10、V14 | render-model-dino + wiring [L]（v4 内联字形/菜单/图鉴静态）；Chrome 人工 + **DSH HTML 预览模拟验证**（Lead/实施侧） |
| TH-05 | 音效主题映射；静音持久化；首次手势前不发声；WebAudio 不可用/被拒静默降级；无外部音频 | V8、V13 | theme-copy 音效静态 [L] + settings AC-39 |
| TH-06 | 孵化/庆祝/错配温和；prefers-reduced-motion 无粒子/抖动/星星、翻牌即时；规则/计分/计时/星级不变 | V8、V9 | 规则/计时由既有 timer/scoring 用例兜底；**v5 [L] 静态护栏**：`TH-06/TH-07/TH-08 3D 翻牌正反面 visibility 硬切换静态护栏…`（reduced-motion `.card__face { transition: none; }` 避免延迟；旧浏览器回退块不出现双面全隐/重叠） |
| TH-07 | 键盘全流程/焦点可见/aria-live/inert/≥44px；360×640、320×568 无横向滚动；640×360 横屏既有行为 | V1、V7、V8、V11 | computeLayout/render-model [L] + 人工；**v5 [L] 静态护栏**：`TH-06/TH-07/TH-08 3D 翻牌正反面 visibility 硬切换静态护栏…`（手机 WebKit `-webkit-perspective`/`-webkit-transform-style`/`-webkit-transition` + visibility 硬切换 0.14 / 77°→105°；`@supports not` 旧浏览器 opacity 交叉淡化回退；`?v=20261223b`） |
| TH-08 | 配色/轻背景/吉祥物/牌背/结算/空榜/错误页；无恐怖刺眼元素；320/360 不溢出；SVG 无破图 | V1、V10、V14 | 美术样张门禁 docs/art/；**v5 [L] 静态护栏**：`TH-06/TH-07/TH-08 3D 翻牌正反面 visibility 硬切换静态护栏…`（牌背仅未翻开可见、face-up 隐藏 → 手机牌背图案无残留；`@supports not` 回退两面可见+opacity 交叉淡化；CSS `?v=20261223b` 缓存破坏） |
| TH-10 | 零依赖/零网络/file:// + DSH 预览 blob/沙箱；安全扫描（data:image/webp;base64 仅 dino-assets.js；无外链/协议相对/javascript:）；脚本序/boot（dino-assets 在 glyph-view 前/DinoAssets）；性能/无新增定时器；v4 体积预算（首屏含内联 data ≤300KiB；assets 源文件≤86,000B/单只≤6,000B） | V13、V15 | wiring + repo + timer [L]；Chrome 人工（file:// + DSH 预览模拟） |
| SYM-03 | v4：19 张 WebP 内联 data URI（`MM.DinoAssets` 19 键；解码=assets 源文件；无外链/协议相对/javascript:/非 webp data）；`<img>` 字形（无 sprite/symbol/use/image）；缺图 '?'；Chrome + DSH 预览渲染 | V1、V10、V13 | wiring + repo [L]；Chrome 人工 + DSH 预览验证 |
| SYM-05 | 18 恐龙 44/53/96px+灰度可辨（兽脚 6/长颈 2/装甲 2）；不单靠颜色；6 环境+4 关联 emoji 语义清晰 | V10、V14 | 样张门禁 + Lead read_image |
| SYM-06 | 18 条事实/食性/年代准确适龄、无电影桥段；艺术化非科学复原标注；审校记录 | V14 | catalog 事实红线 [L] + 人工审校 |
| M1-07 | 图鉴 overlay：菜单/结算入口；dialog；背景 inert；Tab 环；Esc 优先级 confirm>dex>hint>FSM；焦点回触发；360px 可滚；进入 playing 强制关闭 | V3、V6、V7、V8 | resolveModal [L] |
| M1-08 | 清空图鉴 UI 流：confirm 叠 dex（z 50>45）、取消安全、确认后保持打开重渲染为空、仅清 dex、焦点回清空按钮 | V3、V6 | clear 隔离 [L] |
| M1-09 | 孵化反馈/本局新发现/播报合并（首次发现并入配对、不二次；最终对不截断，match；win 单条合并）；静音/减少动效可理解 | V3、V8 | buildHatchSummary/buildMatchAnnouncement [L]；**新增 [L] 证据（Phase 1 评审 C1）**：render-model-dino.test.js「M1-09 allCardsMatched…」「M1-09/TH-04 buildRoundEndAnnouncement…」 |
| M3-05 | 默认 classic 恒等；切模式重建实例+棋盘；重开/再来保持 assoc；返回菜单 activeMode 保持 assoc；D4 aria-disabled+说明+no-op+播报、切回恢复 | V4、V12 | game-seams/storage-redirect（Phase 2 [L]） |
| M3-07 | 入口/规则行+配对提示按钮（aria-expanded/controls）；覆盖层绝对定位不挤压（360×640 D3/320×568 ≥44px）；自动收起静默；Esc confirm>dex>hint>FSM；非模态；长名称/错配提示/关联榜 | V4、V6、V8 | hint VM/静态/布局不变量（Phase 2 [L]） |
| REG-07 | 浏览器人工核验（清单+截图）：经典/主题/视口/SVG/图鉴/孵化/M3/模式切换/老存档/M8/性能/控制台 | V1、V2、V3、V4、V5、V6、V7、V8、V9、V10、V11、V12、V13、V14、V15 | 全量 [L] 证据 + reviews/dino/VERIFY-REPORT.md |
| REG-08 | 交付门槛：node --test 全绿 exit 0；README/AC-COVERAGE/TEST-REPORT 一致；用户可见文案无负面词；单文件≤500；双评审+Lead 签核 | V15 | meta 强校验 [L] + 人工签核 |

## 4. M8 每日挑战未交付（N/A）

> Lead 决策（2026-12-22）：M8 每日挑战为可选尾项，**本版不交付**。不创建 `src/core/daily.js`、`tests/daily.test.js`、`mm.v1.daily` 键、每日入口/文案/模式分支；下列 6 条 AC 标 **N/A**，不纳入 `REQUIRED_L_ACS`/`M_ONLY_ACS`/`DUAL_ACS`/`EXPECTED_FILES`/统计，也不得被误当已交付。护栏见 REG-06 元测试（`AC-58/REG-06 M8 未交付（N/A）护栏…`）。

| AC（N/A） | 内容 | 处置与证据 |
|---|---|---|
| M8-01（N/A） | 今日牌局：dayKey/seedForDay 确定性、跨日变化 | 未交付；无 daily.js / 无 daily 测试 / 无入口 / 无 mm.v1.daily |
| M8-02（N/A） | createRng/initialDifficulty 接缝 | 未交付；game 不提供 M8 专用选项（清理 commit `54e79ed` 已移除） |
| M8-03（N/A） | mm.v1.daily 持久化/损坏/降级 | 未交付；不写/不读 mm.v1.daily |
| M8-04（N/A） | 每日模式规则/隔离/不写榜 | 未交付；无 mode:'daily' 分支/无每日入口；storage 的 null 映射作为通用 shim 契约由 M3-04 测试保留 |
| M8-05（N/A） | 每日 UI/无障碍/今日最佳/隐藏排行榜 | 未交付；无「今日挑战/今日最佳」文案/入口 |
| M8-06（N/A） | 日期边界/回归/未交付说明 | 未交付；README 注明；回归全绿 |

## 5. 辅助测试、白名单与元测试（REG-02 / REG-06 / REG-08）

- **白名单（REG-02；11–14 条）**：仅 `cards.test.js`（AC-14 符号池 emoji→glyph）、`config.test.js`（AC-14 标题/字段允许改，可保留）、`render-model.test.js`（初始 playing/glyph+aria、getSymbol；另 3 条条件项）、`repo.test.js`（AC-57 扩展新 core require）、`meta-coverage.test.js`（新 AC 清单/统计/解析器/4 条新增）为有意更新；`cards`/`config`/`render-model`/`repo` 的行为断言零修改；既有测试名「配对失败」等不改（TH-04 豁免）；`tests/` 不参与负向词扫描。
- **元测试**：`REQUIRED_L_ACS`（72 = 交付口径；最终含 M8 为 77）、`REQUIRED_M_ACS`（17 = 交付口径；含 M8 为 19）、`DUAL_ACS`（7 = 交付口径；含 M8-06 为 8）、`EXPECTED_FILES`（20；含 daily 为 21）；M8-01..06 仅 N/A 表，不纳入上述常量；行数=常量数、AC 唯一、文件存在且含 AC、关键用例名=真实 `test()`、统计（用例数/测试文件/helpers/[L] AC/[M] AC）一致；`[M]` V# 校验**自包含**（合法/唯一/在 V1–V15 内、REG-07 覆盖全部 15 项；干净副本无 `docs/` 仍通过；本地存在 `docs/arch/dino-verification.md` 时附加核对 V# 存在）；旧 39 条不丢失；强校验只增不减；M8 未交付护栏见 `AC-58/REG-06 M8 未交付（N/A）护栏…`（无 daily.js/daily.test.js/入口/键）。
- **M8 未交付（N/A，终态）**：M8-01..06 标 N/A；不建 `daily.js`/`daily.test.js`/入口/`mm.v1.daily`；终态 **[L] 72 行 / [M] 17 行 / 用例 223 / 20 用例文件 + 5 helpers**。若未来恢复 M8：新增 daily.js/daily.test.js + M8 [L] 5 行 + [M] 2 行（M8-05/06）+ 相关 VM/文案/wiring 用例，并同步删除 N/A 护栏断言与统计。
- **Phase 2 已完成**：M3-01/02/03/04/05/06/08 与 REG-01/03/04 已映射；Phase 2 白名单仅 `repo.test.js` AC-57 扩展（related-deck/storage require）+ `helpers/harness.js` `requireCore` 扩展 + `meta` 联动（不改行为断言；cards/config/render-model/状态机等零改动）。
- **v6 单文件手机版（Lead 2026-12-23）**：用户手机实测的是 21:36 微信发送的旧单文件（v4 快照，无 v5 翻牌修复）→ 牌背残留；GH 上 v5b 正常。Lead：根 `dino-game.html` 更新为 v5b（0.14 visibility 切换 + `@supports not` 回退 + 全部 CSS/JS/19 图 data URI 内联，293,246B；md5 `7b6e6b26a4307f7c2e3e0585df134f09`）+ `tools/build-standalone.js`（CJS 可选生成器：`buildStandalone()` 从 index.html+styles/*.css+src/*.js 确定性生成、固定 STAMP、剥离 CSS `?v=`）+ README「方式四」；副本 `reviews/dino/standalone/`、`/home/l/桌面/` 不入仓；首屏口径不变（standalone 不计入首屏，单独 ≤300KiB）。`wiring` +1 同步护栏（14→15，用例 222→223，不新增 AC；`[L]72/[M]17`、M8 N/A 不变）；`repo` 8/8 不受根单文件影响；行为测试零改动。
- **v5 手机翻牌修复（Lead 2026-12-23）**：用户手机实测翻卡后牌背裂纹/圆点残留；根因移动端 WebKit 3D 翻牌 `backface-visibility` 偶发失效/正反面共面 z-fighting → `components.css`：`.card` `-webkit-perspective`、`.card__inner` `-webkit-transform-style: preserve-3d`/`-webkit-transition`、`.card__face` 保留 backface 隐藏并增 `transition: visibility 0s linear calc(var(--dur-flip) * 0.18)`、`.card__face--front { visibility:hidden }`、`.card.is-face-up .card__face--front { visibility:visible }`、`.card.is-face-up .card__face--back { visibility:hidden }`（约 90° 侧立时硬切换正反面）；`motion.css` reduced-motion `.card__face { transition:none }`；`index.html` 4 个 CSS link `?v=20261223` 缓存破坏；**v5 评审小修（V5-01/V5-02）**：切换因子 0.18→**0.14**（77°→105° 相邻帧，t≈51ms，无空白/镜像帧；reduced-motion 40ms 内切换）、`motion.css` 新增 `@supports not (transform-style: preserve-3d)` 回退块（`.card__face { visibility:visible; transition: opacity var(--dur-fast) linear }`、face-up front/back `visibility:visible` + opacity 交叉淡化，修复旧浏览器双面全隐/重叠）、`?v=20261223b`；首屏 292,775→**293,782B**（≤300KiB）；`wiring` +1 静态护栏（13→14，用例 221→222，不新增 AC）；`repo` href 白名单对 `?v=` 仍通过（8/8，无需改）；行为测试零改动。
- **v4 兼容性修复（Lead 2026-12-23）**：DSH HTML 预览（blob + sandbox iframe）无法加载相对 `assets/dino/*.webp` 与 `<use><image>` → 19 张 WebP 以 base64 data URI 内联进 `src/dino-assets.js`（`MM.DinoAssets` + `img[data-dino]` 自动注入）；index 去 sprite/symbol/`<use>`/`<image>`，菜单/图鉴空态改 `<img data-dino>`；`glyph-view.js` 改创建 `<img class="glyph__img" src=data URI data-glyph-ref>`（缺图兜底 '?'；emoji 不变；无 innerHTML）；脚本序新增 `dino-assets.js`（glyph-view 前）+ boot `DinoAssets`；首屏预算 **260→300 KiB（307,200B；index+styles+scripts，内联 data 计入）**；`assets/dino` 19 张 84,504B 保留为源文件并继续校验 ≤86,000B；`wiring` SYM-03/素材/TH-10/菜单图鉴 4 条重写、`repo` S-05 素材约束重写（repo 8 条不变）、`meta` M8 护栏剥离 base64 防误报；行为测试零改动；`[L] 72/[M] 17` 不变；用例 219→221（+2 glyph-view 假 DOM 行为用例，V4-02 评审 follow-up）。
- **v3 真 3D 素材（Lead 2026-12-23）**：`wiring.test.js` 重写 SYM-03/TH-10、新增 WebP 资产校验与菜单/图鉴静态 2 条；`repo.test.js` 新增 S-05/Q-11 v3 本地素材相对引用 1 条（repo 7→8，白名单工程文件，已登记）；`theme-copy`/行为测试零改动；不新增 AC 编号（[L] 72 / [M] 17 保持）；TH-10 体积口径 **260 KiB（266,240B，含 assets/dino/*.webp）**、assets ≤86,000B、单只 ≤6,000B；旧 200KiB/内联 sprite ≤60KB 口径废弃；`assets/dino` 19 个 WebP 随仓入档（干净副本可加载）。
- **辅助测试**：假时钟契约、状态迁移矩阵、边界 E1–E5、事件顺序/订阅/重入、安全扫描、全仓零依赖、布局算法等（见 §2.1 映射）。

## 6. helpers（tests/helpers/）

| 文件 | 契约 |
|---|---|
| fake-clock.js | createFakeTimer()：now/setTimeout/clearTimeout/advance/pendingCount（logic.md §4.3） |
| fake-storage.js | createFakeStorage({initial,throwOnGet,throwOnSet,throwOnRemove,corrupt})：localStorage 兼容 + 断言辅助 |
| seeded-rng.js | 复用 core createSeededRng；另给独立 mulberry32 参考实现 |
| recorder.js | createRecorder(game)：subscribe('*') 收集事件，names/of/last/clear |
| harness.js | setup()（假时钟+种子随机+假 storage+固定 wallNow）、牌组操作、playAllPairs、expectedFullComboScore、requireCore（无兼容垫片，直接调用 logic.md 冻结签名） |
