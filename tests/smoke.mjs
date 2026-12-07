// Smoke tests for dsh-ptc-cordis-preset — pure helper level, no Cordis
// runtime needed. Run: npm test (node --test tests/smoke.mjs)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _internal, name as pluginName, inject as pluginInject } from '../src/index.js'

const { PRESET_ID, MARKER_FILE, classify, hashTree, installRegisterShim } = _internal

const presetAsset = readFileSync(new URL('../assets/preset.yml', import.meta.url), 'utf8')

function tmp() {
  return mkdtempSync(join(tmpdir(), 'ptc-cordis-test-'))
}

function fakeRegistry() {
  const providers = new Map()
  const reg = {
    providers,
    register(registration) {
      if (!registration || !registration.manifest || typeof registration.manifest.id !== 'string') {
        throw new TypeError('invalid manifest')
      }
      const { id } = registration.manifest
      if (providers.has(id)) throw new Error(`Host Cordis inspect provider "${id}" is already registered`)
      const stored = { ...registration }
      providers.set(id, stored)
      return () => { if (providers.get(id) === stored) providers.delete(id) }
    },
  }
  return reg
}
const manifest = (id) => ({ manifest: { id, methods: [] }, query: async () => ({}) })

test('plugin shape: namespace exports and agentPresets injection', () => {
  assert.equal(pluginName, 'dsh-ptc-cordis-preset')
  assert.ok(pluginInject.includes('agentPresets'))
})

test('preset metadata asset has display name and description', () => {
  assert.match(presetAsset, /name: PTC 创造模式/)
  assert.match(presetAsset, /description: \S/)
  assert.doesNotMatch(presetAsset, /order:/) // user presets never carry roster order
})

