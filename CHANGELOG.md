# Changelog — dsh-ptc-cordis-preset

> 倒序排列,新版本条目在最上面。条目格式:`## vX.Y.Z — YYYY-MM-DD` + 类型(feat / fix / docs / chore)+ 要点 + 相关链接。
> 纪律见 AGENTS.md「变更记录纪律」:发版前先更新本文件并随版本提交;事故复盘、复现与真机验证记录也记在这里。

> ⚠️ **请勿安装 v0.15.2** —— 该版本有致命回归(`runtimeConfig` 作用域错误),插件整条注册失败。请用 **v0.15.3** 或更早的 v0.15.1。

> 🛑 **已停止维护（自 DSH 0.4.1-alpha.1 起）** —— 官方移除内置创造模式(`cordis`)并把 `cordis_inspect`(`tool-cordis`)并入智能体模式(`ptc`),本插件填补的「PTC × 创造模式」组合已被官方覆盖;其行集仍停在 0.4.0-alpha.2(缺 0.4.1 新增的 `tool-cua` 等),不再发布新版本。旧版 DSH(< 0.4.1)用户可继续使用 v0.34.0;详见中英文 README 顶部说明。

## v0.34.0 — 2026-12-28

**类型**: breaking / refactor（移除 dsh-ops 专属集成，保留三代宿主行集与 Git Bash 协作）

