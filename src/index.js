/**
 * dsh-ptc-cordis-preset — host half.
 *
 * A Creation mode built on top of PTC mode. DSH ships four presets:
 * `standard`, `ptc` (PTC mode — the standard agent with its tools presented
 * through the Code Mode SDK), `minimal`, and `cordis` (Creation mode — the
 * standard agent plus the self-referential Cordis toolset and preset-authoring
 * guidance); the 0.3.0 generation also ships `chat`. Creation mode is based on
 * standard; this plugin contributes the missing combination: PTC mode PLUS the
 * Creation-mode additions.
 *
 * HOW: the preset is a definition registered through
 * `ctx.agentPresets.register()` whose rows come from src/composition.js (the
 * committed, reviewable data: the shipped `ptc` preset rows plus the `cordis`
 * persona / `tool-cordis` row / skill config). The rows follow the PROBED host
 * generation (see {@link probeHostEra}): legacy (0.2.2 line), modern (0.3.0
 * line) or next (0.4.0 line), each locked by a committed fixture. Progressive
* skills resolve live beside @deepseek-ai/dsh-agent-preset, so preset-authoring
* guidance tracks the deployment instead of a frozen snapshot. The registration
 * runs once at startup; new sessions pick it up immediately and sessions
 * pinned to the preset keep their revision until recomposed.
 *
 * On startup the plugin also cleans up a materialized preset tree under
 * ~/.dsh/.agent-presets/ptc-cordis when the marker proves it untouched
 * (user-modified / foreign trees are left alone and reported; this host
 * ignores them).
 */
