/**
 * dsh-ptc-cordis-preset — declarative composition rows.
 *
 * Presets are DECLARED: a definition registered through agentPresets.register().
 * This module is the committed, reviewable composition DATA for that
 * registration.
 *
 * It mirrors the official 'cordis' preset with this preset's union deltas.
 * The mirror follows the HOST GENERATION, selected by `era` (the host half
 * probes it: see probeHostEra in index.js):
 *
 *   - 'legacy' — dsh 0.2.2-rc.5 line: tool-executor-ptc, tool-office,
 *     tool-fs config { applyPatch: false }, tool-subagent-control only takes
 *     { interrupt: false } when the office row probes in, and tool-skill has
 *     no config; the delegation group carries the two permanently disabled
 *     workflow rows (tests/fixtures/official-preset-rows.0.2.2-rc.5.json);
 *   - 'modern' — dsh 0.3.0-rc.1 line: tool-registry-ptc, tool-document, no
 *     tool-fs config, tool-subagent-control always { interrupt: false }, and
 *     tool-skill config { excludedSkills: [...] }; the delegation group keeps
 *     the two permanently disabled workflow rows
 *     (tests/fixtures/official-preset-rows.0.3.0-rc.1.json);
 *   - 'next' — dsh 0.4.0 line (verified on 0.4.0-alpha.1): the same executor,
 *     document, tool-fs and tool-skill rows as 'modern'; a progress-updates
 *     row sits right after persona when its package resolves; the delegation
 *     group and the workflow rows are gone, so the subagent rows sit at the
 *     root after the compaction group and before tool-ask-user
 *     (tests/fixtures/official-preset-rows.0.4.0-alpha.1.json).
 *
 * This preset is PTC mode PLUS the Creation-mode additions:
 *
 *   - PTC mode: the explicit executor/registry row (per `era`);
 *   - on 'legacy' and 'modern' both workflow rows stay PERMANENTLY disabled,
 *     the official 'ptc' patch's exact shape; the 'next' official presets no
 *     longer carry them. run_code is this preset's only model-authored
 *     orchestration surface (the engine itself runs through the shared PTC
 *     runtime);
 *   - the persona is the official minimal one: the long Creation guidance
 *     lives in the progressive skills beside the @deepseek-ai/dsh-agent-preset
 *     package, which customSkillDirs points at.
 *
 * Optional host rows ride per-package probes (progress-updates, time-context,
 * tool-schedule, plugin-market), so a missing package never rejects the whole
 * mount. The manager/market rows follow the live profileContext service (Creation side
 * enabled, PTC side disabled), exactly like the official cordis/ptc presets.
 */

/** True when the row is disabled for this assembly (pure). */
function off(value) {
  return value === true ? { disabled: true } : {}
}

// Plan-mode section, byte-exact from the official patch.yml.
const PLAN_SECTION_TAIL = `Imperative language to implement changes means plan the implementation, not execute it. A user's conversational agreement — including an answer confirming something you asked — approves nothing and does not end plan mode; fold the confirmed decision into the plan and submit it through exit_plan_mode.

Explore first. Use non-mutating reads, searches, static analysis, and checks to ground the plan in the actual repository. Do not edit or write files, change configuration, run formatters or code generation that rewrites tracked files, commit, or otherwise carry out the plan. Prefer existing functions and patterns over new machinery.

The tool catalog stays the same across modes for request-cache stability. These plan-mode rules override any later tool description or guidance that suggests using mutation tools; those tools remain listed to keep the tool catalog unchanged. Do not use todo_write to track this planning phase: it tracks implementation after an approved plan, while the plan itself belongs in exit_plan_mode.

Resolve discoverable facts by inspection. Use ask_user_question only for user-owned choices or material ambiguity that inspection cannot answer. Do not ask the user where code lives or how current behavior works when you can find out.

Make the plan decision-complete: state the goal and success criteria; group implementation changes by subsystem; identify public API, schema, and data-flow changes; cover edge cases, failure modes, tests, acceptance criteria, and explicit assumptions. Keep it concise enough to review but detailed enough that another engineer can implement it without making design decisions.

When ready, call exit_plan_mode with the complete plan markdown, starting with a # title. Make exit_plan_mode the only and final tool call in that assistant response: it presents the plan for approval, and implementation begins only in a later step after approval. Do not paste the final plan as a plain reply or ask "should I proceed?" through prose or ask_user_question. If review rejects it, incorporate the feedback and present again. If the review channel is unavailable or aborted, stay in plan mode and ask the user to switch modes manually; do not proceed with implementation.
`

