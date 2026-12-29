# dsh-ptc-cordis-preset

[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)

简体中文 | [English](README_EN.md)

> [!IMPORTANT]
> **已停止维护，不再发布新版本。** 从 DSH **0.4.1-alpha.1** 起，官方移除了内置创造模式（`cordis`），把它独有的只读运行时检视（`cordis_inspect` / `tool-cordis`）直接并入「智能体模式」（`ptc` preset）；而 `run_code` 编排（`tool-registry-ptc`）、`dsh-doc` 技能、`plugin_manager` / `plugin_market` 与新增的 `tool-cua` 本来就属于智能体模式。本插件原本填补的「PTC × 创造模式」这一格因此已被官方覆盖；插件自身还停在 0.4.0-alpha.2 的行集上，缺 `tool-cua` 等 0.4.1 新增行，继续安装只会得到一份过时的官方预设副本。它与 `dsh-gitbash-shell` 的 Git Bash 联动这处差异，也已由对方的行内补位覆盖官方全部预设。**请直接使用官方「智能体模式」；仍在旧版 DSH（< 0.4.1）上需要该组合的用户可继续使用已发布的 v0.34.0。**

> PTC 模式基础上的创造模式 —— 给 [DeepSeek Harness (DSH)](https://www.npmjs.com/package/@deepseek-ai/dsh) 补上第四种组合:**Code Mode 工具编排 × 创造能力**。

DSH 内置标准(`standard`)、PTC(`ptc`,标准之上用 Code Mode SDK 把工具呈现为一个程序)、极简(`minimal`)、创造(`cordis`,标准之上叠加只读运行时检视与 preset 创作指导)四个 preset;官方另有聊天模式(`chat`)。

内置创造模式建立在**标准模式**之上。本插件提供缺失的那一格:**PTC 创造模式**(`ptc-cordis`)—— PTC 模式的全部能力原样保留,叠加创造模式的全部增量:

- **🧬 运行时检视** — `cordis_inspect`:只读查看宿主/客户端 provider、方法与输入 schema;创作与安装插件走插件管理器
- **📐 双平面创作指导** — 主机组合 vs Agent preset 的取舍规则,由随行创作技能按需加载
- **📚 composition 创作技能随行** — `editing-cordis-compositions` / `cordis-plugin-development` 跟着 preset 走
- **⏰🔔 官方增量行随行** — `progress-updates`(0.4.0 代)、`time-context`、`tool-schedule`、`tool-plugin-market` 与 office 行(0.2.2 代 `tool-office` / 0.3.0 及 0.4.0 代 `tool-document`)按宿主能力自动纳入,位置与官方 patch 逐行对齐;manager/market 跟随 `profileContext` 服务
- **🚫 workflow 工具恒不提供** — 与官方 PTC 模式一致;0.4.0 代组合不再含 workflow 行,0.2.2 / 0.3.0 代保留 `workflow-ptc` / `tool-workflow` 两行但永久禁用,使对应对齐 diff 保持逐行可比;子代理控制与派发行按 0.4.0 代官方组合提到根级。`run_code` 内仍可编排子代理与并行调用

## 安装

```bash
dsh plugin --profile web add dsh-ptc-cordis-preset
# 源码与 Release: https://github.com/KannaKuron/dsh-ptc-cordis-preset
```

要求 **dsh >= 0.2.2-rc.1**,同时支持 **dsh 0.2.2 代(0.2.2-rc.5)**、**dsh 0.3.0 代(0.3.0-rc.1)** 与 **dsh 0.4.0-alpha.2**;Node >= 24.9。本插件是纯 JS、零构建,安装不触发 pnpm 构建脚本,无需 `allowBuilds` 放行。装完重启 DSH,新建会话时在模式选择器里选 **「PTC 创造模式」**。

## 工作原理

preset 是**声明式**的:插件通过 `ctx.agentPresets.register()` 直接把定义注册进名录,不物化任何目录。本插件启动时先探测宿主代(`progress-updates` 包命中为 `next` 代;`tool-registry-ptc` / `tool-document` 包命中为 `modern` 代;否则为 `legacy` 代),再注册 `ptc-cordis`(组合数据在 `src/composition.js`,`legacy` / `modern` / `next` 三套行名与默认值)。插件只注册一次,没有自带行 Config 或设置开关:

- **组合镜像**:行集与官方 `packages/bundle/web-app/presets/{cordis,ptc}.patch.yml` 逐行对齐,由 `tests/fixtures/official-preset-rows.0.2.2-rc.5.json`(legacy 代)、`official-preset-rows.0.3.0-rc.1.json`(modern 代)与 `official-preset-rows.0.4.0-alpha.2.json`(next 代)三份夹具在冒烟测试里双向锁死——官方加行/改默认值,测试立刻变红
- **技能随部署走**:创作技能不存快照,组合行的 `customSkillDirs` 指向**本机已安装的** `@deepseek-ai/dsh-agent-preset` 旁的 `skills/` 目录,DSH 升级即自动跟随
- **可选行探测**:`progress-updates`(仅 `next` 代)、`time-context` / `tool-schedule` / `tool-plugin-market` 与 office 行(0.2.2 代 `tool-office` / 0.3.0 及 0.4.0 代 `tool-document`)仅在宿主模块基可解析到对应包时加入(`probeHostExtras`,与挂载同一解析基准,office 包按宿主代选);`office` 探针兼作 legacy 行方言探针——只有它能解析时才给 `legacy` 代 `tool-subagent-control` 写 `interrupt: false`;任何解析异常降级为「不可用」,绝不拒绝整棵 preset 挂载
- **旧物化残留清理**:启动时按 `.plugin-managed.json` 标记守卫清理 `~/.dsh/.agent-presets/ptc-cordis/`——未改动的自动删除,你改过的只提示不碰

### 更新与卸载

- **更新**:市场页「更新」按钮或重跑安装命令 → 重启 DSH → 名录条目即为新版本
- **卸载**:市场页卸载 → 名录条目随之消失,没有目录残留
- 想基于它改出自己的模式?在模式选择器里复制成新 preset 再改副本

## 使用

1. 新建会话 → 模式选择器选 **PTC 创造模式**
2. 正常用 Code Mode(`run_code` 组合多步操作);`cordis_inspect` 就在 SDK 里,和别的工具一样调用
3. 让它创作 preset / 试验动态插件时,它会自动加载随行的两个创作技能

> ⚠️ 信任边界:插件管理器安装的插件代码运行在宿主进程,`run_code` 也能执行任意程序;只安装可信来源的插件,并把 PTC 创造模式的会话当作 shell 访问对待。

> ✅ **与内置创造模式同进程共存**:宿主面 runner 的 inspect 注册表遇重复 provider id 即抛错。本插件的兼容 shim 先走原路径,仅在撞「已注册」时替换条目(同包 manifest 等价,身份守卫 disposer 保持拆卸一致);通过 `ctx.inject(['cordisInspect'])` 在服务就绪时安装,与行激活顺序无关。上游若原生容忍重复注册,shim 自动成为 no-op。

### 界面语言

设置卡跟随 DSH 的语言设置(`ctx.locale`)实时切换,内置 **21 本**词典:简繁中文(含 `zh-HK` / `zh-MO` / `zh-TW`)、英语、日语、韩语、德语、法语、意大利语、葡萄牙语、俄语、荷兰语、波兰语、瑞典语、土耳其语、印尼语、越南语、泰语、印地语、阿拉伯语。

词典一门一条躺在 `src/client.js` 的 `LOCALES` 表里(条目前面是一行 `/* locale: <tag> */` 标记)。解析顺序是「精确 tag → 主语言子标签 → 英文」,查表按当前 locale 实时解析(按 tag 缓存),卡片同时订阅 `ctx.locale.subscribe`,切换语言当场重绘。

> 冒烟测试强制每本词典的键集与中文**完全相等**——缺键只会静默回退英文,卡片就成了半翻译状态。

## 从源码构建与测试

```bash
git clone https://github.com/KannaKuron/dsh-ptc-cordis-preset.git
cd dsh-ptc-cordis-preset
npm test   # node --test 冒烟测试(无网络、无构建;数量以 npm test 输出为准)
```

本插件无构建步骤:`src/index.js`、`src/composition.js`、`src/client.js` 等即发布产物。

`tests/fixtures/official-preset-rows.0.2.2-rc.5.json`、`official-preset-rows.0.3.0-rc.1.json` 与 `official-preset-rows.0.4.0-alpha.2.json` 分别是官方 dsh 0.2.2-rc.5(legacy 代)、0.3.0-rc.1(modern 代)与 0.4.0-alpha.2(next 代)预设行的**捕获**(解析 loader 方言、按 profile 宿主求值 `!!js` 后的结果),分别把本插件的 legacy / modern / next 组合双向锁在官方文本上。换 dsh 版本后重建:对各代各用一条 dsh 检出跑 `node tools/gen-official-preset-fixture.mjs`(`DSH_CHECKOUT` 指向检出,`DESKTOP_BUILD` 指向已安装的 dsh 树——生成器从那里取 `yaml` 解析器;输出名按捕获的 runtime 自动派生)。

## 与 dsh-gitbash-shell 联动

与 [dsh-gitbash-shell](https://github.com/KannaKuron/dsh-gitbash-shell) 同装时,两个插件在三个面上配合:

### 组合与名录显示名跟随 Git Bash

本插件检测对方的 `gitBash` 宿主能力服务(启动时 1 秒内有界探测),按对方形态选择组合:

- **`inlinePatched: true`(当前 dsh-gitbash-shell 的行内补位形态)**:使用官方 win32 形态——Windows 上 `tool-bash` 关闭、`tool-pwsh` 打开,让对方的行内补位按「有 pwsh 无 bash」触发并提供私有 Git Bash 工具;名录名保持 `PTC 创造模式`(所有官方预设已由对方接管,`· Git Bash` 后缀不再区分)。
- **Git Bash 活动但无 `inlinePatched`(旧版对方)**:使用 Git Bash 形态——`tool-bash` 启用、`tool-pwsh` 默认禁用;若对方报告用户手动打开了 `pwshTool`(`peerPwshTool`),则保留 `tool-pwsh`。名录名显示 **`PTC 创造模式 · Git Bash`**,描述追加 `(Shell 使用 Git Bash)`,名称以 `assets/preset.gitbash.yml` 的 `name:` 为**单一事实来源**,冒烟测试锁住两边同名。
- **未安装对方或非 Windows**:使用默认形态。

### 发布 `ptcCordisPreset` 协作能力

启动时本插件向运行时发布:

```js
{ id: 'ptc-cordis', gitBashActive: true /* 非 Git Bash 侧为 false */, inlinePatched: false /* 转发对方是否使用行内补位 */ }
```

对方据此判断「这个 preset 已在 Git Bash 上覆盖了创造模式」,从而在用户打开去重开关时不再注册它自己的 `创造模式 · Git Bash`;`inlinePatched` 原样转发对方的行内补位形态。发布前先完成有界探测,发布出去的值就是终值。没有安装对方的宿主上这个服务同样发布(`gitBashActive: false`)。

### 设置卡上的共享去重开关

同装时模式选择器里会出现两条。本插件设置卡有一行 **「与 dsh-gitbash-shell 去重」**:

- **默认关**(「保留两个」),不改变任何现有行为;
- **只有一份状态**:通过 `ctx.configForms.get('gitbash-shell')` 绑定**对方那一行**的 `suppressPeerCordis` 字段,两边显示同一个开关;
- **对方的行不存在时这一行不渲染**;
- 去重真正生效需要 dsh-gitbash-shell **≥ 0.25.0** 与本插件 **≥ 0.14.0** 同时满足。

> 若 `ptc-cordis` 目录早前由本插件物化:启动时若 `.plugin-managed.json` 判定其未被修改,会直接删除(当前宿主只读注册的 preset,不读该目录);若判定为被用户修改过,只提示、不删除;外部创建的同名目录不碰。

## run_code 执行与状态保留

`run_code` 由宿主官方 Node/TypeScript PTC 运行时执行，始终使用严格模式的 `scoped-repl` 求值器；没有 `executionMode` / `programFormat` 之类的执行模式配置。

- **跨调用保留**：常规策略的 `run_code` 调用传入 `stateOwner`（Agent）——每个存活所有者常驻一个进程（默认 512 MiB V8 堆上限），后续同一会话的调用直接接着上一次的变量、函数与已导入模块继续执行。
- **临时进程**：一次性沙箱提权、以及共享活动 PTC 运行时下的常规策略嵌套调用省略 `stateOwner`，使用临时进程，不继承外层保留变量；会话升级沙箱时，内存状态随临时环境一并收走。
- **边界**：严格 REPL 语义下，重新声明同名 `let` / `const` / `class` 与顶层 `return` 会被拒绝；程序按语句块书写。
- **路径**：程序内的 Node fs/path 调用使用 Windows 原生路径（盘符或 UNC）或 cwd-relative 路径；插件不改写路径提示、不转换路径参数，也不要求 `/c/...` 强制方言。

## 致谢与许可

- 合成组合与技能内容派生自 [@deepseek-ai/dsh](https://github.com/deepseek-ai/deepseek-harness) 内置 preset(MIT),运行时从本机安装拷贝
- 本仓库代码:[MIT](./LICENSE)
