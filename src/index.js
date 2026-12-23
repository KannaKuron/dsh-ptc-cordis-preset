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
 * re-runs when the pythonRuntime knob flips (loader/volatile-update on this
 * row); new sessions pick it up immediately, sessions pinned to the preset keep
 * their revision until recomposed. Only the legacy line provides the
 * experimental Python PTC backend; on the other lines the knob is forced OFF
 * and the boot snapshot is cleared (see runDeclarativeEra).
 *
 * On startup the plugin also cleans up a materialized preset tree under
 * ~/.dsh/.agent-presets/ptc-cordis when the marker proves it untouched
 * (user-modified / foreign trees are left alone and reported; this host
 * ignores them).
 */
import { createHash } from 'node:crypto'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { PRESET_META, pluginsFor, presetMetaFor } from './composition.js'
import { snapshotPath } from './snapshot-path.js'
import { PYTHON_GUIDANCE, PYTHON_MIN_VERSION, PYTHON_RUNTIME_PACKAGE, discoverPython, resolvePythonPackage } from './python-probe.js'

/**
 * The schemastery module, resolved LAZILY: `@deepseek-ai/schemastery` is a
 * PEER — plain Node cannot resolve it from this package, only the host's own
 * resolution (the profile shared fallback) supplies it. The Loader treats a
 * failed plugin import as a non-fatal skip
 * (`vendor/loader/src/config/entry.ts` `_init()`: logger.error + return, no
 * fiber), so a deployment whose fallback lacks it would silently never mount
 * the row — and for THIS plugin that means the preset is never registered at
 * all (no host half, no `dsh.client` scan, no client bundle) while every host
 * log stays green. Deferring the import hides the schema where the module is
 * absent instead of killing the row.
 */
let Schema = null
try {
  Schema = (await import('@deepseek-ai/schemastery')).default
} catch (error) {
  Schema = null
  console.warn(
    '[ptc-cordis] @deepseek-ai/schemastery is not resolvable here; the row Config surface is absent'
    + ' (the preset registration and the browser card do not depend on it): '
    + (error && error.message || String(error)),
  )
}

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

/**
 * Experimental Python PTC backend, DEFAULT OFF. The authoritative
 * value is this row's Config field `pythonRuntime`; the host half mirrors it
 * into a JSON snapshot the bundle patch reads at boot (`cordis.patch.yml`),
 * because a loader `!!js` expression cannot see a Config value — see the
 * long note in that file for why the swap cannot happen inside a preset
 * composition at all.
 */
const DEFAULT_PYTHON_RUNTIME = false
/** Boot-time snapshot the patch's `!!js` expressions read (dshHomePath-relative). */
const RUNTIME_SNAPSHOT_FILE = 'ptc-cordis-runtime.json'

/**
 * Row Config = the settings surface (values persist under the row id; the
 * patch row id is 'ptc-cordis'). Absent (undefined) when
 * schemastery is unresolvable: cordis then passes the row config through
 * unvalidated instead of the whole row disappearing.
 */
export const Config = Schema === null ? undefined : Schema.object({
  // The composition never offers the workflow tool on any side, matching the
  // official ptc patch; stale workflow values in settings snapshots are
  // ignored.
  pythonRuntime: Schema.boolean().default(DEFAULT_PYTHON_RUNTIME).volatile(),
  // Explicit interpreter override: the field the probe chain reads
  // first, and the only way to point a GUI-launched profile at a >= 3.10 python
  // when PATH hides every candidate. Empty = discovery only.
  pythonBin: Schema.string().default("").volatile(),
})

/** Read one Config value: a Volatile ref, or a plain value when Config is unavailable. */
export function valueOf(value) {
  return value && typeof value.get === 'function' ? value.get() : value
}

// ── experimental Python PTC runtime switch ───────────────────────────────────
//
// The switch cannot be applied by this plugin's own row: the base bundle owns
// the `ptc-runtime` row and a preset composition cannot reach it (see
// cordis.patch.yml for the three code citations). The bundle patch therefore
// decides at BOOT, from a JSON snapshot, whether to drop the Node row and
// insert `dsh-ptc-cordis-preset/runtime`. This section is the authoritative
// side of that snapshot: the row Config value is the truth, the snapshot is
// its one-way projection, and an unusable backend is refused here — before it
// can cost a profile its PTC runtime.

