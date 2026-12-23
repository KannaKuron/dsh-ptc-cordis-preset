# AGENTS.md

面向后续在本仓库继续开发的 Agent / 贡献者。读完再动手。

## 环境与工具

- 本机已安装 GitHub CLI(`gh`)且已认证:建仓、推送、release 等 GitHub 操作**优先用 `gh`**,不要手动调 API。
- 分发**双通道**:GitHub(tag + Release,源码与发布说明)+ npm(公开包 `dsh-ptc-cordis-preset`,用户安装入口);安装命令 `dsh plugin --profile web add dsh-ptc-cordis-preset`;版本管理用 git tag + GitHub Release,Release 的 published 事件自动触发 npm publish —— **Trusted Publishing (OIDC)**。
- 发布后**触发 npmmirror 同步**(机器默认 registry 是 npmmirror,不同步则 dshmarket/pnpm 解析新版本号报 ERR_PNPM_NO_MATCHING_VERSION):
  `curl -X PUT https://registry.npmmirror.com/dsh-ptc-cordis-preset/sync`。
- 注意 pnpm 的 `minimumReleaseAge` 供应链冷却:**刚 publish 的版本要等几分钟**才能被任何
  `dsh plugin add`/profile 依赖解析接受(profile 级操作会重解析整个 lockfile,单个过新版本会拒掉整个操作)。

## 适配分支纪律

- 每轮适配 dsh 新版本,都从最新 `main` 开分支 `alpha适配`;本轮所有适配改动只提交到该分支,不直接推 `main`。
- 在该分支跑完 `npm test` 与隔离实例真机验证,确认没问题后再合并回 `main`、再发版本。
- 下一轮适配重新从 `main` 开同名 `alpha适配` 分支,不复用上一轮的分支;已合并的旧分支可删。
- 本纪律与各仓库的「变更记录纪律」并列:CHANGELOG 记录改了什么,分支记录这一轮改动的边界。

## 多代基线与兼容探测纪律

- 运行时只服务 `engines.dsh` 声明的下限版本(当前 `>=0.2.2-rc.1`),并且**同一份发布同时覆盖三套宿主行集**:0.2.2 代(以 `0.2.2-rc.5` 验证,含实验性 Python 后端)、0.3.0 代(以 `0.3.0-rc.1` 验证)与 0.4.0 代(以 `0.4.0-alpha.1` 验证,后两代不提供 Python 后端)。三套行集都是**显式维护的兼容面**,不是「旧 host 回退」。
- **代判定只认运行时探测,不认版本号解析**:`probeHostEra()` 用 `createRequire(ctx.baseUrl).resolve()` 探测官方 preset 行包——`@deepseek-ai/dsh-progress-updates` 命中即 `next`(0.4.0 代);否则 `@deepseek-ai/dsh-tool-registry-ptc` / `@deepseek-ai/dsh-tool-document` 命中即 `modern`(0.3.0 代);否则 `@deepseek-ai/dsh-tool-executor-ptc` / `@deepseek-ai/dsh-tool-office` 命中即 `legacy`(0.2.2 代);都解析不到时降级 `legacy`。**不要**改成读 package.json version 或 semver 比较。
- **三套行集都必须被夹具锁死**:`pluginsFor(..., { era })` 的 legacy / modern / next 输出分别只对 `official-preset-rows.0.2.2-rc.5.json`、`official-preset-rows.0.3.0-rc.1.json` 与 `official-preset-rows.0.4.0-alpha.1.json` 负责;改任一行三侧测试都跑。
- **每次 dsh 大版本或破坏性 rc 适配仍要重做一次全仓审计**:删除旧设置面(`settings.register` / `settingsScope` / `settings.get`)、旧版本能力探测、按旧宿主物化的资产、官方已删除的 API;但三套行集 / 三份夹具 / 宿主代探测 / Python 后端仅 legacy 的路径属于**必须保留**的兼容面。审计时逐条写明保留理由。
- 例外必须保留:用户数据迁移(旧 localStorage / 旧物化目录 / 旧 profile 字段)、跨插件主动兼容(如 dsh-ops / FastCtx / ptc / better-sidebar 联动)、可选官方能力缺失时的防御性 fallback。