const PLAN_SECTION = `You are in plan mode. Stay in plan mode until the user approves your plan through exit_plan_mode or switches the session mode. ${PLAN_SECTION_TAIL}`

/**
 * The plugins rows for one registration.
 * @param {object} input
 * @param {boolean} input.gitBashActive - dsh-gitbash-shell stack active (bash
 *   rows swap; the capability shape is that plugin's contract).
 * @param {string|undefined} input.skillsDir - resolved progressive-skills
 *   directory (beside @deepseek-ai/dsh-agent-preset); empty contribution when
 *   unresolvable — the preset still mounts, without the authoring skills.
 * @param {object} [input.hostExtras] - the optional-row probes:
 *   `progressUpdates`, `timeContext`, `toolSchedule`, `pluginMarket`, `office`, and
 *   `profileContext`.
 *   A preset row whose package is absent rejects the WHOLE mount, so these
 *   ride a probe: each package flag is true only when
 *   `@deepseek-ai/dsh-progress-updates` / `@deepseek-ai/dsh-time-context` /
 *   `@deepseek-ai/dsh-tool-schedule` /
 *   `@deepseek-ai/dsh-plugin-market/tools` / the era's office package
 *   (`@deepseek-ai/dsh-tool-office` on 'legacy',
 *   `@deepseek-ai/dsh-tool-document` on 'modern' and 'next') resolve from the
 *   HOST's module base (`ctx.baseUrl` — the same base
 *   `prepareProfileEntries` mounts rows from). `profileContext` follows the
 *   live service: the manager/market rows
 *   are enabled on the Creation side and disabled on the PTC side, exactly
 *   like the official cordis/ptc presets. tool-fs carries
 *   `config: { applyPatch: false }` on the 'legacy' generation; on 'modern'
 *   and 'next' the row is bare, leaving the host's default apply_patch
 *   available.
 * @param {boolean} [input.inlinePatched] - the peer capability's
 *   `inlinePatched` flag: its inline route-B patch serves a private Git Bash tool to every agent whose face has a pwsh
 *   tool but no bash tool. Under such a peer the Git Bash shape (bash ON,
 *   pwsh OFF) is backwards: the official bash row executes through the root
 *   PowerShell executor, and removing the pwsh row removes the trigger the
 *   route keys on. When the flag is set, use the official win32 shape (bash
 *   off, pwsh on) so the peer's inline route fires. Peers that omit the field
 *   get the Git Bash shape.
 * @param {boolean} [input.opsPresent] - a dsh-ops stack (the single `dsh-ops`
 *   row) is mounted and enabled in this profile. An unlisted preset is left
 *   completely alone, so this preset gains no ops tooling until this
 *   composition mounts the public `dsh-ops/integration` entry itself. When
 *   present, one integration row is added for `ptc-cordis` (profile `ptc`:
 *   resident ops file tools plus discovery, no shell, official tools
 *   untouched). Without it nothing changes.
 * @param {'legacy'|'modern'|'next'} [input.era] - the probed host generation
 *   (0.2.2 line, 0.3.0 line or 0.4.0 line). Defaults to 'legacy' when the
 *   probe resolves no generation marker, so the 0.2.2 row mirror stays the
 *   fallback.
 * @param {boolean} [input.peerPwshTool] - the peer's
 *   `gitBash.pwshToolEnabled` flag: the masking layer's verdict that the user turned the official pwsh row ON by hand.
 *   This is the same "the row is worth keeping" signal as `opsPresent` and
 *   releases the disablement the same way. Peers that omit the field are
 *   treated as false.
 * @returns {object[]} the declarative plugins list.
 */