/** Resolve one pythonRuntime value to a side: only explicit true is ON. */
export function pythonRuntimeOf(value) {
  return valueOf(value) === true
}

/**
 * Where the patch's `!!js` expressions look for the snapshot. `dshHomePath` is
 * provided by app-boot before the tree mounts, so both halves agree on the
 * path; DSH_HOME / ~/.dsh is the fallback for a host without that service.
 */
export function runtimeSnapshotPath(ctx) {
  return snapshotPath(ctx)
}

/** Read the snapshot; absent or unreadable means "off" (the patch's own default). */
export function readRuntimeSnapshot(file) {
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    return {
      pythonRuntime: parsed?.pythonRuntime === true,
      ready: parsed?.ready === true,
      reason: parsed?.reason ?? undefined,
      pythonBin: parsed?.pythonBin ?? undefined,
      version: parsed?.version ?? undefined,
      updatedAt: parsed?.updatedAt ?? undefined,
    }
  } catch {
    return { pythonRuntime: false, ready: false, reason: 'snapshot absent' }
  }
}

/** Project the switch into the snapshot the boot patch reads; best effort. */
export function writeRuntimeSnapshot(file, value) {
  try {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, `${JSON.stringify({
      pythonRuntime: value.pythonRuntime === true,
      ready: value.ready === true,
      reason: value.reason ?? null,
      pythonBin: value.pythonBin ?? null,
      version: value.version ?? null,
      updatedAt: new Date().toISOString(),
      managedBy: MANAGED_BY,
    }, null, 2)}\n`, { mode: 0o600 })
    return true
  } catch (error) {
    console.log(`${TAG} runtime snapshot write failed (${error?.message ?? error}) — the Python switch stays at the official Node backend until the path is writable`)
    return false
  }
}

/**
 * Preflight for the switch: POSIX platform, the backend package resolvable
 * from this plugin's tree, and a CPython >= 3.10 interpreter that the probe
 * can name. Every failure is collected (not short-circuited) so the refusal
 * message lists everything the user would have to fix.
 * @param {object} input
 * @param {object} [input.config] - row Config, for an explicit `pythonBin`.
 * @param {object} [input.ctx] - cordis context (loader-resolver fallback).
 * @param {string} [input.platform] - platform override for tests.
 * @param {Function} [input.discover] - interpreter discovery override for tests.
 * @param {Function} [input.resolve] - package resolution override for tests.
 * @returns {Promise<{ok: boolean, problems: string[], interpreter: object, resolve: object}>}
 */
export async function probePythonRuntime({ config, ctx, platform = process.platform, discover, resolve } = {}) {
  const problems = []
  if (platform === 'win32') problems.push('the experimental CPython backend is POSIX-only (its constructor throws at load on Windows)')
  const resolution = await (resolve ?? resolvePythonPackage)({ fromUrl: import.meta.url, ctx })
  if (!resolution.ok) problems.push(`${PYTHON_RUNTIME_PACKAGE} is not resolvable (${resolution.failures.join(' | ')})`)
  // Same resolution base the patch's `!!js` guard uses (the PROFILE directory,
  // not this package): a package manager that pruned the optional dependency
  // leaves the plugin tree resolvable through the loader but the boot guard
  // false, so reporting ready here would claim an ON that never takes effect.
  let profileDir
  try {
    profileDir = ctx?.get?.("profileContext")?.dir
  } catch {
    profileDir = undefined
  }
  if (typeof profileDir === "string" && profileDir !== "") {
    try {
      const { createRequire } = await import("node:module")
      createRequire(`${profileDir}/`).resolve(PYTHON_RUNTIME_PACKAGE)
    } catch (error) {
      problems.push(`${PYTHON_RUNTIME_PACKAGE} is not resolvable from the profile directory (${error?.message ?? error}) — the boot-time guard would keep the official Node row, so this ON cannot take effect`)
    }
  }
  const interpreter = (discover ?? discoverPython)({ explicit: valueOf(config?.pythonBin) })
  if (!interpreter.ok) {
    problems.push(`no CPython >= ${PYTHON_MIN_VERSION.join('.')} interpreter found (tried ${interpreter.attempts.map((attempt) => `${attempt.bin}: ${attempt.detail}`).join(' | ')})`)
  }
  return { ok: problems.length === 0, problems, interpreter, resolve: resolution }
}

