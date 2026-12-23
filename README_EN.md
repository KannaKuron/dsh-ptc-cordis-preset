# dsh-ptc-cordis-preset

[![Awesome DSH Plugin](https://awesome-dsh-plugin.com/badge.svg)](https://awesome-dsh-plugin.com)

[简体中文](README.md) | English

> Creation mode on top of PTC mode — the missing fourth combination for [DeepSeek Harness (DSH)](https://www.npmjs.com/package/@deepseek-ai/dsh): **Code Mode tool composition × creation capabilities**.

DSH ships Standard (`standard`), PTC (`ptc` — Standard plus Code Mode SDK tool presentation, where multi-step operations compose into one program), Minimal (`minimal`), and Creation (`cordis` — Standard plus read-only runtime inspection and preset-authoring guidance). It also ships Chat (`chat`).

The shipped Creation mode is built on **Standard**. This plugin supplies the missing cell: **PTC Creation mode** (`ptc-cordis`) — everything in PTC mode unchanged, plus every Creation-mode addition:

- **🧬 Runtime inspection** — `cordis_inspect`: read host/client providers, their methods and input schemas; author and install plugins through Plugin Manager
- **📐 Two-planes guidance** — host-composition vs agent-preset ownership rules, loaded on demand by the travelling authoring skills
- **📚 Composition-authoring skills travel with the preset** — `editing-cordis-compositions` / `cordis-plugin-development`
- **⏰🔔 Official rows ride along** — `progress-updates` (0.4.0 line), `time-context`, `tool-schedule`, `tool-plugin-market` and the office row (`tool-office` on the 0.2.2 line / `tool-document` on the 0.3.0 and 0.4.0 lines) join only when their packages resolve from the host; manager/market follow the live `profileContext` service
- **🚫 The workflow tool is never offered** — matching the official PTC mode. The 0.4.0 composition contains no workflow rows; the 0.2.2 / 0.3.0 compositions keep `workflow-ptc` / `tool-workflow` permanently disabled so their alignment diffs remain row-for-row. Subagent control and delegation rows sit at the root on the 0.4.0 line. Sub-agent orchestration and parallel calls stay available inside `run_code`

## Install

```bash
dsh plugin --profile web add dsh-ptc-cordis-preset
# source and Releases: https://github.com/KannaKuron/dsh-ptc-cordis-preset
```

Requires **dsh >= 0.2.2-rc.1**; one release supports the **dsh 0.2.2 line** (verified on 0.2.2-rc.5), the **dsh 0.3.0 line** (verified on 0.3.0-rc.1) and **dsh 0.4.0-alpha.1**; Node >= 24.9. Pure JS, zero build — the install triggers no pnpm build scripts and needs no `allowBuilds` entries. Restart DSH after installing, then pick **PTC 创造模式** in the mode picker when creating a session.

## How it works

Presets are **declarative**: the plugin registers the definition straight onto the roster via `ctx.agentPresets.register()` and materializes no directory. At startup it probes the host line first (`progress-updates` resolving selects the `next` line; `tool-registry-ptc` / `tool-document` resolving selects the `modern` line; otherwise the `legacy` line), then registers `ptc-cordis` (composition in `src/composition.js`; `legacy`, `modern` and `next` carry their own row names/defaults). On the legacy line the Python-backend knob retire-then-remounts on every flip; the modern and next lines do not provide that backend and the knob has no effect:

- **Composition mirror**: the row set aligns with the official `packages/bundle/web-app/presets/{cordis,ptc}.patch.yml` cell by cell, locked from both directions by `tests/fixtures/official-preset-rows.0.2.2-rc.5.json` (legacy), `official-preset-rows.0.3.0-rc.1.json` (modern) and `official-preset-rows.0.4.0-alpha.1.json` (next) — an upstream row add or default change turns `npm test` red immediately
- **Skills track the deployment**: `customSkillDirs` points at the `skills/` directory beside the **installed** `@deepseek-ai/dsh-agent-preset` — no snapshot in this repo
- **Optional rows ride a probe**: `progress-updates` (next line only), `time-context` / `tool-schedule` / `tool-plugin-market` and the office row (`tool-office` on the 0.2.2 line / `tool-document` on the 0.3.0 and 0.4.0 lines) join only when their packages resolve from the host's module base (`probeHostExtras`, the same base rows mount from). The `office` probe doubles as the legacy row-dialect probe: only when it resolves does legacy `tool-subagent-control` get `interrupt: false`; any resolution failure degrades to "absent", never rejects the preset mount
- **Legacy-tree cleanup**: startup removes a stale `~/.dsh/.agent-presets/ptc-cordis/` tree only when `.plugin-managed.json` proves it untouched; an edited tree is left alone with a log line

### Update & uninstall

- **Update**: market-page "update" or re-run the install command → restart DSH → the roster entry is the new version
- **Uninstall**: market-page uninstall → the roster entry disappears, no directory left behind
- To build your own mode on top: copy this preset to a new id in the mode picker and edit the copy

## Usage

1. New session → pick **PTC 创造模式** in the mode picker
2. Use Code Mode as usual (`run_code` composes multi-step operations); the `cordis_inspect` tool sits in the SDK like any other function
3. Ask it to author presets or experiment with dynamic plugins — it loads the travelling authoring skills automatically

> ⚠️ Trust boundary: plugins installed through Plugin Manager run their code in the host process, and `run_code` can execute arbitrary programs. Install only trusted sources and treat a PTC Creation session like shell access.

> ✅ **Coexists with the shipped Creation mode in one process**: the host-plane inspect registry throws on a duplicate provider id. This plugin's compatibility shim tries the original path first and only on an "already registered" collision replaces the stored entry (same-package manifests are equivalent; the identity-guarded disposer keeps teardown consistent). It installs via `ctx.inject(['cordisInspect'])` exactly when the service appears, regardless of row activation order. Once upstream natively tolerates duplicates, the original path succeeds and the shim becomes a no-op.

### Languages

The settings card follows DSH's locale setting (`ctx.locale`) and switches live. **21 dictionaries** ship with the plugin: Simplified and Traditional Chinese (including `zh-HK` / `zh-MO` / `zh-TW`), English, Japanese, Korean, German, French, Italian, Portuguese, Russian, Dutch, Polish, Swedish, Turkish, Indonesian, Vietnamese, Thai, Hindi and Arabic.

One entry per language lives in the `LOCALES` table in `src/client.js` (each behind a `/* locale: <tag> */` marker). Resolution is "exact tag → primary subtag → English"; lookups resolve the current locale on every call (cached per tag), and the card subscribes to `ctx.locale.subscribe` so a language switch repaints it on the spot.

> A smoke test requires every dictionary to carry exactly the same key set as Chinese: a missing key falls back to English silently and leaves the card half-translated.

## Build & test from source

```bash
git clone https://github.com/KannaKuron/dsh-ptc-cordis-preset.git
cd dsh-ptc-cordis-preset
npm test   # node --test, 61 smoke tests (offline, no build; the count tracks npm test's own output)
```

There is no build step: `src/index.js`, `src/composition.js` and `src/client.js` are the shipped artifacts.

`tests/fixtures/official-preset-rows.0.2.2-rc.5.json`, `official-preset-rows.0.3.0-rc.1.json` and `official-preset-rows.0.4.0-alpha.1.json` hold the official preset rows of the legacy, modern and next lines as **captures** (parsed with the loader's YAML dialect, `!!js` evaluated for a profile host); each locks its line's declarative composition onto the official text from both sides. Regenerate after a dsh version change with `node tools/gen-official-preset-fixture.mjs`, once per line: `DSH_CHECKOUT` points at the checkout and `DESKTOP_BUILD` at an installed dsh tree (the generator takes its `yaml` parser from there; the output name derives from the captured runtime).

## Cooperation with dsh-gitbash-shell

With [dsh-gitbash-shell](https://github.com/KannaKuron/dsh-gitbash-shell) installed alongside, the two plugins cooperate on three fronts.

### Composition and roster name follow the Git Bash side

This plugin detects the peer's `gitBash` host capability service: with both installed it uses the Git Bash shape (`tool-bash` enabled, `tool-pwsh` disabled by default); without it, or on non-Windows hosts, it uses the default shape. The probe is bounded (1 s) at startup.

**Explicit dsh-ops 0.5.0+ integration**: with [dsh-ops](https://github.com/T-Auto/dsh-ops) 0.5.0 or newer installed, this plugin detects the single `dsh-ops` row (id and name `dsh-ops`, not disabled) and, only when present, appends the public integration entry to the `ptc-cordis` composition:

```js
{ preset: 'ptc-cordis', profile: 'ptc' }
```

It gives this preset ops' PTC file tools (resident `inspect_local_file`, `load_sdk` for the rest) while `shell:false` — no `ops_bash`, no official tool replacement; the shell channel stays with Git Bash. dsh-ops' built-in mode switches only match the official preset ids and `ptc-cordis` is not one of them, hence the explicit opt-in. The opt-in recognises only the single row whose id and name are both `dsh-ops` and that is not disabled; component rows do not participate. Without dsh-ops the row is absent. The existing `tool-pwsh` dedup/yield logic is unchanged (`opsPresent` still has the same weight as the peer switch).

**dsh-ops 0.5.3+ compatibility**: 0.5.3 adds a fifth built-in mode, `OPS (PTC)` (`ops-ptc`), and by default makes it the default preset for new sessions (`global.forceDefaultOpsPtc` defaults to true and writes `agent-preset-registry.selectedDefault`). This changes only the default selection for new sessions; it does not affect this plugin's `ptc-cordis` registration or the `dsh-ops/integration` contract (`profile:'ptc'`), and `PTC 创造模式` remains selectable in the mode picker. To keep the previous default, turn off `forceDefaultOpsPtc` in the dsh-ops settings card.

**Roster display name**: while Git Bash is active the entry reads **`PTC 创造模式 · Git Bash`** with `(Shell 使用 Git Bash)` appended to the description; otherwise it stays `PTC 创造模式`. `assets/preset.gitbash.yml`'s `name:` is the **single source of truth** for the name, and a smoke test locks the two together.

### The published `ptcCordisPreset` capability

At startup this plugin publishes:

```js
{ id: 'ptc-cordis', gitBashActive: true /* false on the non-Git-Bash side */ }
```

The peer uses it to decide that this preset already covers Creation mode on Git Bash, and therefore stops registering its own `创造模式 · Git Bash` while the user's dedupe switch is on. The value is final when published (the probe finishes first), and the service is published on hosts without the peer too (`gitBashActive: false`).

### The shared dedupe switch on the settings card

This plugin's settings card carries **「与 dsh-gitbash-shell 去重」**:

- **Off by default** ("keep both"), changing no existing behaviour;
- **One single state**: it binds the **peer's own row** through `ctx.configForms.get('gitbash-shell')`, reading and writing `suppressPeerCordis`;
- **Not rendered while the peer's row is absent**;
- Deduplication takes effect with dsh-gitbash-shell **>= 0.25.0** and this plugin **>= 0.14.0**.

> If a `ptc-cordis` directory was materialized by this plugin: at startup, if `.plugin-managed.json` proves it unmodified it is removed (the host reads registered presets only); a user-modified tree is reported and left untouched, and a foreign directory is never touched.

## run_code backend switch (default OFF)

Settings → Plugins → the "PTC 创造模式" card gains a **run_code backend** row:

- **Node / TypeScript (default)**: run_code uses dsh's official Node PTC backend, byte-identical to the shipped `ptc` composition.
- **Python (experimental)**: switches to dsh's experimental CPython backend `@deepseek-ai/dsh-experimental-ptc-runtime-python` (installed with this plugin). run_code's language, generated Python SDK prompt and tool presentation follow the provider automatically.

Requirements and boundaries:

- **Host line**: available on the **0.2.2 line only** (dsh 0.2.2-rc.5 and siblings). The **0.3.0 line and newer hosts do not provide the experimental backend**, so this plugin forces the Node backend on `modern` / `next`: flips only log, do not re-register and do not write an ON snapshot, and `ptcCordisPreset` reports `pythonBackend: 'node'`.
- **Platform**: POSIX (macOS / Linux) only. Windows keeps the official Node backend and logs guidance.
- **Interpreter**: CPython ≥ 3.10. The plugin probes, in order, an explicit `pythonBin` → `DSH_PYTHON` → the dsh runtime's own interpreter → common Homebrew paths → PATH → `/usr/bin/python3`, and freezes the winning absolute path for the provider.
- **When it takes effect**: after restarting dsh — the swap happens in the profile patch layer and is evaluated at boot. The card shares one value with dsh-gitbash-shell's card.
- **When it cannot run**: the plugin does NOT swap — it keeps the official Node backend and prints actionable guidance in the host log.

## The persistent-in-memory execution mode (opt-in)

The official PTC runtime supports two execution modes, selected via the `executionMode` Config field on the `ptc-runtime` row: `'per-call'` (default) | `'persistent-in-memory'`. This plugin's composition mirrors the official row set, so both modes are available; see the official reference profile `experimental/cua-macos/examples/persistent-ptc.cordis.yml` in the dsh repository.

- **per-call (default)**: every `run_code` call gets a **fresh scratch pad** — the program is torn up as soon as it finishes.
- **persistent-in-memory**: the runtime switches to a REPL channel (`programFormat: 'repl'`) and state lives on a **shared whiteboard** — the next call picks up where the last one left off.

Boundaries (official `InMemoryExecution` semantics): variables and modules **persist across calls**; **re-declaring** the same `let` / `const` / `class` name fails; when the session's sandbox is upgraded, in-memory state goes away with the temporary environment. Enable via the `ptc-runtime` row's Config (or `executionMode` in a profile patch); it is independent of this plugin's run_code backend switch.

## Acknowledgements & license

- The synthesized composition and skill contents derive from the shipped presets of [@deepseek-ai/dsh](https://github.com/deepseek-ai/deepseek-harness) (MIT); skills are copied at runtime from the local installation
- This repository: [MIT](./LICENSE)