import { createHash } from 'node:crypto'
import {
  existsSync,
  readFileSync,
  readdirSync,
  rmSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

import { PRESET_META, pluginsFor, presetMetaFor } from './composition.js'

/** Plugin identity for cordis.yml rows. */
export const name = 'dsh-ptc-cordis-preset'

/** The preset roster is a hard dependency: without it there is nothing to do. */
export const inject = ['agentPresets']

const TAG = '[ptc-cordis]'
const PRESET_ID = 'ptc-cordis'
const MANAGED_BY = 'dsh-ptc-cordis-preset'
const MARKER_FILE = '.plugin-managed.json'

/**
 * Cooperation service this plugin publishes for dsh-gitbash-shell: the peer
 * registers its own `创造模式 · Git Bash` variant by default, which duplicates
 * THIS preset when both are active. The peer's `suppressPeerCordis` switch
 * (default OFF) drops that variant while this service reports
 * `gitBashActive: true`; the service is the only place that answer exists, and
 * it lands independent of row order.
 */
export const COVERAGE_CAPABILITY = 'ptcCordisPreset'

// ── tree hashing ────────────────────────────────────────────────────────────

/** Every file under `root`, as sorted relative POSIX-style paths. */
function walkFiles(root, rel = '') {
  const out = []
  let entries
  try {
    entries = readdirSync(join(root, rel), { withFileTypes: true })
  } catch {
    return out
  }
  for (const e of entries) {
    const r = rel ? `${rel}/${e.name}` : e.name
    if (e.isDirectory()) out.push(...walkFiles(root, r))
    else if (e.isFile()) out.push(r)
  }
  return out.sort()
}

/**
 * Map of relative path → sha256 for every file under `root`. The marker file
 * itself is always excluded: it is written after hashing and cannot contain
 * its own digest, so every comparison below is over managed content only.
 */
function hashTree(root) {
  const files = {}
  for (const rel of walkFiles(root)) {
    if (rel === MARKER_FILE) continue
    files[rel] = createHash('sha256').update(readFileSync(join(root, rel))).digest('hex')
  }
  return files
}

/** The parsed marker, or null when the tree is not ours. */
function readMarker(target) {
  try {
    const m = JSON.parse(readFileSync(join(target, MARKER_FILE), 'utf8'))
    if (m && m.managedBy === MANAGED_BY && m.files && typeof m.files === 'object') return m
  } catch {
    /* absent or unreadable → not ours */
  }
  return null
}

/**
 * Classify a preset directory against this plugin:
 *   'absent'          — nothing there yet
 *   'foreign'         — exists, but no marker we recognize: never touch it
 *   'user-modified'   — ours, but at least one file changed since we wrote it
 *   'unmodified'      — exactly what we last wrote
 */
function classify(target) {
  if (!existsSync(target)) return 'absent'
  const marker = readMarker(target)
  if (!marker) return 'foreign'
  const current = hashTree(target)
  const recorded = marker.files
  const keys = Object.keys(recorded)
  if (keys.length !== Object.keys(current).length) return 'user-modified'
  for (const k of keys) if (current[k] !== recorded[k]) return 'user-modified'
  return 'unmodified'
}

// ── inspect-registry compatibility shim ─────────────────────────────────────
//
// The host-plane runner's inspect registry is a process-global singleton and
// its `register` THROWS on a duplicate provider id. `dsh-tool-cordis`
// registers the same provider ids from every preset that mounts it, so a
// process hosting both the built-in Creation mode and ptc-cordis needs the
// SECOND mount to succeed. Two registrants of the SAME package produce
// identical manifests, so replacing the stored entry instead of throwing is
// behaviorally a no-op for consumers, and the identity-guarded disposer keeps
// teardown consistent. A realm-private runner would sever the browser bridge,
// because the browser half injects `remote.dynamicCordisRunner`, which
// resolves solely the host-plane instance. With this shim both presets share
// the one host runner — exactly its designed multi-session usage — and
// approvals, client providers, client activation, and dynamic tools all stay
// on the real bridge.

const SHIM_FLAG = '__ptcCordisRegisterShim'

/**
 * Wrap one inspect registry's `register` to tolerate duplicate same-shape
 * registrations by REPLACING the stored entry (original-first: a native
 * upstream fix makes this wrapper an inert no-op). Pure apart from the wrap.
 *
 * @param {object|null|undefined} reg - the `cordisInspect` service instance.
 * @returns {{installed: boolean, restore: () => void}} restore puts the
 *   original method back (entries already written are left as they lie).
 */
export function installRegisterShim(reg) {
  const restore = () => {}
  if (!reg || typeof reg.register !== 'function' || !(reg.providers instanceof Map)) {
    return { installed: false, restore }
  }
  if (reg.register[SHIM_FLAG] === true) return { installed: false, restore } // already wrapped
  const original = reg.register
  try {
    const wrapped = function register(registration) {
      try {
        return original.call(this, registration)
      } catch (error) {
        const message = error && error.message ? error.message : String(error)
        if (!message.includes('is already registered')) throw error
        const manifest = registration && registration.manifest
        if (!manifest || typeof manifest.id !== 'string') throw error
        const stored = { ...registration, manifest }
        this.providers.set(manifest.id, stored)
        const self = this
        return () => {
          if (self.providers.get(manifest.id) === stored) self.providers.delete(manifest.id)
        }
      }
    }
    try { Object.defineProperty(wrapped, SHIM_FLAG, { value: true }) } catch { /* cosmetic */ }
    reg.register = wrapped
    return {
      installed: true,
      restore: () => {
        try { if (reg.register === wrapped) reg.register = original } catch { /* never block */ }
      },
    }
  } catch {
    return { installed: false, restore }
  }
}

/**
 * Detect the dsh-gitbash-shell capability. That bundle's host row publishes
 * the `gitBash` service ({ active, bashPath }) when the executor stack is
 * Git Bash; rows mount concurrently, so poll briefly when it is not there
 * yet. A short absence means the cooperative plugin is not installed (or
 * the capability is inactive by design).
 * @returns Promise<boolean> — true when the Git Bash stack is active.
 */
async function detectGitBash(ctx, timeoutMs = 1000, intervalMs = 25) {
  return (await detectGitBashCapability(ctx, timeoutMs, intervalMs))?.active === true
}

/**
 * Detect a mounted, enabled dsh-ops stack. It ships exactly ONE bundle row
 * (`id`/`name` = `dsh-ops`) through `cordis.patch.yml`; component and
 * `dsh-ops-mode-*` rows are deliberately ignored here. The row lives in the
 * same loader registry every preset row mounts from, so it is readable here
 * without any dsh-ops contract — the same way dsh-ops itself reads the
 * `pwsh-sandbox` row.
 *
 * Presence has two effects in this plugin: the official `tool-pwsh` row is
 * kept (the shared shell story), and `pluginsFor` mounts the public
 * `dsh-ops/integration` entry so this preset actually receives the ops PTC
 * tools. dsh-ops leaves unlisted custom presets alone by design.
 *
 * Any failure degrades to `{ present: false }` — the composition never rejects
 * the mount.
 * @param {object} ctx - the plugin's mounting context.
 * @returns {Promise<{present: boolean}>} whether the dsh-ops row is mounted and
 *   enabled.
 */
export async function detectOpsPresence(ctx) {
  try {
    let present = false
    // `ctx.inject` starts a FIBER — the callback runs once the 'loader'
    // dependency is ready, i.e. after this function returns; awaiting the fiber
    // settles the value before the composition is assembled.
    await ctx.inject(['loader'], loaderCtx => {
      for (const entry of loaderCtx.get('loader')?.entries?.() ?? []) {
        const options = entry?.options
        if (options?.disabled === true) continue
        if (options?.id === 'dsh-ops') present = true
      }
    })
    return { present }
  } catch {
    return { present: false }
  }
}

/**
 * The FULL capability behind {@link detectGitBash}. The peer's
 * `inlinePatched` flag means its inline tool patch gives EVERY official preset
 * Git Bash, so the roster suffix `· Git Bash` would not distinguish anything
 * and `presetMetaFor` returns the plain name. A peer without the flag keeps
 * the suffix.
 * @returns Promise<object|undefined> the live capability, or undefined when absent.
 */
async function detectGitBashCapability(ctx, timeoutMs = 1000, intervalMs = 25) {
  try {
    const probe = () => {
      const cap = ctx.get('gitBash')
      return cap === null || cap === undefined ? undefined : cap
    }
    let cap = probe()
    if (cap === undefined) {
      const deadline = Date.now() + timeoutMs
      while (Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, intervalMs))
        cap = probe()
        if (cap !== undefined) break
      }
    }
    return cap
  } catch {
    return undefined
  }
}