test('hashTree covers nested files but never the marker itself', () => {
  const root = tmp()
  try {
    mkdirSync(root, { recursive: true })
    writeFileSync(join(root, 'a.txt'), 'a')
    mkdirSync(join(root, 'sub'))
    writeFileSync(join(root, 'sub', 'b.txt'), 'b')
    writeFileSync(join(root, MARKER_FILE), '{}')
    const hashes = hashTree(root)
    assert.deepEqual(Object.keys(hashes).sort(), ['a.txt', 'sub/b.txt'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('shim: without it, a duplicate same-id registration throws (baseline)', () => {
  const reg = fakeRegistry()
  reg.register(manifest('Service'))
  assert.throws(() => reg.register(manifest('Service')), /is already registered/)
})

test('shim: original-first — first registration and unrelated errors pass through untouched', () => {
  const reg = fakeRegistry()
  const { installed } = installRegisterShim(reg)
  assert.equal(installed, true)
  const dispose = reg.register(manifest('Service'))
  assert.ok(reg.providers.has('Service'))
  dispose()
  assert.ok(!reg.providers.has('Service'))
  reg.register(manifest('Service'))
  // a malformed registration must still throw (the original path's error)
  assert.throws(() => reg.register({ query: null }), /invalid manifest/)
})

test('shim: duplicate same-id registration replaces the entry instead of throwing', () => {
  const reg = fakeRegistry()
  installRegisterShim(reg)
  reg.register(manifest('Service'))
  const dispose2 = reg.register(manifest('Service')) // v0.3.0 died here
  assert.ok(reg.providers.has('Service'))
  dispose2()
  assert.ok(!reg.providers.has('Service')) // identity-guarded: removed its own entry
})

test('shim: identity-guarded disposers never delete a successor entry', () => {
  const reg = fakeRegistry()
  installRegisterShim(reg)
  const d1 = reg.register(manifest('Service'))
  const d2 = reg.register(manifest('Service'))
  d1() // first disposer must not touch the second entry
  assert.ok(reg.providers.has('Service'))
  d2()
  assert.ok(!reg.providers.has('Service'))
})

test('shim: install is idempotent, restore puts the original back', () => {
  const reg = fakeRegistry()
  const a = installRegisterShim(reg)
  assert.equal(a.installed, true)
  const b = installRegisterShim(reg)
  assert.equal(b.installed, false) // no double wrap
  a.restore()
  reg.register(manifest('Service'))
  assert.throws(() => reg.register(manifest('Service')), /is already registered/) // throw is back
})

test('shim: refuses unknown shapes without touching anything', () => {
  for (const bad of [undefined, null, {}, { register: () => {} }, { providers: new Map() }]) {
    const r = installRegisterShim(bad)
    assert.equal(r.installed, false)
    r.restore() // no-op, never throws
  }
})

// ── dsh-gitbash-shell cooperation ───────────────────────────────────────────

test('git bash metadata variant exists with a suffixed name', () => {
  const meta = readFileSync(new URL('../assets/preset.gitbash.yml', import.meta.url), 'utf8')
  assert.match(meta, /name: PTC 创造模式 · Git Bash/)
  assert.match(meta, /Shell 使用 Git Bash/)
  assert.doesNotMatch(meta, /order:/)
})

test('client half is a ModuleLoader bundle with baseline requires only', () => {
  const src = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')
  // one ModuleLoader load, id = package name
  assert.match(src, /window\.__ModuleLoader__\.load\(\{\s*id: "dsh-ptc-cordis-preset"/)
  // the factory MUST return module.exports (the 0.10.1 lesson, shared with
  // dsh-gitbash-shell / dsh-agent-lang: omitting it materializes undefined)
  assert.match(src, /return module\.exports;/)
  // require whitelist: react + ui-primitives only
  const requires = [...src.matchAll(/require\("([^"]+)"\)/g)].map((m) => m[1])
  for (const name of requires) {
    assert.ok(
      name === 'react' || name === '@deepseek-ai/dsh-client-ui-primitives',
      `unexpected require: ${name}`,
    )
  }
  assert.ok(requires.includes('react') && requires.includes('@deepseek-ai/dsh-client-ui-primitives'))
  // dsh >= 0.2.3-alpha.4 has one settings face: configForms. It is hard-injected,
  // like the official client plugins, so the card never depends on a
  // timing probe.
  assert.match(src, /exports\.inject = \["locale", "slots", "configForms"\]/)
  assert.doesNotMatch(src, /settingsScope/)
  // two-stage slot registration (the 0.10.3 lesson): slots.inject(hole, cb)
  // whose body RETURNS slots.register(...)
  assert.doesNotMatch(src, /settings\.plugin\.item/, 'the legacy settings-list seat must stay gone')
  // the card is keyed by the same namespace the host half serves
  assert.match(src, /var NS = "ptc-cordis"/)
  assert.match(src, /var forms = ctx\.configForms;/)
  assert.match(src, /scope = forms\.get\(NS\)/)
  // no import / JSX / TS syntax
  assert.doesNotMatch(src, /\bimport\s/)
  assert.doesNotMatch(src, /<[A-Z][A-Za-z]*\s*\/>/)
  assert.doesNotMatch(src, /:\s*(string|boolean|number)\b/)
})

test('client dictionaries stay key-aligned (zh/en)', () => {
  const src = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')
  const grab = (name) => {
    const m = src.match(new RegExp('var ' + name + ' = \\{([\\s\\S]*?)\\n\\t\\t\\};'))
    assert.ok(m, 'dictionary ' + name + ' not found')
    return [...m[1].matchAll(/"([^"]+)":/g)].map((x) => x[1]).sort()
  }
  const zh = grab('zh')
  const en = grab('en')
  assert.deepEqual(zh, en)
  assert.ok(zh.length >= 6, 'expected at least the base card keys')
})

test('every shipped dictionary carries the same key set as zh', () => {
  // A third-language block is preceded by a marker comment naming its tag, so
  // the blocks can be sliced without parsing the file (the dsh-ide-git shape).
  // Equality matters because a key missing from a dictionary falls back to
  // English at lookup time — a silent half-translated card, which is exactly
  // what this catches.
  const src = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')
  // the value must be a quoted string, so the locale-entry line ("zh-hk": {)
  // is not mistaken for a key
  const keyLines = (segment) => [...segment.matchAll(/^\s+"([^"]+)": "/gm)].map((match) => match[1]).sort()
  const zhKeys = keyLines(src.slice(src.indexOf('var zh = {'), src.indexOf('var en = {')))
  assert.ok(zhKeys.length >= 6, 'the zh dictionary looks truncated: ' + zhKeys.length)

  const parts = src.split('/* locale: ')
  assert.ok(parts.length - 1 >= 19, 'expected the nineteen third-language dictionaries, saw ' + (parts.length - 1))
  const tags = []
  for (let index = 1; index < parts.length; index += 1) {
    const tag = parts[index].slice(0, parts[index].indexOf(' */'))
    tags.push(tag)
    assert.deepEqual(keyLines(parts[index]), zhKeys, 'dictionary ' + tag + ' does not match the zh key set')
  }
  // the shipped catalogue: zh/en plus these nineteen, in file order
  assert.deepEqual(tags, [
    'zh-hk', 'zh-tw', 'zh-mo', 'ja', 'ko', 'de', 'fr', 'ru', 'pt', 'it',
    'nl', 'pl', 'sv', 'tr', 'id', 'vi', 'ar', 'hi', 'th',
  ])
  // every shipped dictionary rides the one DSH registration
  assert.match(src, /ctx\.locale\.register\(DICT_NS, Object\.assign\(\{ zh: zh, en: en \}, LOCALES\)\)/)
  // the lookup stays LIVE: resolved per call (cached per tag), plus a locale
  // subscription so a language switch repaints the card instead of waiting for
  // the next page load
  assert.match(src, /function dictionaryFor\(active\)/)
  assert.match(src, /function activeLocaleOf\(ctx\)/)
  assert.match(src, /function translatorOf\(ctx\)/)
  assert.match(src, /locale\.subscribe\(/)
})

test('manifest and package versions stay in sync', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  const manifest = JSON.parse(readFileSync(new URL('../dsh.plugin.json', import.meta.url), 'utf8'))
  assert.equal(pkg.version, manifest.version)
  // the client entry is declared for the loader and the files list ships it
  assert.equal(pkg.exports['./client'], './src/client.js')
  assert.ok(pkg.files.includes('src'))
  // The client half's prefetch edges, exactly — locale + primitives + slots +
  // settings. ui-primitives is a dynamic client package on 0.2.3-alpha.4
  // (immediately: true), so the top-level require needs its own edge: the
  // loader must have the row before this bundle evaluates.
  assert.deepEqual(pkg.dsh.client.inject, [
    '@deepseek-ai/dsh-client-locale',
    '@deepseek-ai/dsh-client-ui-primitives',
    '@deepseek-ai/dsh-client-ui-slots',
    '@deepseek-ai/dsh-client-ui-settings',
  ])
  assert.equal(pkg.dsh?.client?.platform, 'web')
})

test('package manifest declares the dsh peer the compatibility gate reads', () => {
  // dsh 0.2.3-alpha.4 enforces exactly one thing at install and boot
  // (packages/boot/app-boot/src/plugin-compatibility.ts): every
  // peerDependencies entry named `@deepseek-ai/dsh` or `@deepseek-ai/dsh-*`,
  // compared with prereleases participating. A manifest with no such peer is
  // never validated at all, which is how this plugin used to be invisible to
  // the gate. The range mirrors engines.dsh and stays open-ended: 0.2.3-alpha.4
  // is the single-generation floor (v0.29.0), and an upper bound would only
  // disable the plugin on the next dsh line before any real break was observed.
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  assert.equal(pkg.peerDependencies['@deepseek-ai/dsh'], '>=0.2.3-alpha.4')
  assert.equal(pkg.engines.dsh, '>=0.2.3-alpha.4')
  assert.equal(pkg.engines.node, '>=24.9.0')
  // OPTIONAL keeps the gate intact while removing the install hazard: the gate
  // reads peerDependencies only, but a package manager with autoInstallPeers
  // (pnpm's default) would resolve the range against the registry, and every
  // published @deepseek-ai/dsh version is a prerelease that a plain range
  // excludes (ERR_PNPM_NO_MATCHING_VERSION).
  assert.equal(pkg.peerDependenciesMeta?.['@deepseek-ai/dsh']?.optional, true)
})
test('client registers the Plugins-page settings seat (single seat)', () => {
  const text = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')
  assert.doesNotMatch(text, /settings\.plugin\.item/, 'the legacy settings-list seat must stay gone')
  assert.match(text, /slots\.inject\("plugins\.bundle\.config"/)
  assert.match(text, /key: "dsh-ptc-cordis-preset"/, 'the Plugins-page seat is keyed by the PACKAGE name')
})

// ── dsh 0.2.3-alpha.4 declarative era ───────────────────────────────────────────

test('composition module: rows stay on the creation side and split by gitbash capability', async () => {
  const { pluginsFor, PRESET_META } = await import('../src/composition.js')
  assert.equal(PRESET_META.id, 'ptc-cordis')
  assert.equal(PRESET_META.name, 'PTC 创造模式')
  const row = (rows, id) => rows.find((r) => r.id === id)
  {
    // dsh >= 0.2.3-alpha.4 is the only generation: the explicit registry row, no
    // presentation fallback, and manager/market driven by the live profile.
    const rows = pluginsFor({ gitBashActive: false, skillsDir: '/x/skills' })
    assert.deepEqual(row(rows, 'tool-registry-ptc'), { id: 'tool-registry-ptc', name: '@deepseek-ai/dsh-tool-registry-ptc' })
    assert.equal(row(rows, 'tool-presentation'), undefined)
    assert.equal(row(rows, 'tool-cordis').name, '@deepseek-ai/dsh-tool-cordis')
    assert.equal(row(rows, 'present').name, '@deepseek-ai/dsh-tool-present')
    assert.equal(row(rows, 'skill-filesystem').config.customSkillDirs[0], '/x/skills')
    // Both engine rows are PERMANENTLY disabled, byte-for-byte the official
    // 'ptc' patch's shape (PTC itself is the workflow engine; the rows stay so
    // re-alignment diffs stay row-for-row).
    const delegationRows = row(rows, 'delegation').config
    assert.equal(row(delegationRows, 'workflow-ptc').name, '@deepseek-ai/dsh-workflow-ptc')
    assert.equal(row(delegationRows, 'workflow-ptc').disabled, true)
    assert.equal(row(delegationRows, 'tool-workflow').disabled, true)
    assert.equal(row(delegationRows, 'tool-ralph'), undefined)
    // No profileContext means the PTC side: both plugin rows are off.
    assert.equal(row(rows, 'tool-plugin-manager').disabled, true)
    // the official minimal persona; NO suffix — `{{cwd}}` is unregistered
    // on dsh >= 0.2.1-alpha.2 (issue #16)
    assert.equal(row(rows, 'persona').config.prefix, 'You are a coding agent powered by the {{model}} model. You help the user customize DeepSeek Harness itself.')
    assert.equal('suffix' in row(rows, 'persona').config, false)
  }
  const win = process.platform === 'win32'
  const plain = pluginsFor({ gitBashActive: false, skillsDir: undefined })
  // Without the gitbash cooperation the shell rows are the SHIPPED preset's:
  // `disabled: !!js process.platform === 'win32'` for bash and
  // `disabled: !!js process.platform !== 'win32'` for pwsh — i.e. pwsh off
  // everywhere but Windows, in official ptc/cordis/standard alike. The
  // fixture-backed alignment tests below hold that against the real capture.
  assert.equal(row(plain, 'tool-bash').disabled === true, win)
  assert.equal(row(plain, 'tool-pwsh').disabled === true, !win)
  // On the live profile both plugin rows stay on; the explicit executor and
  // the folded subagent shape are the only generation left.
  const profileCtx = pluginsFor({ gitBashActive: false, skillsDir: undefined, hostExtras: { profileContext: true, pluginMarket: true } })
  const profileDelegation = row(profileCtx, 'delegation').config
  assert.equal(profileDelegation.some((r) => r.id === 'tool-subagent-list-agents'), false)
  assert.deepEqual(row(profileDelegation, 'tool-subagent').config, { provider: 'spawn', toolName: 'subagent', modelSelection: true, modelDiscovery: true })
  assert.equal(row(profileDelegation, 'tool-subagent').config.modelSelectionSettings, undefined)
  assert.equal(row(profileCtx, 'tool-registry-ptc').name, '@deepseek-ai/dsh-tool-registry-ptc')
  assert.equal(row(profileCtx, 'tool-plugin-manager').disabled, undefined)
  assert.equal(row(profileCtx, 'tool-plugin-market').disabled, undefined)
  const noProfile = pluginsFor({ gitBashActive: false, skillsDir: undefined, hostExtras: { profileContext: false, pluginMarket: true } })
  assert.equal(row(noProfile, 'tool-plugin-manager').disabled, true)
  assert.equal(row(noProfile, 'tool-plugin-market').disabled, true)
  // without a resolved skills dir the row carries NO config key at all —
  // the shipped ptc shape (an empty array would be a lie:
  // the row would advertise a root list nothing resolved)
  assert.equal(row(plain, 'skill-filesystem').config, undefined)
  const gb = pluginsFor({ gitBashActive: true, skillsDir: undefined })
  // gitbash cooperation (an active Git Bash stack, which dsh-gitbash-shell
  // reports on Windows only): bash on, pwsh replaced —
  // assets/agent.cordis*.gitbash.yml ships exactly `disabled: false` / `true`.
  assert.notEqual(row(gb, 'tool-bash').disabled, true)
  assert.equal(row(gb, 'tool-pwsh').disabled, true)
  // v0.20.0: with dsh-ops mounted the masking handoff (`hidePwsh &&
  // !opsPresent`) keeps the official presets' pwsh row, so this side follows
  // suit — the official row runs `pwsh -Command` through the bash seam under
  // the peer's translation layer, the same shape official presets ship.
  const gbOps = pluginsFor({ gitBashActive: true, skillsDir: undefined, opsPresent: true })
  assert.notEqual(row(gbOps, 'tool-bash').disabled, true)
  // ...and pwsh follows the OFFICIAL preset shape (`disabled: !win`) — on
  // Windows the official row shows, on POSIX it stays off, exactly like the
  // official presets' own `!!js process.platform !== 'win32'`.
  assert.equal(row(gbOps, 'tool-pwsh').disabled === true, !win)
  // ...and a disabled dsh-ops row (user toggled the plugin off) does NOT flip
  // the rule back on — only a mounted, enabled stack counts.
  const gbOpsOff = pluginsFor({ gitBashActive: true, skillsDir: undefined, opsPresent: false })
  assert.equal(row(gbOpsOff, 'tool-pwsh').disabled, true)
  // v0.20.1: the peer's `gitBash.pwshToolEnabled` (dsh-gitbash-shell v0.40.3+)
  // is the masking layer's EXACT verdict — the user turned the pwsh row ON by
  // hand. Same "worth keeping" signal as opsPresent; releases the disablement
  // the same way. macOS assertion discipline: compare against `!win`.
  const gbPwshOn = pluginsFor({ gitBashActive: true, skillsDir: undefined, opsPresent: false, peerPwshTool: true })
  assert.equal(row(gbPwshOn, 'tool-pwsh').disabled === true, !win)
  // ...and the field is additive: omitted (older peer) keeps the v0.20.0 rule.
  const gbPwshAbsent = pluginsFor({ gitBashActive: true, skillsDir: undefined, opsPresent: false })
  assert.equal(row(gbPwshAbsent, 'tool-pwsh').disabled, true)
  // groups keep the official isolate shape
  const delegation = plain.find((r) => r.id === 'delegation')
  assert.equal(delegation.group, true)
  assert.equal(delegation.isolate.workflowEngine, true)
  assert.ok(Array.isArray(delegation.config))
})

// ── declarative metadata follows the Git Bash side (issue #1) ────────────────

test('declarative roster metadata follows the git bash side and mirrors the committed twin', async () => {
  const { PRESET_META, presetMetaFor } = await import('../src/composition.js')
  const plain = presetMetaFor(false)
  const gitbash = presetMetaFor(true)
  // the plain side is unchanged (the roster entry keeps its long-standing name)
  assert.equal(plain.name, PRESET_META.name)
  assert.equal(plain.description, PRESET_META.description)
  // the Git Bash side says so, in the same style as dsh-gitbash-shell's variants
  assert.equal(gitbash.name, 'PTC 创造模式 · Git Bash')
  assert.match(gitbash.description, /Shell 使用 Git Bash/)
  // SINGLE SOURCE for the NAME: the live roster's Git Bash string IS the
  // committed twin's (assets/preset.gitbash.yml still feeds the legacy
  // materializer, so a drift here would hand the two host eras different
  // names for the same preset).
  const asset = readFileSync(new URL('../assets/preset.gitbash.yml', import.meta.url), 'utf8')
  const assetLine = (key) => {
    const match = new RegExp(`^${key}: (.*)$`, 'm').exec(asset)
    assert.ok(match, `assets/preset.gitbash.yml carries ${key}`)
    return match[1].trim()
  }
  assert.equal(gitbash.name, assetLine('name'))
  // The DESCRIPTION keeps the declarative era's wording (v0.13.0 wrote its own
  // roster copy; the assets keep the materialization-era text for old hosts)
  // and only gains the capability marker the asset twin also carries.
  assert.equal(gitbash.description, `${PRESET_META.description}(Shell 使用 Git Bash)`)
  assert.ok(assetLine('description').endsWith('(Shell 使用 Git Bash)'))
  // and the declarative registration is the caller that consumes it
  const source = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8')
  assert.match(source, /const meta = presetMetaFor\(gitBashActive, inlinePatched\)/)
  // v0.17.3: while the peer's inline tool patch is live (dsh-gitbash-shell
  // v0.35.1+), EVERY official preset runs Git Bash — the suffix would not
  // distinguish anything, so the flag wins over gitBashActive and the roster
  // goes back to the plain name. The committed twin asset stays untouched.
  const patched = presetMetaFor(true, true)
  assert.equal(patched.name, PRESET_META.name)
  assert.equal(patched.description, PRESET_META.description)
  assert.equal(presetMetaFor(true, false).name, PRESET_META.gitBash.name,
    'an older peer without the flag keeps the v0.14.0 wording')
})

test('coverage capability answers dsh-gitbash-shell', async () => {
  const { COVERAGE_CAPABILITY, publishPresetCoverage, PRESET_ID: id } = _internal
  assert.equal(COVERAGE_CAPABILITY, 'ptcCordisPreset')
  const provided = []
  const effects = []
  await publishPresetCoverage({
    get: (name) => (name === 'gitBash' ? { active: true, bashPath: 'C:/Program Files/Git/bin/bash.exe' } : undefined),
    provide: (name, value) => { provided.push([name, value]); return () => {} },
    effect: (fn) => { effects.push(fn) },
  })
  assert.deepEqual(provided, [[COVERAGE_CAPABILITY, { id: 'ptc-cordis', gitBashActive: true, inlinePatched: false }]])
  // a v0.35.1+ peer (inlinePatched: true) is forwarded verbatim so the
  // registration path can drop the roster suffix
  const patchedProvided = []
  await publishPresetCoverage({
    get: (name) => (name === 'gitBash' ? { active: true, inlinePatched: true, bashPath: 'C:/Program Files/Git/bin/bash.exe' } : undefined),
    provide: (name, value) => { patchedProvided.push([name, value]); return () => {} },
    effect: (fn) => { effects.push(fn) },
  })
  assert.deepEqual(patchedProvided, [[COVERAGE_CAPABILITY, { id: 'ptc-cordis', gitBashActive: true, inlinePatched: true }]])
  assert.equal(id, 'ptc-cordis')
  // the disposer rides the plugin fiber — one per publish call
  assert.equal(effects.length, 2)
  // a host without dsh-gitbash-shell still gets the service, reported inactive —
  // the peer must never read "absent" as "nothing to dedupe" by accident
  const inactive = []
  await publishPresetCoverage({ get: () => undefined, provide: (name, value) => { inactive.push([name, value]); return () => {} }, effect: () => {} })
  assert.deepEqual(inactive, [[COVERAGE_CAPABILITY, { id: 'ptc-cordis', gitBashActive: false, inlinePatched: false }]])
})

test('host half: empty Config declares no preset-owned setting', async () => {
  const mod = await import('../src/index.js')
  assert.equal(typeof mod.Config, 'function')
  assert.equal(mod.valueOf, undefined)
  const hostSource = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8')
  // Lazy peer import: a static one makes an unresolvable schemastery kill the
  // whole row silently (Loader skips a failed plugin import non-fatally), and
  // for this plugin that means the preset is never registered at all.
  assert.match(hostSource, /await import\('@deepseek-ai\/schemastery'\)/)
  assert.doesNotMatch(hostSource, /^import Schema from '@deepseek-ai\/schemastery'/m)
  // v0.28.0: the upstream Python backend is gone, so the row owns no setting.
  // An empty schema serves no namespace; the card must register from its slot
  // and render the peer switch without its own form being ready.
  assert.match(hostSource, /export const Config = Schema === null \? undefined : Schema\.object\(\{\}\)/)
  assert.doesNotMatch(hostSource, /pythonRuntime|pythonBin|pythonBackend|PEER_PYTHON|CPython/)
  assert.doesNotMatch(hostSource, /loader\/volatile-update/)
  assert.doesNotMatch(hostSource, /volatile\(\)/)
  // one registration path only: agentPresets.register() exists on every host
  // in this generation, so there is no era branch to probe.
  assert.doesNotMatch(hostSource, /typeof ctx\.agentPresets\.register === 'function'/)
  assert.match(hostSource, /await runDeclarativeEra\(ctx, await coveragePromise\)/)
})

test('client half: single settings acquisition through configForms', () => {
  const clientSource = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')
  assert.match(clientSource, /exports\.inject = \["locale", "slots", "configForms"\]/)
  assert.doesNotMatch(clientSource, /settingsScope/)
  assert.doesNotMatch(clientSource, /ctx\.inject\(/)
  assert.match(clientSource, /var forms = ctx\.configForms;/)
  assert.match(clientSource, /forms\.get\(NS\)/)
  // v0.28.0: the empty Config serves no namespace, so the card must render
  // from the slot alone. It stays suppressed only when neither its own form
  // nor the peer row is ready (nothing left to show).
  assert.match(clientSource, /var peerReady = peerSnap\.status === "ready";/)
  assert.match(clientSource, /if \(snap\.status !== "ready" && !peerReady\) return null;/)
  // The Plugins page renders this seat with view:'page'; the wrapper must
  // forward it or the card falls back to the collapsed list shape.
  assert.match(clientSource, /view: props\.view/)
})

test('package meta: display assets and the renamed patch row', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  assert.equal(pkg.icon, './icon.svg')
  assert.equal(pkg.exports['./locale/*.json'], './locale/*.json')
  assert.ok(pkg.files.includes('locale'))
  assert.ok(pkg.files.includes('icon.svg'))
  readFileSync(new URL('../icon.svg', import.meta.url), 'utf8')
  for (const tag of ['en', 'zh']) {
    const meta = JSON.parse(readFileSync(new URL(`../locale/${tag}.json`, import.meta.url), 'utf8'))
    assert.equal(typeof meta.meta?.title, 'string')
    assert.equal(typeof meta.meta?.description, 'string')
  }
  const patch = readFileSync(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
  assert.match(patch, /id: ptc-cordis$/m)
  assert.doesNotMatch(patch, /id: ptc-cordis-preset/)
})

// ── declarative rows vs the shipped preset (the cell-by-cell lock) ──────────
// The capture is the shipped 0.2.3-alpha.4 preset patches (parsed with the
// loader's own YAML dialect, `!!js` evaluated for a profile host) — see the
// header of that file. It exists because the drift that matters is always
// "our rows × the shipped rows", never our own diff: v0.13.1 reviewed the
// ptc-era assets cell by cell while composition.js quietly turned the shipped
// `disabled: !!js platform !== 'win32'` pwsh row into a literal and dropped
// the tool off Windows.
//
// v0.29.0+ is single-generation: 0.2.3-alpha.4 uses tool-registry-ptc +
// modelSelection + modelDiscovery and folds list-agents into the control row.
const officialRows = JSON.parse(readFileSync(new URL('./fixtures/official-preset-rows.0.2.3-alpha.4.json', import.meta.url), 'utf8'))

/** Row ids whose captured `disabled` came from a platform condition (see the generator). */
function platformConditionalsOf(capture) {
  return new Set([
    ...(capture.conditionalDisabled?.cordis ?? []),
    ...(capture.conditionalDisabled?.ptc ?? []),
  ])
}

/** Shape used for comparison: the fields the Loader reads.
 * A platform condition captured on another OS is not a contract this run can
 * judge, so its `disabled` cell drops out of BOTH sides instead of failing.
 * @param row - declared row from either side.
 * @param id - flattened identity (`parent/child`) used for the platform lookup.
 * @param capture - the fixture the row came from (platform context).
 */
function rowShape(row, id = row.id, capture = officialRows) {
  const platformLocked = capture.evaluatedFor?.platform !== process.platform && platformConditionalsOf(capture).has(id)
  return {
    id: row.id,
    name: row.name,
    ...(platformLocked ? {} : { disabled: row.disabled === true }),
    group: row.group === true,
    ...(row.isolate === undefined ? {} : { isolate: row.isolate }),
    ...(row.config === undefined ? {} : { config: row.config }),
  }
}

/** Key-order-insensitive clone: YAML key order is an artefact, not a contract. */
function canon(value) {
  if (Array.isArray(value)) return value.map(canon)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canon(value[key])]))
  }
  return value
}

/**
 * Comparison-level strip for the ONE intentional divergence from the shipped
 * captures: the persona suffix clause. dsh 0.2.1-alpha.2 dropped the `cwd`
 * prompt variable (upstream 79bd3d8da7) and removed the clause from every
 * official preset (2eb058d887); keeping the clause kills the whole turn
 * BEFORE any model request on that host (dsh-gitbash-shell#16), so this
 * plugin omits it on every host generation — the era comparisons run minus
 * this clause, and the regression lock below pins the omission itself.
 */
/**
 * Comparison-level cleanup applied to BOTH sides of every era comparison:
 * ① the persona suffix clause and ② the three rows the official presets
 * RETIRED in 0.2.1-alpha.2 (upstream 8ed0b530ed — the codex / claude-code
 * provider placeholders moved to on-demand official plugin bundles and the
 * always-disabled ralph row was dropped outright). Both are dead weight on
 * 0.2.3-alpha.4 (the clause throws, the rows are gone), so this plugin omits
 * them and the comparison strip keeps older captures comparable.
 */
const RETIRED_ROW_IDS = new Set(['tool-subagent-codex', 'tool-subagent-claude-code', 'tool-ralph'])
function stripForComparison(rows) {
  return rows
    .filter((row) => !RETIRED_ROW_IDS.has(row.id))
    .map((row) => {
      if (row.id === 'persona' && row.config && 'suffix' in row.config) {
        const { suffix, ...config } = row.config
        return { ...row, config }
      }
      if (Array.isArray(row.config)) return { ...row, config: stripForComparison(row.config) }
      return row
    })
}

test('declarative rows mirror the shipped cordis preset cell by cell', async () => {
  const { pluginsFor } = await import('../src/composition.js')
  // hostExtras mirrors a profile host — the shipped rows stay byte-aligned,
  // none drifts.
  const capture = officialRows
  const hostExtras = { timeContext: true, toolSchedule: true, pluginMarket: true, office: true, profileContext: true }
  const union = new Set(['tool-registry-ptc', 'tool-document'])
  const ours = pluginsFor({ gitBashActive: false, skillsDir: '/x/skills', hostExtras })
  // the union's defining row: the PTC executor on top of Creation.
  // The two workflow rows are a deliberate PRODUCT divergence from the
  // official cordis preset (the plugin never offers the workflow tool); their
  // permanent-off shape is pinned in the side-split test above.
  const sideFixed = new Set(['delegation/workflow-ptc', 'delegation/tool-workflow'])
  const flat = (rows, prefix = '') => rows.flatMap((r) => [
    [`${prefix}${r.id}`, canon(rowShape(r, `${prefix}${r.id}`, capture))],
    ...(Array.isArray(r.config) ? flat(r.config, `${prefix}${r.id}/`) : []),
  ])
  const shipped = flat(stripForComparison(capture.cordis)).filter(([id]) => !union.has(id) && !sideFixed.has(id))
  const mine = flat(stripForComparison(ours)).filter(([id]) => !union.has(id) && !sideFixed.has(id))
  assert.deepEqual(mine.map(([id]) => id), shipped.map(([id]) => id), 'row order must match the shipped 0.2.3-alpha.4 preset')
  for (const [id, expected] of shipped) {
    const actual = mine.find(([key]) => key === id)[1]
    // skill-filesystem resolves its skills dir per install layout; the shipped
    // capture drops the config and our row adds exactly that one key.
    if (id === 'skill-filesystem') {
      assert.deepEqual(canon({ ...actual, config: undefined }), canon({ ...expected, config: undefined }))
      assert.ok(Array.isArray(actual.config.customSkillDirs), 'skills dir contribution missing')
      continue
    }
    // The delegation group carries the two permanently-disabled workflow rows
    // on our side (a deliberate product divergence); strip them before
    // comparing the group itself. Config key order is a YAML artefact.
    if (id === 'delegation') {
      const stripWf = (r) => ({ ...r, config: Array.isArray(r.config) ? r.config.filter((x) => !sideFixed.has(`${id}/${x.id}`)) : r.config })
      assert.deepEqual(stripWf(actual), stripWf(expected), `row ${id} drifted from the shipped alpha.4 preset`)
      continue
    }
    assert.deepEqual(actual, expected, `row ${id} drifted from the shipped alpha.4 preset`)
  }
})

test('declarative rows keep every shipped ptc row identical on the mirror side (side-fixed rows aside)', async () => {
  const { pluginsFor } = await import('../src/composition.js')
  const capture = officialRows
  const ours = pluginsFor({
    gitBashActive: false,
    skillsDir: '/x/skills',
    hostExtras: { timeContext: true, toolSchedule: true, pluginMarket: true, office: true, profileContext: true },
  })
  // The composition is side-fixed on the CREATION side, so the manager/market
  // rows carry the official CORDIS shape (enabled) while the official ptc
  // preset disables them — those two are excluded here; the workflow rows
  // match the ptc shape (both permanently disabled).
  const unionOnly = new Set(['persona', 'tool-cordis', 'tool-skill', 'skill-filesystem', 'present', 'tool-registry-ptc', 'tool-plugin-manager', 'tool-plugin-market'])
  const flat = (rows, prefix = '') => rows.flatMap((r) => [
    [`${prefix}${r.id}`, canon(rowShape(r, `${prefix}${r.id}`, capture))],
    ...(Array.isArray(r.config) ? flat(r.config, `${prefix}${r.id}/`) : []),
  ])
  const mine = new Map(flat(stripForComparison(ours)))
  for (const [id, expected] of flat(stripForComparison(capture.ptc))) {
    if (unionOnly.has(id)) continue
    assert.deepEqual(mine.get(id), expected, `ptc row ${id} drifted from the shipped alpha.4 preset`)
  }
  // the ptc mirror keeps the union's extra capability rows out of the way
  assert.equal(mine.get('persona').config.prefix, flat(stripForComparison(capture.cordis)).find(([id]) => id === 'persona')[1].config.prefix)
  assert.equal(mine.get('tool-cordis').disabled === true, false)
  assert.equal(mine.get('present').name, '@deepseek-ai/dsh-tool-present')
  // Regression lock for dsh-gitbash-shell#16: `{{cwd}}` is unregistered on
  // dsh >= 0.2.1-alpha.2 and an unknown prompt-variable reference throws
  // before the first model request, so the persona row must never carry a
  // suffix again — on any host generation.
  const persona = pluginsFor({ gitBashActive: false, skillsDir: undefined }).find((r) => r.id === 'persona')
  assert.ok(persona && persona.config && !('suffix' in persona.config),
    'persona must not carry a suffix: the {{cwd}} variable is unregistered on dsh >= 0.2.1-alpha.2 (issue #16)')
  assert.ok(!pluginsFor({ gitBashActive: false, skillsDir: undefined }).some((r) => ['tool-subagent-codex', 'tool-subagent-claude-code', 'tool-ralph'].includes(r.id)),
    'the three retired placeholder rows must stay out of the composition (official 8ed0b530ed)')
})

test('the fixture is a real capture of the shipped 0.2.3-alpha.4 preset', () => {
  assert.match(officialRows.runtime, /^0\.2\.3-alpha\.4/)
  assert.ok(officialRows.cordis.length >= 20 && officialRows.ptc.length >= 20)
  const ids = officialRows.cordis.map(r => r.id)
  for (const id of ['persona', 'tool-bash', 'tool-pwsh', 'tool-cordis', 'skill-filesystem', 'present', 'tool-plugin-manager']) {
    assert.ok(ids.includes(id), `shipped alpha.4 cordis capture lost row ${id}`)
  }
  assert.equal(typeof officialRows.cordis.find(r => r.id === 'tool-pwsh').disabled, 'boolean', 'the capture must carry EVALUATED conditions, not !!js objects')
  assert.equal(officialRows.cordis.find(r => r.id === 'tool-plugin-manager').disabled, false)
  assert.equal(officialRows.ptc.find(r => r.id === 'tool-plugin-manager').disabled, false)
  assert.equal(ids.indexOf('time-context'), ids.indexOf('agent-instructions') + 1, 'time-context drifted from its official slot')
  assert.equal(ids.indexOf('tool-schedule'), ids.indexOf('tool-jobs') + 1, 'tool-schedule drifted from its official slot')
  assert.equal(ids.indexOf('tool-plugin-manager'), ids.indexOf('tool-plugin-market') - 1, 'plugin-market must follow the manager')
  assert.ok(officialRows.ptc.some(r => r.id === 'tool-document'), 'alpha.4 ptc ships tool-document')
  assert.equal(officialRows.cordis.some(r => r.id === 'tool-document'), false, 'alpha.4 cordis does not ship tool-document')
  assert.equal(officialRows.cordis.some(r => r.id === 'tool-office'), false, 'the retired tool-office row must be gone (alpha.3 renamed it tool-document)')
  assert.deepEqual(officialRows.cordis.find(r => r.id === 'delegation').config.find(r => r.id === 'tool-subagent-control').config, { interrupt: false })
  const delegation = officialRows.cordis.find(r => r.id === 'delegation').config
  const subagent = delegation.find(r => r.id === 'tool-subagent')
  assert.equal(subagent.config.modelSelection, true)
  assert.equal(subagent.config.modelDiscovery, true)
  assert.equal(subagent.config.toolFilter, undefined)
  assert.equal(delegation.some(r => r.id === 'tool-subagent-list-agents'), false)
  assert.ok(officialRows.ptc.some(r => r.id === 'tool-registry-ptc'), 'the alpha.4 ptc preset mounts the explicit registry row')
  assert.equal(officialRows.cordis.some(r => r.id === 'tool-executor-ptc'), false, 'the retired executor row must be gone (alpha.3 renamed it tool-registry-ptc)')
  assert.equal(officialRows.cordis.find(r => r.id === 'tool-fs').config, undefined, 'alpha.4 lets apply_patch follow edit')
  assert.equal(officialRows.ptc.find(r => r.id === 'tool-fs').config, undefined, 'alpha.4 lets apply_patch follow edit')
})

test('v0.25.0: probe rows and manager/market follow profileContext', async () => {
  const { pluginsFor } = await import('../src/composition.js')
  const row = (rows, id) => rows.find((r) => r.id === id)
  const ids = (rows) => rows.map((r) => r.id)
  // Default: optional rows stay out, and the manager is OFF on a bare profile.
  {
    const rows = pluginsFor({ gitBashActive: false, skillsDir: '/x/skills' })
    assert.ok(!ids(rows).includes('time-context') && !ids(rows).includes('tool-schedule') && !ids(rows).includes('tool-plugin-market'))
    assert.equal(row(rows, 'tool-plugin-manager').disabled, true)
    assert.ok(row(rows, 'tool-registry-ptc'), 'alpha.4 always mounts the explicit registry row')
    assert.equal(row(rows, 'tool-presentation'), undefined)
    const delegation = row(rows, 'delegation').config
    const subagent = row(delegation, 'tool-subagent')
    assert.equal(subagent.config.modelSelection, true)
    assert.equal(subagent.config.modelDiscovery, true)
    assert.equal(subagent.config.modelSelectionSettings, undefined)
    assert.equal(subagent.config.toolFilter, undefined)
    assert.equal(row(delegation, 'tool-subagent-fork').config.toolFilter, undefined)
    assert.equal(row(delegation, 'tool-subagent-list-agents'), undefined)
  }
  // Probe on, no profileContext: rows appear in their official slots, but the
  // manager and market stay disabled because no profile service is mounted.
  const on = pluginsFor({ gitBashActive: true, skillsDir: undefined, hostExtras: { timeContext: true, toolSchedule: true, pluginMarket: true } })
  assert.equal(ids(on).indexOf('time-context'), ids(on).indexOf('agent-instructions') + 1)
  assert.equal(ids(on).indexOf('tool-schedule'), ids(on).indexOf('tool-jobs') + 1)
  assert.equal(ids(on).indexOf('tool-plugin-market'), ids(on).indexOf('tool-plugin-manager') + 1)
  assert.equal(row(on, 'tool-plugin-manager').disabled, true)
  assert.equal(row(on, 'tool-plugin-market').disabled, true)
  // profileContext service present: both rows release.
  const a2 = pluginsFor({ gitBashActive: true, skillsDir: undefined, hostExtras: { timeContext: true, toolSchedule: true, pluginMarket: true, profileContext: true } })
  assert.equal(row(a2, 'tool-plugin-manager').disabled, undefined)
  assert.equal(row(a2, 'tool-plugin-market').disabled, undefined)
  const delegationA2 = row(a2, 'delegation').config
  assert.equal(row(delegationA2, 'tool-subagent').config.modelSelection, true)
  assert.equal(row(delegationA2, 'tool-subagent-list-agents'), undefined)
  // Each optional row rides its own flag alone.
  const half = pluginsFor({ gitBashActive: false, skillsDir: undefined, hostExtras: { timeContext: true } })
  assert.ok(ids(half).includes('time-context') && !ids(half).includes('tool-schedule') && !ids(half).includes('tool-plugin-market'))
  assert.equal(row(row(half, 'delegation').config, 'tool-subagent').config.toolFilter, undefined)
})

test('v0.19.0: probeHostExtras resolves from the host base and degrades to false', async () => {
  const { probeHostExtras } = await import('../src/index.js')
  const none = { timeContext: false, toolSchedule: false, pluginMarket: false, office: false, profileContext: false }
  assert.deepEqual(await probeHostExtras(undefined, () => true), { ...none, timeContext: true, toolSchedule: true, pluginMarket: true, office: true })
  assert.deepEqual(await probeHostExtras(undefined, (spec) => spec === '@deepseek-ai/dsh-time-context'), { ...none, timeContext: true })
  assert.deepEqual(await probeHostExtras(undefined, (spec) => spec === '@deepseek-ai/dsh-tool-document'), { ...none, office: true })
  // a resolver that throws (not merely resolves-false) must read as absent, never reject the boot
  assert.deepEqual(await probeHostExtras(undefined, (spec) => { if (spec === '@deepseek-ai/dsh-tool-schedule') throw new Error('boom'); return false }), none)
  // default resolver path: no baseUrl, from this test file — official host packages absent → all false
  assert.deepEqual(await probeHostExtras({}), none)
  // profileContext is a LIVE service read, not a package fact
  assert.deepEqual(await probeHostExtras({ get: (name) => (name === 'profileContext' ? {} : undefined) }, () => false), { ...none, profileContext: true })
  assert.deepEqual(await probeHostExtras({ get: () => { throw new Error('boom') } }, () => false), none)
})

test('v0.26.0: detectOpsPresence reads the single dsh-ops 0.5.0 row', async () => {
  const { detectOpsPresence } = await import('../src/index.js')
  // The mock mirrors the REAL host semantics: ctx.inject starts a fiber whose
  // callback runs only after the call returns (asynchronously). The v0.20.0
  // body registered the fiber and returned 'present' synchronously — always
  // false on a real host — and the old synchronous mock hid the bug.
  const ctxWith = (entries, injectThrows = false) => ({
    inject: (names, fn) => {
      if (injectThrows) throw new Error('loader missing')
      const fiber = new Promise((resolve) => { setImmediate(() => { fn({ get: () => ({ entries: () => entries }) }); resolve() }) })
      return { then: (onFulfilled, onRejected) => fiber.then(onFulfilled, onRejected) }
    },
  })
  const row = (id, disabled) => ({ options: { id, disabled } })
  const absent = { present: false }
  // dsh-ops 0.5.0 replaced the component/mode roster with ONE row.
  assert.deepEqual(await detectOpsPresence(ctxWith([row('dsh-ops')])), { present: true })
  // a user-disabled row is NOT a present stack
  assert.deepEqual(await detectOpsPresence(ctxWith([row('dsh-ops', true)])), absent)
  // the 0.4.x rows are gone from 0.5.0 and must never count (0.5.0-only policy)
  assert.deepEqual(await detectOpsPresence(ctxWith([
    row('dsh-ops-shell'), row('dsh-ops-file'), row('dsh-ops-mode-minimal'), row('dsh-ops-discovery'),
  ])), absent)
  // exact id only: similar prefixes are other plugins, not the bundle row
  assert.deepEqual(await detectOpsPresence(ctxWith([row('dsh-ops-extra')])), absent)
  // unrelated plugin rows are invisible here
  assert.deepEqual(await detectOpsPresence(ctxWith([row('dsh-external/dsh-ptc-cordis-preset'), row('pwsh-sandbox')])), absent)
  // no loader at all → absent, never a throw
  assert.deepEqual(await detectOpsPresence(ctxWith([], true)), absent)
  assert.deepEqual(await detectOpsPresence({}), absent)
})

test('v0.26.0: pluginsFor mounts the dsh-ops integration only when the 0.5.0 row is present', async () => {
  const { pluginsFor } = await import('../src/composition.js')
  // Presence mounts the public integration entry for THIS preset: PTC file
  // tools + discovery, no shell, official tools untouched.
  const on = pluginsFor({ gitBashActive: true, skillsDir: undefined, opsPresent: true })
  const integration = on.find((r) => r.id === 'dsh-ops-integration')
  assert.ok(integration, 'the integration row must be mounted when dsh-ops is present')
  assert.equal(integration.name, 'dsh-ops/integration')
  assert.deepEqual(integration.config, { preset: 'ptc-cordis', profile: 'ptc' })
  // ...and it rides immediately after the PTC executor it complements.
  assert.equal(on.findIndex((r) => r.id === 'dsh-ops-integration'), on.findIndex((r) => r.id === 'tool-registry-ptc') + 1)
  // Without the row nothing is added — the composition must not reference a
  // package the profile does not have.
  for (const gitBashActive of [false, true]) {
    const off = pluginsFor({ gitBashActive, skillsDir: undefined, opsPresent: false })
    assert.equal(off.find((r) => r.id === 'dsh-ops-integration'), undefined)
  }
})

test('v0.21.2: an inline-patched (route-B) peer gets the official win32 shape', async () => {
  const { pluginsFor } = await import('../src/composition.js')
  const row = (rows, id) => rows.find((r) => r.id === id)
  // Route-B peer on Windows: bash row OFF (the official row would be a
  // PowerShell-backed fake bash), pwsh row ON (it is the route's trigger).
  // opsPresent/pwshTool stay irrelevant for the row conditions — the masking
  // layer reads them at agent time, not registration time.
  for (const extras of [{}, { opsPresent: true }, { peerPwshTool: true }, { opsPresent: true, peerPwshTool: true }]) {
    const rows = pluginsFor({ gitBashActive: true, inlinePatched: true, skillsDir: undefined, ...extras })
    // The official win32 shape is platform-specific: on win32 the bash row is
    // off and pwsh on (route-B's trigger); on POSIX the caller's own host gate
    // owns both rows, so only the shape's direction is asserted here.
    const win = process.platform === 'win32'
    assert.equal(row(rows, 'tool-bash').disabled === true, win, 'bash row follows the official win32 shape under route-B peer ' + JSON.stringify(extras))
    assert.equal(row(rows, 'tool-pwsh').disabled === undefined, win, 'pwsh row follows the official win32 shape under route-B peer ' + JSON.stringify(extras))
  }
  // legacy peer (no inlinePatched flag): the v0.13.0 shape stands — official
  // bash row ON (it ran Git Bash through the swapped ctx.shell), pwsh row OFF.
  const legacy = pluginsFor({ gitBashActive: true, skillsDir: undefined })
  assert.equal(row(legacy, 'tool-bash').disabled, undefined)
  assert.equal(row(legacy, 'tool-pwsh').disabled === true, true)
})

test('v0.20.1: the era wiring forwards the peer pwsh verdict to the composition', async () => {
  const src = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8')
  // the full capability is read ONCE; the boolean extras derive from it
  assert.match(src, /const peerGitBash = await detectGitBashCapability\(ctx\)/)
  assert.match(src, /const peerPwshTool = peerGitBash\?\.pwshToolEnabled === true/)
  // both registerPreset calls (composition build + registration) forward it
  assert.equal((src.match(/opsPresent, peerPwshTool \}\)/g) ?? []).length, 2)
  // ...and pluginsFor takes it through to the row condition
  const composition = readFileSync(new URL('../src/composition.js', import.meta.url), 'utf8')
  assert.match(composition, /gitBashActive && !opsPresent && !peerPwshTool \? true : !win/)
})

test('v0.28.0: apply() reaches declarative registration without a Python snapshot', async () => {
  // Boot-path coverage: helper-level tests never execute apply(), so a missing
  // binding or a throwing registration used to stay green. v0.28.0 also pins
  // that no Python snapshot file is written any more.
  const dir = tmp()
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = dir
  try {
    const mod = await import('../src/index.js')
    const provided = []
    let registered
    const ctx = {
      logger: () => ({ debug() {}, info() {}, warn() {} }),
      get: () => undefined,
      inject: (names, fn) => { try { fn(ctx) } catch { /* optional services */ } },
      effect: () => () => {},
      on: () => {},
      provide: (name, value) => { provided.push([name, value]); return () => {} },
      agentPresets: { register: async (definition) => { registered = definition; return async () => {} }, list: async () => [], roots: [] },
    }
    await mod.apply(ctx)
    assert.ok(registered, 'apply() must register the preset — a ReferenceError here means the plugin never mounts')
    assert.ok(registered.plugins.length > 20, 'the registered composition is the real row set')
    const capability = provided.find(([name]) => name === 'ptcCordisPreset')
    assert.ok(capability, 'the peer capability is published')
    assert.equal('pythonRuntime' in capability[1], false)
    assert.equal('pythonBackend' in capability[1], false)
    assert.equal(existsSync(join(dir, 'ptc-cordis-runtime.json')), false, 'no Python boot snapshot is written')
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    rmSync(dir, { recursive: true, force: true })
  }
})

test('v0.21.3: the preset never denies dsh-ops background/file tools (user decision 2026-10-19)', async () => {
  // dsh-ops background jobs (ops_run_background / ops_job_*) and file tools are
  // GLOBAL rows: they reach PTC sessions through the inherited face. The preset
  // must never ship a row or expression that denies/disables them — bash belongs
  // to gitbash, background jobs and enhancements belong to dsh-ops.
  const { pluginsFor } = await import('../src/composition.js')
  const protectedNames = ['ops_run_background', 'ops_job_output', 'ops_job_list', 'ops_job_kill', 'ops_bash', 'ops_run', 'ops_inspect_local_file', 'ops_grep', 'ops_glob', 'ops_replace']
  for (const extras of [{}, { gitBashActive: true }, { gitBashActive: true, inlinePatched: true }, { gitBashActive: true, opsPresent: true }, { gitBashActive: false, opsPresent: true }]) {
    const rows = pluginsFor({ skillsDir: undefined, ...extras })
    const walk = (list) => {
      for (const r of list) {
        assert.equal(protectedNames.includes(r.id), false, 'no preset row may shadow ' + r.id)
        assert.equal(protectedNames.includes(r.name), false, 'no preset row may shadow ' + r.name)
        const expr = r.disabled && r.disabled.__jsExpr
        if (typeof expr === 'string') {
          assert.equal(/ops_run_background|ops_job_|ops_inspect_local_file|ops_grep|ops_glob|ops_replace/.test(expr), false, 'no disabled expression may gate an ops tool')
        }
        if (Array.isArray(r.config)) walk(r.config)
      }
    }
    walk(rows)
  }
})