- **移除 dsh-ops 专属兼容**：删除 `opsPresent`、`detectOpsPresence`、`dsh-ops/integration` 组合行与启动探测日志；不再探测、引用或集成 dsh-ops，不依赖其包存在或版本。
- **保留能力**：`pluginsFor` 仍返回 legacy / modern / next 三套官方行集，按运行时探测选择，不受 dsh-ops 影响；`ptcCordisPreset` capability 精确为 `{ id, gitBashActive, inlinePatched }`，与 dsh-gitbash-shell 的 Git Bash 形态、名录名与共享去重开关保持联动。
- **文档**：中英文 README、AGENTS 目录图与验证清单同步说明当前协作面和退役的 dsh-ops 集成。
- **测试**：`npm test` 36 项全绿（三代行集夹具、宿主代探测、三条 `apply()` 真 boot 路径、无 Python 后端回归）；`git diff --check`、主要源码语法检查与 `npm pack --dry-run --ignore-scripts` 通过。
- **验证边界**：同批发布未执行受支持 DSH 宿主的隔离持久化验证；三代夹具与 apply() 测试仍覆盖组合注册路径。
- 相关：[Release v0.34.0](https://github.com/KannaKuron/dsh-ptc-cordis-preset/releases/tag/v0.34.0)

## v0.33.1 — 2026-12-26

**类型**:docs / fix（同步 0.4.0-alpha.2 验证基线；更正 README 的 run_code 配置指引）

- **README**：把 `persistent-in-memory 执行模式(选配)` 一节改写为当前契约 `run_code 执行与状态保留`——`run_code` 由宿主官方 Node/TypeScript PTC 运行时始终使用严格模式 `scoped-repl` 求值；跨调用状态保留取决于调用方是否传入 `stateOwner`（常规策略调用传入 Agent 常驻进程，一次性提权与共享活动运行时下的嵌套调用用临时进程）；删除已移除的 `executionMode` / `programFormat` 配置入口指引。中英文 README 同步。
- **基线同步**：`package.json` / `dsh.plugin.json` / `locale` 描述与 `README` / `AGENTS.md` 支持线更新到 `0.4.0-alpha.2`；`src/index.js` 日志标签、`src/composition.js` 注释同步；`tests/fixtures/official-preset-rows.0.4.0-alpha.2.json` 替换旧 alpha.1 夹具（仅 `runtime` 字段差异，行集与官方 alpha.2 的 `ptc`/`cordis` patch 逐字节一致）；`tests/smoke.mjs` 夹具路径、runtime 正则、模拟包版本与日志断言同步。运行组合逻辑与三套行集不变。
- **测试**：`npm test` = tests 39 / pass 39 / fail 0 / skipped 0。
- **真机验证（macOS，隔离 `DSH_HOME=/tmp/dsh-alpha2-home`，0.4.0-alpha.2 Web，127.0.0.1:41831）**：启动日志确认 `preset 'ptc-cordis' registered declaratively (dsh 0.4.0-alpha.2 host rows, workflow tool permanently off, matching the official ptc preset, optional rows: progress-updates + time-context + tool-schedule + plugin-market + office)`；新会话 hero 的 Agent 预设选择器里出现「PTC 创造模式」及标准/聊天/极简/创造模式；0 pageerror（仅 2 条既有 `dsh-gitbash-shell/api/status` 404）。
- **发布**：https://github.com/KannaKuron/dsh-ptc-cordis-preset/releases/tag/v0.33.1

## v0.33.0 — 2026-12-24

**类型**:breaking(移除实验性 Python PTC 后端)

- **移除 Python runtime 组件**:删除仅 dsh 0.2.2 代可用的 CPython run_code 后端实现——`src/runtime.js`、`src/python-probe.js`、`src/snapshot-path.js`、`optionalDependencies`、`schemastery`、`./runtime` export、volatile 重注册与 `ptc-cordis-runtime` 行。`apply(ctx)` 只做一次声明式注册,插件只包含 `ptc-cordis` 一个组件;run_code 始终使用宿主官方 Node/TypeScript 后端。三代 preset 行集(0.2.2-rc.5 / 0.3.0-rc.1 / 0.4.0-alpha.1)与 Git Bash 去重卡保持不变。
- **清理设置面**:删除插件设置卡中的「run_code 后端」与 Python / CPython 选项及相关 21 门语言文案;设置卡只保留「插件联动 → 与 dsh-gitbash-shell 去重」,继续通过 `configForms` 读写对方行的 `suppressPeerCordis`。旧 profile / 配置里可能残留的 `pythonRuntime`、`pythonBin` 等字段不再读取,直接忽略;`ptcCordisPreset` capability 精确为 `{ id, gitBashActive, inlinePatched }`。
- **文档与元数据**:README / README_EN / AGENTS 删除 run_code 后端开关、Python 探测与快照契约,改为始终官方 Node/TypeScript 后端;package.json / dsh.plugin.json 同步版本 0.33.0,package-lock 移除已删的 Python 依赖。`npm pack --dry-run` 只包含 15 个发布文件,不包含已删 runtime 源码。
- **测试**:`npm test` = **tests 39 / pass 39 / fail 0 / skipped 0**;三代组合夹具、宿主代探测、三条 `apply()` 真 boot 路径与 Git Bash 去重卡测试全绿。新增回归断言:runtime / python-probe / snapshot-path 文件不存在,package 无 optionalDependencies、schemastery、`./runtime` export,host 无 `pythonRuntime` / `pythonBackend` / `pythonBin` / `pythonIssue` / volatile 重注册,cordis patch 只含一行 `ptc-cordis` 且无 Python 行,client 无 Python / CPython / 后端设置文案。`node --check` src/index.js、src/composition.js、src/client.js、tests/smoke.mjs 与 `git diff --check` 通过。
- **隔离真机验证(dsh 0.4.0-alpha.1 Web)**:用 `npm pack` 的 0.33.0 tarball 与 dsh-gitbash-shell 0.61.0 tarball 装入隔离 DSH_HOME 的 web profile(41874 端口)。启动日志为 `registered declaratively (dsh 0.4.0-alpha.1 host rows, workflow tool permanently off, matching the official ptc preset, optional rows: progress-updates + time-context + tool-schedule + plugin-market + office)`;模式选择器仍显示「PTC 创造模式」;插件详情显示 `v0.33.0`,「包含的组件」共 1 个(ptc-cordis · dsh-ptc-cordis-preset · 运行中),无 runtime 组件;设置卡展开「插件联动」后只有「与 dsh-gitbash-shell 去重」分段控件,读到对方状态并默认选中「保留两个(默认)」,无 Python / run_code 后端控件;全程 0 pageerror。控制台只有 2 条 macOS 非 win32 下 `dsh-gitbash-shell/api/status` 的 404,属该 peer 的既有预期行为。
- **范围与限制**:本轮只重跑 dsh 0.4.0-alpha.1 的隔离 Web 真机;0.2.2-rc.5 / 0.3.0-rc.1 与 Windows 旧代未重启真机复验,由三代夹具与 `apply()` 真 boot 测试背书;未复验桌面 Electron,未发起真实模型会话调用 run_code。
- **发布**:https://github.com/KannaKuron/dsh-ptc-cordis-preset/releases/tag/v0.33.0

## v0.32.0 — 2026-12-24

**类型**:feat(适配 dsh 0.4.0-alpha.1;三宿主代并存)

- **兼容目标**:同一份发布同时覆盖 0.2.2 代(legacy,以 **dsh 0.2.2-rc.5** 验证)、0.3.0 代(modern,以 **dsh 0.3.0-rc.1** 验证)与 0.4.0 代(next,以 **dsh 0.4.0-alpha.1** 验证);`engines.dsh` 与 peer `@deepseek-ai/dsh` 保持 `>=0.2.2-rc.1`,`engines.node` 保持 `>=24.9.0`,不抬下限。
- **宿主代探测**:`probeHostEra(ctx)` 新增 next 分支,优先级为 `@deepseek-ai/dsh-progress-updates` → next,`@deepseek-ai/dsh-tool-registry-ptc` / `@deepseek-ai/dsh-tool-document` → modern,`@deepseek-ai/dsh-tool-executor-ptc` / `@deepseek-ai/dsh-tool-office` → legacy,均不可解析时降级 legacy。`probeHostExtras(ctx, resolve, era)` 新增 `progressUpdates` 探针且仅在 next 代探测;`office` 探针 legacy 解析 `@deepseek-ai/dsh-tool-office`,modern / next 解析 `@deepseek-ai/dsh-tool-document`。
- **next 组合对齐 alpha.1**:以官方 `packages/bundle/web-app/presets/{cordis,ptc}.patch.yml` 为准,persona 后新增 `progress-updates`(`@deepseek-ai/dsh-progress-updates`);PTC 执行行仍 `tool-registry-ptc`、office 行仍 `tool-document`;`tool-fs` 无 config、`tool-skill` 带 `excludedSkills:['official-plugins','personalized-pages']`;`tool-subagent-control` 恒写 `config:{interrupt:false}`。next 组合不再产出 `delegation` 组与 `workflow-ptc` / `tool-workflow` 行,`tool-subagent-control`、`tool-subagent`(provider `spawn`, toolName `subagent`)与 `tool-subagent-fork`(provider `fork`, toolName `subagent_fork`)提到根级,位于 `compaction` 之后、`tool-ask-user` 之前;其余行序与 modern 一致。legacy / modern 行集保持原形与既有 workflow 禁用行不变。
- **Python 后端仅 legacy**:modern / next 代 `apply()` 强制 `pythonRuntimeOn=false`、volatile 翻转只打日志不重注册、capability 报 Node 并把快照改写为 off;`cordis.patch.yml` 的 modernHost 锚点继续命中 `tool-registry-ptc` / `tool-document`,因此 alpha.1 上始终保留官方 Node 行。legacy 代原有 Python 翻转、快照与 boot patch 路径不变;为服务 legacy Python 保留的 `workflow-ptc` / `tool-workflow` patch 目标在 next 基线不存在,由 include 的 `applyPatches` 警告后跳过,不阻断启动。
- **fixture**:新增 `tests/fixtures/official-preset-rows.0.4.0-alpha.1.json`(`runtime 0.4.0-alpha.1`,cordis 26 行 / ptc 27 行,由 `tools/gen-official-preset-fixture.mjs` 从 alpha.1 安装树捕获);0.2.2-rc.5 与 0.3.0-rc.1 两份夹具未改动,三代各与自己的官方行集双向锁定。
- **测试**:`npm test` = **tests 61 / pass 61 / fail 0 / skipped 0**。新增 next 夹具完整对齐、fixture 真实性、`probeHostEra` 的 next 优先分支、`probeHostExtras` 的 progress-updates 仅 next 代探测与 office 按代选包,以及 next 代 `apply()` 真 boot 路径;legacy / modern 既有测试保持全绿。`node --check` src/index.js、src/composition.js、src/client.js、tests/smoke.mjs 与 `git diff --check` 通过。
- **真机验证(dsh 0.4.0-alpha.1,隔离 DSH_HOME)**:tarball `dsh-ptc-cordis-preset-0.32.0.tgz` 装入 `/tmp/ptc-preset-040a1` 隔离 web profile,49445 端口启动。启动日志含 `registered declaratively (dsh 0.4.0-alpha.1 host rows, workflow tool permanently off, matching the official ptc preset, optional rows: progress-updates + time-context + tool-schedule + plugin-market + office)`;`/api/agentPresets/list` 返回 `ok:true`、共 6 个 preset,包含 `ptc-cordis`(name「PTC 创造模式」,order 5)且无 `broken`;模式选择器展开后出现「PTC 创造模式」;插件详情显示当前版本 `v0.32.0` 与两个组件(preset 运行中、runtime 行已关闭),设置卡正常渲染 `run_code 后端` 的 Python(实验性) / Node / TypeScript(默认) 两段控件并默认选 Node,文案已写明该后端仅 0.2.2 代提供、0.3.0 及更新宿主上开关不生效。全程 **0 pageerror、0 console error**。
- **文档与元数据**:README.md、README_EN.md、AGENTS.md 同步三代当前事实、行集差异、宿主代探测与真机边界;package.json / dsh.plugin.json / locale 说明与版本 bump 到 0.32.0,package-lock 同步;client 21 门语言提示补充「仅 0.2.2 代提供该后端、0.3.0 及更新宿主不生效」,开关逻辑未改。
- **限制与风险**:①本轮真机只重跑 alpha.1;legacy / modern 未重启旧宿主进程复验,由既有路径与 `npm test` 的 apply() 真 boot 用例背书。②client 半读不到宿主代,0.3.0 及更新宿主仍显示 Python 开关为 no-op,仅文案说明,属既有后续项。③本轮隔离 web profile 未安装 dsh-gitbash-shell,设置卡只验证渲染了 Python 后端行,未重跑「与 dsh-gitbash-shell 去重」行与跨卡翻转。④仅验证到插件加载、预设列表、模式选择器与详情/设置页,未发起真实模型会话调用 run_code。⑤tarball 打包于写入本条目之前,与最终提交的唯一差异是本 CHANGELOG 条目文本。

## v0.31.1 — 2026-12-14

**类型**:docs(文档与注释整理,无功能改动)

- **README / README_EN**:preset 列表补齐 0.3.0 代的 chat;工具面只列只读的 cordis_inspect;创作指导归属随行技能;Python 后端按宿主代表述;dsh-ops 接入只写当前单行契约;信任边界与残留目录清理按当前行为描述。
- **AGENTS.md**:双代基线、宿主代探测、组合对齐、翻转顺序、验证清单全部改为当前事实;新增注释纪律——源码注释只写当前行为与契约,版本演进、旧版对比与事故复盘写 CHANGELOG。
- **源码注释**:src/index.js、src/composition.js、src/client.js、src/runtime.js、src/python-probe.js 与 cordis.patch.yml 去掉版本标签、旧版对比与事故叙事,只保留当前双代行集、宿主代探测与 Python 后端契约。逻辑零改动;仅同步修正注释对应的 capability.pythonIssue 文案与测试断言。
- **验证**:`npm test` 59/59 pass;`git diff --check` 通过。纯文档与注释改动,未重跑隔离实例真机验证。

## v0.31.0 — 2026-12-13

**类型**:breaking(feat:一份发布同时兼容 dsh 0.2.2-rc.5 与 0.3.0-rc.1 双宿主代)

- **兼容目标**:同一份发布覆盖两条宿主代 —— 0.2.2 代(以 **dsh 0.2.2-rc.5** 验证,含实验性 Python PTC 后端)与 0.3.0 代(以 **dsh 0.3.0-rc.1** 验证,官方已删除 Python 后端)。`engines.dsh` 与 peer `@deepseek-ai/dsh` 回到 `>=0.2.2-rc.1`,`engines.node` 保持 `>=24.9.0`。v0.31.0 由 `alpha适配` 合并回 `main` 后随 GitHub Release 发布到 npm。
- **恢复旧代实现为兼容层**:把 main(v0.27.0)上的 `src/python-probe.js`、`src/runtime.js`、`src/snapshot-path.js`、Python 设置卡(client)、`cordis.patch.yml` 的 Python 运行时块与 `optionalDependencies` 恢复,并与 rc.1 适配分层共存;不整文件回退 rc.1 改动。
- **宿主代探测(新增 `probeHostEra`)**:不解析版本号,只用 `createRequire(ctx.baseUrl).resolve()` 探测官方 preset 行包 —— `@deepseek-ai/dsh-tool-registry-ptc` / `@deepseek-ai/dsh-tool-document` 命中即 `modern`,否则 `@deepseek-ai/dsh-tool-executor-ptc` / `@deepseek-ai/dsh-tool-office` 命中即 `legacy`,都解析不到降级 `legacy`(保持旧宿主行为)。探测失败绝不 reject boot。
- **两代行集只差 5 处**(`pluginsFor(..., era)` 切换,其余行逐行同形):①`tool-fs` legacy 写 `config:{applyPatch:false}`,modern 无 config;②`tool-subagent-control` modern 恒写 `config:{interrupt:false}`,legacy 仅在 office 探针成立时写;③PTC 执行行 legacy `tool-executor-ptc` / modern `tool-registry-ptc`;④`tool-skill` modern 带 `excludedSkills:['official-plugins','personalized-pages']`,legacy 无;⑤office 行 legacy `tool-office` / modern `tool-document`(`probeHostExtras(..., era)` 的 office 探针按代选包)。
- **fixture 重建**:删除 `official-preset-rows.0.2.2.json` 与 `official-preset-rows.0.2.3-alpha.4.json`,新提交 `tests/fixtures/official-preset-rows.0.2.2-rc.5.json`(runtime 0.2.2-rc.5,cordis 23 行 / ptc 24 行)与 `official-preset-rows.0.3.0-rc.1.json`(runtime 0.3.0-rc.1,同 23/24 行);生成器 `tools/gen-official-preset-fixture.mjs` 支持用两条 dsh worktree + `DESKTOP_BUILD` 分别捕获两代,并修正 `baseUrl` 为安装树内路径(裸 git checkout 缺少部署包会导致 skill-filesystem 行求值失败)。两代夹具在冒烟测试里双向逐行锁死。
- **Python 后端仅 legacy 代**:legacy 保持原翻转语义(volatile-update 先 `await previous()` 摘旧、再挂新,失败回滚旧组合,意图写 `ptc-cordis-runtime.json` 快照供 boot 期 patch 的 `!!js` 读取);modern 代 `apply()` 强制 Python off、翻转只打日志不重注册、capability 报 `pythonBackend:'node'` 与 `pythonIssue` 说明,快照也会被改写为 off。`cordis.patch.yml` 四个 `!!js` 锚点新增**现代宿主守卫**:后端包在 0.3.0-rc.1 profile 里仍会作为 optionalDependency 被装上,单靠解析它无法区分两代,故同探 `tool-registry-ptc` / `tool-document`,命中则 ON 锚恒 `false`、OFF 锚恒 `true` —— modern 代永远保留官方 Node 行,旧 ON 快照升级后也不会把 Node 行卸掉。
- **测试**:`node --test tests/smoke.mjs` = **tests 59 / pass 59 / fail 0 / skipped 0**。新增或改造:双代组合逐格对齐(legacy 对 rc.5 夹具、modern 对 rc.1 夹具)、夹具真实性双条(执行行/office 行/manager 默认值/tool-fs config/tool-skill excludedSkills 各按代断言)、`probeHostEra` 五类分支(真实解析 + 假 resolve)、`probeHostExtras` 按代选 office 包、patch `modernHost` 守卫文本断言、rc.1 apply() 真 boot(断言注册出 `tool-registry-ptc`、无 `tool-executor-ptc`、Python 强制 off、快照被改写),同时保留 legacy 的 Python 快照/翻转/补丁守卫/era 契约测试。
- **真机验证(两套隔离 DSH_HOME,均装 tarball)**:tarball `dsh-ptc-cordis-preset-0.31.0.tgz`(18 files / 103495 bytes,shasum `cf11b0d4c2e0688ebe0c9900f85849e4c3cabbac`;由提交前工作区打包,与最终提交产物的唯一差异是本 CHANGELOG 条目自身文本)。
  - **dsh 0.2.2-rc.5**(49425 端口):启动日志 `registered declaratively (dsh 0.2.2-rc.5 host rows, workflow tool permanently off, matching the official ptc preset, optional rows: time-context + tool-schedule + plugin-market + office)`;`/api/agentPresets/list` 返回 `ptc-cordis`(name「PTC 创造模式」,order 5);模式选择器菜单出现「PTC 创造模式」;插件详情页显示 `v0.31.0`,设置卡渲染「run_code 后端」与「与 dsh-gitbash-shell 去重」;0 pageerror、0 console error。
  - **dsh 0.3.0-rc.1**(49435 端口):启动日志 `registered declaratively (dsh 0.3.0-rc.1 host rows, ...)`;`/api/agentPresets/list` 含 `ptc-cordis`(与官方 `cordis` 同 order 5,按 id 排在 cordis 之后);模式选择器同时出现「聊天模式」(rc.1 新增)与「PTC 创造模式」;插件详情页显示 `v0.31.0`,设置卡同两行;0 pageerror、0 console error。
- **风险**:①client 半读不到宿主代,modern 代设置卡仍渲染 Python 开关(翻转会被宿主忽略,仅日志提示),文案分支留待后续(见 AGENTS.md 后续项);②中间代 0.2.3-alpha.2 ~ alpha.4 按探测落到对应行集(alpha.3/4 与 rc.1 同形、alpha.2 落 legacy),但只在 rc.5 与 rc.1 两端做了真机,中间代属尽力兼容;③未在 Windows 复验(legacy Python 块与 Git Bash 执行链本就限非 win32,本轮无改动);④Git Bash 联动去重卡只验证渲染与文案,跨卡翻转未在本轮重跑 v0.14.0 探针方案。

## v0.30.0 — 2026-12-07

**类型**:breaking(feat:适配 dsh 0.2.3-alpha.4)

- **宿主下限**：`engines.dsh` 与 peer `@deepseek-ai/dsh` 统一抬到 `>=0.2.3-alpha.4`；旧宿主请留在 v0.29.0。本轮只进 `alpha适配` 分支，不合并 `main`、不发 npm。
- **组合对齐 alpha.4**：官方 `packages/bundle/web-app/presets` 从 alpha.3 到 alpha.4 零 diff，组合行集不变（cordis 23 行 / ptc 24 行）。`packages/preset/agent-preset-registry`、`persona`、`agent-preset` 同样无源码变化，因此没有行级适配改动。
- **fixture**：重建 `tests/fixtures/official-preset-rows.0.2.3-alpha.4.json`（runtime 0.2.3-alpha.4，cordis 23 行 / ptc 24 行）；与 alpha.3 夹具逐行比对仅 runtime 行变化，其余完全相同，旧夹具删除。
- **文档与注释**：package.json / dsh.plugin.json / locale 描述、README 中英、AGENTS 当前下限与验证记录、源码与生成器注释全部改为 alpha.4；保留的 alpha.3 措辞仅指历史改名事实（tool-office→tool-document、tool-executor-ptc→tool-registry-ptc、subagent schedule deny 删除）。
- **验证**：`npm test` 33 tests / 33 pass（含 fixture 双向对齐与 apply() 真 boot）；`node --check` src/index.js、src/composition.js、src/client.js、tests/smoke.mjs、tools/gen-official-preset-fixture.mjs 通过；`git diff --check` 通过。
- **真机（dsh 0.2.3-alpha.4）**：tarball `dsh-ptc-cordis-preset-0.30.0.tgz`（shasum `a5ccfea01df121d4a51473da0062a683c0f2d3f5`）装入独立 `DSH_HOME` 的 web profile，3095 端口启动；插件页显示 `PTC 创造模式 v0.30.0`，模式选择器出现「PTC 创造模式」；再装入 dsh-gitbash-shell 0.58.0 后，设置卡渲染「插件联动 → 与 dsh-gitbash-shell 去重」，默认「保留两个（默认）」，提示文案同步；0 pageerror。仅有的 404 是 macOS 非 win32 下 `dsh-gitbash-shell/api/status` 未注册的预期行为。
- **验证边界**：本轮不涉及 Windows/Git Bash 执行链，未在 Windows 真机复验组合运行；卡片「去重」开关的实际翻转与跨卡同步仍按既有 v0.14.0 探针方案执行。

## v0.29.0 — 2026-11-28

**类型**:breaking(feat:适配 dsh 0.2.3-alpha.3)

- **宿主下限**:`engines.dsh` 与 peer `@deepseek-ai/dsh` 统一抬到 `>=0.2.3-alpha.3`;旧宿主请留在 v0.28.0。本轮只进 `alpha适配` 分支,不合并 `main`、不发 npm。
- **组合对齐 alpha.3**:PTC 执行器行改 `tool-registry-ptc` / `@deepseek-ai/dsh-tool-registry-ptc`;文档行改 `tool-document` / `@deepseek-ai/dsh-tool-document`;`tool-fs` 不再写 `config:{applyPatch:false}`,跟随官方默认提供 `apply_patch`。位置与官方 `ptc.patch.yml` 逐行对齐。
- **fixture**:重建 `tests/fixtures/official-preset-rows.0.2.3-alpha.3.json`(runtime 0.2.3-alpha.3,cordis 23 行 / ptc 24 行);生成器改用 `yaml` 2.x 的 `customTags` 解析 `!!js`,因为 alpha.3 的 `@deepseek-ai/cordis-plugin-include` 不再导出 `entryListSchema`。
- **宿主探针 / client**:`probeHostExtras` 的 document 探针改解析 `@deepseek-ai/dsh-tool-document`;client 的 `dsh.client.inject` 补 `@deepseek-ai/dsh-client-ui-primitives`,并修正一个不存在的下拉图标名。
- **验证**:`npm test` 33 tests / 33 pass;fixture 生成器对新 preset 行求值通过;隔离 dsh 0.2.3-alpha.3 实例中 `/api/agentPresets/list` 的 `ptc-cordis` 无 `broken`,`tool-executor-ptc ... never started` 消失,模式选择器出现「PTC 创造模式」;插件详情页设置卡 `pc-pageCard` 只渲染「插件联动」一行、无 Python 文案、0 pageerror。README / README_EN / AGENTS / locale 同步 alpha.3 事实。

## v0.28.0 — 2026-11-28

**类型**:breaking(feat:适配 dsh 0.2.3-alpha.2,删除 Python PTC 后端)

- **宿主下限**:`engines.dsh` 与 peer `@deepseek-ai/dsh` 统一抬到 `>=0.2.3-alpha.1`;旧宿主请留在 v0.27.0。本轮只进 `alpha适配` 分支,不合并 `main`、不发 npm。
- **组合对齐 alpha.2**:`tool-subagent-control` 恒写 `config:{interrupt:false}`(不再取决于 office 探针);`tool-skill` 跟官方 cordis 带 `excludedSkills:['official-plugins','personalized-pages']`;manager / market 继续跟 `profileContext`;fixture 重建为 `tests/fixtures/official-preset-rows.0.2.3-alpha.2.json`(runtime 0.2.3-alpha.2,cordis 23 行 / ptc 24 行)。
- **Python PTC 彻底删除**:官方 0.2.3-alpha 移除 `packages/ptc-runtime/ptc-runtime-python`,本插件随之删除 `Config.pythonRuntime` / `pythonBin`、`pythonBackend` 能力字段、`ptc-cordis-runtime.json` 快照、volatile-update 重注册、`python-probe.js`、`runtime.js`、`snapshot-path.js`、`cordis.patch.yml` 的 Python 运行时块与 `optionalDependencies` 的实验后端。run_code 只用官方 Node/TypeScript PTC 后端。
- **设置卡**:删除「run_code 后端」fold 与 21 门词典里的 `sec.preset` / `python.*`;空 `Config` 只作为 configForms 命名空间门,卡片保留「与 dsh-gitbash-shell 去重」一行。旧 `pythonRuntime` / `pythonBin` 配置键由 schema 忽略,不迁移。
- **验证**:`npm test` 33 tests / 33 pass;fixture 生成器对新 preset 行求值通过;README / README_EN / AGENTS / locale 同步 alpha.2 事实。

## v0.27.0 — 2026-11-12

**类型**:feat(适配 dsh 0.2.2-rc.2 的 preset 行)

- **官方行对齐 rc.2**:cordis 侧 persona prefix 追加官方新句 `You help the user customize DeepSeek Harness itself.`;`present` 之后在 `office` 可解析时追加 `tool-office`;`tool-subagent-control` 在 rc.2 行方言下带 `config: { interrupt: false }`。
- **探测降级**:`probeHostExtras` 新增 `office` 探针并返回 `office`;office 探针兼作 rc.2 行方言探针——rc.1 宿主没有该包时不写 `interrupt` 与 `tool-office`,不会被未知配置键拒绝。
- **fixture**:`tests/fixtures/official-preset-rows.0.2.2.json` 重新生成(runtime 0.2.2-rc.2;cordis 23 行、ptc 24 行),冒烟锁 rc.2 行序列与 `interrupt`/`tool-office` 形状。
- **验证**:`npm test` 56/56 pass;`node --check src/composition.js src/index.js` 通过;README / README_EN / AGENTS 同步 rc.2 事实。

## v0.26.0 — 2026-11-06

**类型**:breaking(feat:适配 dsh-ops 0.5.0,自定义 preset 显式接入)

- **背景**:dsh-ops 0.5.0 只保留唯一一行 `dsh-ops`,旧 `dsh-ops-shell` / `dsh-ops-file` / `dsh-ops-mode-*` / `dsh-ops-discovery` 全部移除;未在 `presets` 里列出的自定义 preset 完全不受它影响。因此 `ptc-cordis` 不会再自动获得 ops 文件工具,也不会被它隐藏 pwsh。
- **探测**:`detectOpsPresence` 改为只认 id/name 精确为 `dsh-ops` 且未禁用的行,返回 `{ present }`;旧行集、`dsh-ops-extra` 之类的近似 id 一律不算;loader 注入失败仍降级 `{ present:false }`。
- **组合**:`opsPresent` 为真时,在 `tool-executor-ptc` 之后追加 `{ id:'dsh-ops-integration', name:'dsh-ops/integration', config:{ preset:'ptc-cordis', profile:'ptc' } }`。集成按 PTC 默认面工作:files 开、discovery 开、resident 文件工具(`inspect_local_file` 等)加 `load_sdk`;shell 关、不替换官方工具,因此不会出现 `ops_bash`,bash 仍由 Git Bash 通道唯一提供。
- **未装/旧版**:未装 dsh-ops 时不加该行,组合与 v0.25.0 一致。旧 0.4.x 行集不再识别,升级 dsh-ops 0.5.0,或留在本插件 v0.25.0。
- **测试**:新增两个 v0.26.0 冒烟用例(单行探测矩阵、integration 行的存在/缺失与配置);`npm test` 56/56 pass;`node --check src/index.js src/composition.js` 通过。README / README_EN / AGENTS / 插件清单同步。
- **验证边界**:组合与 helper 级测试已绿。隔离 web 实例(本地构建的 dsh-ops 0.5.0 + 本插件 0.26.0)启动成功,日志确认 `dsh-ops 0.5.0 present — integration row mounted`,无集成挂载报错;`resolveIntegrationConfig({ preset:'ptc-cordis', profile:'ptc' })` 实测解析为 files/discovery/residentTools 开、shell/replaceOfficial 关。PTC 会话实际调用 ops 文件工具仍待真机会话验证。

## v0.25.0 — 2026-11-05

**类型**:breaking(chore:声明 DSH >= 0.2.2-rc.1,删除全部旧宿主兼容)

- **宿主下限**:`engines.dsh` / peer `@deepseek-ai/dsh` 统一为 `>=0.2.2-rc.1`,`engines.node` >= 24.9;peer/dev `@deepseek-ai/schemastery` 升 `^3.19.0`(3.18.2 没有 `.volatile()`)。旧宿主请留在 v0.24.2。
- **单代设置面**:Config 字段全部直接 `.volatile()`,删除 `live()` 探测;client 硬注入 `locale` / `slots` / `configForms`,删除 `settingsScope` 可选注入与旧设置分支。
- **组合单代**:删除 `executorPlugin` 代(固定 `tool-executor-ptc`,无 `tool-presentation` 回退)、旧 `planSectionFor` 分支、`tool-subagent-list-agents` 行、`backgroundMode`;manager/market 固定跟随 `profileContext` 真值。
- **资产与夹具**:删除 8 个零引用的旧物化资产(`assets/agent.cordis.ptc*.yml`)与两份旧夹具(`official-preset-rows.json` 0.1.7、`.0.2.1.json`),只留 `official-preset-rows.0.2.2.json`。**订正**:v0.16.0 曾声称删除 10 个旧物化资产,实际有 8 个残留,本版才删净。
- **快照路径同源**:新增 `src/snapshot-path.js`,宿主侧与 boot 期 patch 都走 `ctx.get('dshHomePath')` 优先的同一解析。
- **设置卡**:`WorkflowCard` 更名 `SettingsCard`;删除词典里不存在的 `cardDesc` 副标题(此前会显示字面量);删除 `ABSOLUTE_BINS` 死常量与 `delete providerConfig.workflow`。
- **文档**:README / README_EN / AGENTS 全部改为单代基线;测试 56 项全绿。

## v0.24.2 — 2026-11-04

**类型**:fix(对齐 dsh 0.2.2-rc.1:tool-fs 的 apply_patch 默认关闭)

- **tool-fs config**:0.2.2-rc.1 给全工具 preset 的 `tool-fs` 行新增 `config: { applyPatch: false }`,新的 apply_patch 工具默认不暴露。本插件在 `executorPlugin` 代补上同一 config;0.2.2 之前的组合逐字节不变(Schemastery 对未知键透传,不会破坏旧宿主)。
- **官方捕获重建**:`tests/fixtures/official-preset-rows.0.2.2.json` 由 dsh-v0.2.2-rc.1 的 `cordis.patch.yml` / `ptc.patch.yml` 重新生成(runtime 标记 0.2.2-rc.1),smoke 的标签、三条新断言与双向对齐继续通过。
- **真机**:dsh 0.2.2-rc.1 隔离实例中「PTC 创造模式」注册成功,预设下拉可见;无新增报错。
- 测试:56 项全绿。`engines.dsh` / peer 下限保持 `>=0.1.7-rc`,不设上界。

## v0.24.1 — 2026-11-01

### fix:恢复 0.1.7–0.2.1 宿主下限(执行器双代组合,回应 dsh-ide-git#21 的兼容诉求)

- **下限回落**:`engines.dsh` 与 peer `@deepseek-ai/dsh` 从 `>=0.2.2-alpha.2` 回到 `>=0.1.7-rc`;v0.24.0 抬门槛后旧宿主(含 0.2.1-rc.5)无法安装,而本插件的组合数据本来就能按宿主能力分代。
- **恢复 `executorPlugin` 探针**:`probeHostExtras` 重新解析 `@deepseek-ai/dsh-tool-executor-ptc`(第四路 `safe()`,任何异常仍降级为 false);返回 `{ timeContext, toolSchedule, pluginMarket, executorPlugin, profileContext }`。
- **两代组合互斥**:`executorPlugin: true`(0.2.2-alpha.2+)→ `tool-executor-ptc`、`modelSelection`+`modelDiscovery`、无 `tool-subagent-list-agents`、manager/market 随 `profileContext` 启停;缺省(0.1.7–0.2.1)→ `tool-presentation(mode: ptc)`、独立 `tool-subagent-list-agents` 行、`modelSelectionSettings`、manager 固定启用。没有第三种混合形状。
- **官方行快照三代并存**:`official-preset-rows.json`(0.1.7)、`.0.2.1.json`、`.0.2.2.json`(tag `dsh-v0.2.2-alpha.2`);smoke 对三代分别做逐行对齐,union 集分别只允许 `tool-presentation` / `tool-executor-ptc`。
- **测试(56 项全绿)**:probe 六处期望补 `executorPlugin`;默认组合回到旧宿主形状;alpha.2 用例显式 `executorPlugin: true`;新增 noProfile 与 `modelSelectionSettings` 断言。
- **验证**:隔离 DSH 0.2.2-alpha.2 实例安装 0.24.1 后,启动日志出现 `preset 'ptc-cordis' registered declaratively`,组合可挂载、无报错;旧宿主(0.1.7–0.2.1)的两代形状由 56 项测试覆盖,本轮未在旧宿主真机安装复验。

## v0.24.0 — 2026-10-30

### feat:适配 dsh 0.2.2-alpha.2(下限抬到 alpha.2,清旧执行器回退)

- **宿主下限**:`engines.dsh` 与 peer `@deepseek-ai/dsh` 改为 `>=0.2.2-alpha.2`(本仓库没有 `dsh.compatibility` 字段,未新增)。组合不再为 0.1.7–0.2.1 保留 `tool-presentation(mode: ptc)` 分支。
- **组合跟随(无条件)**:PTC 行固定 `tool-executor-ptc`;`tool-subagent-list-agents` 删除;`tool-subagent` 固定 `modelSelection` + `modelDiscovery`;manager/market 随 `profileContext` 启停;time-context / tool-schedule / plugin-market 包探针保留(缺包只少行、不拒绝整棵挂载)。
- **官方行快照**:新增 `tests/fixtures/official-preset-rows.0.2.2.json`(tag `dsh-v0.2.2-alpha.2` 生成的 cordis/ptc 各 23 行),smoke 只对 alpha.2 快照做逐行对齐;旧 0.1.7/0.2.1 快照不再被引用。
- **测试(56 项全绿)**:probe 期望去掉 `executorPlugin`;组合断言改为 alpha.2 形态;对齐测试的 union 排除 `tool-executor-ptc`,并新增「bare call 也是 alpha.2 形状」用例。

## v0.23.0 — 2026-10-28

### fix:跟随 dsh-ops 0.4.3 的 preset-mode 行集(pwsh 让位只在旧行集成立)

- **背景(dsh-ops 0.4.3 Breaking change)**:七个组件行换成八行 preset-mode 开关
  (`dsh-ops-mode-minimal` / `-standard` / `-ptc` / `-cordis` / `dsh-ops-discovery` /
  `dsh-ops-compat` / `dsh-ops-panel` / `dsh-ops-tui`),并新增按 **agent preset id** 门控
  (`src/modes/detect.ts`:只认官方四个 preset id)。v0.20.0/v0.20.1 的「dsh-ops 在场则放开
  tool-pwsh」探测只认 `dsh-ops-shell`/`dsh-ops-file`,升级 0.4.3 后恒为 false。
- **语义裁决(不是简单改字符串)**:旧行集时代,`ops_bash` 全局发布并替换官方 pwsh,本组合放开
  pwsh 行后由 gitbash 的遮蔽层按 `opsPresent` 让位——最终仍是一个 shell,所以让位是对的。0.4.3
  起 mode 行只对官方四个 preset 生效,本组合的 `ptc-cordis` 不在其中:那些会话里 dsh-ops 既不
  发布 `ops_bash` 也不隐藏官方 pwsh/read/glob/grep,再放开 pwsh 行只会凭空多一个 shell。因此
  **让位只在旧行集成立**,0.4.3+ 维持 v0.25.0 的去重禁用。
- **实现**:`detectOpsPresence` 返回 `{ present, modeRows }`(一次 loader 遍历,跳过 disabled 行):
  `present` 只统计旧 shell/file 行(让位信号),`modeRows` 统计 0.4.3+ 的 mode/discovery 行
  (仅用于启动日志——`preset 'ptc-cordis' registered ... dsh-ops 0.4.3+ mode rows mounted —
  preset-gated, the pwsh row stays disabled`)。异常仍降级为双 false。组合层签名与行为不变。
- **文档**:README / README_EN 的让位段改写为两代语义,`src/composition.js` 的 `opsPresent`
  JSDoc 同步说明。
- **测试(56 项全绿)**:`detectOpsPresence` 断言改为对象形状;新增「mode 行被探测但不放开
  pwsh」「disabled mode 行不算在场」「旧行 + 新行混合 profile」三组 case。

## v0.22.0 — 2026-10-28

### feat:跟随 dsh 0.2.2-alpha.2 的工具执行器架构(executor 行、subagent 模型键、profile 门控)

- **背景**:官方 0.2.2-alpha.2 重做了工具执行架构——`dsh-tools` 的 `mode`/`maxParallelSubCalls` 配置被拒绝,执行模式由显式 `tool-executor-native` / `tool-executor-ptc` 行承载(base 已挂 native,PTC 侧需 preset 级覆盖);`dsh-agent-tool-presentation` 仍支持但已弃用。同期官方 preset 还把 list_agents 并进 `tool-subagent-control` 主行、把 subagent 的 `modelSelectionSettings` 改名为 `modelSelection` + `modelDiscovery`,并让 manager/market 两行改由 `profileContext` 门控。
- **组合跟随(探测门控)**:`probeHostExtras` 增加 `executorPlugin`(`@deepseek-ai/dsh-tool-executor-ptc` 可解析)与 `profileContext`(live 服务读取)。新宿主上:本组合定义性的 PTC 行改挂 `tool-executor-ptc`,不再挂已弃用的 `tool-presentation(mode: ptc)`;`tool-subagent-list-agents` 行删除;subagent 配置键改 `modelSelection` + `modelDiscovery`;`tool-plugin-manager` / `tool-plugin-market` 改由 `profileContext` 门控(官方 alpha.2 语义,创造侧不再恒开)。旧宿主全部保持原行集不变。
- **测试(55 项全绿)**:probe 断言扩到新字段(含 live 服务读取与抛错降级);组合测试新增 alpha.2 形态(executor 行/无 list-agents 行/新 subagent 键/profile 门控/旧宿主不变);顺带修正 route-B win32 形状断言的平台依赖(macOS 上按 POSIX 语义断言)。
- **与 dsh-gitbash-shell v0.44.0 同批**:两插件同一代宿主适配,互不依赖(各自探测宿主包)。

## v0.21.2 — 2026-10-19

### fix:detectOpsPresence 异步化;route B 补位断裂修复(gitbash v0.39.0+ 全面失效的根因)

- **fix(detectOpsPresence,v0.20.0 引入)**:该函数是同步的,内部却读取 `ctx.inject` 的异步 fiber——调用时刻 fiber 必然未就绪,返回值恒 `false`(dsh-ops 装没装都一样)。改为 `async` 并 `await ctx.inject(['loader'], …)`;调用点同步 `await`。
- **fix(route B 补位断裂,v0.13.0 遗留)**:`bashDisabled = gitBashActive ? false : win` 是 ctx.shell 替换时代的逻辑——当年启用官方 bash 行意味着经 Git Bash 执行。dsh-gitbash-shell v0.39.0 改为 route B 行内补位(触发条件 = face 有 pwsh 无 bash)后,该行变成「经 ctx.shell(=pwsh-sandbox,PowerShell)执行的假 bash」,同时 pwsh 行被禁 → 补位条件永不成立 → gitbash 在 ptc-cordis preset 下全面失效(bash 工具存在但实为 PowerShell)。新增 `inlinePatched` 判定(peer capability 字段,dsh-gitbash-shell v0.35.1+ 发布):routeB 时输出官方 win32 形状(bash 禁 / pwsh 启),让补位通道正常点火;legacy peer(仍换 ctx.shell)保持 v0.13.0 形状不变。
- 验证:`npm test` 54 项全绿(smoke 新增 routeB 用例 4 组:tool-bash `disabled===true`、tool-pwsh 不挂载;legacy peer 保持老形状;detectOpsPresence 测试改为异步语义——旧同步 mock 正是本 bug 漏网的原因)。

## [0.21.3] — 2026-10-19

### Guarded
- The preset composition **never denies dsh-ops tools** (user decision, 2026-10-19): a guard test walks
  every `pluginsFor` shape (plain / gitbash / route-B / ops-present variants, nested `config` arrays) and
  asserts no row id/name shadows an ops tool and no `disabled` expression gates one — `ops_run_background`
  / `ops_job_*` (background jobs) and the `ops_*` file tools stay globally visible in PTC sessions.
  Bash belongs to dsh-gitbash-shell; background jobs and enhancements belong to dsh-ops.

## v0.21.1 — 2026-10-17

**类型**:fix(实验性 Python 后端依赖从精确 pin 改开区间 `*`——修复宿主升级后 market 兼容性风险误报)。

- **背景**:dsh 升级 0.2.1-rc.2 后,dsh-market 诊断页报「@deepseek-ai/dsh-experimental-ptc-runtime-python: @deepseek-ai/dsh-ptc-runtime 0.1.7-rc.2 vs 0.2.1-rc.2 兼容性风险」。根因:本插件自 v0.15.0 起把实验后端包精确 pin 在 `0.1.7-rc.2`,而官方实验后端**随每个 dsh prerelease 重发、peerDependencies 全家精确同步自己时代**(0.2.1-rc.2 的 peer 是 ptc-runtime/sandbox/sandbox-policy 等全家 `0.2.1-rc.2`——peer 面还在扩大),任何固定 range 都注定在下一次宿主升级时 peer 错位。这是插件欠账:v0.17–v0.21 跟随宿主时只更新了组合与 fixture,漏了这个 optionalDependencies(AGENTS 不变量 2 已补记该跟随面)。
- **修法**:`package.json` 的 pin `0.1.7-rc.2` → `*`。npm semver 语义下 prerelease 只与**同 [major.minor.patch] 元组**的比较器比较——`>=0.1.7-rc.2` / `^0.1.7-rc.2` 都匹配不到 `0.2.1-rc.2`,`*` 是唯一自然跨 prerelease 版本线的 range(特例放行 prerelease)。安装时解析到最新已发布后端,peer 自动与同期宿主对齐;未来若官方后端滞后于宿主,错位会真实反映官方滞后,market 提示依然成立。
- **为什么当年的精确 pin 不再必要**:v0.15.0 pin 精确版本是因 npmmirror `@next` dist-tag 滞后解析到旧版(lead 实测,兼容门禁拒绝)。`*` 走版本范围解析、不涉及 dist-tag,该滞后不复适用;残余滞后窗口由 `minimumReleaseAge` 冷却与发版后主动 `PUT /sync` 兜底(optionalDependency 解析到旧版只是声明性警告,不破坏宿主主链)。
- **影响面**:仅依赖图声明;`cordis.patch.yml` 的四个 `!!js` 合取锚点(快照 ON ∧ ready ∧ 冻结解释器 ∧ 包可解析)不变,`src/python-probe.js` 探测链不变。老安装升级到本版后 pnpm 重解析 lockfile,实验后端即升到与宿主同期的版本,market 风险消失。
- **测试**:smoke「experimental backend」断言从精确 pin 改为 `*`(注释记录完整裁决链与 semver prerelease 规则);依赖面其余断言(dependencies 无此包 / exports / files)不变。53 项全绿。
- 用户侧修复 = 升级本插件(≥0.17.1 的旧安装先到本版)→ profile 重解析 → 重启;仅装旧版不升级插件时,该风险随宿主每次升级必然重现。
- 引擎与下限不变:`engines.dsh` 维持 `>=0.1.7-rc`。

## v0.21.0 — 2026-10-17

**类型**:feat(workflow 工具退役——组合恒不提供,与官方 PTC 模式一致;设置卡 workflow 旋钮下线)。

- **背景(用户裁决)**:官方 workflow 引擎自 35af8698c2(dsh 0.1.2-alpha.4,2026-09-13)起移入沙箱化 PTC 运行时(WorkflowEngine 与 run_code 共享同一 Node PtcRuntime),官方 `ptc.patch.yml` 自诞生(d1e22a7e24,2026-09-21,#4569)起对两行 `disabled: true`,此后未变。PTC 的 run_code 内编排(`agent` / `subagent` / `subagent_fork` / `parallel`,子代理可带独立 preset)机制上完全覆盖 workflow 工具,后者独有仅观察糖(workflow/* 事件进度面、meta 身份块、宿主强制 schema 校验子代理输出)——没有「只有 workflow 能完成」的任务。结论:砍掉。
- **组合变更**:`workflow-ptc` / `tool-workflow` 两行**保留但永久 `disabled: true`**(与官方 ptc patch 同形,对齐 diff 保持逐行可比);`pluginsFor` 删除 `workflowOn` / `pythonRuntime` 参数(签名收窄为 `{ gitBashActive, skillsDir, hostExtras, opsPresent, peerPwshTool }`);`tool-plugin-manager` / `tool-plugin-market` 随之恒定在创造侧(此前由 workflowOn 门控分侧)。
- **设置卡**:「预设能力」区的 workflow 开关整块删除,卡片只剩 run_code 后端 + Git Bash 去重;21 门词典清理 `wf.*` 与 python.hint 的「与 workflow 互斥」互斥句。
- **行 Config**:`workflow` 配置键从 schema 移除——旧安装携带的 workflow 设置值被忽略(不迁移、不报错)。
- **patch 层不动**:`cordis.patch.yml` 的「python 后端 ON 时禁官方 workflow 两行」互斥是技术必需(引擎硬要求 TS 运行时),与本次退役无关,保留。
- **测试(53 项全绿)**:分侧测试改「行集恒定创造侧 + workflow 恒禁」;镜像测试引入 side-fixed 豁免(workflow 两行与 manager/market 的分侧形状属官方 preset 侧,不再由插件参数映射);probe / era / apply 全链路同步。
- **文档**:README / README_EN 特性条与声明式段改写;AGENTS 不变量 8 / 9 与验证清单同步。
- 引擎与下限不变:`engines.dsh` 维持 `>=0.1.7-rc`。Windows 双端真机验证待做。

## v0.20.1 — 2026-10-17

**类型**:feat(补齐 pwsh 矩阵最后一格——探测对方的 `pwshToolEnabled`,配对 dsh-gitbash-shell v0.40.3)。

- **背景**:v0.20.0 修复后 pwsh 可见性矩阵还剩一个残余不一致——gitbash-shell 单独安装(无 dsh-ops)且用户**手动开启**其 `pwshTool` 开关时,官方 PTC/标准模式有 pwsh(遮蔽层放行、翻译层保护),而本组合仍禁:组合只探测 dsh-ops 的 `opsPresent`,跨插件读不到对方私有设置。
- **修复**:组合条件从 `gitBashActive && !opsPresent` 扩为 `gitBashActive && !opsPresent && !peerPwshTool`——`peerPwshTool` 读对方 `gitBash` 能力服务的 additive 字段 `pwshToolEnabled`(dsh-gitbash-shell v0.40.3+,与遮蔽层同一读取器、同一语义:「pwsh 行此刻是否可见」)。用户手动开开关 = 与 dsh-ops 在场同级的「官方行值得保留」信号,同权放行。
- **兼容(additive 链两头)**:老 gitbash-shell(< v0.40.3)无该字段 → `undefined === true` = false → 维持 v0.20.0 行为;老 ptc-cordis 忽略新字段(先例:`inlinePatched` v0.17.3 的消费方式完全一致)。
- **接线**:`runDeclarativeEra` 从 `detectGitBash(ctx)`(只取 boolean)改为 `detectGitBashCapability(ctx)`(完整 cap),`peerPwshTool` 一次探测、三处 `registerPreset` 调用(初注册/volatile 重注册/失败回退)全量透传;注册日志追加 `, peer pwsh switch ON — pwsh row kept`。
- **测试(54 项全绿)**:composition 补 `peerPwshTool: true` 分支(放行=官方形态 `!win`,遵守 macOS 断言纪律)+ 字段缺省维持禁用;新增 era 接线源码断言(完整 cap 读取一次/三处透传/组合条件形状)。
- **完整矩阵(v0.20.1 后,PTC 创造模式的 pwsh)**:无 gitbash-shell → 官方形态;gitbash-shell 单独 + pwshTool 关(默认)→ 禁(与官方模式同被遮,一致);gitbash-shell 单独 + pwshTool 开 → **放行**(本次);dsh-ops 在场 → 放行(v0.20.0)。四种组合与官方模式全部一致,矩阵闭合。
- Windows 双端真机验证待做(与 v0.40.3 一起:开 pwshTool + 不装 dsh-ops 的实机确认)。

## v0.20.0 — 2026-10-17

**类型**:feat(`tool-pwsh` 禁用条件让位于 dsh-ops;Windows 实机三模式工具清单调查的收口修复)。

- **背景(用户 Windows 实机实证)**:三模式对照发现官方 PTC/标准模式有 pwsh 工具而 PTC 创造模式没有。调查结论:dsh-ops **从不发布** pwsh 工具(`lib/session-shells.js` 只发 bash),实机 pwsh 来自官方 `tool-pwsh` 行——Git Bash 接缝下由 dsh-gitbash-shell 的翻译层保护(`pwsh -Command` 经 bash 启动真 pwsh.exe);官方 preset 的该行不被遮蔽,是因为对方遮蔽条件为 `hidePwsh && !opsPresent`(dsh-ops 在场整体让位,v0.40.0 评审 F1 确认的形态)。而本组合的 `pwshDisabled = gitBashActive ? true : !win` 是 v0.25.0(issue #7)「官方行在 Git Bash 接缝下是无保护假 pwsh」时代的认知——翻译层成熟后该危害已消,本组合成了唯一永远看不到 pwsh 的 preset。
- **修复**:`pluginsFor` 新增 `opsPresent` 入参,`pwshDisabled = gitBashActive && !opsPresent ? true : !win`——dsh-ops 在场时与官方 preset 同权(`disabled: process.platform !== 'win32'`);未装 dsh-ops 维持 v0.25.0 去重,行为不变。
- **探测**:`detectOpsPresence(ctx)`(导出,跟随 `probeHostExtras` 先例)——`ctx.inject(['loader'])` 枚举行,匹配 bundle patch 插入的 `dsh-ops-shell`/`dsh-ops-file` 行且非 `disabled`(正是这两行的工具让官方 pwsh 行值得露出,与对方遮蔽层的 `opsPresent` 语义同源);任何异常降级 false,绝不 reject boot。每 boot 一次,volatile 重注册复用(插件装卸本身要重启宿主,无陈旧路径)。
- **澄清(机制核实)**:dsh-ops 的四个组件行经 `dsh.bundle.patch` 追加到**所有组合**(含本 preset)——PTC 创造模式天然吃到 ops_* 全套,不存在「官方 preset 独享」的组合修改;本次差异仅 pwsh 这一个行条件,修复后两模式同权。
- **测试(53 项全绿)**:composition 专项补 opsPresent 三分支(在场=官方 pwsh 形态 `!win`、缺省=维持禁用);`detectOpsPresence` 单测六例(shell 行/file 行/双禁用/仅 background+ptc/无关行/inject 异常与无 ctx 降级)。
- **文档**:README/README_EN 联动段更正(v0.25.0 的「tool-pwsh 禁用」表述改为「默认禁用 + dsh-ops 让位」)。
- Windows 双端真机验证待做(需同装 dsh-ops 的实机确认 PTC 创造模式的工具清单出现 pwsh)。

## v0.19.0 — 2026-10-17

**类型**:feat(跟随 dsh 0.2.1-alpha.3..5 的组合增量;fixtures 重捕获;`engines.dsh` 不抬门槛)。

> dsh 0.2.1-rc.1 与 alpha.5 **同码**(全仓 diff 仅 355 处 package.json 版本 bump,非 package.json 变化为零),本条目即 rc.1 的适配依据。

- **组合增量(alpha.3..5)**:①官方在 alpha.3 删除了子代理的 `toolFilter.deny: schedule_*`——组合里的 `subagentDeny` 整体移除,任何宿主代都不再产出 toolFilter;②alpha.4 在 `tool-plugin-manager` 后追加 `tool-plugin-market` 行(官方 cordis 侧 = `!!js !profileContext`,profile 宿主启用;ptc 侧 = 禁用)——组合以新探针 `pluginMarket` 接入,disabled 跟随创建侧开关(与 manager 行同一分侧)。
- **`probeHostExtras` 三键**:新增 `@deepseek-ai/dsh-plugin-market/tools` 探测位,返回 `{ timeContext, toolSchedule, pluginMarket }`;仍是每 boot 一次、volatile 重注册复用、任何解析异常降级为 false(绝不 reject boot)。
- **日志**:注册日志的增量清单改数组 join(`time-context + tool-schedule + plugin-market`),删除已失效的 `(subagents denied)` 文案。
- **fixtures 重捕获(0.2.1-alpha.5)**:`official-preset-rows.0.2.1.json` 重跑生成器(cordis/ptc 各 23 行,+1 = market;`evaluatedFor.platform` 因本机捕获 win32→darwin,平台条件行仍按 `conditionalDisabled` 豁免)。生成姿势:`DSH_CHECKOUT=<checkout> DESKTOP_BUILD=<checkout>/packages/preset/agent-preset node tools/gen-official-preset-fixture.mjs tests/fixtures/official-preset-rows.0.2.1.json`。
- **测试同步(52 项全绿)**:双向镜像的 0.2.1 hostExtras 升为三键;fixture 自证改为断言「deny 已删 + market 紧跟 manager + cordis=false/ptc=true」;probe 专项重写(默认无行、全开槽位与创建/ptc 分侧、半探针各键独立);探针单测三键。
- **文档**:README / README_EN 的「子代理不可用 / deny」旧表述更正(alpha.3 已删);新增「persistent-in-memory 执行模式」指路段(官方 0.2.1 能力:行 Config `executionMode` = `'per-call'`(默认)| `'persistent-in-memory'`,含两种模式的比喻与 InMemoryExecution 边界;官方示例 `experimental/cua-macos/examples/persistent-ptc.cordis.yml`);AGENTS 不变量 13 同步。
- 引擎与下限不变:`engines.dsh` 维持 `>=0.1.7-rc`(增量仍探针式,旧宿主逐字节保持 0.1.7 行集)。Windows 双端真机验证待做。

## v0.18.0 — 2026-10-13

**类型**:feat(设置卡可折叠分区;用户要求全家族插件跟进 dsh-gitbash-shell v0.38.4 的已验收形态)。

- **设置卡两个折叠区**(默认全收起,点标题行展开):「预设能力」(workflow 工具 + run_code 后端)与「插件联动」(与 dsh-gitbash-shell 去重开关,仅对方在场时渲染)。每个 hint 跟随自己的行。
- **自绘实现**(零外部组件):官方 ui-primitives 的 DisclosureRow 在插件的受限 require 下不可达(gitbash v0.38.0–0.38.3 的真机教训——静默退化成平铺),故按 gitbash v0.38.4 已验收形态自绘(button 头行 + 条件体 + 旋转箭头)。
- **词典**:`sec.preset` / `sec.peer` × 21 门新增,逐门对齐;顺手修正文件头过时注释(仍写"ONE boolean knob",实际三开关 + 折叠)。
- **功能零变化**:字段名、写入通道、默认值原样(纯布局重组)。
- **冒烟**:52 项全绿(键集断言随新键自然通过)。

## v0.17.3 — 2026-10-12

**类型**:feat(dsh-gitbash-shell v0.35.1 联动;名录后缀下线)。

- **`ptcCordisPreset` 能力加法字段 `inlinePatched` 转发**:`publishPresetCoverage` 从对端 `gitBash` 能力读取 `inlinePatched`(dsh-gitbash-shell v0.35.1+ 的加法字段,win32 恒 true——行内补位使**官方四个模式全部自带 Git Bash**)并转发进能力对象。加法演进,旧对端忽略该字段,行为不变;同 §10 的形状同步纪律(与本仓库 v0.17.2 ↔ 对方 v0.35.1 互为镜像的一对)。
- **名录后缀下线**:`presetMetaFor(gitBashActive, inlinePatched)` 新增第二参——对端报 `inlinePatched: true` 时返回**普通名称**(`PTC 创造模式`,不带 `· Git Bash` 后缀):官方模式已全带 Git Bash,后缀不再有区分意义,反而与已下线的变体命名风格混淆(用户真机反馈)。旗标优先于 `gitBashActive`;旧对端(无该字段)保持 v0.14.0 的 Git Bash 措辞;`assets/preset.gitbash.yml` 资产**保持不动**,仍是 Git Bash 名字的单一事实来源。
- **探测函数拆分**:`detectGitBashCapability`(完整能力对象)为唯一实现,`detectGitBash`(布尔)保留为既有调用方的薄包装——形状不变。
- **冒烟**:52 项全绿;coverage 测试补第二次 publish 调用(inlinePatched 转发场景),capability 断言逐场景补 `inlinePatched` 键。

## v0.17.2 — 2026-10-11

**类型**:fix(dsh 0.2.1-alpha.2 官方组合对齐;含 dsh-gitbash-shell [#16](https://github.com/KannaKuron/dsh-gitbash-shell/issues/16) 同款致命问题)。

- **persona suffix 致命引用(与 gitbash-shell #16 同款)**:`composition.js` 的 persona 行带 `suffix: 'Your working directory is {{cwd}}.'`——上游 **79bd3d8da7**(2026-09-13)删除了 agent-loop 的 `cwd` 提示词变量注册,system-prompt 对未注册变量引用**在任何模型请求之前直接抛错**,整轮失败(0.2.1-alpha.1+ 宿主)。官方预设同步在 0.2.1-alpha.2 删除该子句(**2eb058d887**)。**从组合删除该子句**——工作目录由宿主 working-directory 运行时上下文提供。冒烟新增回归锁:persona 行不得再带 suffix。
- **组合对齐(0.2.1-alpha.2 官方漂移)**:
  - 官方删除的三个占位行(`tool-subagent-codex` / `tool-subagent-claude-code` / `tool-ralph`,上游 **8ed0b530ed**,codex/claude-code provider 移交「按需安装」官方组合包)从组合删除——三行在各代宿主都是 `disabled: true` 占位,删除零损失;回归锁:三行不得回流。
  - `tool-subagent` / `tool-subagent-fork` 的 `backgroundMode: 'continuable'` 改 **hostExtras 双态**(0.2.1-alpha.2 官方删除该字段;≤0.2.0 官方带)。既有 `probeHostExtras` 信号直接复用,零新增探测。
  - plan-mode section **首句双态**(共享正文抽 `PLAN_SECTION_TAIL` + `planSectionFor`):0.2.1-alpha.2 官方把首句改回「until the user approves your plan through exit_plan_mode」(alpha.1 为「until exit_plan_mode succeeds」),跟随同一条 hostExtras 信号。
- **fixture 重生成**:`tests/fixtures/official-preset-rows.0.2.1.json` 按不变量 2/13 重跑 `tools/gen-official-preset-fixture.mjs`(本机 Windows 姿势:`DSH_CHECKOUT=/e/project/deepseek-harness DESKTOP_BUILD=<checkout>/packages/preset/agent-preset`),现为 **0.2.1-alpha.2** 捕获(22+22 行)。0.1.7 fixture 保持忠实不动;两轮对比引入 `stripForComparison`(persona suffix 与三个 retired 行是有意偏差,双面剥除后逐行锁死)。
- 测试:smoke **52/52 全绿**(含 apply() 真 boot 路径与翻转顺序断言)。

## v0.17.1 — 2026-10-05

**类型**:chore(清理 `dsh.client.inject` 里的死引用 `@deepseek-ai/dsh-client-runtime`)

- **背景**:该包只在 dsh 0.1.0-rc.7 ~ 0.1.1-rc.2 期间存在(当时挂在 `packages/bundle/web-app` 的依赖里),自 **0.1.2-alpha.1 起被官方移除**(Web Client runtime unbundling;npm 上停在 `0.0.1-rc.1`);本插件源码对它已无任何引用,只剩 `dsh.client.inject` 这一条元数据残留。
- **原先的保留理由已失效**:此前复核曾有意保留该条,理由是「避免改变旧宿主排序」——0.1.0-rc.7~0.1.1-rc.2 上它确实是客户端启动图里的真实 row。自 v0.16.0 起本插件宿主下限为 `>=0.1.7-rc`,**该理由保护的那批宿主已不在服务范围内**,死引用因此可安全清除。
- **安全性**:加载器对 `inject` 里无对应 row 的名字本就静默跳过(官方 `packages/client/modules/src/client/system.ts`),而在服务范围(`>=0.1.7-rc`)内该包从未存在 ⇒ 删除前后行为一致,纯元数据清理。
- **验证**:`npm test` 全绿(52 项);`dsh.client.inject` 的冒烟守卫由「长度 ≥ 4」收紧为**精确列表**,既补上删项后的下限,也防止死名再次回流。


## v0.17.0 — 2026-10-04

**类型**:feat(跟随 dsh 0.2.1:宿主可用时组合自动纳入官方时间上下文与提醒工具)+ fix(Windows 开发机测试全绿)

- **背景**:dsh 0.2.1 给每个全工具官方 preset(standard/ptc/cordis)新增两行——`time-context`(@deepseek-ai/dsh-time-context,请求时钟上下文)与 `tool-schedule`(@deepseek-ai/dsh-tool-schedule,提醒工具 schedule_create/delete/list/update),并给 subagent / subagent_fork 的 config 加 `toolFilter.deny` 四个 schedule_* 工具(子代理不可用提醒,官方 0.2.1 release notes「提醒工具按模式提供」)。minimal 不加。
- **同步方式(探测式,不抬宿主下限)**:preset 行的包缺失会拒绝**整棵挂载**(不变量 2),所以新行不能无条件加——`src/index.js` 新增 `probeHostExtras(ctx)`:从 **`ctx.baseUrl`**(行挂载的同一解析基准,`prepareProfileEntries`)逐包 `require.resolve` 探测,两个都可用才加行 + 加 toolFilter;探测一次每 boot(profile 包集运行中不变),volatile-update 重注册复用结果;**任何解析异常都降级为不可用,绝不 reject boot**。dsh ≤ 0.2.0 宿主行为逐字节不变(0.1.7 捕获镜像),0.2.1+ 宿主与官方 patch 全对齐(0.2.1 捕获镜像)——`engines.dsh` 保持 `>=0.1.7-rc`。
- **组合与测试**:`pluginsFor` 增加 `hostExtras` 参数(`{ timeContext, toolSchedule }`,缺省全 false);toolFilter 跟随 toolSchedule(deny 不存在的工具是噪音)。镜像测试两态化:fixtures 保留 **0.1.7 捕获** + 新增 **0.2.1 捕获**(`tests/fixtures/official-preset-rows.0.2.1.json`,`tools/gen-official-preset-fixture.mjs` 生成),`{} ↔ 0.1.7`、`{both} ↔ 0.2.1` 双向逐行锁死;新增 hostExtras 专项与 probeHostExtras 单测(含抛异常降级)。smoke 50 → 52 项。
- **fix(Windows 开发机 `npm test` 首次全绿,52/52)**:① 本机仓库没装 devDependency `@deepseek-ai/schemastery` → `mod.Config` undefined(host half 测试红;`npm install` 即愈,非代码问题);② `pythonCandidates` 的 dsh-runtimes 候选路径用 `path.join` 拼接,Windows 上产生反斜杠,与契约的 POSIX 路径断言相悖——该候选**语义上只属于非 win32 平台**,改为显式正斜杠拼接(`replaceAll('\\','/')`,真 POSIX 主机行为不变),Python 候选链两个测试转绿。
- **本机生成 0.2.1 fixture 的姿势(Windows / Git Bash)**:`DSH_CHECKOUT=/e/project/deepseek-harness DESKTOP_BUILD=/e/project/deepseek-harness/packages/preset/agent-preset node tools/gen-official-preset-fixture.mjs tests/fixtures/official-preset-rows.0.2.1.json`——`createRequire` 不要求基准文件存在,agent-preset 包的 node_modules 里 js-yaml 与 cordis-plugin-include 都真实可达,不必搭 mac 桌面构建。
- 相关:[dsh v0.2.1-alpha.1 release notes](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.2.1-alpha.1)。

## v0.16.0 — 2026-09-28

**类型**:chore(宿主下限提高到 >= 0.1.7-rc:删除 0.1.6 以前的全部兼容路径,插件瘦身过半)

- **删除物化路径**:dsh 0.1.7 移除目录预设机制后,声明式注册(`ctx.agentPresets.register` + `src/composition.js`)是唯一生效路径,物化分支在所有受支持宿主上都是死代码。整体删除:`materialize` / `materializeCore` / `pickComposition` / `syncDecision` / marker 哈希写入、era 探测(`detectBase` / `baseForRoster` / `eraSuffix`,0.1.1→0.1.2 `code`→`ptc` 改名)、persona text/split 双形态(0.1.3-alpha.2)、present 探测注入(0.1.5-alpha.2)、行形态对齐(`alignEngineRow` / `alignRalphRow`,0.1.6-alpha.1)、legacy settings 命名空间注册与 `SettingsScope.watch` 旧路径、旧 settings-list 设置卡座位。`src/index.js` 1498 → 774 行。
- **资产瘦身上**:删除 10 个物化专用组合资产(2 个 code-era + 8 个 ptc-era 孪生);保留 `assets/preset.yml` / `assets/preset.gitbash.yml`(声明式 PRESET_META 的名称单一事实来源,冒烟对照断言所指,契约不变)。
- **保留**:声明式注册与 volatile-update 重注册(workflow / pythonRuntime 双旋钮)、Git Bash 联动三件套(v0.14.0 契约)、实验性 Python 后端(bundle patch + 快照)、inspect-registry shim、启动时对旧物化残留目录的 marker 守卫清理(升级路径,只删 marker 判定 unmodified 的)。
- **宿主下限**:`engines.dsh` 与 peer `@deepseek-ai/dsh` → `>=0.1.7-rc`(0.1.7-rc.1 起兼容门禁生效且声明式注册存在;门禁 `semver.satisfies` 以 `includePrerelease: true` 求值,prerelease 参与 range 匹配)。smoke 86 项 → 50 项:物化 / era / persona / present / rows 断言随实现删除;声明式组合、Python 后端、Git Bash 联动、shim、词典与 client 纪律断言全保留。`dsh.plugin.json` 的 `engines.dsh` 同步对齐(v0.15.x 起一直误留 `>=0.0.1`;宿主不读该字段,纯声明一致性)。
- **fix(真机发现):workflow / Python 开关翻转在声明式宿主上从未生效**——翻转 handler 沿用 v0.15.x 的「先挂新、后摘旧」顺序,而宿主 registry 对重复 id 直接抛 `Duplicate agent preset: ptc-cordis`,于是**每次翻转都失败、旧组合静默保持**(0.1.7-rc.2 真机实证,2026-09-28;声明式 era 自 v0.13.0 引入起即带此 bug,与本次清理无关)。修法:先 `await previous()` 摘除在册组合、再挂新组合;新挂失败时回滚重注册旧组合,名录永不丢 preset、旋钮状态不脱节。冒烟新增翻转顺序断言(retire 先于 remount + 回滚分支)锁死。dsh-gitbash-shell 的 reconcile 本就是先退役后注册的正确顺序,不受影响。

## v0.15.3 — 2026-09-25

**类型**:fix(严重回归:v0.15.2 插件整条激活失败 —— `runtimeConfig` 作用域错误)

- **事故**:v0.15.2 在任何 profile 上 boot 即 `[ptc-cordis] declarative registration failed: runtimeConfig is not defined` ⇒ **插件整条不注册**——预设不进名录、capability 停在初值(无 `pythonIssue`)、快照从不生成、dsh-gitbash-shell 收不到正确 peer 信号。**与用户是否碰开关无关**(顶层无条件执行),装了 0.15.2 的 profile **一律受影响**,而 0.15.2 已是 npmjs `latest`。
- **根因(本次事故由我引入)**:`64f00b2`(v0.15.2)为「显式 `pythonBin` fail-loud + 旧宿主命名空间优先」新增了 `const runtimeConfig = {…}`,但**只声明在 legacy(旧宿主)分支内部**(`src/index.js:1432`),而 declarative 分支的两处调用(`:1281`、`:1311`)引用了同一个名字 ⇒ `ReferenceError`。属「全局字符串替换改了使用处、却没检查声明作用域」的改动事故,单测(不执行 `apply()`)无法覆盖。
- **修法**:declarative 两处改回直接传行 Config(`{ config, pythonRuntimeOn }`)——`probePythonRuntime` 内部已做 `valueOf(config?.pythonBin)` 解包(v0.15.2 的回归修复),不必再包一层;legacy 分支保留自己那份「命名空间优先」的 `runtimeConfig`。
- **防回归**:新增**声明顺序断言**(源码里 `const runtimeConfig` 必须早于每一处 `config: runtimeConfig` 使用)+ `valueOf` 解包断言。并记下一条教训:**`failed to import == 0` 不等于正确**——插件根本没注册时自然没有冲突;contract-rc2 的复验脚本已加固为「要求 capability 带 `pythonIssue` 且注册成功日志齐备」。
- **验证出处**:最小复现、日志原文与根因由 contract-rc2 在 `_rc2-contract/PYTHON-SWITCH-VERIFY.md` §15 提供(同一宿主、同一脚本:0.15.1 全绿 → 0.15.2 全崩,双向排除宿主因素)。**本仓库自测(隔离 DSH_HOME + Electron 宿主 + 探针,四场景,每场景都断言「插件注册成功日志在 + 无 `runtimeConfig is not defined` + failed=0」)**:① 显式 `pythonBin=/opt/homebrew/bin/python3` 冷启动 → `registered=1 failed=0`、`language=typescript`、快照 `pythonBin=/opt/homebrew/bin/python3 version=3.14.7 ready=true`;再次 boot → `language=python`(**显式值被采纳、下次启动生效**);② 显式 `/usr/bin/python3`(3.9.6)→ 快照 `ready=false`,reason = `no CPython >= 3.10 interpreter found (tried /usr/bin/python3: CPython 3.9.6 is older than the required 3.10)`(**fail-loud 且点名,未静默回退**),node 行保持;③ 空值 → 快照 `pythonBin=/opt/homebrew/bin/python3 version=3.14.7 ready=true`(候选链);④ 冷启动即 ON → `failed=0` **且 `registered=1`**(插件真的注册,不再是 0.15.2 那种「没注册所以没冲突」的假通过)。

## v0.15.2 — 2026-09-25

**类型**:fix(显式 `pythonBin` 不合格时 fail-loud,不再静默回退)

- **口径更正(contract-rc2 实测反证)**:v0.15.1 的修复说明里写的「`pythonBin` 被 schema 剥离」**依据不成立**——显式值其实**能**到达插件(实测 `/opt/homebrew/bin/python3` 被采纳为 3.14.7)。真实缺陷是:**显式给了不合格的值时被静默回退到候选链**(实测 `/usr/bin/python3`(3.9.6) 被悄悄换成运行时自带的 3.12.14),用户会以为自己的选择在跑。`pythonBin` 进 Config schema 仍然保留,但理由是**设置表单要能呈现该字段**,不是「不补就读不到」。
- **修法(本轮唯一行为改动)**:`discoverPython` 里显式值**短路**候选链——显式值合格则原样采用;不合格(不存在/不可执行/指向目录/非 CPython/<3.10)则**直接失败并点名该解释器**,不再尝试其它候选。空值才走候选链。host 半的 preflight 因此把「拒绝开启 + 原因」交给既有 fail-loud 路径(不写 `ready:true`、不换行、卡片红字)。
- **同类面排查(同一条规则)**:① 旧宿主(dsh <= 0.1.6)的 settings 命名空间是 `pythonBin` 的**第二个落点**(行 Config 在那里是惰性的),现在命名空间值会合并进 preflight 的 config,两侧行为一致;② 「指向目录/非 CPython」由 `probeInterpreter` 的 spawn 失败与 `sys.implementation.name !== 'cpython'` 检查分别覆盖,均有回归。
- **验证**:`npm test` **82/82**(+3 条 v0.15.2 回归:显式不合格短路且点名、显式合格原样采用、空值仍发现;以及 preflight 拒绝并给出 `CPython >= 3.10` 原因)。**本轮未做真机复跑**(改动只在解释器选择的分支上,选择结果由既有候选链与 probe 单测覆盖);已提请发布后由 contract-rc2 在 task-10 复验「显式不合格 → 拒绝开启 + 原因」。
- **后续项(本轮明确不做,仅记录,见 AGENTS.md 末节)**:生效态 (`pythonBackend`/`pythonIssue`) 目前只挂**宿主能力服务**,而 gitbash 的卡片走 settings 表单快照 ⇒ client 半读不到,其「已开启·后端不可用」降级分支没有数据源。contract-rc2 建议**方案 X**:把派生字段加进 Config schema(volatile 语义,不持久化用户输入),使表单快照对 client 可见,gitbash 纯加法读取。**未实施原因**:需要先验证 dsh 的 volatile **运行时写入**(host → 行 Config 运行时值、不落盘)是否可用,否则字段只有初值;Lead 已裁决本轮不做,避免再开一轮发布。

- **本版同时修复 v0.15.1 引入的 `pythonBin` 覆盖回归(contract-rc2 task-10 §14 定位)**:v0.15.1 把 `pythonBin` 收进 Config schema(`live()` ⇒ Volatile 包装)后,`src/index.js` 的 preflight 仍读原始包装对象 ⇒ 显式值被 `pythonCandidates` 的 `typeof === 'string'` 判为「未提供」→ **显式覆盖静默失效、回退候选链**(v0.15.0 生效、v0.15.1 起失效)。修法:preflight 改 `valueOf(config?.pythonBin)`;同批修 **runtime 解释器一致性**:`src/runtime.js` 改为 `frozenPythonBin() ?? configured`,即**以快照冻结值为准**(本次 boot 的组合门控同样按快照算),行 config 只在无快照时兜底,消除「preflight 一个解释器、runtime 另一个」的两套探测基准。冒烟 83/83(新增断言:Volatile 包装被解包、runtime 使用冻结值)。
- **发布事故处置记录(2026-09-25,如实归档)**:v0.15.2 首次 Action run **36124315941** 失败 —— `npm error You cannot publish over the previously published versions: 0.15.1`;根因是本轮版本 bump 脚本在补丁 abort 前未执行,`package.json`/`dsh.plugin.json` 仍是 `0.15.1`(代码修复已提交,仅版本号未落盘)。处置:修版本号 → `gh release delete v0.15.2 --cleanup-tag` → `git tag -f v0.15.2` 重打到修复提交 `ccfe33a` → 重建 release;重跑 Action **36124636972** = success,线上 tarball 已核对含上述两处修复。**tag 名不变、指向提交更新**。
- **真机验证出处**:四项真机读数(显式解释器被采纳且与 runtime 实际一致 / 显式不合格 fail-loud / 空值走候选链 / 冷启动即 ON 仍 0 failed)由 contract-rc2 用 `rerun.sh` 复跑提供(见 `_rc2-contract/PYTHON-SWITCH-VERIFY.md` 的 task-10 追加节)。本仓库单测覆盖了这些逻辑分支;**但本机脚本用 `--patch` 预置 `pythonRuntime: true` 让 host 半读到**这一步未走通(`--dump-config` 证明覆盖在 loader 层可见,却读不到 true;疑与 volatile 字段的取值通道有关),故本轮未自行产出真机读数,不在此宣称。

## v0.15.1 — 2026-09-25

**类型**:fix(独立复验在 v0.15.0 上抓到的 3 缺陷 + 生效态上报)

- **缺陷 1(中·冷启动代际)**:`disabled` 每次访问都重新求值(`vendor/loader/src/config/entry.ts:74`),而 host 半在 boot 过程中写快照 ⇒ 同一次 boot 里 `ptc-runtime` 行在写之前求值(OFF,注册 node provider)、`ptc-cordis-runtime` 在写之后求值(ON)⇒ 撞 `service "ptcRuntime" has been registered` ⇒ `ptc-cordis-runtime: failed to import`(触发条件:boot 开始时快照不存在但配置为开)。修法:快照记 `updatedAt`,`!!js` 里 `Date.parse(v.updatedAt ?? 0) >= Date.now() - process.uptime()*1000` 时一律视为「本次 boot 未生效」(ON/OFF 两侧同判据);并且**不再重写等价快照**(否则每次启动都把 `updatedAt` 推新、boot 中途翻转判据——正是它要防的那种不一致)。语义保持「改开关 → 下次启动生效」。
- **缺陷 2(中·ready 谎报可用)**:preflight 只查了插件树/loader 解析,没查 `!!js` 真正使用的 **profile 基准**(`createRequire(profileDir + '/')`);包被裁剪时仍写 `ready:true`,卡片会误报可用。修法:预检补同口径 resolve,失败写 `ready:false` + 原因,`!!js` 合取自然保持 node 行。
- **缺陷 3(低·`pythonBin` 被 schema 剥离)**:行 Config 与旧宿主 settings 命名空间都补 `pythonBin`(string,默认空 = 走候选链);显式路径优先,非法/不足 3.10 仍按既有 fail-loud 拒绝开启。
- **生效态上报(纯加法,不改已发布字段语义)**:能力服务 `ptcCordisPreset` 增报 `pythonBackend: 'python' | 'node'`(取值 = 与 `!!js` **相同**的合取结论)与只读 `pythonIssue: string`(原因,供对面卡片显示);既有 `pythonRuntime` **保持 v0.15.0 的语义 = 用户意图**(gitbash v0.26.0 已在消费它,不可用时它仍为 true,不因后端不可用而变);`syncRuntimeSnapshot().applied` 语义精确化为「**本 boot 生效**」(刚写入的快照 → `false` + reason `takes effect on the next start`)。两侧通道分工:能力服务 = 生效态(gitbash 用它决定变体重建/workflow 互斥),settings 表单 = 用户意图。
- **验证**:`npm test` **79/79**(新增 5 条回归:代际判据、等价快照不重写、`pythonBin` 双面 schema、profile 口径预检、生效态字段)。真机(**隔离 DSH_HOME + Electron 宿主 + 探针**)三场景:① 冷启动即 ON(删快照)→ `failed=0`、`language=typescript`(本 boot 不生效)、host 半写出快照;② 热启动(快照已在)→ `failed=0`、`language=python`;③ 包从 profile `node_modules` 移走 → `failed=0`、`ready:false`、node 行保持。能力探针:可用时 `capability.pythonRuntime=true pythonBackend=python`;包缺失时旧语义实测为 `pythonRuntime=false pythonBackend=node` —— 按 Lead 裁决(不改已发布字段语义)修正后,`pythonRuntime` **保持用户意图 true**、生效态由 `pythonBackend=node` + `pythonIssue` 表达,该 intent/effect 分离由单测锁定,真机复核留给 task-10。
- **已知边界(写清,供集成阶段对齐)**:**settings 表单里的 `pythonRuntime` 是用户意图**(dsh 设置面所有物,插件不单方面回写用户配置);「不可用时实际没生效」由能力服务的 `pythonBackend`(与 `pythonIssue`)、卡片红字原因表达,而 `pythonRuntime` 始终是用户意图 ⇒ **gitbash 侧的 workflow 互斥应以 `pythonBackend` 为准(v0.26.1),读不到则回退旧行为**(读不到则回退旧行为),否则会出现「卡片显示已开启、实际跑 node 却白丢 workflow」。

## v0.15.0 — 2026-09-25

**类型**:feat(rc.2 增量适配 + run_code 后端开关:官方 Node/TypeScript ⇄ 实验性 CPython)

- **rc.2 增量结论:官方预设零漂移**。`git diff dsh-v0.1.7-rc.1 dsh-v0.1.7-rc.2 -- packages/bundle/web-app/presets/` **为空**;`packages/preset/**` 唯一的语义变化是 `agent-preset-registry` 删除 `modeSelectionEnabled`(`src/index.ts` 的 Config 字段与 `policy()`、`src/preset.ts`、`src/types.ts` 的 roster 字段,`defaultId` 改为直接取 `selectedDefault ?? default`)——本仓库对 `modeSelectionEnabled` **零引用**,`register`/`definition`/`isolate` 语义未变,`src/composition.js` 无需改动,既有 62 项断言全绿。
- **新开关「run_code 后端」,默认关**。权威状态 = 本插件行 Config(行 id 与设置命名空间同串 `ptc-cordis`)的 `pythonRuntime`(boolean,默认 `false`);旧宿主 = settings 命名空间同名字段(双形状解析,照 v0.13.2 的 `workflowOf` 教训)。开启后 run_code 换成 dsh 实验性 CPython 后端 `@deepseek-ai/dsh-experimental-ptc-runtime-python`(作为本插件 `optionalDependencies` 的**精确** `0.1.7-rc.2`,用户不需要二次安装;`@next` 在本机镜像会解析到 rc.1 并被兼容闸拒)。
- **机制定案:只能走 bundle patch,不能走组合(含证据)**。preset 的行挂进**独立** EntryTree(`vendor/loader/src/config/tree.ts:13` 每棵树自己的 `store`),preset 内 provider 落 root realm 会被直接拒绝(`packages/preset/agent-preset-registry/src/mount.ts:267` "Preset services require isolate realms");而 run_code 的消费点是**宿主树** `tools` 行(`packages/core/tools/src/index.ts:956,1046` 的 `this.ctx.get('ptcRuntime')`)。实测 isolate realm 内提供 python 能与 root 的 node 共存、无注册冲突,但 **root 永远看不到 realm 私有槽位**,所以 isolate 路线对 run_code 无效。patch 的 `name` 是**匹配断言不是覆盖**(`vendor/include/src/index.ts:113-117` 不符即 warn+skip),因此只能 `disabled` + `insert`——正是官方 `snapshots/session/ptc-python-turn/cordis.yml:25-36` 的形态。
- **`!!js` 合取门控(「永不出现无 PTC 运行时」)**:`非 win32 ∧ 快照 ON ∧ 预检 ready ∧ 冻结解释器仍存在 ∧ 后端包仍可从 profile 解析`,任一项不成立即保持官方 Node 行。表达式用 YAML 锚点在四处共享(锚点 divergence 就是这条注释要防的 bug),由 `vendor/loader/src/config/entry.ts:89-92` 求值;`dshHomePath`、`process.getBuiltinModule`(dsh engines `^22.19 || >=24` 保证存在)、`ctx.get('profileContext').dir` 都在求值作用域内。
- **解释器发现(本机必然踩的坑)**:`/usr/bin/python3` 是 macOS 自带 **3.9.6**,而实验后端要求 **CPython ≥ 3.10**,桌面 GUI 的 PATH 只有它(无 homebrew、无 harness 运行时)。候选顺序:**显式 `pythonBin` → `DSH_PYTHON`/`DSH_PTC_PYTHON_BIN` → dsh 运行时自带解释器 → `/opt/homebrew/bin/python3`、`/usr/local/bin/python3` → 版本化名 `python3.14…3.10`/`python3` → `/usr/bin/python3`(仅用于诊断)**;每个候选真跑一次 `-I -c` 探测 CPython 与版本,胜者的**绝对路径冻结进快照**并作为 provider 的 `pythonBin` 传入(不依赖 provider 自己的 `'python3'` 默认值)。新模块 `src/python-probe.js` 承载发现与包解析,host 半与 runtime 行共用同一份答案。
- **fail-loud 与兜底**:host 半在**允许置 true 之前**预检(平台/包可解析/解释器 ≥3.10),不通过就不写快照 + 醒目日志 + 可执行指引(装 python3.10+ 或填解释器路径、重装被裁剪的插件);`src/runtime.js` 是 boot 期被 patch 启用的 provider 行,若运行环境已变(包被裁剪/解释器消失)它会**回退挂载官方 Node provider** 并 fail-loud,绝不留下无运行时的 profile。
- **workflow 互斥**:`workflow-ptc` 构造器硬要求 `ctx.ptcRuntime.language === 'typescript'`(`packages/workflow/workflow-ptc/src/index.ts:117`),官方 Python 组合同样把 `workflow-ptc`/`tool-workflow` 一起禁用。开启 python 时 patch 与组合**都**禁用这两行(否则 preset 场景会因 `mount.ts:257` 的 `audit.failed` 让**整棵 preset 挂载被拒**);用户 workflow 设置值保留、关掉 python 后恢复;`tool-plugin-manager` 仍随用户 workflow 设置,不跟 python。
- **与 dsh-gitbash-shell 联动**:能力服务 `ptcCordisPreset` 形状扩展为 `{ id, gitBashActive, pythonRuntime }`(同一**可变对象**:翻转后对方按同引用读到新值,不存在第二份状态);对方卡片经 `configForms.get('ptc-cordis')` 读写同一字段并 `subscribe`,两侧即时同步、只在一个设置里改就够,对方**不 insert 任何运行行**。
- **已知事实(写进文档,不藏)**:① 关态 profile patch 层多两行(一条 `disabled` 覆盖 + 一条 disabled 的 insert;patch 方言不支持条件 insert,`name` 又不能覆盖)——关态**运行链路与官方完全一致**(Node 行原样加载,我们那行不 import),组合文本仍逐字节一致;② 生效时机 = **重启/重载 dsh**(patch 在 boot 求值),卡片 `python.hint` 与 README 均写明;③ win32 三重门控(host 预检拒绝 + 表达式平台判断 + 卡片文案注明 POSIX-only)。
- **真机验证(隔离 DSH_HOME + 打包版 Electron 作 node 宿主,开/关两态)**:自带 node 是 hardened runtime + 特定 Team ID,与该 adhoc 签名原生 addon 的 `dlopen` 冲突(`dsh web` 报 `fatal: No usable native binding found for node-addon-require-builtin-darwin-arm64`,与插件无关);改用 `ELECTRON_RUN_AS_NODE=1 "/Applications/DeepSeek Harness.app/Contents/MacOS/DeepSeek Harness" /opt/homebrew/bin/dsh --profile <隔离> --port <n> --no-open` 后**真实 web 启动跑通**(打印 `http://127.0.0.1:<n>/?token=…`),并加一个 `inject: ['ptcRuntime']` 探针行读真实 provider:**关态**(无快照)= `ptcRuntime.language=typescript isolation=process ctor=NodePtcRuntime`(官方 Node provider 原样)+ `preset 'ptc-cordis' registered declaratively (workflow ON)`;**开态**(快照 `{pythonRuntime:true,ready:true,pythonBin:/opt/homebrew/bin/python3}`)= 宿主日志 `experimental Python PTC runtime active (@deepseek-ai/dsh-experimental-ptc-runtime-python via loader resolver, /opt/homebrew/bin/python3) — run_code presents Python` 且探针 `ptcRuntime.language=python isolation=process ctor=PythonPtcRuntime`——**provider 真被替换且在 root realm 对 `tools` 行可见**。run_code 的语言 / SDK 提示词 / 工具呈现正是由这一个 `language` 驱动(`packages/core/tools/src/index.ts:40,1046`),故 python 侧呈现随之切换。**装配面对照(免凭据,证明「切到 python」= 官方 python 快照的呈现)**:run_code 的 schema/提示词文本由 `RUN_CODE_FLAVORS[runtime.language]` 投影(`packages/core/tools/src/ptc.ts:92-94,155-160`),两态 flavor 的 `codeDescription` 分别是 `The program: the body of an async TypeScript function.` 与 `The program: the body of an async Python function.`;官方快照里 `snapshots/session/ptc-python-turn/tool-schemas.expected.json` 正是前者之外的那句 **async Python function**,`snapshots/session/ptc-turn/tool-schemas.expected.json` 是 **async TypeScript function**,python 快照 `system-prompt.expected.md:34` 的 SDK 说明(`run_code` takes two required arguments: `code` — the body of an async Python function …)与 `system-prompt.expected.md:514` 的 `async def bash(self, args: BashArgs)` 亦与之同源——即真机上 `language` 的切换把呈现切到与官方 python 快照**同一份** flavor 文本。**比对范围**:flavor/schema 描述与 SDK 段为逐字比对;整份 system prompt 未逐字节比对(它还包含本插件自身的组合差异,逐字节对照无意义)。**探针未覆盖**:`tools.schemas()` 在 root scope 取不到 `run_code`(该工具注册在 preset/agent scope),故 schema 断言以「language → flavor 表 → 官方快照同字符串」三段链完成,未在真机内直接 dump schema 文本。
- **附带证据(机制层)**:① 真实 dsh CLI `dsh --profile web --patch <本插件 cordis.patch.yml> --dump-config` 证明 patch **全部命中**(`ptc-runtime`/`workflow-ptc`/`tool-workflow` 三行被覆盖、锚点展开为完整表达式、insert 出 `ptc-cordis-runtime` 行)且**零 warn**;② 用与 loader 完全相同的求值器(`new Function('ctx','expr','with(ctx){return eval(expr)}')`)对合取逐项验证:无快照/开关关/`ready=false`/解释器被删/包不可解析/win32 等情形**都保持 Node 行**,满合取时才切 python,OFF 表达式是 ON 的严格取反;③ 冒烟 74/74。
- **冒烟 74/74**(新增 12 条:双形状解析/候选顺序契约/CPython 门禁/发现回退与尝试记录/快照往返与缺失即关/拒绝不可用后端/预检收集全部阻断点(含 win32)/组合 workflow 互斥/`pythonRuntime=false` 与旧调用逐字节相同/patch 合取与锚点/runtime 行纪律(无静态 peer import、有 Node 兜底)/依赖精确版本)。

## v0.14.0 — 2026-09-24

**类型**:feat(联动收尾:issue #1 — 名录显示名跟随 Git Bash + 发布协作能力 + 设置卡共享去重开关)

- **修复:声明式名录的显示名/描述不跟随 Git Bash 侧(回归)**。**根因**:v0.13.0 的声明式重写把显示元数据硬编码进 `src/composition.js` 的 `PRESET_META`,而物化路径仍在写、且一直写着 Git Bash 名字的 `assets/preset.gitbash.yml` 不再被声明式路径读取——于是**只有新宿主(dsh ≥ 0.1.7)丢后缀**,旧宿主(≤0.1.6,继续读资产)照旧显示 `PTC 创造模式 · Git Bash`,同一个版本在两个宿主上给出两个名字。修法:`PRESET_META.gitBash = { name, description }` + `presetMetaFor(gitBashActive)`,`registerPreset()` 只经它取显示字段。**取舍**:名称以 `assets/preset.gitbash.yml` 为**单一事实来源**(冒烟断言声明式 `name` == 该资产的 `name:`,两份文本从此不许漂移);描述保留声明式时代的措辞、只追加 `(Shell 使用 Git Bash)` 标记——资产那份是物化 era 的长句,与 v0.13.0 起声明式名录自己的副本措辞不同,这是**既有的、有意保留的差异**,强绑描述只会让旧宿主被迫换文案。
- **发布协作能力 `ptcCordisPreset` 给 dsh-gitbash-shell(对方 issue #7,同一件事的另一面)**:`ctx.provide('ptcCordisPreset', { id: 'ptc-cordis', gitBashActive })`(常量 `COVERAGE_CAPABILITY`),在 `apply()` 里**两个时代都发、且早于时代分流**(与行激活顺序无关);**先做有界(1s)的 `gitBash` 能力探测、再 provide**——对方靠「服务出现」这一事件反应,值发布后再变就漏,所以发出去的就是终值(fire-and-forget,disposer 经 `ctx.effect` 挂插件 fiber)。用途:对方据此判断「这个 preset 已经在 Git Bash 上覆盖了创造模式」,从而在用户打开去重开关时不再注册它自己的 `创造模式 · Git Bash`。**注意**:没有对方的宿主上这个服务也照发(`gitBashActive: false`),让「服务缺席」永远只意味着本插件没挂载。
- **设置卡新增共享去重开关(客户端)**:`src/client.js` 的 PTC 卡第二行「与 dsh-gitbash-shell 去重」**不存自己的值**,而是经 `ctx.configForms.get('gitbash-shell')` 绑定**对方那一行**(DSH 官方支持编辑另一个插件所拥有的命名空间),读写字段 `suppressPeerCordis` 并 `subscribe` 对方的变更——两侧是**同一份状态**,任一侧改动另一侧立即同步,不存在两份会互相打架的拷贝。对方的行不存在(未安装)、旧宿主没有 `configForms`、或镜像尚未就绪时这一行**不渲染**(卡片退回 v0.13.x 的单行行为)。新增 4 个词典键 `peer.label` / `peer.on` / `peer.off` / `peer.hint`,**21 门语言全部补齐**(zh/en 之外的 19 门逐门带 `/* locale: <tag> */` 标记,冒烟逐语言比对键集——缺键只会静默回退英文,卡片就成了半翻译状态)。
- **边界(README 同步写明,避免把能力当成无条件生效)**:去重开关的**权威值**是 dsh-gitbash-shell 行 Config 上的 `suppressPeerCordis`(默认 `false`,即保持现状);真正去重需要对方 **≥0.25.0**(开关本体)与本插件 **≥0.14.0**(协作能力)同时满足;并且**只有新宿主(dsh ≥0.1.7)上两侧都能改**——旧宿主(≤0.1.6)没有 `configForms`,本插件卡里不会出现这一行,只能在对方自己的设置面改,且按对方的启动时语义生效。
- **验证证据(隔离真实实例端到端)**:本机 macOS 起**隔离的真实 dsh 0.1.7-rc.1 实例**(隔离 `DSH_HOME` + 新建 web profile + 两份插件 `link:` 安装 + 探针插件定时打印 roster 并中途写设置):默认名录含 `cordis-gitbash|创造模式 · Git Bash` 与 `ptc-cordis|PTC 创造模式 · Git Bash`(**名称后缀生效**);把开关写 `true` 后对方日志 `preset 'cordis-gitbash' retired …`、名录只剩 `ptc-cordis|PTC 创造模式 · Git Bash`;写回 `false` 后 `cordis-gitbash` 恢复注册。**唯一人为点**:探针副本把 `gitBash` 能力的 `active` 强制为 `true`(在 macOS 上模拟 Windows),其余全是真代码。
- **验证证据(卡片面)**:无头浏览器确认本插件设置卡渲染两行——`workflow 工具: 提供（默认） 不提供` 与 `与 dsh-gitbash-shell 去重: 去重 保留两个（默认）`(后者读的是对方那一行,写回去的也是对方那一行)。
- **验证证据(冒烟)**:`npm test` **62/62**(新增 2 条:声明式元数据跟随 Git Bash 且与 `assets/preset.gitbash.yml` 同名;协作能力的发布形状 + 两个时代都发)。
- **相关链接**:[KannaKuron/dsh-ptc-cordis-preset#1](https://github.com/KannaKuron/dsh-ptc-cordis-preset/issues/1) · [KannaKuron/dsh-gitbash-shell#7](https://github.com/KannaKuron/dsh-gitbash-shell/issues/7)。

## v0.13.2 — 2026-09-23

**类型**:fix(dsh 0.1.7-rc.1 适配:行 Config 的 workflow OFF 此前被静默忽略)+ 对齐复核

- **修复:`workflowOf` 只认设置命名空间的对象形状,不认行 Config 的布尔值**。dsh 0.1.7 起 workflow 开关的真身在**行 Config**(`Config = Schema.object({ workflow })`,值落在行 id `ptc-cordis` 下),声明式路径传进来的是 `valueOf(config.workflow)` 解包后的**裸布尔**;而 `workflowOf` 只写了 `value?.workflow === false` 这一种形状,于是 `workflowOf(false) → DEFAULT_WORKFLOW(true)`:用户在设置卡关掉 workflow 后,重启/重载得到的仍是 **ON** 组合(引擎行与 `tool-workflow` 都启用),只有旧宿主的设置命名空间路径才真的关得掉。现两种形状都认(布尔优先,仍只认显式 false),并补 5 条断言锁住(**依据**:真机 rc.1 + 行 Config 覆盖 `workflow: false`,`[ptc-cordis] preset 'ptc-cordis' registered declaratively (workflow ON …)` 与查看器里 `tool-workflow` 未 disabled;修复后同一命令打印 `workflow OFF — matches the official ptc preset`,查看器里 `workflow-ptc` / `tool-workflow` / `tool-plugin-manager` 三行均为 `disabled: true`)。
- **`_internal` 补出 `valueOf`**(测试面漏项):此前 `_internal.valueOf` 落到 `Object.prototype.valueOf`,测试无法锁定该解包函数。
- **声明 `@deepseek-ai/dsh` peer(取值 `>=0.1.0`,标 optional)**。rc.1 新增的兼容性门禁只读 `peerDependencies` 里 `@deepseek-ai/dsh` / `@deepseek-ai/dsh-*` 的 range(`packages/boot/app-boot/src/plugin-compatibility.ts:70-77`,prerelease 参与匹配),此前本插件一条都没有 ⇒ **永不被校验**;现按家族统一口径声明,让本插件真正落在门禁的可见范围内。取值规则:**下界 = `engines.dsh`(本构建服务的整条 0.1 线),不设上界**——本插件对宿主的依赖本来就是双 era 探测 + 降级(`agentPresets.register` 缺失走物化、`settings` 缺失不做设置面、`volatile` 缺失退回普通字段),加上界只会在下一次 dsh 升级时把整行 disabled,而那时还没有任何真实破坏被观察到;真出现破坏时在适配版里连代码一起收紧。**标 `optional: true` 是安装期硬要求**:门禁不读 meta,但包管理器(autoInstallPeers 默认开启)会去 registry 解析 range,而 `@deepseek-ai/dsh` 已发布的 26 个版本**全是 prerelease**、普通 range 按 semver 排除 prerelease ⇒ 不标 optional 会让安装整体失败(`ERR_PNPM_NO_MATCHING_VERSION`;冒烟新增断言锁死这两点)。旧宿主不受影响:0.1.0–0.1.6 没有该机制,且 profile 侧 `autoInstallPeers: false`。
- **host 半的 schemastery 改惰性导入(静默全失效加固)**:`@deepseek-ai/schemastery` 是 peer,普通 Node 从本包位置解析不到它,只靠宿主解析供上来。顶层静态 `import` 一旦解析失败,dsh Loader 把插件行的导入失败当**非致命跳过**(`vendor/loader/src/config/entry.ts` `_init()`:`logger.error` + `return`,永不建 fiber)⇒ host 半不存在 ⇒ **预设永远不会注册、client 半不进启动图,而宿主日志全绿**(与 dsh-better-workspace issue #9 同一失败类;已用"除静态 peer import 外完全相同"的夹具插件实证:静态版 `apply()` 从不执行,惰性版照常执行、只是 `mod=null`)。现改 `await import(...)` + try/catch,拿不到时 `Config` 导出 `undefined`(cordis 对 `!runtime.Config` 直接放行配置),预设注册与卡片不受影响。冒烟断言锁死"不得出现静态导入行"。
- **官方资产逐字节对齐复核(rc.1 重跑,结论:零漂移)**:以 rc.1 检出为基准重跑「官方 patch → loader 方言解析 → `!!js` 求值 → 与 `pluginsFor()` 逐单元格对比」,`packages/bundle/web-app/presets/*.yml` 自 `dsh-v0.1.7-alpha.1` 起 `git diff` **零改动**;Creation 侧 33 行(含组内嵌套)的 id / name / disabled / group / isolate / config 与官方 `cordis` 预设逐格一致(唯一增量是并集定义行 `tool-presentation`),ptc 镜像侧 30 行共有行逐格一致,`workflow-ptc` / `tool-workflow` / `tool-plugin-manager` 的 ON/OFF 分裂与官方两侧形状一致,**复核期间未发现需要改动的组合文本**(v0.13.1 的文本结论在 rc.1 上依然成立)。
- **对齐锁进测试(防回归)**:新增 `tests/fixtures/official-preset-rows.json`(官方 `cordis` / `ptc` 预设行的捕获:loader 方言解析 + `!!js` 按 profile 宿主求值后的结果)+ 3 条冒烟断言(cordis 侧逐格、ptc 侧共有行逐格、夹具自证),此后组合文本漂移在 `npm test` 里直接变红,不再依赖「人肉 diff」;夹具由新增的 `tools/gen-official-preset-fixture.mjs` 对着任意 dsh 检出重建(`DSH_CHECKOUT` / `DESKTOP_BUILD` 可覆盖路径),同样输入可复现已验字节一致——该脚本仅维护者使用,不进发布产物(`files` 未含 `tools/`)。夹具同时记录 `evaluatedFor.platform` 与 `conditionalDisabled`(哪些行的 `disabled` 来自读 `process.platform` 的 `!!js`):在**非捕获平台**上跑测试时,这些行的 `disabled` 单元格从两侧一并退出比较(已用"把夹具标记成 win32 捕获"的模拟实测:60/60 仍绿),不会出现"在 Windows 上跑冒烟必红"的假故障。
- **rc.1 兼容性预检实测(结论:本插件不被 disabled)**:用 rc.1 自己的 `prepareProfileEntries`(app-boot)跑本插件的 21 行组合 —— 输出 21 行、**新增 0 个 disabled**(唯一 disabled 是平台自带的 `tool-pwsh`,与官方预设同形);不兼容行的行为是**单行 disabled 后继续挂载**(用 `peerDependencies: {"@deepseek-ai/dsh":"999.0.0"}` 的假包实测:`pinned` 行被 disabled + stderr 报告,`loose` 行不动),而宿主没有 `profileContext` 时该函数原样返回行(即 rc.1 之前 preset mount 会撞 import 失败 → 整棵挂载失败)。⇒ rc.1 对「组合里引用了不可解析/不兼容的包」比之前**更宽容**:单行 disabled,而不是整 mount 失败;本插件不需要为此改动。
- **`readDocument`(rc.1 新增只读组合查看器)实测**:rc.1 的 `@Remote('read') readDocument(id)` 用 `dump(plugins, { schema: entryListSchema })` 渲染;本插件的行是**已求值的普通 JS 数据**(平台条件在注册时就算完了,不含 `!!js`、不含函数/循环引用),真机打开查看器:144 行 / 6019 字符、无异常、控制台 0 error、文本里**无 `!!js` 标签**,`dump → load` 往返无损。
- **cordis 扩展面 rc.1 复核(tool-cordis / ui-cordis / cordis-client-runner / cordis-host-runner)**:`cordisInspect.register` 形状与语义**未变**(`packages/extensions/cordis-host-runner/src/inspect-registry.ts`:仍是 `Map<string, {manifest, query}>`、仍按 id 抛 `Host Cordis inspect provider "X" is already registered`、仍返回身份守卫 disposer);**rc.1 未原生容忍重复注册**,shim 保持现状(`cordis-host-runner/src` 在 alpha.1→rc.1 之间零 diff,`tool-cordis/src/api-catalog.ts` 的改动只是 API 目录文档字符串:新增 `readDocument`、新增 `pluginRegistryProbe` 等)。真机双模式共存方向复验通过(见下)。
- **`@deepseek-ai/dsh` peer:从"不加"改为"加"**(本轮先论证不加、后按家族统一口径与用户决策改为声明 `>=0.1.0` + optional,见上)。原先"不加"的理由是:①rc.1 的强制检查只读这类 peer,本插件一条都没有 ⇒ 永远满足,加与不加都不改变启用状态;②本插件对宿主本来就是双 era 探测 + 降级,声明 range 只带来"未来上界把整行 disabled"的新失败模式(`dsh-any-background@0.3.0` 被 rc.1 拦下即范例);③官方包的 peer 用 `workspace:*`,外部无法等价表达。**改为声明**的决定性理由:插件不该在兼容系统里"隐形"——不声明时,将来真出现"必须某版本以下才安全"的破坏,用户得不到任何保护,而声明一个只有下界的 range 在当下零代价(恒满足)、并且把本插件纳入门禁的可见范围。已记录的**未决风险**:host 半在 apply 时动态 `import('@deepseek-ai/dsh-settings')`,若宿主将来停发该包,声明式路径会整体回退(有 try/catch 与日志,不会崩)。
- 真机(隔离 `DSH_HOME` + 端口 3115,插件以 `npm pack` 产物安装):启动无插件加载错误;`--dump-config` 里 `- id: ptc-cordis / name: dsh-ptc-cordis-preset` 命中且未被 disabled;`agentPresets.list()`(设置页名录)显示「PTC 创造模式 / 自定义 / ptc-cordis」;**双模式共存**:先用宿主行预注册全部 inspect provider(等价于「先挂内置创造模式」)再挂 ptc-cordis,启动日志只剩探针行自己的 "already registered",本插件行照常注册、新会话在 ptc-cordis 下正常初始化(轨迹里出现 `cordis-plugin-development` 技能,证明 `customSkillDirs` 生效),**0 条来自 preset 挂载的冲突**。
- 未覆盖:模型工具面(`run_code` / `cordis_*` 的实际工具调用)未验证——隔离实例没有 API 凭据,`llm-deepseek` 在本轮运行前即报 `MISSING_CREDENTIAL`(会话与预设挂载本身已由「chip 显示 PTC 创造模式 + 技能目录生效 + 无 agent-preset 错误」三项证据覆盖)。

## v0.13.1 — 2026-09-22

**类型**:fix(声明式组合文本与官方逐字节对齐)

- **plan-mode 段落措辞修正**:原转写漏字(官方为「including an answer confirming **something** you asked」),且缺官方块标量的尾换行;现由官方 0.1.7 `standard/ptc/cordis` 三份预设解析值程序化回填,逐字节一致。
- **skill-filesystem 行的 config 键按官方形态省略**:skills 目录不可解析时不再写 `customSkillDirs: []`(官方该行无 config;空数组等于宣称一个什么都没解析到的根列表)。
- 复核手段沉淀:「官方 patch → 结构化解析 → 与 `pluginsFor()` 输出逐单元格对比」的校验脚本,persona/section/工具行 config 全覆盖(此前只比 id/name/disabled 三行序列,是本次漏字的根因)。
- smoke 56 项全绿(更新 skill-filesystem 断言到官方形态)。

## v0.13.0 — 2026-09-22

**类型**:feat(适配 dsh v0.1.7-alpha.1 声明式预设,保持旧版本完全兼容)

- **声明式注册路径(dsh >= 0.1.7)**:dsh 0.1.7 删除了目录预设机制(没有代码再读 `~/.dsh/.agent-presets/`)。探测到 `agentPresets.register()` 的宿主上,本插件改为直接注册定义(`src/composition.js` 的已提交行数据 = 官方 0.1.7 cordis 预设 + PTC 增量):
  - 新增 `src/composition.js`:`pluginsFor({ workflowOn, gitBashActive, skillsDir })`;persona 采用官方 0.1.7 极简版(创造模式指引已上移进渐进式 skills);skills 直接指向 `@deepseek-ai/dsh-agent-preset` 包旁的 skills 目录(现场解析,不再拷贝);工具行与官方行序对齐(workflow-ptc / present / plugin-manager / subagent-control 均在)。
  - workflow 开关翻转经 `loader/volatile-update` **重注册**(unregister→register),新会话即刻生效。
  - 启动时清理旧宿主时代物化的目录树(**仅 marker 判定 unmodified 的**;用户改过的/外来的一律不碰只提示)。
- **设置面双时代**(dsh-agent-lang v0.6.0 同款):host 半静态导出 `Config`(workflow 字段,volatile 探测);client 半可选注入 settingsScope(旧)/configForms(新),设置卡双座位策略不变。
- **行 id 更名**:`ptc-cordis-preset` → `ptc-cordis`(与设置命名空间同串:0.1.7 的 Config 表单键与旧 settings.yaml 一次性导入都按行 id 落位)。
- **插件管理页展示资产**:icon.svg + locale/{en,zh}.json(旧宿主忽略)。
- 仓库新增 devDependencies(schemastery),冒烟测试前需 `npm install`;56 项全绿(新增组合数据/Config/双时代获取/包元数据/行 id 断言)。
- 已知边界:升级顺序上先升 dsh 后未升插件的窗口期内,预设会从模式选择器消失(目录不再被读取);升级本插件后恢复(声明式注册不依赖目录)。

## v0.12.2 — 2026-09-19

**类型**:fix(bundle 页卡片壳)

- 修复:v0.19.0/v0.5.3/v0.12.1/v0.6.1 把磨砂与卡片样式挂在旧座位的折叠卡类上,而插件面板的 bundle 页(page 形态)此前渲染的是**无壳裸 div**——磨砂/边框/背景在面板里根本没出现。page 形态现在渲染完整卡片壳(边框 + 背景 token + any-background 磨砂链 + 标题/描述头部 + 默认光标),与 dsh-better-workspace 的 bundle 页同构。
## v0.12.1 — 2026-09-19

**类型**:feat(设置页 bundle 形态 + 磨砂)

- 设置卡新增 page 形态分支(plugins.bundle.config 座位的 view="page" 平铺渲染,无折叠壳)——与 dsh-better-workspace / dsh-gitbash-shell v0.19.0 同款;旧座位折叠卡保持。
- 卡片表面加 dsh-any-background 磨砂适配链(backdrop-filter: var(--dsh-any-blur-card-panels, blur(12px) saturate(1.15)),-webkit- 同步)。
- 词典零新增(page 形态复用现有键),冒烟 52/52。
## v0.12.0 — 2026-09-17

**类型**:feat(dsh 0.1.6-alpha.2 适配;与 v0.11.0 的 21 语言体系变基合并)

- **tool-plugin-manager 行注入**:官方 ptc/standard/cordis 在 0.1.6-alpha.2 新增该行(创造模式持久化插件管理;官方 ptc 为 disabled)。包该版才存在、import 失败拒绝整棵挂载,故按 present 同款模式:**宿主探测通过才注入**、纯字符串手术(锚定 present 行后,无锚则尾部)、幂等、绝不写死进资产。**两个 workflow 侧镜像各自官方底稿**:workflow-ON 物化为启用(创造侧能力),workflow-OFF 精确镜像官方 ptc 的 disabled 形态。仅 .ptc. 文件,code-era 冻结。marker 新增 pluginManager 维度,宿主升级翻转自动重物化。
- **4 份 .ps 资产 persona 同步 alpha.2 官方 cordis**:新增 plugin_manager 用法 / 创造模式视觉请求指引 / cordis-plugin-development 技能 / MCP 接入 / 安装审批五段;「the roster reports...」句换为「Load editing-cordis-compositions for file discovery」。text-era 非 ps 文件不动(旧宿主自洽)。
- **设置卡双座位**:旧 settings.plugin.item(key=命名空间)+ 新 plugins.bundle.config(key=包名 dsh-ptc-cordis-preset);两个 slots.inject 各等各的槽声明,任何宿主版本恰好一个生效;**两个座位都经 LocaleLive 包装**(v0.11.0 的 21 语言对新座位同样生效),inject 工厂提升为共享 injected(返回 scope + 活 t)。
- **npm description 双语化**(「中文 · English」,与 agent-lang/gitbash 同批)。
- **智能体团队兼容性核实(无代码)**:团队为 host 组合层 profile patch(工具 insert + 按行 id 禁用 preset 的 subagent 系),物化 preset 行 id 与官方镜像一致,禁用补丁精确命中;真机验证:PTC 创造模式 · Git Bash 的 Team Lead 会话团队工具全量在位、subagent 工具被正确禁用。
- 冒烟测试 48 → 52 项:注入两形态/锚定/幂等/尾部兜底、资产不写死包名、ps/text 孪生分野、syncDecision pluginManager 翻转、客户端双座位。

## v0.11.0 — 2026-09-15

**类型**:feat

- **设置卡支持 21 种界面语言**:zh/en 之外新增 19 门第三语言词典——ar de fr hi id it ja ko nl pl pt ru sv th tr vi,以及 zh-HK / zh-MO / zh-TW;一门一条躺在 `src/client.js` 的 `LOCALES` 表里,条目前面是一行 `/* locale: <tag> */` 标记(守护测试据此切片,不解析文件)。
- **词典经 `ctx.locale.register` 交给 DSH 的 locale 服务**:一条注册带上全部 21 本(`{ zh, en, ...LOCALES }`),宿主侧读者看到的就是卡片读的那一份;界面语言跟随 DSH 的 `ctx.locale`,解析顺序「精确 tag → 主语言子标签 → 英文」,`zh-Hant-*` 归港式繁体,英文始终键完整(未覆盖的语言回退英文,绝不露出键名)。
- **切换语言即时生效**:`t` 不再是注册时定死的词典,而是 `translatorOf(ctx)` 每次查表按当前 locale 实时解析(按 tag 缓存,一次切换只多一次字符串比较);卡片外层新增 `LocaleLive` 订阅 `ctx.locale.subscribe`,切换语言当场重绘,不必刷新页面。
- **新增守护测试「每本词典的键集与中文完全相等」**:缺键只会在查表时静默回退英文,卡片于是半翻译而不报错——这正是这条测试要挡住的(冒烟 47 → 48 项)。
- **译文为机器辅助翻译,欢迎在 issue / PR 里修正**——每门语言只占 `LOCALES` 表里的一处,互不影响:补一门 / 改一门都不碰其他语言。
- 文档修复:`README.md` / `README_EN.md` 各新增「界面语言」/「Languages」一节(词典清单、解析顺序与回退语义、纠错渠道),并把源码构建一节里过时的「11 项冒烟测试」更正为实际的 48 项;两份 README 补上文件末尾缺失的换行。AGENTS.md 不变量 11 同步记录 21 门词典的纪律(一门一条带标记、加语言只动 `LOCALES` 表)。

## v0.10.0 — 2026-09-15

**类型**:feat + fix

- **适配 dsh 0.1.6-alpha.1:物化时按宿主拼法对齐工作流引擎行(致命项修复)**。新版把内置预设的引擎行从 `workflow-worker-thread` 改名为 `workflow-ptc`,并**删除**了旧包。组合里一行 import 失败会拒绝**整棵 preset 挂载**(agent-presets `mount.ts`),所以本插件的 ptc-era 资产在 0.1.6 上会直接不可用。修复不是再加一套 era 资产,而是**从宿主内置 `ptc` preset 现场抄**:`rowFormsOf` 读出引擎行的 id / 包名 / `disabled`,`alignEngineRow` 在物化时把资产里的那一行改写成宿主的形态。纯字符串手术(绝不 YAML parse→dump,`!!js` 照旧安全)、幂等、**探测失败即 no-op**(旧宿主保持逐字节原样)。
- **workflow ON/OFF 两种孪生分别对齐**:ON 版 `engineEnabled: true`(引擎必须真跑起来,否则 `tool-workflow` 无引擎可用);OFF 版照抄宿主,镜像官方 `ptc` 的 disabled 引擎。
- **同步 `tool-ralph` 的新默认**:0.1.6 起内置预设都给它加了 `disabled: true`(工具描述把 ralph 限制为「人类显式要求」)。不让物化出的 preset 替部署偷偷打开一个已被关掉的工具。
- **marker 新增 `rows` 维度**:宿主形态翻转时 `syncDecision` 自动重物化(与 `base` / `persona` / `present` / `workflow` 同一套模式),升级顺序无关。
- **AGENTS.md 新增第 12 条「适配新版 dsh 的核对纪律」**:每次跟随升级必须对内置 `ptc` 做结构化行序列(`- id:` / `name:` / `disabled:`)与提示词的完整 diff,而不是只看本站资产的自身 diff。
- 冒烟测试 43 → 47 项:行形态读取/对齐/幂等/反向降级、workflow 双侧物化端到端与 marker 记录、`syncDecision` 翻转、资产不得写死新包名。

## v0.9.2 — 2026-09-10

**类型**:fix

- present 行探测不再单靠包解析——shipped 组合文本(roster 探针)为权威,CLI 安装与 linked 树均正确;包解析降为 OR 兜底。
- 加 npm version 脚本同步 dsh.plugin.json 与 package.json。

## v0.9.1 — 2026-09-10

**类型**:feat

- 同步 dsh 0.1.5-alpha.2:官方 present 行(不可变文件交付卡片)在物化时按宿主能力探测注入,**绝不写进 8 份 ptc-era 资产**(组合里一行 import 失败会拒绝整棵 preset 挂载);锚定 tool-presentation 块纯字符串拼接(不解析 YAML,`!!js` 安全)、幂等;marker 记 `present`,宿主升级自动重物化补行。smoke 增至 41 项。

## v0.9.0 — 2026-09-08

**类型**:feat

- persona 拆分第四维(dsh 0.1.3-alpha.2):dsh-persona 单一 `text` 键拆成 `prefix:`+`suffix:`(无兼容别名);`detectPersonaEra` 读 roster 内置条目(绝不探测自家物化 preset),marker 记 `persona`,pickComposition 升维「era × gitbash × workflow × persona」,4 个 ptc-era 资产各加 `.ps` 孪生;升级顺序无关。

## v0.8.1 — 2026-09-05

**类型**:chore

- package.json 声明 `engines.dsh`(插件市场「宿主要求」显示面)。

## v0.8.0 — 2026-09-02

**类型**:feat

- workflow 开关(设置卡,默认 ON):恢复 dsh 0.1.2-alpha.4+ 上被官方禁用的创造侧 workflow 能力(官方仅 `ptc` 禁用、`cordis` 保留,本插件以创造能力为主体默认提供)。host 半 settings 命名空间 `ptc-cordis` + `SettingsScope.watch` 实时重物化(仅 unmodified);client 半(手写 ModuleLoader bundle)设置卡注册。
- (含 v0.7.1 alpha.4 同步收尾:ptc-era 资产 workflow 行 OFF 对齐官方。)

## v0.7.1 — 2026-09-02

**类型**:feat

- ptc-era 组合同步 dsh 0.1.2-alpha.4:官方给内置 `ptc` 的 `tool-workflow` 行加 `disabled: true`(#3425);两份 ptc-era 资产同步,smoke 增加 era 断言。

## v0.7.0 — 2026-08-29

**类型**:feat

- 双 era 组合文本与 marker.base:dsh 0.1.2 把内置 `code` 改名 `ptc`(无别名);`detectBase` 每启动探测 roster 选文件,marker 记 `base`,探测翻转自动刷新;preset id `ptc-cordis` 永不改名。
- **真机验证(2026-08-29,dsh 0.1.2-alpha.1)**:marker `base:"ptc"`、`standingKeyFor('ptc-cordis')` 挂载 OK、当时会话即运行于该物化 preset;此前本机为 ≤ 0.1.1(code era 双向验证的另一半)。

## v0.6.3 — 2026-08-24

**类型**:fix

- inspect shim 改 `ctx.inject(['cordisInspect'])` 服务就绪安装:apply 期一次性 `ctx.get` 采样时宿主 runner 行尚未激活、服务未 provide,shim 静默未安装——之后只要挂过内置 `cordis`,ptc-cordis 持续撞 "already registered" 直到重启。修复后与行激活顺序无关;已用完整 host 复验「cordis 先挂 + 选 ptc-cordis 成功」方向。

## v0.6.2 — 2026-08-23

**类型**:docs

- EN README 协作节;manifest 描述与版本同步。

## v0.6.1 — 2026-08-23

**类型**:ci

- node 24 + setup-node@v6(OIDC 要求 npm ≥ 11.5.1)。

## v0.6.0 — 2026-08-23

**类型**:feat

- 元数据跟随 gitBash 宿主能力:dsh-gitbash-shell 活动时显示名追加「· Git Bash」后缀。

## v0.5.1 — 2026-08-23

**类型**:fix

- 发布文件补齐 assets/*.yml(0.5.0 漏发 git bash 变体资产)。

## v0.5.0 — 2026-08-23

**类型**:feat

- 采纳 gitBash 宿主能力:dsh-gitbash-shell 活动时物化 Git Bash 变体(era × gitbash 选文件)。

## v0.4.0 — 2026-08-20

**类型**:feat

- 宿主 inspect 注册表兼容 shim:双 cordis 模式(内置 cordis + ptc-cordis)共用唯一宿主 runner,浏览器桥全通(审批卡、Client Provider、动态工具可见)。此前 0.2.x/0.3.x 演进:realm 私有 runner 挂载过但桥被掐断(0.2.0)→ 回退裸挂 + 互斥声明(0.3.0)→ 本版定位碰撞点仅 `cordisInspect.register` 一处,包裹之(防御式、幂等、dispose 还原、上游原生容忍后自动 no-op)。

## v0.3.0 — 2026-08-20

**类型**:fix

- tool-cordis 回归裸挂:realm 私有 runner 掐断浏览器桥(client-runner 只解析宿主面实例,审批队列/ack 在 runner 实例内部);期间以文档声明双 cordis 互斥。

## v0.2.2 — 2026-08-20

**类型**:chore

- 合并 quiet-startup(0.2.1 线)与 dsh 0.1.0-rc.8 组合注释同步。

## v0.2.1 — 2026-08-19

**类型**:feat

- quiet startup:版本与 skills 源未变时跳过重物化。

## v0.2.0 — 2026-08-19

**类型**:feat

- cordis 工具集隔离尝试(preset 私有 runner)——后因浏览器桥问题在 0.3.0 回退。

## v0.1.0 — 2026-08-19

**类型**:feat

- 首版:PTC 模式创造 preset(ptc-cordis)——内置 code(PTC)与 cordis(创造)增量合成,启动物化到用户 preset 根,哈希标记管理。