## 变更记录纪律

- **所有版本发布、修复、事故复盘、复现/验证记录一律写进本仓库 `CHANGELOG.md`**,不再追加进本文件;
  本文件只保留仍然有效的规则、不变量与当前事实,历史叙事由 CHANGELOG 承载(需引用时写
  「见 CHANGELOG vX.Y.Z」)。
- **发版流程新增强制步骤**:更新 CHANGELOG(写好新版本条目)→ 随版本提交 → 再打 tag /
  发 Release;顺序不能反。
- CHANGELOG 条目格式:倒序排列;`## vX.Y.Z — YYYY-MM-DD` + 类型(feat / fix / docs / chore)+
  要点 bullet + 相关链接(issue / PR / discussion / Release)。
- **源码注释只写当前行为与契约**:版本演进、旧版对比、事故复盘写 CHANGELOG,不写进代码注释;
  注释里不出现「以前如何 / 新版本必须如何」。

## 项目一句话

`dsh-ptc-cordis-preset`:DSH 插件,以**声明式预设**(`ctx.agentPresets.register`)注册 **`ptc-cordis`(PTC 创造模式)**——组合 = 官方 `ptc` 行 + `cordis` 的 persona / tool-cordis / 渐进式 skills。一份发布同时支持 **dsh 0.2.2 代**(镜像 `0.2.2-rc.5`,含实验性 Python 后端开关)、**dsh 0.3.0 代**(镜像 `0.3.0-rc.1`)与 **dsh 0.4.0 代**(镜像 `0.4.0-alpha.1`,`tool-registry-ptc` / `tool-document` 行名加 `progress-updates`、根级 subagent 行,不提供 Python 后端、本插件强制 Node);workflow 工具恒不提供(与官方 PTC 模式一致)。

## 目录地图

| 路径 | 作用 |
|---|---|
| `src/index.js` | host 半(纯 JS 无构建):宿主代探测(`probeHostEra`,见不变量 0)、声明式注册(`runDeclarativeEra` → `registerPreset`)、volatile-update 翻转重注册(先摘旧再挂新 + 失败回滚;modern / next 代忽略 python 翻转)、旧物化残留目录的 marker 守卫清理(`cleanupLegacyTree`)、Git Bash 联动 capability(`ptcCordisPreset`)、python 后端探测/快照(`python-probe.js`/`syncRuntimeSnapshot`,仅 legacy 代)、inspect-registry 兼容 shim |
| `src/composition.js` | **声明式组合数据**:`pluginsFor({ gitBashActive, inlinePatched, skillsDir, hostExtras, opsPresent, peerPwshTool, era })` 返回注册用 plugins 行集,`era = 'legacy' \| 'modern' \| 'next'` 切换官方行名/默认值与 subagent 行布局(见不变量 13;恒定创造侧;legacy / modern 保留 workflow 两行但永久禁用,next 无 workflow 行;`hostExtras` 缺省即官方缺省,`{ progressUpdates, timeContext, toolSchedule, pluginMarket, profileContext, office }` 来自每 boot 一次的宿主探针;`opsPresent` 为真时在 PTC 执行行后追加 `dsh-ops/integration` 行,见不变量 14),`PRESET_META` / `presetMetaFor(gitBashActive)` 是名录元数据唯一出口 |
| `src/client.js` | 浏览器半(手写 ModuleLoader bundle):插件详情页设置卡(`plugins.bundle.config` 座位),pythonRuntime 开关 + Git Bash 去重开关(读对方行)(workflow 旋钮已退役);client 半读不到宿主代,非 legacy 代 python 开关仍显示为 no-op(宿主强制 Node),文案已说明后端仅 0.2.2 代提供、开关在 0.3.0 及更新宿主不生效,见「后续项」),21 门语言词典 |
| `locale/{en,zh}.json` + `icon.svg` | 插件管理页展示资产 |
| `assets/preset.yml` / `assets/preset.gitbash.yml` | 显示元数据(name/description)。`preset.gitbash.yml` 是 Git Bash 名字的**单一事实来源**(冒烟断言 `presetMetaFor(true).name` 与其 `name:` 一致) |
| `dsh.plugin.json` | 插件注册表清单(id `dsh-external/dsh-ptc-cordis-preset`;`engines.dsh` = `>=0.2.2-rc.1`,与 package.json engines/peer 对齐) |
| `cordis.patch.yml` | `dsh.bundle.patch` 层:①插件行 insert(id `ptc-cordis`);②实验性 Python 运行时块(默认关——四个共享 `!!js` 合取锚点,见文件内长注释) |
| `tests/fixtures/official-preset-rows.0.2.2-rc.5.json` | 官方 dsh 0.2.2-rc.5(legacy 代)行序列捕获,cordis 23 行 / ptc 24 行,`tools/gen-official-preset-fixture.mjs` 生成,smoke 用它双向锁 legacy 行集 |
| `tests/fixtures/official-preset-rows.0.3.0-rc.1.json` | 官方 dsh 0.3.0-rc.1(modern 代)行序列捕获,同生成器,smoke 用它双向锁 modern 行集 |
| `tests/fixtures/official-preset-rows.0.4.0-alpha.1.json` | 官方 dsh 0.4.0-alpha.1(next 代)行序列捕获,cordis 26 行 / ptc 27 行,同生成器,smoke 用它双向锁 next 行集 |
| `tests/smoke.mjs` | 冒烟测试(61 项;三代组合对齐 + 宿主代探测 + helper 级 + 三条 apply() 真 boot 路径测试) |