/**
 * Publish the cooperation capability dsh-gitbash-shell reads before serving
 * its own `cordis · Git Bash` variant. The Git Bash probe
 * runs FIRST so the published answer is final: the peer reacts to the service
 * appearing, so a value that flipped afterwards would be missed. Fire and
 * forget — a host without the peer pays one bounded probe at boot, never a
 * delayed plugin row.
 * @param {object} ctx - the plugin's mounting context.
 * @returns {Promise<object|undefined>} the published capability, when provided.
 */
async function publishPresetCoverage(ctx) {
  try {
    const gitBashCapability = await detectGitBashCapability(ctx)
    const gitBashActive = gitBashCapability?.active === true
    // Additive: forwarded from the peer's `inlinePatched` so the registration
    // path can drop the roster suffix while every official preset already runs
    // Git Bash.
    const inlinePatched = gitBashCapability?.inlinePatched === true
    const capability = { id: PRESET_ID, gitBashActive, inlinePatched }
    const dispose = ctx.provide(COVERAGE_CAPABILITY, capability)
    ctx.effect(() => dispose, 'dsh-ptc-cordis-preset: preset coverage capability')
    if (gitBashActive) console.log(`${TAG} coverage capability published (${COVERAGE_CAPABILITY}: Git Bash side active${inlinePatched ? ', inline-patched — roster suffix dropped' : ''} — dsh-gitbash-shell may suppress its duplicate variant)`)
    return capability
  } catch (error) {
    console.log(`${TAG} coverage capability publish failed: ${error?.message ?? error}`)
    return undefined
  }
}

// ── declarative registration ────────────────────────────────────────────────
//
// A preset is a definition registered through agentPresets.register(); this
// plugin writes no directory preset. The cleanup below only removes a
// materialized preset tree that the marker proves untouched.

/** Resolve the progressive-skills dir beside @deepseek-ai/dsh-agent-preset. */
async function resolveSkillsDir() {
  try {
    const { createRequire } = await import('node:module')
    const here = createRequire(import.meta.url)
    const pkg = here.resolve('@deepseek-ai/dsh-agent-preset/package.json')
    return join(dirname(pkg), 'skills')
  } catch {
    return undefined
  }
}

/**
 * The preset root used by the cleanup, best effort: the roster does not expose
 * roots, so this resolves DSH_HOME the way the shipped home-paths helper does
 * and falls back to ~/.dsh.
 */
function legacyPresetRoot() {
  try {
    const env = process.env.DSH_HOME
    if (env && env.trim() !== '') return join(env, '.agent-presets')
    return join(homedir(), '.dsh', '.agent-presets')
  } catch {
    return undefined
  }
}

/**
 * Remove a materialized preset tree when it is still byte-identical to what
 * this plugin wrote (the marker is the judge). User-modified and foreign trees
 * stay untouched.
 */