/**
 * Reconcile the boot snapshot with the authoritative switch value. Runs on
 * every startup and on every flip: an ON whose preflight fails writes OFF, so
 * the Node row keeps its place and the profile never loses `ptcRuntime`; an ON
 * that passes records the interpreter it proved, which the runtime row reuses.
 * @param {object} ctx - cordis context.
 * @param {object} input
 * @param {object} [input.config] - row Config (explicit `pythonBin`).
 * @param {boolean} input.pythonRuntimeOn - authoritative switch value.
 * @param {Function} [input.probe] - preflight override for tests.
 * @returns {Promise<{file: string, applied: boolean, reason: string}>}
 */
export async function syncRuntimeSnapshot(ctx, { config, pythonRuntimeOn, probe } = {}) {
  const file = runtimeSnapshotPath(ctx)
  if (!pythonRuntimeOn) {
    const previous = readRuntimeSnapshot(file)
    if (previous.pythonRuntime || previous.ready) writeRuntimeSnapshot(file, { pythonRuntime: false, ready: false, reason: 'switch off' })
    return { file, applied: false, reason: 'switch off' }
  }
  const result = await (probe ?? probePythonRuntime)({ config, ctx })
  if (!result.ok) {
    const reason = result.problems.join('; ')
    writeRuntimeSnapshot(file, { pythonRuntime: false, ready: false, reason })
    console.log(`${TAG} Python runtime switch is ON but the backend is not usable — keeping the official Node provider (run_code stays TypeScript). ${reason}. ${PYTHON_GUIDANCE}`)
    return { file, applied: false, reason }
  }
  const interpreter = result.interpreter ?? {}
  const next = {
    pythonRuntime: true,
    ready: true,
    reason: 'preflight passed',
    pythonBin: interpreter.bin,
    version: Array.isArray(interpreter.version) ? interpreter.version.join('.') : undefined,
  }
  // Do NOT rewrite an equivalent snapshot: `disabled` is re-evaluated
  // on every access (vendor/loader/src/config/entry.ts:74) and the boot guard
  // treats a snapshot written during THIS boot as not yet in effect, so bumping
  // updatedAt on every start would flip the guard mid-boot and leave rows that
  // already activated disagreeing with rows evaluated later — the exact
  // inconsistency the guard exists to prevent. Only a real change rewrites it.
  const current = readRuntimeSnapshot(file)
  if (current.pythonRuntime && current.ready && current.pythonBin === next.pythonBin) {
    return { file, applied: true, reason: 'ready (snapshot already current)' }
  }
  writeRuntimeSnapshot(file, next)
  // Freshly written: the boot guard treats it as not yet in effect (the rows of
  // THIS boot were evaluated before it existed), so the backend switches on the
  // next start — the same contract the settings card states.
  return { file, applied: false, reason: 'ready (takes effect on the next start)' }
}

const here = dirname(fileURLToPath(import.meta.url))
const pkgDir = join(here, '..')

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
 * @returns {Promise<void>} resolves once the service is provided (or failed).
 */