## 核心不变量(改代码前必读)

0. **声明式唯一路径 + 宿主代探测**:宿主下限 `>=0.2.2-rc.1`,一份发布同时覆盖 legacy(0.2.2 代)、modern(0.3.0 代)与 next(0.4.0 代)三套行集。代判定唯一入口是 `probeHostEra(ctx)`:按 `ctx.baseUrl` 解析官方 preset 行包(next 标记 `@deepseek-ai/dsh-progress-updates`,modern 标记 `@deepseek-ai/dsh-tool-registry-ptc`/`@deepseek-ai/dsh-tool-document`,legacy 标记 `@deepseek-ai/dsh-tool-executor-ptc`/`@deepseek-ai/dsh-tool-office`),按此优先级判定,解析不到降级 legacy;**不要**按宿主版本号分支,也不要恢复物化/era 目录等旧路径——`apply()` 仍直走声明式注册,只是把 era 传给组合。兼容门禁由 `engines.dsh` 单独决定(`packages/boot/app-boot/src/plugin-compatibility.ts:57-61`,存在 `engines.dsh` 时忽略 peer);peer `@deepseek-ai/dsh` 与 engines 同步、不设上界,且必须标 `peerDependenciesMeta.optional`,否则 autoInstallPeers 会对 prerelease range 报 `ERR_PNPM_NO_MATCHING_VERSION`。
1. **翻转必须先摘旧再挂新(冒烟顺序断言锁死)**:宿主 registry 对重复 id 直接抛
   `Duplicate agent preset`(agent-preset-registry 的 `definitions.has` 检查),所以 volatile-update
   翻转 handler 必须 `await previous()` 摘除在册组合**之后**才 `registerPreset` 挂新组合;新挂失败要
   **回滚重注册旧组合**(名录永不丢 preset、旋钮状态不脱节)。先挂后摘会在每次翻转时静默失败,
   顺序不可调换。
2. **组合对齐是「本站数据 × 宿主内置 preset」的 diff,行改名是致命项**:每次跟随 dsh 升级,取
   `packages/bundle/web-app/presets/{cordis,ptc}.patch.yml` 的行序列(`insert[0].config.plugins` 的
   `- id:` / `name:` / `disabled:` 与提示词),与 `src/composition.js` 逐行对齐;组合里一行 import
   失败会拒绝**整棵 preset 挂载**(`agent-preset-registry/src/mount.ts`)。对齐由
   `tests/fixtures/official-preset-rows.0.2.2-rc.5.json`(legacy)、
   `tests/fixtures/official-preset-rows.0.3.0-rc.1.json`(modern)与
   `tests/fixtures/official-preset-rows.0.4.0-alpha.1.json`(next)三份夹具 +
   `tools/gen-official-preset-fixture.mjs` 自动锁住;三代各跑各的,行集不混用。
   默认值变化(如某行新增 `disabled: true`、`tool-subagent-control` 的 `interrupt:false`)同样要跟。`package.json` 的 `optionalDependencies`(
   `@deepseek-ai/dsh-experimental-ptc-runtime-python`,`*`)同属跟随面:官方实验后端
   随每个 dsh prerelease 重发、peer 全家精确 pin 自己时代,任何固定 range 都会在下一次宿主升级必然
   peer 错位,破坏 market 兼容性;发版后主动 `PUT /sync` npmmirror
   消除镜像滞后窗口。