export function pluginsFor({ gitBashActive, inlinePatched = false, skillsDir, hostExtras = {}, opsPresent = false, peerPwshTool = false, era = 'legacy' }) {
  const win = typeof process !== 'undefined' && process.platform === 'win32'
  // Generation switches in this file: 'modern' and 'next' share the renamed
  // executor/document/skill rows and the bare tool-fs; 'next' additionally
  // moves the subagent rows to the root and drops the workflow rows. Each
  // generation is locked by its own fixture (tests/smoke.mjs).
  const modern = era === 'modern'
  const next = era === 'next'
  const registryEra = modern || next
  // Route-B peers patch their own bash tool into every agent that has a pwsh
  // tool but no bash tool. Serve them the official
  // win32 shape so the route can fire; other peers get the Git Bash shape.
  const routeB = gitBashActive && inlinePatched === true
  const bashDisabled = routeB ? win : (gitBashActive ? false : win)
  // The peer's `gitBash.pwshToolEnabled` flag is the masking layer's verdict that the user turned the official pwsh row ON
  // by hand. That is the same "the row is worth keeping" signal as dsh-ops
  // presence, so it releases the disablement the same way; peers that omit
  // the field are treated as false.
  const pwshDisabled = routeB ? !win : (gitBashActive && !opsPresent && !peerPwshTool ? true : !win)
  // The host PTC executor row is generation-specific (tool-executor-ptc on
  // 0.2.2-rc.5, tool-registry-ptc on the 0.3.0 line and later). Subagent
  // `modelSelection` + `modelDiscovery`, list_agents folded into the control
  // row, and the manager/market rows following the live profile context are
  // identical across all generations.
  const { progressUpdates = false, timeContext = false, toolSchedule = false, pluginMarket = false, office = false, profileContext = false } = hostExtras
  return [
    {
      id: 'persona',
      name: '@deepseek-ai/dsh-persona',
      config: {
        prefix: 'You are a coding agent powered by the {{model}} model. You help the user customize DeepSeek Harness itself.',
        // NO suffix: the host's working-directory runtime context supplies
        // the directory. An unregistered variable reference throws BEFORE any
        // model request and kills the whole turn (see dsh-gitbash-shell#16).
      },
    },
    ...(next && progressUpdates ? [{ id: 'progress-updates', name: '@deepseek-ai/dsh-progress-updates' }] : []),
    {
      id: 'agent-instructions',
      name: '@deepseek-ai/dsh-agent-instructions',
      config: { maxBytes: 65536 },
    },
    ...(timeContext ? [{ id: 'time-context', name: '@deepseek-ai/dsh-time-context' }] : []),
    { id: 'tool-bash', name: '@deepseek-ai/dsh-tool-bash', ...off(bashDisabled) },
    { id: 'tool-pwsh', name: '@deepseek-ai/dsh-tool-pwsh', ...off(pwshDisabled) },
    // The 0.2.2 line ships every full-tool preset with apply_patch
    // explicitly OFF beside edit; the 0.3.0 line and later ship the row bare,
    // leaving apply_patch at its default ON.
    { id: 'tool-fs', name: '@deepseek-ai/dsh-tool-fs', ...(registryEra ? {} : { config: { applyPatch: false } }) },
    {
      id: 'tool-fs-search',
      name: '@deepseek-ai/dsh-tool-fs-search',
      config: { sampleOverCapGlobResults: false },
    },
    { id: 'tool-jobs', name: '@deepseek-ai/dsh-tool-jobs' },
    ...(toolSchedule ? [{ id: 'tool-schedule', name: '@deepseek-ai/dsh-tool-schedule' }] : []),
    { id: 'command-goal', name: '@deepseek-ai/dsh-command-goal' },
    { id: 'tool-goal', name: '@deepseek-ai/dsh-tool-goal' },
    {
      id: 'planning',
      name: 'cordis:group',
      group: true,
      isolate: { planMode: true },
      config: [
        {
          id: 'plan-mode',
          name: '@deepseek-ai/dsh-plan-mode',
          config: { section: PLAN_SECTION },
        },
      ],
    },
    {
      id: 'compaction',
      name: 'cordis:group',
      group: true,
      isolate: { compaction: true, toolResultPruner: true },
      config: [
        { id: 'compaction-basic', name: '@deepseek-ai/dsh-compaction-basic' },
        { id: 'command-compact', name: '@deepseek-ai/dsh-command-compact' },
        {
          id: 'tool-result-pruner',
          name: '@deepseek-ai/dsh-compaction-tool-result-pruner',
          config: { thresholdChars: 8192, headChars: 4096, tailChars: 1024 },
        },
      ],
    },
    ...(next
      ? [
          // The 0.4.0 line removes the workflow engine and its delegation
          // group: the subagent rows sit at the root, in the official order.
          // list_agents is folded into the control row itself.
          { id: 'tool-subagent-control', name: '@deepseek-ai/dsh-tool-subagent-control', config: { interrupt: false } },
          {
            id: 'tool-subagent',
            name: '@deepseek-ai/dsh-tool-subagent',
            config: { provider: 'spawn', toolName: 'subagent', modelSelection: true, modelDiscovery: true },
          },
          {
            id: 'tool-subagent-fork',
            name: '@deepseek-ai/dsh-tool-subagent',
            config: { provider: 'fork', toolName: 'subagent_fork' },
          },
        ]
      : [
          {
            id: 'delegation',
            name: 'cordis:group',
            group: true,
            isolate: { workflowEngine: true },
            config: [
              // list_agents is folded into the control row itself; the
              // separate child row does not exist. Config.interrupt
              // (default true) is written false by every 0.3.0-line full
              // preset, and on the 0.2.2 line only by the official ptc patch
              // (the office-carrying full preset).
              { id: 'tool-subagent-control', name: '@deepseek-ai/dsh-tool-subagent-control', ...(modern || office ? { config: { interrupt: false } } : {}) },
              {
                id: 'tool-subagent',
                name: '@deepseek-ai/dsh-tool-subagent',
                config: { provider: 'spawn', toolName: 'subagent', modelSelection: true, modelDiscovery: true },
              },
              {
                id: 'tool-subagent-fork',
                name: '@deepseek-ai/dsh-tool-subagent',
                config: { provider: 'fork', toolName: 'subagent_fork' },
              },
              // Both rows permanently disabled, byte-for-byte the official
              // 'ptc' patch's shape (run_code is the only model-authored
              // orchestration surface here; the engine itself runs on the
              // shared PTC runtime). The rows stay so re-alignment diffs stay
              // row-for-row.
              {
                id: 'workflow-ptc',
                name: '@deepseek-ai/dsh-workflow-ptc',
                disabled: true,
                config: { provider: 'spawn' },
              },
              { id: 'tool-workflow', name: '@deepseek-ai/dsh-tool-workflow', disabled: true },
              // NO tool-subagent-codex / tool-subagent-claude-code /
              // tool-ralph: the official presets do not carry these rows.
            ],
          },
        ]),
    { id: 'tool-ask-user', name: '@deepseek-ai/dsh-tool-ask-user' },
    {
      id: 'tool-todo',
      name: '@deepseek-ai/dsh-tool-todo',
      config: { allowParallelInProgress: true },
    },
    {
      id: 'tool-web',
      name: '@deepseek-ai/dsh-tool-web',
      config: { fetch: true, searchTimeoutMs: 60000 },
    },
    // PTC mode for this agent alone — the union's defining row (the base
    // deployment keeps the native executor; a scoped row overrides it). The
    // row id/package follows the host generation.
    ...(registryEra
      ? [{ id: 'tool-registry-ptc', name: '@deepseek-ai/dsh-tool-registry-ptc' }]
      : [{ id: 'tool-executor-ptc', name: '@deepseek-ai/dsh-tool-executor-ptc' }]),
    // dsh-ops 0.5.0 leaves custom presets alone until they opt in. Mount the
    // public integration entry for THIS preset: PTC file tools + discovery,
    // no shell, official tools kept. The preset id must match the registration.
    ...(opsPresent ? [{
      id: 'dsh-ops-integration',
      name: 'dsh-ops/integration',
      config: { preset: 'ptc-cordis', profile: 'ptc' },
    }] : []),
    // The self-referential Cordis toolset, bare like the shipped 'cordis'
    // preset (host-plane runner); duplicate provider registration across
    // cordis-mode sessions is handled by the inspect-registry shim in index.js.
    { id: 'tool-cordis', name: '@deepseek-ai/dsh-tool-cordis' },
    {
      id: 'skill-filesystem',
      name: '@deepseek-ai/dsh-skill-filesystem',
      ...(skillsDir ? { config: { customSkillDirs: [skillsDir] } } : {}),
    },
    // The 0.3.0 line and later hide the two skill catalogs that would only
    // advertise host-official tooling here; the 0.2.2 line has no such config.
    { id: 'tool-skill', name: '@deepseek-ai/dsh-tool-skill', ...(registryEra ? { config: { excludedSkills: ['official-plugins', 'personalized-pages'] } } : {}) },
    { id: 'present', name: '@deepseek-ai/dsh-tool-present' },
    // The native document/office tool after present in the official PTC
    // preset (cordis does not carry it); this preset's PTC side mirrors ptc.
    // The row id/package follows the host generation: tool-document on the
    // 0.3.0 line and later, tool-office on the 0.2.2 line.
    ...(office ? [{ id: registryEra ? 'tool-document' : 'tool-office', name: registryEra ? '@deepseek-ai/dsh-tool-document' : '@deepseek-ai/dsh-tool-office' }] : []),
    // Creation side: enabled only under the live profile context, exactly
    // like the official cordis preset.
    {
      id: 'tool-plugin-manager',
      name: '@deepseek-ai/dsh-plugin-manager/tools',
      ...off(!profileContext),
    },
    // The plugin market rides the package probe; its side follows the same
    // profile context.
    ...(pluginMarket ? [{ id: 'tool-plugin-market', name: '@deepseek-ai/dsh-plugin-market/tools', ...off(!profileContext) }] : []),
  ]
}

