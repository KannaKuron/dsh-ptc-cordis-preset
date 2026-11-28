/**
 * dsh-ptc-cordis-preset — host half.
 *
 * A Creation mode built on top of PTC mode. DSH ships four presets:
 * `standard`, `ptc` (PTC mode — the standard agent with its tools presented
 * through the Code Mode SDK), `minimal`, and `cordis` (Creation mode — the
 * standard agent plus the self-referential Cordis toolset and preset-authoring
 * guidance). Creation mode is based on standard; this plugin contributes the
 * missing fourth combination: PTC mode PLUS the Creation-mode additions.
 *
 * HOW (declarative, dsh >= 0.2.3-alpha.1): directory presets are gone — the preset
 * is a definition registered through `ctx.agentPresets.register()` whose rows
 * come from src/composition.js (the committed, reviewable data: the shipped
 * `ptc` preset rows plus the `cordis` persona / `tool-cordis` row / skill
 * config). Progressive skills resolve live beside @deepseek-ai/dsh-agent-preset,
 * so preset-authoring guidance tracks the deployment instead of a frozen
 * snapshot. Registration happens once at startup; new sessions pick the
 * definition up immediately, sessions pinned to the preset keep their revision
 * until recomposed.
 *
 * On startup the plugin also cleans up the directory tree OLD versions of
 * this plugin materialized under ~/.dsh/.agent-presets/ptc-cordis — only
 * when the marker proves it untouched (user-modified / foreign trees are
 * left alone and reported; this host ignores them).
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
import { fileURLToPath } from 'node:url'

import { PRESET_META, pluginsFor, presetMetaFor } from './composition.js'

/**
 * The schemastery module, resolved LAZILY (v0.13.2): `@deepseek-ai/schemastery`
 * is a PEER — plain Node cannot resolve it from this package, only the host's
 * own resolution (the profile shared fallback) supplies it. A deployment whose
 * fallback lacks it used to fail the *static* import at the top of this file,
 * and the Loader treats a failed plugin import as a non-fatal skip
 * (`vendor/loader/src/config/entry.ts` `_init()`: logger.error + return, no
 * fiber) — the row then silently never mounted, which for THIS plugin means
 * the preset is never registered at all (no host half, no `dsh.client` scan,
 * no client bundle) while every host log stays green. Same all-green failure
 * class as dsh-better-workspace issue #9; verified with a fixture plugin whose
 * only difference was the static peer import. Deferring the import hides the
 * schema where the module is absent instead of killing the row.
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
 * Cooperation service this plugin publishes for dsh-gitbash-shell (v0.14.0,
 * their issue #7): the peer registers its own `创造模式 · Git Bash` variant by
 * default, which duplicates THIS preset once this one is materialized against
 * Git Bash. The peer's `suppressPeerCordis` switch (default OFF) drops that
 * variant while this service reports `gitBashActive: true`; the service is the
 * only place that answer exists, and it lands independent of row order.
 */
export const COVERAGE_CAPABILITY = 'ptcCordisPreset'

/**
 * Row Config = the settings surface on dsh >= 0.2.3-alpha.1 (values persist
 * under the row id; the patch row id is 'ptc-cordis'). Empty since v0.28.0:
 * the experimental Python backend this plugin used to switch to was removed
 * upstream, so no preset-owned setting remains. An empty schema serves NO
 * namespace, so the Plugins-page card must not depend on its own form being
 * "ready" — it registers from the slot and renders the peer switch alone.
 * Absent (undefined) when schemastery is unresolvable: cordis then passes the
 * row config through unvalidated instead of the whole row disappearing.
 */