3. **skills 现场解析,不存快照**:`resolveSkillsDir()` 用 createRequire 解析
   `@deepseek-ai/dsh-agent-preset/package.json` 旁的 `skills` 目录,组合行直接指向它——跟随部署升级,
   仓库里永远没有 skills 副本。
4. **旧物化残留只删 marker 判定 unmodified 的**:`cleanupLegacyTree()`
   在声明式注册前跑,目标是 `$DSH_HOME/.agent-presets/ptc-cordis`;`.plugin-managed.json`
   (managedBy + 逐文件 sha256)是唯一判据——`unmodified` → 删 + 日志;`user-modified` → 只提示不碰;
   `foreign`(marker 不识别)→ 绝不碰。这是**单向清理**:声明式 era 本插件再也不写任何目录。
5. **无构建**:发布产物就是 `src/index.js` + `src/composition.js` + `src/client.js`。不要引入 TS/打包器;
   改动后 `npm test` 全绿即可。安装不触发任何 lifecycle 脚本(保持零 `allowBuilds` 摩擦)。
6. **`tool-cordis` 裸挂 + inspect-registry shim(动 shim 前必读)**:碰撞点仅 runner 的
   `cordisInspect.register` 一处(同进程第二个 cordis 模式挂载撞 `already registered`),`installRegisterShim`
   包裹它——原路径优先、仅撞重复 id 时替换条目(同包 manifest 等价,身份守卫 disposer),双 preset 共用
   唯一宿主 runner。维护规则:必须防御式(形状探测/try-catch,异常退回裸挂行为并打日志);必须幂等
   (SHIM_FLAG 防二次包裹);dispose 必须还原原方法;上游原生容忍后自动变 no-op,勿删。**安装时机**
   必须 `ctx.inject(['cordisInspect'], …)`(服务就绪那一刻安装,与行激活顺序无关;一次性 `ctx.get`
   会采到未就绪的服务,静默装了个空 shim)。验证须覆盖「cordis 先挂 + 选 ptc-cordis 成功」方向。
7. **探针 preset 纪律**:挂载校验用的临时 preset 对 UI 模式选择器立即可见,用户可能选到;探针必须在
   **同一轮**内删除,绝不跨轮存活;创建前先在对话里告知用户不要选择它。
8. **pythonRuntime 单旋钮,权威只有一份(仅 legacy 代有后端;workflow 旋钮已退役)**:`pythonRuntime` = 用户意图
   (不变),`pythonBackend` = 当前实际后端(派生,给 peer 读)。开关在本插件行 Config 上;
   **绝不在别处加镜像字段**。legacy 代翻转经 volatile-update 重注册(见不变量 1),并把意图写进
   `dshHomePath('ptc-cordis-runtime.json')` 快照供 boot 期 patch 的 `!!js` 读取(**生效时机 = 重启**);
   modern / next 代不提供该后端:`apply()` 强制 pythonRuntimeOn=false,volatile 翻转只打日志、不重注册、
   不写 ON 快照,capability 也报 `node`。卡片文案必须写明非 legacy 代开关不生效。workflow 工具恒不提供:legacy / modern 的
   `workflow-ptc` / `tool-workflow` 两行保留但永久禁用(与官方 ptc patch 同形,对齐 diff 保持逐行可比),next 组合不含这两行,**不要再
   为它加任何开关或配置**(旧 workflow 设置值被忽略,不迁移)。