function cleanupLegacyTree() {
  const root = legacyPresetRoot()
  if (!root) return
  const target = join(root, PRESET_ID)
  const state = classify(target)
  if (state === 'unmodified') {
    try {
      rmSync(target, { recursive: true, force: true })
      console.log(TAG + ' removed the stale materialized preset at ' + target + ' (this host reads registered presets only)')
    } catch (error) {
      console.log(TAG + ' stale preset cleanup failed: ' + (error && error.message ? error.message : error))
    }
    return
  }
  if (state === 'user-modified') console.log(TAG + ' a user-modified preset tree remains at ' + target + ' — left untouched (this host ignores it; delete it manually if unwanted)')
}

/**
 * Probe the host preset deltas for the composition.
 *
 * `progressUpdates` / `timeContext` / `toolSchedule` / `pluginMarket` gate
 * official rows: `progress-updates` (assistant progress updates, placed right
 * after persona), `time-context` (durable clock readings), `tool-schedule`
 * (the reminder tools), and `tool-plugin-market` (mounted after
 * `tool-plugin-manager`; the subagent row carries no `schedule_*` filter).
 *
 * `executorPlugin` marks the executor tool-execution architecture: the
 * `tool-executor-native` / `tool-executor-ptc` packages exist, PTC mounts the
 * executor row, the subagent config uses `modelSelection` + opt-in
 * `modelDiscovery`, and list-agents is part of the control row.
 * `profileContext` is the host fact the manager/market rows gate on
 * (`!!js "!ctx.get('profileContext')"`) — computed from the live service, not
 * the package set.
 *
 * A preset row whose package is absent rejects the WHOLE mount, so the rows
 * ride this probe: each is added only when its package resolves from the
 * HOST's module base — `ctx.baseUrl`, the exact base `prepareProfileEntries`
 * mounts preset rows from (agent-preset-registry/src/mount.ts), so the probe
 * can never disagree with the mounter. A missing package simply drops its row.
 * Probed once per boot; the profile's package set does not change under a
 * running host.
 *
 * The office probe is generation-specific: the 0.3.0 line and later use
 * `@deepseek-ai/dsh-tool-document`, the 0.2.2 line uses
 * `@deepseek-ai/dsh-tool-office`. `progressUpdates` probes
 * `@deepseek-ai/dsh-progress-updates`, which the 0.4.0 line carries. The
 * caller passes the era from
 * {@link probeHostEra} so the probe and the composition can never disagree.
 * @param {object} ctx - cordis context (any fiber of the running host).
 * @param {Function} [resolve] - predicate override for tests; receives a
 *   package specifier, resolves like `require.resolve`, returns boolean.
 * @param {'legacy'|'modern'|'next'} [era] - the probed host generation.
 * @returns {Promise<{progressUpdates: boolean, timeContext: boolean,
 *   toolSchedule: boolean, pluginMarket: boolean, office: boolean,
 *   profileContext: boolean}>}
 */
export async function probeHostExtras(ctx, resolve, era = 'legacy') {
  let ok = resolve
  if (ok === undefined) {
    try {
      const { createRequire } = await import('node:module')
      const req = createRequire(ctx?.baseUrl ?? import.meta.url)
      ok = (specifier) => {
        try { req.resolve(specifier); return true } catch { return false }
      }
    } catch {
      ok = () => false
    }
  }
  const officePackage = era === 'legacy' ? '@deepseek-ai/dsh-tool-office' : '@deepseek-ai/dsh-tool-document'
  const [progressUpdates, timeContext, toolSchedule, pluginMarket, office] = await Promise.all([
    Promise.resolve(era === 'next' && safe(ok, '@deepseek-ai/dsh-progress-updates')).then(Boolean),
    Promise.resolve(safe(ok, '@deepseek-ai/dsh-time-context')).then(Boolean),
    Promise.resolve(safe(ok, '@deepseek-ai/dsh-tool-schedule')).then(Boolean),
    Promise.resolve(safe(ok, '@deepseek-ai/dsh-plugin-market/tools')).then(Boolean),
    Promise.resolve(safe(ok, officePackage)).then(Boolean),
  ])
  let profileContext = false
  try {
    // Match the official patch's truthiness (!!ctx.get('profileContext')),
    // not mere service presence: a null/empty value is the PTC side.
    const viaGet = ctx && typeof ctx.get === 'function' ? ctx.get('profileContext') : undefined
    profileContext = Boolean(viaGet)
  } catch {
    profileContext = false
  }
  return { progressUpdates, timeContext, toolSchedule, pluginMarket, office, profileContext }
}