/** Display metadata for the registration (mirrors the committed preset.yml). */
export const PRESET_META = {
  id: 'ptc-cordis',
  name: 'PTC 创造模式',
  description: 'PTC 模式 + 创造模式:在 run_code 编排之上提供运行时读写与组合编写能力(workflow 工具恒不提供,与官方 PTC 模式一致)。',
  order: 5,
  /**
   * The Git Bash twin's display metadata, mirroring the committed
   * `assets/preset.gitbash.yml`. That asset is the single source of truth for
   * the twin's name; the smoke test asserts both strings against it, so the
   * committed twin and the live roster cannot drift apart.
   */
  gitBash: {
    name: 'PTC 创造模式 · Git Bash',
    description: 'PTC 模式 + 创造模式:在 run_code 编排之上提供运行时读写与组合编写能力(workflow 工具恒不提供,与官方 PTC 模式一致)。(Shell 使用 Git Bash)',
  },
}

/**
 * The roster metadata for one Git Bash side: the `.gitbash` twin while
 * dsh-gitbash-shell's stack is active, the plain one otherwise. Named fields
 * only — the caller owns which keys reach `agentPresets.register`.
 *
 * When the peer reports `inlinePatched`, its inline tool patch gives EVERY
 * official preset Git Bash — the suffix does not distinguish anything and the
 * plain name is correct. The flag wins
 * over `gitBashActive`. `presetMetaFor(true)` alone keeps returning the
 * committed `assets/preset.gitbash.yml` strings.
 * @param {boolean} gitBashActive - the peer capability's `active` flag.
 * @param {boolean} [inlinePatched] - the peer capability's `inlinePatched` flag.
 * @returns {{ name: string, description: string }} display fields for the registration.
 */
export function presetMetaFor(gitBashActive, inlinePatched) {
  if (inlinePatched === true) {
    return { name: PRESET_META.name, description: PRESET_META.description }
  }
  return gitBashActive === true
    ? { name: PRESET_META.gitBash.name, description: PRESET_META.gitBash.description }
    : { name: PRESET_META.name, description: PRESET_META.description }
}