9. **实验性 CPython 后端(机制只能在 bundle patch 层)**:preset 的行挂进独立 EntryTree,
   preset 内 provider 落 root realm 会被 `mount.ts` 拒;run_code 消费点在宿主 `tools` 行(root realm),
   只能被 patch 的 `disabled` + `insert` 换行(`name` 是匹配断言不能覆盖)。patch 的四个 `!!js` 合取锚点
   必须一致(见 `cordis.patch.yml` 长注释):非 win32 ∧ 快照 ON ∧ `ready` ∧ 冻结解释器存在 ∧ 后端包可解析,
   任一不成立即保持官方 Node 行——**永不出现无 PTC 运行时**。**现代宿主守卫**:该后端包在 0.3.0 及更新代的 profile 里仍会作为 optionalDependency 被装上,单靠它解析无法区分各代,所以四个锚点同时用同一 profile 目录探测 `@deepseek-ai/dsh-tool-registry-ptc` / `@deepseek-ai/dsh-tool-document`(代码里的 `modernHost`),命中则 ON 锚恒 `false`、OFF 锚恒 `true`——modern / next 代永远保留官方 Node 行,ON 快照也不会把 Node 行卸掉。`workflow-ptc` / `tool-workflow` 的两种 patch 目标在 legacy / modern 基线存在、在 next 基线不存在,缺失目标由 include 的 `applyPatches` 警告后跳过,不阻断启动。`src/python-probe.js` 是探测唯一出口:
   候选链逐个 `-I -c` 探测,胜者绝对路径写进快照作 provider 的 `pythonBin`;`/usr/bin/python3`(3.9.6)
   这类旧解释器要 fail-loud 且点名,不静默回退。`workflow-ptc`/`tool-workflow` 在 legacy / modern 组合里恒禁
   (与 Python 后端无关,任何后端下都禁),next 代不产出这两行。
10. **Git Bash 联动三件套(改任一处都要读)**:①**名录元数据必须跟随 `gitBashActive`,
    且名称与 `assets/preset.gitbash.yml` 同名**——`presetMetaFor(gitBashActive)` 是显示字段唯一出口;
    描述保留声明式措辞 + `(Shell 使用 Git Bash)` 标记,与资产那份的差异是**有意保留的既有差异,别去
    「对齐」**。②**`ptcCordisPreset` 是发给 dsh-gitbash-shell 的协作契约**(`{ id, gitBashActive }` 等),
    形状变更必须同步对方仓库;必须在 `apply()` 里**无条件、有界(1s)`gitBash` 探测之后**发出——
    对方按「服务出现」这一事件做去重决策,值发布后再变就漏。③**去重开关只有一份状态,在对方的行上**
    (字段 `suppressPeerCordis`)——本插件卡靠 `ctx.configForms.get('gitbash-shell')` 绑同一行;
    **绝不在本插件 Config 里加镜像字段**。
11. **client 半纪律**:手写 ModuleLoader bundle,require 白名单仅 react + ui-primitives;卡片挂
    `plugins.bundle.config` 座位(两段式注册,slots.inject 洞回调内 return slots.register,factory 必须
    return module.exports);`t` 按 `ctx.locale` 实时解析(按 tag 缓存),外层订阅 locale 变更当场重绘;
    词典 **21 门语言 key 逐门对齐**(一门一条带 `/* locale: <tag> */` 标记,smoke 逐门比对键集);
    package.json 必须同时有 `exports["./client"]`、`dsh.client.inject`、`files` 含 `src`——缺一 client 半
    静默不挂。
12. **未来破坏点跟踪**:官方宣布的会话持久词汇改名(SESSION_FORMAT_VERSION v0→v1 迁移)落地时复核
    组合是否需要新形态;dsh-better-sidebar 等外部命名空间演化不在本仓库可控范围内,升级后复核。