export const Config = Schema === null ? undefined : Schema.object({})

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
// process hosting both the built-in Creation mode and ptc-cordis failed the
// SECOND mount ("Host Cordis inspect provider "Service" is already
// registered") — and the only alternative shape (a realm-private runner,
// v0.2.0) severed the browser bridge, because the browser half injects
// `remote.dynamicCordisRunner`, which resolves solely the host-plane
// instance. Two registrants of the SAME package produce identical manifests,
// so replacing the stored entry instead of throwing is behaviorally a no-op
// for consumers, and the identity-guarded disposer keeps teardown consistent.
// With this, both presets share the one host runner — exactly its designed
// multi-session usage — and approvals, client providers, client activation,
// and dynamic tools all stay on the real bridge (verified live, 2026-08).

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
 * Detect a mounted, enabled dsh-ops 0.5.0 stack. 0.5.0 ships exactly ONE
 * bundle row (`id`/`name` = `dsh-ops`) through `cordis.patch.yml`; the old
 * component and `dsh-ops-mode-*` rows are gone and are deliberately ignored
 * here. The row lives in the same loader registry every preset row mounts
 * from, so it is readable here without any dsh-ops contract — the same way
 * dsh-ops itself reads the `pwsh-sandbox` row.
 *
 * Presence has two effects in this plugin: the official `tool-pwsh` row is
 * kept (the shared shell story), and `pluginsFor` mounts the public
 * `dsh-ops/integration` entry so this preset actually receives the ops PTC
 * tools. dsh-ops 0.5.0 leaves unlisted custom presets alone by design.
 *
 * Any failure degrades to `{ present: false }` — the composition then keeps
 * the v0.25.0 behavior, never rejects the mount.
 * @param {object} ctx - the plugin's mounting context.
 * @returns {Promise<{present: boolean}>} whether the dsh-ops 0.5.0 row is
 *   mounted and enabled.
 */