/**
 * Which preset-row generation this host ships. The SAME plugin must register
 * a mountable composition on every supported line:
 *
 *   - 'legacy' — 0.2.2 line: the preset-scoped PTC executor package is
 *     `@deepseek-ai/dsh-tool-executor-ptc`;
 *   - 'modern' — 0.3.0 line: `@deepseek-ai/dsh-tool-registry-ptc`, plus
 *     `tool-document`, a bare `tool-fs` (no applyPatch config), and
 *     `tool-skill.excludedSkills`;
 *   - 'next' — 0.4.0 line: adds `@deepseek-ai/dsh-progress-updates` and
 *     removes the workflow engine, so the subagent rows sit at the root.
 *
 * A preset row whose package does not resolve rejects the WHOLE mount, so the
 * generation must be decided BEFORE pluginsFor runs. Both PTC executor
 * generation marker is a host-plane package: `@deepseek-ai/dsh-progress-updates`
 * on the 0.4.0 line, the renamed executor/office packages on the 0.3.0 line.
 * When no marker resolves (an exotic or broken deployment) the answer is
 * 'legacy' and the mount behaves as it would without the probe.
 * @param {object} ctx - cordis context (any fiber of the running host).
 * @param {Function} [resolve] - predicate override for tests; receives a
 *   package specifier, resolves like `require.resolve`, returns boolean.
 * @returns {Promise<'legacy'|'modern'|'next'>} the probed generation.
 */
export async function probeHostEra(ctx, resolve) {
  let ok = resolve
  if (ok === undefined) {
    try {
      const { createRequire } = await import('node:module')
      const req = createRequire(ctx?.baseUrl ?? import.meta.url)
      ok = (specifier) => {
        try { req.resolve(specifier); return true } catch { return false }
      }
    } catch {
      ok = () => false
    }
  }
  // The newest generation is checked first: a 0.4.0 host still carries the
  // renamed PTC executor and office packages, and only it carries
  // @deepseek-ai/dsh-progress-updates. Below it, two independent rename
  // markers identify the 0.3.0 line (tool-registry-ptc vs
  // tool-executor-ptc, tool-document vs tool-office). A deployment that
  // carries one marker but not the other (partially updated profile) is still
  // classified by the first marker that resolves.
  if (safe(ok, '@deepseek-ai/dsh-progress-updates')) return 'next'
  if (safe(ok, '@deepseek-ai/dsh-tool-registry-ptc') || safe(ok, '@deepseek-ai/dsh-tool-document')) return 'modern'
  if (safe(ok, '@deepseek-ai/dsh-tool-executor-ptc') || safe(ok, '@deepseek-ai/dsh-tool-office')) return 'legacy'
  return 'legacy'
}

/** Run one probe predicate; ANY failure reads as "absent" (a throwing
 * resolver must degrade the row away, never reject the boot). */
function safe(ok, specifier) {
  try {
    return ok(specifier)
  } catch {
    return false
  }
}

/**
 * The registration core: compose the definition and register it, returning
 * the unregister function. New sessions pick the roster entry up immediately;
 * sessions pinned to the preset keep their revision until recomposed.
 *
 * The display fields follow the Git Bash side: a Git Bash-active preset says
 * so in the roster, exactly like dsh-gitbash-shell's own 「· Git Bash」
 * variants.
 */
async function registerPreset(ctx, { gitBashActive, inlinePatched, skillsDir, hostExtras = {}, opsPresent = false, peerPwshTool = false, era = 'legacy' }) {
  const meta = presetMetaFor(gitBashActive, inlinePatched)
  const definition = {
    id: PRESET_META.id,
    name: meta.name,
    description: meta.description,
    order: PRESET_META.order,
    plugins: pluginsFor({ gitBashActive, inlinePatched, skillsDir, hostExtras, opsPresent, peerPwshTool, era }),
  }
  return ctx.agentPresets.register(definition)
}

/**
 * Registration wiring: register once at startup and keep exactly one
 * registration alive for the plugin's lifetime. The composition is fixed
 * by the probed host generation and has no live settings surface.
 */