13. **官方增量行探测式接入,三套行集**(由 `pluginsFor(..., era)` 切换,见 `src/composition.js` 与三份夹具):三代共有 `time-context` / `tool-schedule` 增量行;subagent 不设 `toolFilter.deny`,组合不产出任何 toolFilter;`tool-plugin-manager` 后接 `tool-plugin-market` 行(cordis 侧 = `!!js !profileContext` 即 profile 宿主启用,ptc 侧 = 禁用;组合以 `pluginMarket` 探针接入,disabled 跟随创建侧开关,与 manager 行同一分侧)。
    - `legacy`: `tool-fs` 带 `config:{applyPatch:false}`;`tool-skill` 无 config;PTC 执行行 `tool-executor-ptc`(@deepseek-ai/dsh-tool-executor-ptc);`present` 后 office 行 `tool-office`(@deepseek-ai/dsh-tool-office);`tool-subagent-control` 仅 `office` 探针成立时写 `config:{interrupt:false}`;子代理三行在 `delegation` 组内(`cordis:group`, `isolate:{workflowEngine:true}`),组内另含永久禁用的 `workflow-ptc`(config `{provider:'spawn'}`)/`tool-workflow`。
    - `modern`: `tool-fs` 无 config;`tool-skill` 带 `excludedSkills:['official-plugins','personalized-pages']`;PTC 执行行 `tool-registry-ptc`(@deepseek-ai/dsh-tool-registry-ptc);office 行 `tool-document`(@deepseek-ai/dsh-tool-document);`tool-subagent-control` 恒写 `config:{interrupt:false}`;`delegation` 组与两条禁用 workflow 行同 legacy。
    - `next`: `tool-fs`、`tool-skill`、PTC 执行行与 office 行同 modern;`tool-subagent-control` 恒写 `config:{interrupt:false}`;无 `delegation` 组、无 `workflow-ptc`/`tool-workflow` 行;`tool-subagent`(provider spawn, toolName subagent)与 `tool-subagent-fork`(name `@deepseek-ai/dsh-tool-subagent`, provider fork, toolName subagent_fork)和 control 行一起提到根级,位于 `compaction` 组之后、`tool-ask-user` 之前;`progress-updates` 行仅在 `progressUpdates` 探针成立时紧跟 `persona`。
    `probeHostExtras(ctx, resolve, era)` 的 `office` 探针按代选包,`progressUpdates` 仅 next 代探测;其余探针(timeContext / toolSchedule / pluginMarket / profileContext)三代同形。这些行都由 **`ctx.baseUrl`**(行挂载的同一解析基准,`prepareProfileEntries`)逐包 `require.resolve` 探测,可用才加行;探测每 boot 一次,volatile 重注册复用;任何解析异常降级为「不可用」,绝不 reject boot。**不要**把这些行写成无条件——包缺失会拒绝整棵挂载(见不变量 2)。官方下一版若再加行,先重跑三代 fixture 生成器再决定是否新增探测位。
14. **dsh-ops 显式集成(单行 + 公共 integration)**:dsh-ops 只插一行 `dsh-ops`,没有 `dsh-ops-shell/file/mode-*`;未列在 `presets` 的自定义 preset 完全不受其影响。因此 `detectOpsPresence` 只认 id/name 精确为 `dsh-ops` 且未禁用的行;探测为真时 `pluginsFor` 必在 PTC 执行行(legacy `tool-executor-ptc` / modern 与 next `tool-registry-ptc`)后追加 `{id:'dsh-ops-integration', name:'dsh-ops/integration', config:{preset:'ptc-cordis',profile:'ptc'}}`,拿到 PTC 文件面(`inspect_local_file` 常驻 + `load_sdk` 发现其余),`shell:false`/`replaceOfficial:false` 保持 shell 唯一与官方工具不动。接入是包级依赖:dsh-ops 不可解析时绝不能无条件加行(整棵 preset 会挂载失败)。只支持单行 `dsh-ops` 的版本;`opsPresent` 对 pwsh 的让位语义保留。
    **当前行为**:dsh-ops 新增第五个内置模式 `ops-ptc`(OPS (PTC)),`global.forceDefaultOpsPtc` 默认 true,会把 `agent-preset-registry.selectedDefault` 写成 `ops-ptc`(禁用该行/关闭开关时还原)。这只改变新会话的默认选择,不改变本插件的显式 integration,也不影响 `ptc-cordis` 注册;`IntegrationProfile` 仍含 `'ptc'`,`profile:'ptc'` 契约不变。

## 验证清单(改动后)