export async function detectOpsPresence(ctx) {
  try {
    let present = false
    // v0.21.2 fix: `ctx.inject` starts a FIBER — the callback runs once the
    // 'loader' dependency is ready, i.e. after this function returns. The old
    // synchronous body registered the fiber and returned `present` immediately,
    // so it ALWAYS answered false (v0.20.0 regression, dsh-ops installed or
    // not). Awaiting the fiber restores the documented semantics: the value is
    // settled before the composition is assembled.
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
 * The FULL capability behind {@link detectGitBash} (v0.17.3). The peer's
 * `inlinePatched` flag (dsh-gitbash-shell v0.35.1+) means its inline tool
 * patch gives EVERY official preset Git Bash, so the roster suffix
 * `· Git Bash` no longer distinguishes anything and `presetMetaFor` must
 * return the plain name. Older peers lack the flag — the v0.14.0 wording
 * stands.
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
 * its own `cordis · Git Bash` variant (their issue #7). The Git Bash probe
 * runs FIRST so the published answer is final: the peer reacts to the service
 * appearing, so a value that flipped afterwards would be missed. Fire and
 * forget — a host without the peer pays one bounded probe at boot, never a
 * delayed plugin row.
 * @param {object} ctx - the plugin's mounting context.
 * @returns {Promise<void>} resolves once the service is provided (or failed).
 */
async function publishPresetCoverage(ctx) {
  try {
    const gitBashCapability = await detectGitBashCapability(ctx)
    const gitBashActive = gitBashCapability?.active === true
    // Additive (v0.17.3): forwarded from the peer's `inlinePatched` so the
    // registration path can drop the roster suffix while every official
    // preset already runs Git Bash.
    const inlinePatched = gitBashCapability?.inlinePatched === true
    // One object: the peer (dsh-gitbash-shell) reads the Git Bash side from it.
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

// ── declarative registration (dsh >= 0.2.3-alpha.1) ──────────────────────────
//
// A preset is a definition registered through agentPresets.register(); the
// directory materializer is gone. The cleanup below only removes the tree
// that pre-v0.25 versions of this plugin materialized for user data migration.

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
 * The legacy preset root on a register()-capable host, best effort: the
 * roster no longer exposes roots, so this resolves DSH_HOME the way the
 * shipped home-paths helper does and falls back to ~/.dsh. Only used to
 * clean up the directory tree THIS plugin materialized on older hosts.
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
 * Remove the stale materialized tree a previous (pre-0.1.7-host) version of
 * this plugin left behind, when it is still byte-identical to what we wrote
 * (the marker is the judge). User-modified and foreign trees stay untouched,
 * exactly like the materializer's own ownership rules.
 */
function cleanupLegacyTree() {
  const root = legacyPresetRoot()
  if (!root) return
  const target = join(root, PRESET_ID)
  const state = classify(target)
  if (state === 'unmodified') {
    try {
      rmSync(target, { recursive: true, force: true })
      console.log(TAG + ' removed the stale materialized preset at ' + target + ' (directory presets are no longer read on this host; the declarative registration replaces it)')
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
 * `timeContext` / `toolSchedule` / `pluginMarket` are the 0.2.1 rows: alpha.1
 * added a `time-context` row (durable clock readings) and a `tool-schedule`
 * row (the reminder tools) to every full-tool official preset, alpha.3
 * REMOVED the subagent schedule_* toolFilter deny, and alpha.4 appended a
 * `tool-plugin-market` row after `tool-plugin-manager`.
 *
 * `executorPlugin` marks the 0.2.2-alpha.2 tool-execution architecture: the
 * packages tool-executor-native/-ptc exist, PTC mounts the executor row
 * instead of the deprecated presentation selector, the subagent config
 * renamed `modelSelectionSettings` to `modelSelection` + opt-in
 * `modelDiscovery`, and list-agents folded into the control row.
 * `profileContext` is the host fact the manager/market rows gate on since
 * alpha.2 (`!!js "!ctx.get('profileContext')"`) — computed from the live
 * service, not the package set.
 *
 * A preset row whose package is absent rejects the WHOLE mount, so the rows
 * ride this probe: each is added only when its package resolves from the
 * HOST's module base — `ctx.baseUrl`, the exact base `prepareProfileEntries`
 * mounts preset rows from (agent-preset-registry/src/mount.ts), so the probe
 * can never disagree with the mounter. A missing package simply drops its row.
 * Probed once per boot; the profile's package set does not change under a
 * running host.
 * @param {object} ctx - cordis context (any fiber of the running host).
 * @param {Function} [resolve] - predicate override for tests; receives a
 *   package specifier, resolves like `require.resolve`, returns boolean.
 * @returns {Promise<{timeContext: boolean, toolSchedule: boolean,
 *   pluginMarket: boolean, office: boolean, profileContext: boolean}>}
 */
export async function probeHostExtras(ctx, resolve) {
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
  const [timeContext, toolSchedule, pluginMarket, office] = await Promise.all([
    Promise.resolve(safe(ok, '@deepseek-ai/dsh-time-context')).then(Boolean),
    Promise.resolve(safe(ok, '@deepseek-ai/dsh-tool-schedule')).then(Boolean),
    Promise.resolve(safe(ok, '@deepseek-ai/dsh-plugin-market/tools')).then(Boolean),
    Promise.resolve(safe(ok, '@deepseek-ai/dsh-tool-office')).then(Boolean),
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
  return { timeContext, toolSchedule, pluginMarket, office, profileContext }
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
 * The declarative era's registration core: compose the definition and
 * register it, returning the unregister function.
 * New sessions pick the roster entry up immediately; sessions pinned to the
 * preset keep their revision until recomposed.
 *
 * The display fields follow the Git Bash side (v0.14.0, issue #1): a
 * Git Bash-active preset says so in the roster, exactly like
 * dsh-gitbash-shell's own 「· Git Bash」 variants.
 */
async function registerPreset(ctx, { gitBashActive, inlinePatched, skillsDir, hostExtras = {}, opsPresent = false, peerPwshTool = false }) {
  const meta = presetMetaFor(gitBashActive, inlinePatched)
  const definition = {
    id: PRESET_META.id,
    name: meta.name,
    description: meta.description,
    order: PRESET_META.order,
    plugins: pluginsFor({ gitBashActive, inlinePatched, skillsDir, hostExtras, opsPresent, peerPwshTool }),
  }
  return ctx.agentPresets.register(definition)
}

/**
 * Declarative-era wiring: register once at startup and keep exactly one
 * registration alive for the plugin's lifetime. The composition is side-fixed;
 * the Python backend knob (and its volatile re-registration) was removed in
 * v0.28.0 together with the upstream backend.
 */
async function runDeclarativeEra(ctx, coverage) {
  cleanupLegacyTree()

  // Full capability (v0.20.1): beyond `active` we read the peer's additive
  // `pwshToolEnabled` (dsh-gitbash-shell v0.40.3+) — the masking layer's own
  // verdict. Older peers omit the field; `=== true` degrades to false and
  // the composition keeps the v0.20.0 behavior.
  const peerGitBash = await detectGitBashCapability(ctx)
  const gitBashActive = peerGitBash?.active === true
  const peerPwshTool = peerGitBash?.pwshToolEnabled === true
  const skillsDir = await resolveSkillsDir()
  const hostExtras = await probeHostExtras(ctx)
  // Boot-once probe (same lifecycle as hostExtras): the bundle patch rows are
  // in the loader by plugin-mount time, and a plugin install/uninstall
  // restarts the host anyway, so there is no live path that would stale it.
  // v0.21.2: await — the probe is fiber-backed (see detectOpsPresence).
  const opsProbe = await detectOpsPresence(ctx)
  const opsPresent = opsProbe.present
  const unregister = await registerPreset(ctx, { gitBashActive, inlinePatched: coverage?.inlinePatched === true, skillsDir, hostExtras, opsPresent, peerPwshTool })
  const probedRows = [
    hostExtras.timeContext && 'time-context',
    hostExtras.toolSchedule && 'tool-schedule',
    hostExtras.pluginMarket && 'plugin-market',
    hostExtras.office && 'office',
  ].filter(Boolean)
  console.log(TAG + " preset '" + PRESET_ID + "' registered declaratively (workflow tool permanently off, matching the official ptc preset" + (gitBashActive ? ', Git Bash rows' : '') + (opsPresent ? ', dsh-ops 0.5.0 present — integration row mounted, pwsh row kept' : '')
    + (peerPwshTool ? ', peer pwsh switch ON — pwsh row kept' : '') + (probedRows.length ? ', optional rows: ' + probedRows.join(' + ') : '') + ')')
  ctx.effect(() => () => { void unregister() }, 'dsh-ptc-cordis-preset: declarative preset registration')
}

export async function apply(ctx) {
  // The shim rides along every mount of this plugin — including the quiet
  // startup path — and degrades silently to v0.3.0's bare behavior when the
  // upstream shape is anything other than what we verified.
  //
  // INSTALL TIMING (0.6.3 fix): the host runner row activates AFTER this
  // plugin's row, so the old one-shot `installRegisterShim(ctx.get('cordisInspect'))`
  // sampled a service that was not provided yet, silently installed nothing,
  // and every later mount of a second cordis-mode preset kept dying with
  // `Host Cordis inspect provider "Service" is already registered` for the
  // rest of the process (observed 2026-08: shim never wrapped in a real boot,
  // collision still live even with no Creation session open). `ctx.inject`
  // schedules the install for the moment the service actually appears —
  // independent of row activation order, and still a no-op in a runner-less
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

  // ── cooperation capability for dsh-gitbash-shell (v0.14.0, their #7) ─────
  // Published before registration, so the peer's dedupe decision never depends
  // on row activation order. The probe is bounded (1s).
  const coveragePromise = publishPresetCoverage(ctx)

  // The preset is registered through the dsh >= 0.2.2 declarative registry;
  // there is no directory materializer any more.
  try {
    await runDeclarativeEra(ctx, await coveragePromise)
  } catch (error) {
    console.log(TAG + ' declarative registration failed: ' + (error && error.message ? error.message : error))
  }
}

// Test surface: pure helpers, no Cordis context required.
export const _internal = { PRESET_ID, COVERAGE_CAPABILITY, MARKER_FILE, classify, hashTree, installRegisterShim, detectGitBash, publishPresetCoverage, probeHostExtras }