async function publishPresetCoverage(ctx, pythonRuntimeOn = DEFAULT_PYTHON_RUNTIME) {
  try {
    const gitBashCapability = await detectGitBashCapability(ctx)
    const gitBashActive = gitBashCapability?.active === true
    // Additive: forwarded from the peer's `inlinePatched` so the registration
    // path can drop the roster suffix while every official preset already runs
    // Git Bash.
    const inlinePatched = gitBashCapability?.inlinePatched === true
    // One mutable object: the peer (dsh-gitbash-shell) reads this capability as
    // the signal for both the Git Bash side and the Python backend, and the
    // switch can flip after publication — the same reference then carries the
    // new value instead of a second, drifting copy somewhere else.
    const capability = { id: PRESET_ID, gitBashActive, inlinePatched, pythonRuntime: pythonRuntimeOn === true, pythonBackend: 'node' }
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
 * Registration wiring: register once at startup, re-register when the
 * pythonRuntime knob flips (a volatile Config edit on this row — the profile
 * patch write lands as a loader/volatile-update event on this fiber), and keep
 * exactly one registration alive for the plugin's lifetime.
 *
 * The authoritative Python value takes effect after a restart (the bundle
 * patch is evaluated at boot), so this pass rewrites the snapshot for the next
 * boot and reports what it did. The composition is side-fixed and only the
 * Python flip re-registers it.
 */
async function runDeclarativeEra(ctx, config, coverage, era = 'legacy') {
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
  // await — the probe is fiber-backed (see detectOpsPresence).
  const opsProbe = await detectOpsPresence(ctx)
  const opsPresent = opsProbe.present
  const pythonIntent = pythonRuntimeOf(config ? valueOf(config.pythonRuntime) : undefined)
  // Only the 0.2.2 line ships the experimental Python PTC backend package (and
  // the base bundle row it swaps). No row can select it on later lines, so the
  // switch is forced OFF and the boot snapshot cleared: an ON snapshot carried
  // into those hosts would try to drop the official Node runtime row. The rows
  // of THIS boot follow the probed generation regardless — see pluginsFor.
  const pythonRuntimeOn = era === 'legacy' ? pythonIntent : false
  const pythonSync = await syncRuntimeSnapshot(ctx, { config, pythonRuntimeOn })
  const pythonEffective = era === 'legacy' && pythonRuntimeOn && pythonSync.applied
  // pythonRuntime = USER INTENT on the 0.2.2 line; the peer consumes it. Later
  // lines have no backend to intend: reporting intent true there would make the
  // peer wait for a restart that can never deliver Python, so the capability
  // reads false plus an issue. pythonBackend = what actually runs NOW, which
  // the peer gates its workflow mutex on; pythonIssue is a read-only reason.
  const pythonIssue = era !== 'legacy' && pythonIntent
    ? 'this dsh line does not provide the experimental Python PTC backend — run_code uses the official Node backend'
    : (pythonSync.reason ?? '')
  if (coverage) coverage.pythonRuntime = era === 'legacy' ? pythonRuntimeOn : false
  if (coverage) coverage.pythonIssue = pythonIssue
  // pythonRuntime = user intent, pythonBackend = what actually runs now; the
  // peer gates its workflow mutex on the latter so an unusable ON does not cost
  // it the workflow capability for nothing.
  if (coverage) coverage.pythonBackend = pythonEffective ? 'python' : 'node'
  if (era !== 'legacy' && pythonIntent) {
    console.log(TAG + ' pythonRuntime is ON but this dsh line does not provide the experimental Python PTC backend — the official Node backend stays in place and the stale switch is cleared in the boot snapshot')
  }
  let unregister = await registerPreset(ctx, { gitBashActive, inlinePatched: coverage?.inlinePatched === true, skillsDir, hostExtras, opsPresent, peerPwshTool, era })
  const probedRows = [
    hostExtras.progressUpdates && 'progress-updates',
    hostExtras.timeContext && 'time-context',
    hostExtras.toolSchedule && 'tool-schedule',
    hostExtras.pluginMarket && 'plugin-market',
    hostExtras.office && 'office',
  ].filter(Boolean)
  const rowsLabel = era === 'next' ? 'dsh 0.4.0-alpha.1 host rows' : era === 'modern' ? 'dsh 0.3.0-rc.1 host rows' : 'dsh 0.2.2-rc.5 host rows'
  console.log(TAG + " preset '" + PRESET_ID + "' registered declaratively (" + rowsLabel + ', workflow tool permanently off, matching the official ptc preset' + (pythonEffective ? ', experimental Python backend pending restart' : '') + (gitBashActive ? ', Git Bash rows' : '') + (opsPresent ? ', dsh-ops 0.5.0 present — integration row mounted, pwsh row kept' : '')
    + (peerPwshTool ? ', peer pwsh switch ON — pwsh row kept' : '') + (probedRows.length ? ', optional rows: ' + probedRows.join(' + ') : '') + ')')
  ctx.effect(() => () => { void unregister() }, 'dsh-ptc-cordis-preset: declarative preset registration')

  try {
    ctx.on('loader/volatile-update', async (paths) => {
      try {
        const rows = Array.isArray(paths) ? paths : []
        const touchedPython = rows.some((p) => Array.isArray(p) && p[0] === 'pythonRuntime')
        if (!touchedPython) return

        let changed = false
        let nextPythonEffective = pythonEffective
        if (touchedPython && era !== 'legacy') {
          // No Python backend exists on this host generation: flipping the
          // knob changes nothing about the rows, so never re-register (that
          // would merely churn the roster revision) and never write an ON
          // snapshot.
          console.log(TAG + ' pythonRuntime flip ignored — this dsh line has no experimental Python PTC backend; run_code keeps the official Node backend')
          return
        }
        if (touchedPython) {
          const want = pythonRuntimeOf(valueOf(config.pythonRuntime))
          if (want !== pythonRuntimeOn) {
            pythonRuntimeOn = want
            // Refused ONs never reach the snapshot, so the patch keeps the
            // official Node row next boot; the composition follows suit.
            const sync = await syncRuntimeSnapshot(ctx, { config, pythonRuntimeOn })
            nextPythonEffective = pythonRuntimeOn && sync.applied
            if (coverage) coverage.pythonRuntime = pythonRuntimeOn
            if (coverage) coverage.pythonIssue = sync.reason ?? ''
            console.log(sync.applied
              ? `${TAG} experimental Python backend switched ON — the PTC runtime is replaced on the next dsh start (the bundle patch is evaluated at boot)`
              : `${TAG} experimental Python backend switch is ON but not applied (${sync.reason}) — run_code keeps the official Node backend. ${PYTHON_GUIDANCE}`)
            changed = true
          }
        }
        if (!changed) return
        // The registry rejects a duplicate id (agent-preset-registry throws on
        // any definition already present), so the live generation must be
        // retired BEFORE the new composition mounts. If the new mount fails,
        // re-register the previous composition so the roster never loses the
        // preset and the knob states stay truthful.
        const prev = { pythonEffective }
        const previous = unregister
        await previous()
        try {
          unregister = await registerPreset(ctx, { gitBashActive, inlinePatched: coverage?.inlinePatched === true, skillsDir, hostExtras, opsPresent, peerPwshTool, era })
          pythonEffective = nextPythonEffective
        } catch (error) {
          unregister = await registerPreset(ctx, { gitBashActive, inlinePatched: coverage?.inlinePatched === true, skillsDir, hostExtras, opsPresent, peerPwshTool, era })
          throw error
        }
        if (coverage) coverage.pythonBackend = pythonEffective ? 'python' : 'node'
        console.log(TAG + ' setting flipped — preset re-registered, new sessions pick it up immediately')
      } catch (error) {
        console.log(TAG + ' setting re-registration failed: ' + (error && error.message ? error.message : error))
      }
    })
  } catch (error) {
    console.log(TAG + ' volatile-update wiring failed: ' + (error && error.message ? error.message : error))
  }
}

export async function apply(ctx, config) {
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
  // bounded (1s); the promise is awaited only where the mutable capability
  // object is needed to carry a later pythonRuntime flip.
  //
  // Probe the host generation FIRST — it decides both the row set AND whether
  // the Python backend exists at all, so the capability published to the peer
  // must already know the answer.
  let era = 'legacy'
  try {
    era = await probeHostEra(ctx)
  } catch {
    era = 'legacy'
  }
  const pythonIntent = pythonRuntimeOf(config ? valueOf(config.pythonRuntime) : undefined)
  const coveragePromise = publishPresetCoverage(ctx, era === 'legacy' ? pythonIntent : false)

  // The preset is registered through the declarative registry; this plugin
  // writes no directory preset.
  try {
    await runDeclarativeEra(ctx, config, await coveragePromise, era)
  } catch (error) {
    console.log(TAG + ' declarative registration failed: ' + (error && error.message ? error.message : error))
  }
}

// Test surface: pure helpers, no Cordis context required.
export const _internal = { PRESET_ID, COVERAGE_CAPABILITY, MARKER_FILE, DEFAULT_PYTHON_RUNTIME, PYTHON_RUNTIME_PACKAGE, RUNTIME_SNAPSHOT_FILE, classify, hashTree, installRegisterShim, valueOf, pythonRuntimeOf, runtimeSnapshotPath, readRuntimeSnapshot, writeRuntimeSnapshot, probePythonRuntime, syncRuntimeSnapshot, detectGitBash, publishPresetCoverage, probeHostExtras, probeHostEra }