1. `npm test` 全绿(61 项:legacy + modern + next 三套组合对齐、宿主代探测、helper 级、三条 apply() 真 boot 路径、翻转顺序断言)。
2. 真机(隔离 `DSH_HOME` + web profile + `@deepseek-ai/dsh-web-app` bundle),**三套宿主都要跑**:
   dsh 0.2.2-rc.5、dsh 0.3.0-rc.1 与 dsh 0.4.0-alpha.1,tarball 装进各自隔离 profile。启动日志分别含
   `registered declaratively (dsh 0.2.2-rc.5 host rows` / `(dsh 0.3.0-rc.1 host rows` / `(dsh 0.4.0-alpha.1 host rows`;三套都要
   模式选择器出现「PTC 创造模式」、插件页显示当前版本、0 pageerror。modern / next 代另确认组合里没有
   `tool-executor-ptc` / `tool-office` 行;next 代确认无 workflow 行且 Python 开关翻转只打日志、不出现 `Duplicate agent preset`。
3. 翻转验证(仅 legacy 代;modern / next 代无实际后端):设置卡「run_code 后端」切「Python」→ 宿主日志
   `setting flipped — preset re-registered, new sessions pick it up immediately`(**不得出现 `Duplicate agent preset`**)
   → 切回 Node 同样;再验「旧物化残留」:手造带 marker 的 unmodified 树 → 启动被删 + 日志;
   篡改文件成 user-modified → 保留 + 提示。**workflow 无旋钮可翻**:携带旧 `workflow` 配置键的安装应被
   忽略(不迁移、不报错、组合恒禁 workflow)。
4. 升级 dsh 后:按不变量 2 核对**三代**官方 patch.yml 行序列/提示词/disabled 默认值,用三条 dsh 检出
   分别重跑 fixture 生成器(0.2.2-rc.5 捕获:runtime 0.2.2-rc.5,cordis 23 行 / ptc 24 行;0.3.0-rc.1:
   runtime 0.3.0-rc.1,同行数;0.4.0-alpha.1:runtime 0.4.0-alpha.1,cordis 26 行 / ptc 27 行)。三份夹具都要提交,缺一即视为适配未完成。
5. Git Bash 联动改动:隔离实例 + 探针翻转(见 CHANGELOG 的完整方案);卡片面用无头浏览器
   确认 `run_code 后端`(legacy 代生效)与 `与 dsh-gitbash-shell 去重` 两行渲染。
6. dsh-ops 联动改动:隔离实例装单行 `dsh-ops`(另验 `ops-ptc` 默认模式与 `forceDefaultOpsPtc` 开关),确认启动组合含 `dsh-ops-integration` 行、PTC 会话可调用 ops 文件工具且没有 `ops_bash`;卸掉 dsh-ops 后该行消失、preset 仍可注册。

## 后续项(已记录,未实施)

- **生效态下发到客户端可读面(已记录,未实施)**:`ptcCordisPreset` 上的
  `pythonBackend: 'python' | 'node'`(生效态)与 `pythonIssue`(只读原因)只有**宿主**侧能读;而
  dsh-gitbash-shell 的卡片走 settings 表单(行 Config 快照),**client 半读不到宿主服务** ⇒ 对端的
  「已开启 · 后端不可用,当前仍为 Node」降级分支没有数据源。可选落地(contract-rc2 方案 X):把这两个
  派生字段加进本插件 Config schema(`volatile`,不持久化用户输入),让表单快照对 client 可见,对端纯加法
  读取、不改 `pythonRuntime` 的意图语义。**前置未验证项**:dsh 的 volatile 是否支持 host 侧**运行时写入**;
  若不可用,则需让 client 改读远程服务(结构性改动,风险更高)。另需考虑用户误写该字段时如何忽略。
- **显式 `pythonBin` 的 UI 呈现**:字段已在行 Config schema 里,但卡片目前只渲染 pythonRuntime /
  Git Bash 去重两行;`pythonBin` 的输入框与「探测到的解释器 + 版本」只读展示尚未做(用户仍可通过行 Config 手填)。
- **modern / next 代设置卡文案(风险)**:client 半拿不到宿主代,0.3.0 与 0.4.0 代仍渲染 `pythonRuntime` 开关,
  但翻转会被宿主忽略(强制 Node)。卡片文案已说明后端仅 0.2.2 代提供、开关在 0.3.0 及更新宿主不生效;后续可把 era / 后端不可用原因作为只读字段下发,或在 client 侧按
  `dsh.client.inject` 的宿主包做构建期区分。