async function runDeclarativeEra(ctx, coverage, era = 'legacy') {
  cleanupLegacyTree()

  // Beyond `active` we read the peer's additive `pwshToolEnabled` — the
  // masking layer's own verdict. A peer that omits the field reads false and
  // the composition applies its default.
  const peerGitBash = await detectGitBashCapability(ctx)
  const gitBashActive = peerGitBash?.active === true
  const peerPwshTool = peerGitBash?.pwshToolEnabled === true
  const skillsDir = await resolveSkillsDir()
  const hostExtras = await probeHostExtras(ctx, undefined, era)
  // Boot-once probe (same lifecycle as hostExtras): the bundle patch rows are
  // in the loader by plugin-mount time, and a plugin install/uninstall
  // restarts the host anyway, so there is no live path that would stale it.
  const opsProbe = await detectOpsPresence(ctx)
  const opsPresent = opsProbe.present
  const unregister = await registerPreset(ctx, { gitBashActive, inlinePatched: coverage?.inlinePatched === true, skillsDir, hostExtras, opsPresent, peerPwshTool, era })
  const probedRows = [
    hostExtras.progressUpdates && 'progress-updates',
    hostExtras.timeContext && 'time-context',
    hostExtras.toolSchedule && 'tool-schedule',
    hostExtras.pluginMarket && 'plugin-market',
    hostExtras.office && 'office',
  ].filter(Boolean)
  const rowsLabel = era === 'next' ? 'dsh 0.4.0-alpha.1 host rows' : era === 'modern' ? 'dsh 0.3.0-rc.1 host rows' : 'dsh 0.2.2-rc.5 host rows'
  console.log(TAG + " preset '" + PRESET_ID + "' registered declaratively (" + rowsLabel + ', workflow tool permanently off, matching the official ptc preset' + (gitBashActive ? ', Git Bash rows' : '') + (opsPresent ? ', dsh-ops 0.5.0 present — integration row mounted, pwsh row kept' : '')
    + (peerPwshTool ? ', peer pwsh switch ON — pwsh row kept' : '') + (probedRows.length ? ', optional rows: ' + probedRows.join(' + ') : '') + ')')
  ctx.effect(() => () => { void unregister() }, 'dsh-ptc-cordis-preset: declarative preset registration')
}
export async function apply(ctx) {
  // The shim rides along every mount of this plugin — including the quiet
  // startup path — and stays inert when the upstream shape is anything else.
  //
  // INSTALL TIMING: the host runner row activates AFTER this plugin's row, so
  // a one-shot `installRegisterShim(ctx.get('cordisInspect'))` would sample a
  // service that is not provided yet, silently install nothing, and leave
  // every later mount of a second cordis-mode preset failing with
  // `Host Cordis inspect provider "Service" is already registered`.
  // `ctx.inject` schedules the install for the moment the service appears —
  // independent of row activation order, and a no-op in a runner-less
  // deployment.
  try {
    ctx.inject(['cordisInspect'], (inspectCtx) => {
      const shim = installRegisterShim(inspectCtx.get('cordisInspect'))
      if (!shim.installed) return
      inspectCtx.effect(() => () => shim.restore(), 'dsh-ptc-cordis-preset: inspect-registry shim')
      console.log(`${TAG} inspect-registry compatibility shim active (dual cordis-mode sessions supported)`)
    })
  } catch (error) {
    console.log(`${TAG} inspect-registry shim wiring failed: ${error?.message ?? error}`)
  }

  // ── cooperation capability for dsh-gitbash-shell ────────────────────────────
  // Published on every host generation and before either branch below, so the
  // peer's dedupe decision never depends on row activation order. The probe is
  // bounded (1s) and is awaited before the preset is registered.
  let era = 'legacy'
  try {
    era = await probeHostEra(ctx)
  } catch {
    era = 'legacy'
  }
  const coveragePromise = publishPresetCoverage(ctx)

  // The preset is registered through the declarative registry; this plugin
  // writes no directory preset.
  try {
    await runDeclarativeEra(ctx, await coveragePromise, era)
  } catch (error) {
    console.log(TAG + ' declarative registration failed: ' + (error && error.message ? error.message : error))
  }
}

// Test surface: pure helpers, no Cordis context required.
export const _internal = { PRESET_ID, COVERAGE_CAPABILITY, MARKER_FILE, classify, hashTree, installRegisterShim, detectGitBash, publishPresetCoverage, probeHostExtras, probeHostEra }
