// Smoke tests for dsh-ptc-cordis-preset — pure helper level, no Cordis
// runtime needed. Run: npm test (node --test tests/smoke.mjs)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { _internal, name as pluginName, inject as pluginInject } from '../src/index.js'

const { PRESET_ID, MARKER_FILE, classify, hashTree, installRegisterShim, valueOf } = _internal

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
  // dsh >= 0.2.2 has one settings face: configForms. It is hard-injected,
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
  // The client half's prefetch edges, exactly — locale + ui-primitives + slots
  // + configForms/settings. v0.31.0 restored the ui-primitives edge together
  // with the Python settings card: the client half requires that module and
  // every host line here ships it, so it belongs in the inject list. A fifth
  // entry (`@deepseek-ai/dsh-client-runtime`) sat here until v0.17.1: that
  // package has not shipped since dsh 0.1.2-alpha.1, the loader silently skips
  // inject names with no row, and our host floor is far past its removal.
  assert.deepEqual(pkg.dsh.client.inject, [
    '@deepseek-ai/dsh-client-locale',
    '@deepseek-ai/dsh-client-ui-primitives',
    '@deepseek-ai/dsh-client-ui-slots',
    '@deepseek-ai/dsh-client-ui-settings',
  ])
  assert.equal(pkg.dsh?.client?.platform, 'web')
})

test('package manifest declares the dsh peer the compatibility gate reads', () => {
  // dsh 0.2.2 enforces exactly one thing at install and boot
  // (packages/boot/app-boot/src/plugin-compatibility.ts): every
  // peerDependencies entry named `@deepseek-ai/dsh` or `@deepseek-ai/dsh-*`,
  // compared with prereleases participating. A manifest with no such peer is
  // never validated at all, which is how this plugin used to be invisible to
  // the gate. The range mirrors engines.dsh and stays open-ended: 0.2.2-rc.1
  // is the single-generation floor (v0.25.0), and an upper bound would only
  // disable the plugin on the next dsh line before any real break was observed.
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  assert.equal(pkg.peerDependencies['@deepseek-ai/dsh'], '>=0.2.2-rc.1')
  assert.equal(pkg.engines.dsh, '>=0.2.2-rc.1')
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

// ── dsh 0.2.2-rc.1 declarative era ───────────────────────────────────────────

test('composition module: rows stay on the creation side and split by gitbash capability', async () => {
  const { pluginsFor, PRESET_META } = await import('../src/composition.js')
  assert.equal(PRESET_META.id, 'ptc-cordis')
  assert.equal(PRESET_META.name, 'PTC 创造模式')
  const row = (rows, id) => rows.find((r) => r.id === id)
  {
    // dsh >= 0.2.2-rc.1 is the only generation: the explicit executor row, no
    // presentation fallback, and manager/market driven by the live profile.
    const rows = pluginsFor({ gitBashActive: false, skillsDir: '/x/skills' })
    assert.deepEqual(row(rows, 'tool-executor-ptc'), { id: 'tool-executor-ptc', name: '@deepseek-ai/dsh-tool-executor-ptc' })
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
  assert.equal(row(profileCtx, 'tool-executor-ptc').name, '@deepseek-ai/dsh-tool-executor-ptc')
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

test('coverage capability answers dsh-gitbash-shell on both host eras', async () => {
  const { COVERAGE_CAPABILITY, publishPresetCoverage, PRESET_ID: id } = _internal
  assert.equal(COVERAGE_CAPABILITY, 'ptcCordisPreset')
  const provided = []
  const effects = []
  await publishPresetCoverage({
    get: (name) => (name === 'gitBash' ? { active: true, bashPath: 'C:/Program Files/Git/bin/bash.exe' } : undefined),
    provide: (name, value) => { provided.push([name, value]); return () => {} },
    effect: (fn) => { effects.push(fn) },
  })
  assert.deepEqual(provided, [[COVERAGE_CAPABILITY, { id: 'ptc-cordis', gitBashActive: true, inlinePatched: false, pythonRuntime: false, pythonBackend: 'node' }]])
  // a v0.35.1+ peer (inlinePatched: true) is forwarded verbatim so the
  // registration path can drop the roster suffix
  const patchedProvided = []
  await publishPresetCoverage({
    get: (name) => (name === 'gitBash' ? { active: true, inlinePatched: true, bashPath: 'C:/Program Files/Git/bin/bash.exe' } : undefined),
    provide: (name, value) => { patchedProvided.push([name, value]); return () => {} },
    effect: (fn) => { effects.push(fn) },
  })
  assert.deepEqual(patchedProvided, [[COVERAGE_CAPABILITY, { id: 'ptc-cordis', gitBashActive: true, inlinePatched: true, pythonRuntime: false, pythonBackend: 'node' }]])
  assert.equal(id, 'ptc-cordis')
  // the disposer rides the plugin fiber — one per publish call: this test now
  // makes TWO publish calls (v0.17.3 added the inlinePatched-forwarding one),
  // so the fiber carries two disposers.
  assert.equal(effects.length, 2)
  // the same capability object carries the Python backend side (v0.15.0): the
  // peer reads ONE signal for both the Git Bash side and the runtime switch
  const pythonOn = []
  const capability = await publishPresetCoverage({
    get: (name) => (name === 'gitBash' ? { active: true } : undefined),
    provide: (name, value) => { pythonOn.push([name, value]); return () => {} },
    effect: () => {},
  }, true)
  assert.deepEqual(pythonOn, [[COVERAGE_CAPABILITY, { id: 'ptc-cordis', gitBashActive: true, inlinePatched: false, pythonRuntime: true, pythonBackend: 'node' }]])
  // mutable by reference: a flip after publication reaches the peer without a
  // second copy of the state existing anywhere
  assert.equal(capability.pythonRuntime, true)
  capability.pythonRuntime = false
  assert.equal(pythonOn[0][1].pythonRuntime, false)
  // a host without dsh-gitbash-shell still gets the service, reported inactive —
  // the peer must never read "absent" as "nothing to dedupe" by accident
  const inactive = []
  await publishPresetCoverage({ get: () => undefined, provide: (name, value) => { inactive.push([name, value]); return () => {} }, effect: () => {} })
  assert.deepEqual(inactive, [[COVERAGE_CAPABILITY, { id: 'ptc-cordis', gitBashActive: false, inlinePatched: false, pythonRuntime: false, pythonBackend: 'node' }]])
})

test('host half: lazy Config with direct volatile fields', async () => {
  const mod = await import('../src/index.js')
  assert.equal(typeof mod.Config, 'function')
  assert.equal(typeof mod.valueOf, 'function')
  const hostSource = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8')
  // Lazy peer import: a static one makes an unresolvable schemastery kill the
  // whole row silently (Loader skips a failed plugin import non-fatally), and
  // for this plugin that means the preset is never registered at all.
  assert.match(hostSource, /await import\('@deepseek-ai\/schemastery'\)/)
  assert.doesNotMatch(hostSource, /^import Schema from '@deepseek-ai\/schemastery'/m)
  assert.match(hostSource, /export const Config = Schema === null \? undefined : Schema\.object\(/)
  // dsh >= 0.2.2 ships schemastery 3.19, so every field is volatile directly;
  // a runtime probe for .volatile() is a pre-0.2.2 compatibility shim.
  assert.match(hostSource, /pythonRuntime: Schema\.boolean\(\)\.default\(DEFAULT_PYTHON_RUNTIME\)\.volatile\(\)/)
  assert.match(hostSource, /pythonBin: Schema\.string\(\)\.default\(""\)\.volatile\(\)/)
  assert.doesNotMatch(hostSource, /typeof schema\.volatile/)
  // one registration path only: agentPresets.register() exists on every host
  // in this generation, so there is no era branch to probe.
  assert.doesNotMatch(hostSource, /typeof ctx\.agentPresets\.register === 'function'/)
  assert.match(hostSource, /await runDeclarativeEra\(ctx, config, await coveragePromise, era\)/)
  // the python flip re-registers through the volatile event
  assert.match(hostSource, /loader\/volatile-update/)
})

test('client half: single settings acquisition through configForms', () => {
  const clientSource = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')
  assert.match(clientSource, /exports\.inject = \["locale", "slots", "configForms"\]/)
  assert.doesNotMatch(clientSource, /settingsScope/)
  assert.doesNotMatch(clientSource, /ctx\.inject\(/)
  assert.match(clientSource, /var forms = ctx\.configForms;/)
  assert.match(clientSource, /forms\.get\(NS\)/)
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
// The captures are the shipped preset patches (parsed with the loader's own
// YAML dialect, `!!js` evaluated for a profile host) — see the header of each
// file. They exist because the drift that matters is always "our rows × the
// shipped rows", never our own diff: v0.13.1 reviewed the ptc-era assets cell
// by cell while composition.js quietly turned the shipped
// `disabled: !!js platform !== 'win32'` pwsh row into a literal and dropped
// the tool off Windows.
//
// The same plugin mounts on three host generations: dsh 0.2.2-rc.5
// ('legacy': tool-executor-ptc, tool-office, tool-fs.applyPatch:false), dsh
// 0.3.0-rc.1 ('modern': tool-registry-ptc, tool-document, tool-fs without
// applyPatch, tool-skill with excludedSkills, workflow rows still present) and
// dsh 0.4.0-alpha.1 ('next': progress-updates row, workflow engine removed,
// subagent rows at the root). Each capture pins one generation, and the
// alignment tests below run once per generation against the composition
// branch that generation selects.
const LEGACY_CAPTURE = JSON.parse(readFileSync(new URL('./fixtures/official-preset-rows.0.2.2-rc.5.json', import.meta.url), 'utf8'))
const MODERN_CAPTURE = JSON.parse(readFileSync(new URL('./fixtures/official-preset-rows.0.3.0-rc.1.json', import.meta.url), 'utf8'))
const NEXT_CAPTURE = JSON.parse(readFileSync(new URL('./fixtures/official-preset-rows.0.4.0-alpha.1.json', import.meta.url), 'utf8'))
const CAPTURES = [
  {
    era: 'legacy',
    capture: LEGACY_CAPTURE,
    // the union's generation-specific rows: the PTC executor and the office tool
    union: new Set(['tool-executor-ptc', 'tool-office']),
  },
  {
    era: 'modern',
    capture: MODERN_CAPTURE,
    union: new Set(['tool-registry-ptc', 'tool-document']),
  },
  {
    era: 'next',
    capture: NEXT_CAPTURE,
    union: new Set(['tool-registry-ptc', 'tool-document']),
  },
]
// Default capture for the platform-locked `disabled` lookup in rowShape.
const officialRows = LEGACY_CAPTURE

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
 * 0.2.2-rc.1 (the clause throws, the rows are gone), so this plugin omits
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

test('declarative rows mirror each shipped cordis preset cell by cell, one generation at a time', async () => {
  const { pluginsFor } = await import('../src/composition.js')
  const hostExtras = { progressUpdates: true, timeContext: true, toolSchedule: true, pluginMarket: true, office: true, profileContext: true }
  // The two workflow rows are a deliberate PRODUCT divergence from the
  // official cordis preset (the plugin never offers the workflow tool); their
  // permanent-off shape is pinned in the side-split test above.
  const sideFixed = new Set(['delegation/workflow-ptc', 'delegation/tool-workflow'])
  for (const { era, capture, union } of CAPTURES) {
    const ours = pluginsFor({ gitBashActive: false, skillsDir: '/x/skills', hostExtras, era })
    const flat = (rows, prefix = '') => rows.flatMap((r) => [
      [`${prefix}${r.id}`, canon(rowShape(r, `${prefix}${r.id}`, capture))],
      ...(Array.isArray(r.config) ? flat(r.config, `${prefix}${r.id}/`) : []),
    ])
    const shipped = flat(stripForComparison(capture.cordis)).filter(([id]) => !union.has(id) && !sideFixed.has(id))
    const mine = flat(stripForComparison(ours)).filter(([id]) => !union.has(id) && !sideFixed.has(id))
    assert.deepEqual(mine.map(([id]) => id), shipped.map(([id]) => id), `row order must match the shipped ${capture.runtime} cordis preset`)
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
        assert.deepEqual(stripWf(actual), stripWf(expected), `row ${id} drifted from the shipped ${capture.runtime} preset`)
        continue
      }
      assert.deepEqual(actual, expected, `row ${id} drifted from the shipped ${capture.runtime} preset`)
    }
    if (era === 'next') {
      assert.equal(ours.some((r) => r.id === 'delegation'), false, 'the next generation has no delegation group')
      assert.equal(ours.some((r) => r.id === 'workflow-ptc' || r.id === 'tool-workflow'), false, 'the next generation drops the workflow rows')
    }
  }
})

test('declarative rows keep every shipped ptc row identical on the mirror side, one generation at a time', async () => {
  const { pluginsFor } = await import('../src/composition.js')
  const hostExtras = { progressUpdates: true, timeContext: true, toolSchedule: true, pluginMarket: true, office: true, profileContext: true }
  for (const { era, capture } of CAPTURES) {
    const ours = pluginsFor({ gitBashActive: false, skillsDir: '/x/skills', hostExtras, era })
    // The composition is side-fixed on the CREATION side, so the manager/market
    // rows carry the official CORDIS shape (enabled) while the official ptc
    // preset disables them — those two are excluded here; the workflow rows
    // match the ptc shape (both permanently disabled). On 0.3.0-rc.1 the
    // official CORDIS tool-skill carries excludedSkills while the ptc one does
    // not; this plugin follows the creation side, so that row is excluded too.
    const unionOnly = new Set([
      'persona', 'tool-cordis', 'skill-filesystem', 'present',
      ...(era !== 'legacy' ? ['tool-registry-ptc', 'tool-skill'] : ['tool-executor-ptc']),
      'tool-plugin-manager', 'tool-plugin-market',
    ])
    const flat = (rows, prefix = '') => rows.flatMap((r) => [
      [`${prefix}${r.id}`, canon(rowShape(r, `${prefix}${r.id}`, capture))],
      ...(Array.isArray(r.config) ? flat(r.config, `${prefix}${r.id}/`) : []),
    ])
    const mine = new Map(flat(stripForComparison(ours)))
    for (const [id, expected] of flat(stripForComparison(capture.ptc))) {
      if (unionOnly.has(id)) continue
      assert.deepEqual(mine.get(id), expected, `ptc row ${id} drifted from the shipped ${capture.runtime} preset`)
    }
    // the ptc mirror keeps the union's extra capability rows out of the way
    assert.equal(mine.get('persona').config.prefix, flat(stripForComparison(capture.cordis)).find(([id]) => id === 'persona')[1].config.prefix)
    assert.equal(mine.get('tool-cordis').disabled === true, false)
    assert.equal(mine.get('present').name, '@deepseek-ai/dsh-tool-present')
  }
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

// One test per supported host line: each capture must still describe the
// shipped preset of EXACTLY that line, including the generation-specific row
// renames the composition branches on. A capture silently regenerated against
// the other line (or hand-edited toward our own composition) fails here.
const FIXTURE_SPECS = [
  {
    era: 'legacy',
    capture: LEGACY_CAPTURE,
    runtime: /^0\.2\.2-rc\.5/,
    ptcRow: 'tool-executor-ptc',
    officeRow: 'tool-office',
    ptcManagerDisabled: true,
    applyPatch: { applyPatch: false },
    cordisSkillConfig: undefined,
    delegation: true,
    progressUpdates: false,
  },
  {
    era: 'modern',
    capture: MODERN_CAPTURE,
    runtime: /^0\.3\.0-rc\.1/,
    ptcRow: 'tool-registry-ptc',
    officeRow: 'tool-document',
    ptcManagerDisabled: false,
    applyPatch: undefined,
    cordisSkillConfig: { excludedSkills: ['official-plugins', 'personalized-pages'] },
    delegation: true,
    progressUpdates: false,
  },
  {
    era: 'next',
    capture: NEXT_CAPTURE,
    runtime: /^0\.4\.0-alpha\.1/,
    ptcRow: 'tool-registry-ptc',
    officeRow: 'tool-document',
    ptcManagerDisabled: false,
    applyPatch: undefined,
    cordisSkillConfig: { excludedSkills: ['official-plugins', 'personalized-pages'] },
    delegation: false,
    progressUpdates: true,
  },
]
for (const spec of FIXTURE_SPECS) {
  test(`the fixture is a real capture of the shipped ${spec.era} line preset`, () => {
    const capture = spec.capture
    assert.match(capture.runtime, spec.runtime)
    assert.ok(capture.cordis.length >= 20 && capture.ptc.length >= 20)
    const ids = capture.cordis.map(r => r.id)
    for (const id of ['persona', 'tool-bash', 'tool-pwsh', 'tool-cordis', 'skill-filesystem', 'present', 'tool-plugin-manager']) {
      assert.ok(ids.includes(id), `shipped ${capture.runtime} cordis capture lost row ${id}`)
    }
    assert.equal(typeof capture.cordis.find(r => r.id === 'tool-pwsh').disabled, 'boolean', 'the capture must carry EVALUATED conditions, not !!js objects')
    assert.equal(capture.cordis.find(r => r.id === 'tool-plugin-manager').disabled, false)
    assert.equal(capture.ptc.find(r => r.id === 'tool-plugin-manager').disabled, spec.ptcManagerDisabled)
    assert.equal(ids.indexOf('time-context'), ids.indexOf('agent-instructions') + 1, 'time-context drifted from its official slot')
    if (spec.progressUpdates) {
      assert.ok(capture.cordis.some(r => r.id === 'progress-updates' && r.name === '@deepseek-ai/dsh-progress-updates'))
      assert.ok(capture.ptc.some(r => r.id === 'progress-updates' && r.name === '@deepseek-ai/dsh-progress-updates'))
      assert.equal(ids.indexOf('progress-updates'), ids.indexOf('persona') + 1, 'progress-updates drifted from its official slot')
      assert.equal(ids.indexOf('agent-instructions'), ids.indexOf('progress-updates') + 1)
    } else {
      assert.equal(capture.cordis.some(r => r.id === 'progress-updates'), false)
      assert.equal(capture.ptc.some(r => r.id === 'progress-updates'), false)
    }
    assert.equal(ids.indexOf('tool-schedule'), ids.indexOf('tool-jobs') + 1, 'tool-schedule drifted from its official slot')
    assert.equal(ids.indexOf('tool-plugin-manager'), ids.indexOf('tool-plugin-market') - 1, 'plugin-market must follow the manager')
    assert.ok(capture.ptc.some(r => r.id === spec.officeRow), `${capture.runtime} ptc ships ${spec.officeRow}`)
    assert.equal(capture.cordis.some(r => r.id === spec.officeRow), false, `${capture.runtime} cordis does not ship ${spec.officeRow}`)
    const subagentScope = spec.delegation ? capture.cordis.find(r => r.id === 'delegation').config : capture.cordis
    assert.deepEqual(subagentScope.find(r => r.id === 'tool-subagent-control').config, { interrupt: false })
    const subagent = subagentScope.find(r => r.id === 'tool-subagent')
    assert.equal(subagent.config.modelSelection, true)
    assert.equal(subagent.config.modelDiscovery, true)
    assert.equal(subagent.config.toolFilter, undefined)
    assert.equal(subagentScope.some(r => r.id === 'tool-subagent-list-agents'), false)
    if (spec.delegation) {
      assert.ok(capture.cordis.some(r => r.id === 'delegation'))
    } else {
      assert.equal(capture.cordis.some(r => r.id === 'delegation'), false)
      assert.equal(capture.ptc.some(r => r.id === 'delegation'), false)
      assert.equal(capture.cordis.some(r => r.id === 'workflow-ptc' || r.id === 'tool-workflow'), false)
      assert.equal(capture.ptc.some(r => r.id === 'workflow-ptc' || r.id === 'tool-workflow'), false)
      const control = ids.indexOf('tool-subagent-control')
      assert.equal(control, ids.indexOf('compaction') + 1, 'subagent rows sit right after the compaction group')
      assert.ok(control < ids.indexOf('tool-subagent'))
      assert.equal(ids.indexOf('tool-subagent-fork'), ids.indexOf('tool-subagent') + 1)
      assert.equal(ids.indexOf('tool-ask-user'), ids.indexOf('tool-subagent-fork') + 1)
    }
    assert.ok(capture.ptc.some(r => r.id === spec.ptcRow), `${capture.runtime} ptc mounts ${spec.ptcRow}`)
    assert.deepEqual(capture.cordis.find(r => r.id === 'tool-fs').config, spec.applyPatch)
    assert.deepEqual(capture.ptc.find(r => r.id === 'tool-fs').config, spec.applyPatch)
    assert.deepEqual(capture.cordis.find(r => r.id === 'tool-skill').config, spec.cordisSkillConfig)
    // the renames must actually differ between the two captures — a fixture
    // pair regenerated from ONE host tree would pass every check above twice
    // while locking nothing
    const other = spec.era === 'legacy' ? MODERN_CAPTURE : LEGACY_CAPTURE
    assert.notEqual(capture.runtime, other.runtime)
  })
}

test('v0.25.0: rc.1 host rows ride the probe, and manager/market follow profileContext', async () => {
  const { pluginsFor } = await import('../src/composition.js')
  const row = (rows, id) => rows.find((r) => r.id === id)
  const ids = (rows) => rows.map((r) => r.id)
  // Default: optional rows stay out, and the manager is OFF on a bare profile.
  {
    const rows = pluginsFor({ gitBashActive: false, skillsDir: '/x/skills' })
    assert.ok(!ids(rows).includes('time-context') && !ids(rows).includes('tool-schedule') && !ids(rows).includes('tool-plugin-market'))
    assert.ok(!ids(rows).includes('progress-updates'), 'the progress row belongs to the 0.4.0 generation only')
    assert.equal(row(rows, 'tool-plugin-manager').disabled, true)
    assert.ok(row(rows, 'tool-executor-ptc'), 'rc.1 always mounts the explicit executor row')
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
  // v0.31.0: the modern (0.3.0-rc.1) generation rides the same probe flags but
  // swaps the renamed rows: the PTC registry instead of the executor, the
  // document tool instead of the office tool, no applyPatch on tool-fs, and
  // the creation-side tool-skill config.
  {
    const rows = pluginsFor({ gitBashActive: false, skillsDir: '/x/skills', era: 'modern' })
    assert.ok(!ids(rows).includes('time-context') && !ids(rows).includes('tool-schedule') && !ids(rows).includes('tool-plugin-market'))
    assert.equal(row(rows, 'tool-plugin-manager').disabled, true)
    assert.deepEqual(row(rows, 'tool-registry-ptc'), { id: 'tool-registry-ptc', name: '@deepseek-ai/dsh-tool-registry-ptc' })
    assert.equal(row(rows, 'tool-executor-ptc'), undefined, 'the legacy executor row must not leak into the modern composition')
    assert.equal(row(rows, 'tool-fs').config, undefined, '0.3.0-rc.1 dropped applyPatch')
    assert.deepEqual(row(rows, 'tool-skill').config, { excludedSkills: ['official-plugins', 'personalized-pages'] })
    assert.equal(row(rows, 'tool-document'), undefined, 'the office/document row is a probe row, never unconditional')
    const delegation = row(rows, 'delegation').config
    assert.deepEqual(row(delegation, 'tool-subagent-control').config, { interrupt: false }, '0.3.0-rc.1 always carries interrupt:false')
  }
  // v0.32.0: the next (0.4.0-alpha.1) generation keeps the renamed rows and
  // replaces the workflow/delegation shape with root-level subagent rows.
  {
    const rows = pluginsFor({ gitBashActive: false, skillsDir: '/x/skills', era: 'next' })
    assert.ok(!ids(rows).includes('progress-updates'), 'progress-updates rides its own probe')
    assert.equal(row(rows, 'delegation'), undefined, 'the workflow engine and its group are gone')
    assert.equal(row(rows, 'workflow-ptc'), undefined)
    assert.equal(row(rows, 'tool-workflow'), undefined)
    assert.equal(row(rows, 'tool-executor-ptc'), undefined)
    assert.deepEqual(row(rows, 'tool-registry-ptc'), { id: 'tool-registry-ptc', name: '@deepseek-ai/dsh-tool-registry-ptc' })
    assert.equal(row(rows, 'tool-fs').config, undefined)
    assert.deepEqual(row(rows, 'tool-skill').config, { excludedSkills: ['official-plugins', 'personalized-pages'] })
    assert.equal(row(rows, 'tool-document'), undefined, 'the office row stays probe-gated')
    assert.deepEqual(row(rows, 'tool-subagent-control'), { id: 'tool-subagent-control', name: '@deepseek-ai/dsh-tool-subagent-control', config: { interrupt: false } })
    assert.deepEqual(row(rows, 'tool-subagent').config, { provider: 'spawn', toolName: 'subagent', modelSelection: true, modelDiscovery: true })
    assert.deepEqual(row(rows, 'tool-subagent-fork').config, { provider: 'fork', toolName: 'subagent_fork' })
    assert.equal(ids(rows).indexOf('tool-subagent-control'), ids(rows).indexOf('compaction') + 1, 'subagent rows follow the compaction group')
    assert.equal(ids(rows).indexOf('tool-ask-user'), ids(rows).indexOf('tool-subagent-fork') + 1, 'subagent rows precede tool-ask-user')
    const withProgress = pluginsFor({ gitBashActive: false, skillsDir: undefined, era: 'next', hostExtras: { progressUpdates: true } })
    assert.equal(ids(withProgress).indexOf('progress-updates'), 1, 'progress-updates sits right after persona')
    assert.equal(row(withProgress, 'progress-updates').name, '@deepseek-ai/dsh-progress-updates')
    const nextOn = pluginsFor({ gitBashActive: false, skillsDir: undefined, era: 'next', hostExtras: { office: true } })
    assert.equal(row(nextOn, 'tool-document').name, '@deepseek-ai/dsh-tool-document')
    assert.equal(row(nextOn, 'tool-office'), undefined)
  }
  // ...and the probed office row is tool-document on that generation, while the
  // legacy generation keeps tool-office.
  const modernOn = pluginsFor({ gitBashActive: false, skillsDir: undefined, era: 'modern', hostExtras: { office: true } })
  assert.equal(row(modernOn, 'tool-document').name, '@deepseek-ai/dsh-tool-document')
  assert.equal(row(modernOn, 'tool-office'), undefined)
  const legacyOn = pluginsFor({ gitBashActive: false, skillsDir: undefined, hostExtras: { office: true } })
  assert.equal(row(legacyOn, 'tool-office').name, '@deepseek-ai/dsh-tool-office')
  assert.equal(row(legacyOn, 'tool-document'), undefined)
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
  const none = { progressUpdates: false, timeContext: false, toolSchedule: false, pluginMarket: false, office: false, profileContext: false }
  assert.deepEqual(await probeHostExtras(undefined, () => true), { ...none, timeContext: true, toolSchedule: true, pluginMarket: true, office: true })
  // progress-updates is a next-generation row: even a resolving package is not
  // enough unless the probe resolved the next generation.
  assert.deepEqual(await probeHostExtras(undefined, (spec) => spec === '@deepseek-ai/dsh-progress-updates'), none)
  assert.deepEqual(await probeHostExtras(undefined, () => true, 'next'), { ...none, progressUpdates: true, timeContext: true, toolSchedule: true, pluginMarket: true, office: true })
  assert.deepEqual(await probeHostExtras(undefined, (spec) => spec === '@deepseek-ai/dsh-progress-updates', 'next'), { ...none, progressUpdates: true })
  assert.deepEqual(await probeHostExtras(undefined, (spec) => spec === '@deepseek-ai/dsh-tool-document', 'next'), { ...none, office: true })
  assert.deepEqual(await probeHostExtras(undefined, (spec) => spec === '@deepseek-ai/dsh-tool-office', 'next'), none)
  assert.deepEqual(await probeHostExtras(undefined, (spec) => spec === '@deepseek-ai/dsh-time-context'), { ...none, timeContext: true })
  assert.deepEqual(await probeHostExtras(undefined, (spec) => spec === '@deepseek-ai/dsh-tool-office'), { ...none, office: true })
  // v0.31.0: the office probe package follows the host generation
  assert.deepEqual(await probeHostExtras(undefined, (spec) => spec === '@deepseek-ai/dsh-tool-document', 'modern'), { ...none, office: true })
  assert.deepEqual(await probeHostExtras(undefined, (spec) => spec === '@deepseek-ai/dsh-tool-office', 'modern'), none)
  assert.deepEqual(await probeHostExtras(undefined, (spec) => spec === '@deepseek-ai/dsh-tool-document', 'legacy'), none)
  // a resolver that throws (not merely resolves-false) must read as absent, never reject the boot
  assert.deepEqual(await probeHostExtras(undefined, (spec) => { if (spec === '@deepseek-ai/dsh-tool-schedule') throw new Error('boom'); return false }), none)
  // default resolver path: no baseUrl, from this test file — official host packages absent → all false
  assert.deepEqual(await probeHostExtras({}), none)
  // profileContext is a LIVE service read, not a package fact
  assert.deepEqual(await probeHostExtras({ get: (name) => (name === 'profileContext' ? {} : undefined) }, () => false), { ...none, profileContext: true })
  assert.deepEqual(await probeHostExtras({ get: () => { throw new Error('boom') } }, () => false), none)
})

test('v0.31.0: probeHostEra picks the preset-row generation from the renamed packages', async () => {
  const { probeHostEra } = await import('../src/index.js')
  // progress-updates marks the 0.4.0 generation and wins over the rename
  // markers that generation still carries.
  assert.equal(await probeHostEra({}, (spec) => spec === '@deepseek-ai/dsh-progress-updates'), 'next')
  assert.equal(await probeHostEra({}, () => true), 'next')
  // Two independent rename markers per generation; either one resolves it.
  assert.equal(await probeHostEra({}, (spec) => spec === '@deepseek-ai/dsh-tool-registry-ptc'), 'modern')
  assert.equal(await probeHostEra({}, (spec) => spec === '@deepseek-ai/dsh-tool-document'), 'modern')
  assert.equal(await probeHostEra({}, (spec) => spec === '@deepseek-ai/dsh-tool-executor-ptc'), 'legacy')
  assert.equal(await probeHostEra({}, (spec) => spec === '@deepseek-ai/dsh-tool-office'), 'legacy')
  // Neither generation resolvable (exotic / broken deployment): the pre-probe
  // behavior — legacy — and never a throw.
  assert.equal(await probeHostEra({}, () => false), 'legacy')
  assert.equal(await probeHostEra({}, () => { throw new Error('boom') }), 'legacy')
  // Real resolver: a baseUrl whose node_modules carries the rc.1 marker is
  // modern; an empty deployment falls back to legacy.
  const dir = tmp()
  try {
    const pkgDir = join(dir, 'node_modules', '@deepseek-ai', 'dsh-tool-registry-ptc')
    mkdirSync(pkgDir, { recursive: true })
    writeFileSync(join(pkgDir, 'package.json'), JSON.stringify({ name: '@deepseek-ai/dsh-tool-registry-ptc', version: '0.3.0-rc.1', main: 'index.js' }))
    writeFileSync(join(pkgDir, 'index.js'), 'module.exports = {}\n')
    const ctx = { baseUrl: pathToFileURL(join(dir, 'base.js')).href }
    assert.equal(await probeHostEra(ctx), 'modern')
    const nextPkg = join(dir, 'node_modules', '@deepseek-ai', 'dsh-progress-updates')
    mkdirSync(nextPkg, { recursive: true })
    writeFileSync(join(nextPkg, 'package.json'), JSON.stringify({ name: '@deepseek-ai/dsh-progress-updates', version: '0.4.0-alpha.1', main: 'index.js' }))
    writeFileSync(join(nextPkg, 'index.js'), 'module.exports = {}\n')
    assert.equal(await probeHostEra(ctx), 'next')
    const empty = tmp()
    try {
      assert.equal(await probeHostEra({ baseUrl: pathToFileURL(join(empty, 'base.js')).href }), 'legacy')
    } finally {
      rmSync(empty, { recursive: true, force: true })
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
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
  assert.equal(on.findIndex((r) => r.id === 'dsh-ops-integration'), on.findIndex((r) => r.id === 'tool-executor-ptc') + 1)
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
  // every registerPreset/pluginsFor call forwards it (inner row-build + initial + volatile + fallback)
  assert.equal((src.match(/opsPresent, peerPwshTool, era \}\)/g) ?? []).length, 4)
  // ...and pluginsFor takes it through to the row condition
  const composition = readFileSync(new URL('../src/composition.js', import.meta.url), 'utf8')
  assert.match(composition, /gitBashActive && !opsPresent && !peerPwshTool \? true : !win/)
})

// ── v0.15.0: experimental Python PTC runtime switch ─────────────────────────
//
// The switch cannot ride the preset composition: preset rows mount into their
// own EntryTree and a root-service provider there is rejected
// (agent-preset-registry/src/mount.ts:267), while the run_code presentation row
// reads `ctx.ptcRuntime` from the ROOT realm. It is therefore a bundle-patch
// swap guarded by a boot-time snapshot, and these tests pin the parts that
// could silently take a profile's PTC runtime away.

const pythonProbe = await import('../src/python-probe.js')
const runtimeModule = await import('../src/runtime.js')
const { pluginsFor } = await import('../src/composition.js')
const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const patchText = readFileSync(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
const runtimeSource = readFileSync(new URL('../src/runtime.js', import.meta.url), 'utf8')

test('pythonRuntimeOf accepts a Volatile ref and only explicit true is ON', () => {
  const { pythonRuntimeOf, DEFAULT_PYTHON_RUNTIME } = _internal
  assert.equal(DEFAULT_PYTHON_RUNTIME, false)
  assert.equal(pythonRuntimeOf(undefined), false)
  assert.equal(pythonRuntimeOf(false), false)
  assert.equal(pythonRuntimeOf(true), true)
  // dsh >= 0.2.2 delivers the row Config field as a Volatile ref; valueOf
  // unwraps it, and an ambiguous object is never treated as ON.
  assert.equal(pythonRuntimeOf({ get: () => true }), true)
  assert.equal(pythonRuntimeOf({ get: () => false }), false)
  assert.equal(pythonRuntimeOf({ pythonRuntime: true }), false)
  assert.equal(pythonRuntimeOf('yes'), false)
})

test('pythonCandidates follow the contracted interpreter priority order', () => {
  const candidates = pythonProbe.pythonCandidates({
    explicit: '/explicit/python3',
    platform: 'linux',
    env: { DSH_PYTHON: '/env/python3', DSH_HOME: '/home/u/.dsh' },
  })
  // explicit -> DSH_PYTHON -> the dsh runtime's own interpreter -> homebrew /
  // /usr/local -> versioned PATH names -> bare python3 -> the 3.9 system build
  assert.deepEqual(candidates.slice(0, 5), [
    '/explicit/python3',
    '/env/python3',
    '/home/u/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/python/bin/python3',
    '/opt/homebrew/bin/python3',
    '/usr/local/bin/python3',
  ])
  assert.deepEqual(candidates.slice(5, 10), ['python3.14', 'python3.13', 'python3.12', 'python3.11', 'python3.10'])
  assert.equal(candidates[10], 'python3')
  assert.equal(candidates[candidates.length - 1], '/usr/bin/python3')
  assert.equal(new Set(candidates).size, candidates.length, 'candidates must be de-duplicated')
  // win32 keeps the POSIX absolute paths out of the list
  const win = pythonProbe.pythonCandidates({ platform: 'win32', env: {} })
  assert.ok(!win.some(candidate => candidate.startsWith('/')))
})

test('probeInterpreter accepts CPython >= 3.10 only', () => {
  const report = (stdout, status = 0, stderr = '') => ({ run: () => ({ status, stdout, stderr }) })
  assert.equal(pythonProbe.probeInterpreter('/x', report('cpython 3.12.14\n')).ok, true)
  assert.equal(pythonProbe.probeInterpreter('/x', report('cpython 3.10.0\n')).ok, true)
  const old = pythonProbe.probeInterpreter('/x', report('cpython 3.9.6\n'))
  assert.equal(old.ok, false)
  assert.match(old.detail, /3\.9\.6/)
  assert.equal(pythonProbe.probeInterpreter('/x', report('pypy 3.10.0\n')).ok, false)
  assert.equal(pythonProbe.probeInterpreter('/x', report('', 127, 'not found')).ok, false)
  assert.equal(pythonProbe.probeInterpreter('/x', { run: () => ({ error: new Error('ENOENT') }) }).ok, false)
})

test('discoverPython skips unusable candidates and reports every attempt', () => {
  const tried = []
  const found = pythonProbe.discoverPython({
    platform: 'linux',
    env: {},
    home: '/h',
    probe: (bin) => {
      tried.push(bin)
      return bin === 'python3.12'
        ? { ok: true, bin, version: [3, 12, 1], detail: 'CPython 3.12.1' }
        : { ok: false, bin, detail: 'not usable' }
    },
  })
  assert.equal(found.ok, true)
  assert.equal(found.bin, 'python3.12')
  assert.deepEqual(tried.slice(0, 3), [
    '/h/dsh-runtimes/dsh-primary-runtime/dependencies/python/bin/python3',
    '/opt/homebrew/bin/python3',
    '/usr/local/bin/python3',
  ])
  const none = pythonProbe.discoverPython({ platform: 'linux', env: {}, home: '/h', probe: (bin) => ({ ok: false, bin, detail: 'no' }) })
  assert.equal(none.ok, false)
  assert.equal(none.attempts.length, none.candidates.length)
})

test('runtime snapshot round-trips and absence means OFF', () => {
  const dir = tmp()
  const file = join(dir, 'ptc-cordis-runtime.json')
  assert.deepEqual(_internal.readRuntimeSnapshot(file), { pythonRuntime: false, ready: false, reason: 'snapshot absent' })
  assert.equal(_internal.writeRuntimeSnapshot(file, { pythonRuntime: true, ready: true, reason: 'preflight passed', pythonBin: '/opt/homebrew/bin/python3', version: '3.12.14' }), true)
  const read = _internal.readRuntimeSnapshot(file)
  assert.equal(read.pythonRuntime, true)
  assert.equal(read.ready, true)
  assert.equal(read.pythonBin, '/opt/homebrew/bin/python3')
  assert.equal(read.version, '3.12.14')
  rmSync(dir, { recursive: true, force: true })
})

test('syncRuntimeSnapshot never enables an unusable backend', async () => {
  const dir = tmp()
  const ctx = { get: (name) => (name === 'dshHomePath' ? (rel) => join(dir, rel) : undefined) }
  const file = join(dir, 'ptc-cordis-runtime.json')

  const off = await _internal.syncRuntimeSnapshot(ctx, { config: {}, pythonRuntimeOn: false })
  assert.equal(off.applied, false)
  assert.equal(_internal.readRuntimeSnapshot(file).ready, false)

  const refused = await _internal.syncRuntimeSnapshot(ctx, {
    config: {},
    pythonRuntimeOn: true,
    probe: async () => ({ ok: false, problems: ['no CPython >= 3.10 interpreter found (tried python3: too old)'] }),
  })
  assert.equal(refused.applied, false)
  const refusedSnapshot = _internal.readRuntimeSnapshot(file)
  assert.equal(refusedSnapshot.pythonRuntime, false, 'a refused ON must leave the Node row in charge')
  assert.equal(refusedSnapshot.ready, false)
  assert.match(refusedSnapshot.reason, /no CPython/)

  const applied = await _internal.syncRuntimeSnapshot(ctx, {
    config: {},
    pythonRuntimeOn: true,
    probe: async () => ({ ok: true, problems: [], interpreter: { bin: '/opt/homebrew/bin/python3', version: [3, 12, 14] } }),
  })
  // a freshly written snapshot is NOT in effect in this boot (the boot guard
  // ignores it): the backend switches on the next start
  assert.equal(applied.applied, false)
  assert.match(applied.reason, /next start/)
  const snapshot = _internal.readRuntimeSnapshot(file)
  assert.equal(snapshot.pythonRuntime, true)
  assert.equal(snapshot.ready, true)
  assert.equal(snapshot.pythonBin, '/opt/homebrew/bin/python3', 'the proven interpreter is frozen into the snapshot')
  assert.equal(snapshot.version, '3.12.14')
  // second pass over the same snapshot: already current -> in effect NOW
  const again = await _internal.syncRuntimeSnapshot(ctx, {
    config: {},
    pythonRuntimeOn: true,
    probe: async () => ({ ok: true, problems: [], interpreter: { bin: '/opt/homebrew/bin/python3', version: [3, 12, 14] } }),
  })
  assert.equal(again.applied, true)
  assert.match(again.reason, /already current/)

  // flipping back OFF clears the ON flags so the next boot restores the Node row
  await _internal.syncRuntimeSnapshot(ctx, { config: {}, pythonRuntimeOn: false })
  const cleared = _internal.readRuntimeSnapshot(file)
  assert.equal(cleared.pythonRuntime, false)
  assert.equal(cleared.ready, false)
  rmSync(dir, { recursive: true, force: true })
})

test('probePythonRuntime collects every blocker and refuses win32', async () => {
  const windows = await _internal.probePythonRuntime({
    platform: 'win32',
    resolve: async () => ({ ok: true }),
    discover: () => ({ ok: true, attempts: [] }),
  })
  assert.equal(windows.ok, false)
  assert.match(windows.problems.join(' '), /POSIX-only/)

  const broken = await _internal.probePythonRuntime({
    platform: 'linux',
    resolve: async () => ({ ok: false, failures: ['package tree: MODULE_NOT_FOUND'] }),
    discover: () => ({ ok: false, attempts: [{ bin: 'python3', detail: 'not runnable: ENOENT' }] }),
  })
  assert.equal(broken.ok, false)
  assert.equal(broken.problems.length, 2, 'every blocker is reported, not just the first')
  assert.match(broken.problems.join(' '), /MODULE_NOT_FOUND/)
  assert.match(broken.problems.join(' '), /CPython >= 3\.10/)
})

test('bundle patch guards the runtime swap with the whole conjunction', () => {
  // one anchor for the ON conjunction, shared by every guarded row: a
  // divergence between them is the failure mode this pins
  assert.match(patchText, /- id: ptc-runtime\n  disabled: &pythonRuntimeOn !!js/)
  assert.match(patchText, /- id: workflow-ptc\n  disabled: \*pythonRuntimeOn/)
  assert.match(patchText, /- id: tool-workflow\n  disabled: \*pythonRuntimeOn/)
  assert.match(patchText, /- id: ptc-cordis-runtime\n      name: 'dsh-ptc-cordis-preset\/runtime'\n      disabled: &pythonRuntimeOff !!js/)
  for (const guard of [
    /process\.platform === 'win32'/,
    /ptc-cordis-runtime\.json/,
    /v\.pythonRuntime === true && v\.ready === true/,
    /fs\.existsSync\(v\.pythonBin\)/,
    /req\.resolve\('@deepseek-ai\/dsh-experimental-ptc-runtime-python'\)/,
  ]) assert.match(patchText, guard)
  // the OFF side of the inserted row is the exact negation: no path enables it
  // without the conjunction holding
  const onBody = /&pythonRuntimeOn !!js "([^"]+)"/.exec(patchText)
  const offBody = /&pythonRuntimeOff !!js "([^"]+)"/.exec(patchText)
  assert.ok(onBody && offBody)
  assert.match(onBody[1], /return true \} catch \{ return false \}/)
  assert.match(offBody[1], /return false \} catch \{ return true \}/)
  // v0.31.0 HOST-GENERATION GUARD: the backend package resolves on BOTH lines
  // (it stays an optionalDependency), so the conjunction also detects the
  // 0.3.0-rc.1 preset-row renames and forces the official Node row back.
  for (const guard of [
    /const modernHost = \(\(\) => \{ try \{ req\.resolve\('@deepseek-ai\/dsh-tool-registry-ptc'\)/,
    /dsh-tool-document/,
    /if \(modernHost\) return false/,
    /if \(modernHost\) return true/,
  ]) assert.match(patchText, guard)
})

test('runtime row is a package self-specifier with a Node fail-safe', () => {
  assert.equal(runtimeModule.name, 'dsh-ptc-cordis-preset/runtime')
  assert.deepEqual(runtimeModule.inject, [])
  // no static peer import: a failed import is a non-fatal skip, which in this
  // row would remove ctx.ptcRuntime from a profile whose Node row the patch
  // already disabled
  assert.doesNotMatch(runtimeSource, /^import [^\n]*@deepseek-ai\//m)
  assert.match(runtimeSource, /fallbackToNode/)
  assert.match(runtimeSource, /NODE_RUNTIME_PACKAGE/)
  assert.match(runtimeSource, /discoverPython/)
  const AnonymousPlugin = class {}
  assert.equal(runtimeModule._internal.providerOf({ default: AnonymousPlugin }), AnonymousPlugin)
  assert.equal(runtimeModule._internal.providerOf({ default: 42 }), undefined)
})

test('the experimental backend tracks the host era via an open range', () => {
  // v0.15.0 pinned 0.1.7-rc.2 exactly, because `@next` resolved to the stale
  // rc.1 on npmmirror and was refused by the compatibility gate (lead's
  // measurement). v0.21.1 reopened the range to `*`: the official backend is
  // republished for every dsh prerelease with its peer family pinned to its
  // own era, so ANY fixed range lands one host-upgrade away from a peer
  // mismatch (dsh 0.2.1-rc.2 vs 0.1.7-rc.2, the web profile's market risk).
  // `*` is the only range that crosses prerelease lines under npm semver
  // (>=0.1.7-rc.2 / ^0.1.7-rc.2 cannot match 0.2.1-rc.2: a prerelease only
  // compares against comparators of its own [major,minor,patch] tuple).
  // Dist-tags are not involved, so the npmmirror @next lag that forced the
  // exact pin does not apply; minimumReleaseAge plus an active PUT /sync
  // covers the remaining lag window, and an optionalDependency that resolves
  // stale is a declarative warning the market diagnosis surfaces — never a
  // broken host chain.
  assert.equal(packageJson.optionalDependencies['@deepseek-ai/dsh-experimental-ptc-runtime-python'], '*')
  assert.equal(packageJson.dependencies?.['@deepseek-ai/dsh-experimental-ptc-runtime-python'], undefined)
  assert.equal(packageJson.exports['./runtime'], './src/runtime.js')
  assert.ok(packageJson.files.includes('src'))
})

test('the new switch is exported for the smoke surface', () => {
  for (const key of ['pythonRuntimeOf', 'runtimeSnapshotPath', 'readRuntimeSnapshot', 'writeRuntimeSnapshot', 'probePythonRuntime', 'syncRuntimeSnapshot', 'probeHostEra']) {
    assert.equal(typeof _internal[key], 'function', `_internal.${key} must be exported`)
  }
  assert.equal(_internal.PYTHON_RUNTIME_PACKAGE, '@deepseek-ai/dsh-experimental-ptc-runtime-python')
  assert.equal(_internal.RUNTIME_SNAPSHOT_FILE, 'ptc-cordis-runtime.json')
})

// ── v0.15.1: fixes from the independent rc.2 verification ───────────────────

test('v0.15.1: the boot guard ignores a snapshot written during THIS boot', () => {
  // `disabled` is re-evaluated on every access (vendor/loader/src/config/
  // entry.ts:74) while the host half writes the snapshot during boot, so one
  // cold start used to keep the Node row AND enable the Python row.
  assert.match(patchText, /Date\.parse\(v\.updatedAt \?\? 0\) >= Date\.now\(\) - process\.uptime\(\) \* 1000/)
  assert.equal((patchText.match(/process\.uptime\(\)/g) || []).length, 2, 'both the ON and the OFF expression carry the guard')
})

test('v0.15.1: pythonBin is a first-class row Config field', () => {
  const host = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8')
  assert.match(host, /pythonBin: Schema\.string\(\)\.default\(""\)\.volatile\(\)/)
})

test('v0.15.1: preflight resolves the package from the profile base the guard uses', () => {
  const host = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8')
  assert.match(host, /createRequire\(`\$\{profileDir\}\/`\)\.resolve\(PYTHON_RUNTIME_PACKAGE\)/)
})

test('v0.15.1: an unchanged snapshot is never rewritten (no mid-boot guard flip)', () => {
  const host = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8')
  assert.match(host, /if \(current\.pythonRuntime && current\.ready && current\.pythonBin === next\.pythonBin\)/)
  assert.match(host, /snapshot already current/)
})

test('v0.15.1: capability reports the EFFECTIVE backend additively', () => {
  const host = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8')
  assert.match(host, /pythonBackend: 'node' \}/)
  assert.match(host, /coverage\.pythonBackend = pythonEffective \? 'python' : 'node'/)
  // intent stays user-owned; the effective side rides pythonBackend
  assert.match(host, /coverage\.pythonRuntime = pythonRuntimeOn/)
  assert.match(host, /coverage\.pythonIssue = /)
})

// ── v0.15.2: an explicit pythonBin fails loud, never falls back ──────────────

test('v0.15.2: an unusable explicit pythonBin short-circuits the candidate chain', () => {
  const tried = []
  const result = pythonProbe.discoverPython({
    explicit: '/usr/bin/python3',
    platform: 'linux',
    env: {},
    home: '/h',
    probe: (bin) => { tried.push(bin); return { ok: false, bin, detail: 'CPython 3.9.6 is older than the required 3.10' } },
  })
  assert.equal(result.ok, false)
  assert.equal(result.explicit, true)
  assert.deepEqual(tried, ['/usr/bin/python3'], 'nothing else is tried once an explicit choice fails')
  assert.match(result.detail, /3\.9\.6/)
  const missing = pythonProbe.discoverPython({ explicit: '/nope/python3', platform: 'linux', env: {}, home: '/h', probe: (bin) => ({ ok: false, bin, detail: 'not runnable: ENOENT' }) })
  assert.equal(missing.ok, false)
  assert.match(missing.detail, /ENOENT/)
})

test('v0.15.2: a working explicit choice is used verbatim; empty still discovers', () => {
  const chosen = pythonProbe.discoverPython({ explicit: '/opt/homebrew/bin/python3', platform: 'linux', env: {}, home: '/h', probe: (bin) => ({ ok: true, bin, version: [3, 14, 7], detail: 'CPython 3.14.7' }) })
  assert.equal(chosen.ok, true)
  assert.equal(chosen.bin, '/opt/homebrew/bin/python3')
  const empty = pythonProbe.discoverPython({ explicit: '', platform: 'linux', env: {}, home: '/h', probe: (bin) => (bin === 'python3.12' ? { ok: true, bin, version: [3, 12, 1], detail: 'cp' } : { ok: false, bin, detail: 'no' }) })
  assert.equal(empty.ok, true)
  assert.equal(empty.bin, 'python3.12', 'an empty override keeps the discovery chain')
})

test('v0.15.2: the preflight refuses an unusable explicit interpreter and names it', async () => {
  const host = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8')
  const probe = await _internal.probePythonRuntime({
    config: { pythonBin: '/usr/bin/python3' },
    platform: 'linux',
    resolve: async () => ({ ok: true }),
    discover: pythonProbe.discoverPython,
  })
  assert.equal(probe.ok, false)
  assert.match(probe.problems.join(' '), /usr\/bin\/python3/)
  assert.match(probe.problems.join(' '), /CPython >= 3\.10/)
})

test('v0.15.2: a Volatile-wrapped pythonBin is unwrapped (v0.15.1 regression)', () => {
  const host = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8')
  assert.match(host, /const interpreter = \(discover \?\? discoverPython\)\(\{ explicit: valueOf\(config\?\.pythonBin\) \}\)/)
  const runtime = readFileSync(new URL('../src/runtime.js', import.meta.url), 'utf8')
  assert.match(runtime, /discoverPython\(\{ explicit: frozen \?\? configured \}\)/)
  // and the unwrapping helper really unwraps
  const wrapper = { get: () => '/opt/homebrew/bin/python3' }
  assert.equal(_internal.valueOf(wrapper), '/opt/homebrew/bin/python3')
  assert.equal(_internal.valueOf('/usr/bin/python3'), '/usr/bin/python3')
})

test('v0.15.3: the single registration path passes the row Config straight through', () => {
  const src = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8')
  // The pre-0.2.2 branch needed a derived runtimeConfig object before every
  // use; that branch is gone, and the row Config itself reaches the preflight,
  // which unwraps the Volatile field.
  assert.doesNotMatch(src, /const runtimeConfig =/)
  assert.doesNotMatch(src, /config: runtimeConfig/)
  assert.match(src, /await syncRuntimeSnapshot\(ctx, \{ config, pythonRuntimeOn \}\)/)
})

test('v0.15.3: the preflight unwraps a Volatile pythonBin', () => {
  const src = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8')
  assert.match(src, /explicit: valueOf\(config\?\.pythonBin\)/)
})

test('v0.16.0: the python flip retires the live preset BEFORE remounting (duplicate-id guard)', () => {
  // The registry throws on a duplicate id (agent-preset-registry), so mounting
  // the new composition while the old one is still live fails every flip with
  // "Duplicate agent preset: ptc-cordis" and silently keeps the old rows
  // (真机 0.1.7-rc.2, 2026-09-28). The flip must `await previous()` — then
  // remount, with a rollback re-registering the previous composition on error.
  const src = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8')
  const retire = src.indexOf('await previous()')
  const remount = src.lastIndexOf('unregister = await registerPreset(ctx, { gitBashActive, inlinePatched: coverage?.inlinePatched === true, skillsDir, hostExtras, opsPresent, peerPwshTool, era })')
  assert.ok(retire > 0, 'the flip handler still retires the live registration')
  assert.ok(remount > retire, 'flip must retire before remounting, or every flip dies with a duplicate id')
  // rollback: a failed remount must restore the previous composition
  assert.equal(src.split('unregister = await registerPreset(ctx, { gitBashActive, inlinePatched: coverage?.inlinePatched === true, skillsDir, hostExtras, opsPresent, peerPwshTool, era })').length - 1, 3)
  assert.doesNotMatch(src, /pythonRuntimeOn: (nextPythonEffective|prev\.pythonEffective)/)
})

test('v0.15.3: apply() actually reaches the declarative registration (boot path)', async () => {
  // The v0.15.2 regression (ReferenceError inside apply) passed 83 green smoke
  // tests because NONE of them executed apply(): they are helper-level. This one
  // runs the real boot path against a mock context, so a missing binding, a
  // throwing registration, or a snapshot that is never written turns it red.
  const dir = tmp()
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = dir
  try {
    const mod = await import('../src/index.js')
    const provided = []
    let registered
    const ctx = {
      logger: () => ({ debug() {}, info() {}, warn() {} }),
      get: (name) => (name === 'dshHomePath' ? (rel) => join(dir, rel) : undefined),
      inject: (names, fn) => { try { fn(ctx) } catch { /* optional services */ } },
      effect: () => () => {},
      on: () => {},
      provide: (name, value) => { provided.push([name, value]); return () => {} },
      agentPresets: { register: async (definition) => { registered = definition; return async () => {} }, list: async () => [], roots: [] },
    }
    const config = { pythonRuntime: { get: () => true }, pythonBin: { get: () => '' } }
    await mod.apply(ctx, config)
    assert.ok(registered, 'apply() must register the preset — a ReferenceError here means the plugin never mounts')
    assert.ok(registered.plugins.length > 20, 'the registered composition is the real row set')
    const capability = provided.find(([name]) => name === 'ptcCordisPreset')
    assert.ok(capability, 'the peer capability is published')
    assert.equal(typeof capability[1].pythonBackend, 'string')
    assert.equal(capability[1].pythonRuntime, true, 'intent is preserved')
    assert.ok(existsSync(join(dir, 'ptc-cordis-runtime.json')), 'an ON config writes the boot snapshot (ok or refused)')
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    rmSync(dir, { recursive: true, force: true })
  }
})


test('v0.31.0: apply() selects the modern row generation on a 0.3.0-rc.1 baseUrl', async () => {
  // The rc.1 half of the dual-generation contract: the SAME apply() must
  // compose the 0.3.0-rc.1 rows (tool-registry-ptc / tool-document /
  // applyPatch gone / tool-skill excludedSkills) from a deployment whose
  // node_modules carries the renamed preset-row packages, and it must force
  // the Python backend off there even when the stale config asks for it.
  const dir = tmp()
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = dir
  try {
    const pkgDir = join(dir, 'node_modules', '@deepseek-ai', 'dsh-tool-registry-ptc')
    mkdirSync(pkgDir, { recursive: true })
    writeFileSync(join(pkgDir, 'package.json'), JSON.stringify({ name: '@deepseek-ai/dsh-tool-registry-ptc', version: '0.3.0-rc.1', main: 'index.js' }))
    writeFileSync(join(pkgDir, 'index.js'), 'module.exports = {}\n')
    const mod = await import('../src/index.js')
    const provided = []
    let registered
    const ctx = {
      baseUrl: pathToFileURL(join(dir, 'base.js')).href,
      logger: () => ({ debug() {}, info() {}, warn() {} }),
      get: (name) => (name === 'dshHomePath' ? (rel) => join(dir, rel) : undefined),
      inject: (names, fn) => { try { fn(ctx) } catch { /* optional services */ } },
      effect: () => () => {},
      on: () => {},
      provide: (name, value) => { provided.push([name, value]); return () => {} },
      agentPresets: { register: async (definition) => { registered = definition; return async () => {} }, list: async () => [], roots: [] },
    }
    const config = { pythonRuntime: { get: () => true }, pythonBin: { get: () => '' } }
    await mod.apply(ctx, config)
    assert.ok(registered, 'apply() must register the preset on the rc.1 generation too')
    const rows = registered.plugins
    assert.ok(rows.some((r) => r.id === 'tool-registry-ptc'), 'the rc.1 PTC registry row must be selected')
    assert.equal(rows.some((r) => r.id === 'tool-executor-ptc'), false, 'the rc.5 executor row must not leak into rc.1')
    assert.equal(rows.find((r) => r.id === 'tool-fs').config, undefined, 'rc.1 dropped applyPatch')
    assert.deepEqual(rows.find((r) => r.id === 'tool-skill').config, { excludedSkills: ['official-plugins', 'personalized-pages'] })
    const capability = provided.find(([name]) => name === 'ptcCordisPreset')
    assert.ok(capability, 'the peer capability is published')
    assert.equal(capability[1].pythonRuntime, false, 'rc.1 has no Python backend: intent is forced off')
    assert.equal(capability[1].pythonBackend, 'node')
    assert.match(capability[1].pythonIssue, /does not provide the experimental Python PTC backend/)
    assert.equal(_internal.readRuntimeSnapshot(join(dir, 'ptc-cordis-runtime.json')).pythonRuntime, false, 'no ON snapshot may survive on rc.1')
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    rmSync(dir, { recursive: true, force: true })
  }
})

+test('v0.32.0: apply() selects the next row generation on a 0.4.0-alpha.1 baseUrl', async () => {
  // The alpha.1 generation: progress-updates resolves, the workflow engine is
  // gone, and the subagent rows sit at the root. The Python backend stays off
  // even when a stale config asks for it.
  const dir = tmp()
  const previousHome = process.env.DSH_HOME
  const originalLog = console.log
  const logged = []
  process.env.DSH_HOME = dir
  try {
    for (const [name, version] of [['dsh-progress-updates', '0.4.0-alpha.1'], ['dsh-tool-document', '0.4.0-alpha.1']]) {
      const pkgDir = join(dir, 'node_modules', '@deepseek-ai', name)
      mkdirSync(pkgDir, { recursive: true })
      writeFileSync(join(pkgDir, 'package.json'), JSON.stringify({ name: '@deepseek-ai/' + name, version, main: 'index.js' }))
      writeFileSync(join(pkgDir, 'index.js'), 'module.exports = {}\n')
    }
    const mod = await import('../src/index.js')
    const provided = []
    let registered
    const ctx = {
      baseUrl: pathToFileURL(join(dir, 'base.js')).href,
      logger: () => ({ debug() {}, info() {}, warn() {} }),
      get: (name) => (name === 'dshHomePath' ? (rel) => join(dir, rel) : undefined),
      inject: (names, fn) => { try { fn(ctx) } catch { /* optional services */ } },
      effect: () => () => {},
      on: () => {},
      provide: (name, value) => { provided.push([name, value]); return () => {} },
      agentPresets: { register: async (definition) => { registered = definition; return async () => {} }, list: async () => [], roots: [] },
    }
    const config = { pythonRuntime: { get: () => true }, pythonBin: { get: () => '' } }
    console.log = (...args) => { logged.push(args.join(' ')) }
    await mod.apply(ctx, config)
    assert.ok(registered, 'apply() must register the preset on the alpha.1 generation')
    const rows = registered.plugins
    const row = (id) => rows.find((r) => r.id === id)
    assert.equal(rows[0].id, 'persona')
    assert.equal(rows[1].id, 'progress-updates')
    assert.equal(row('progress-updates').name, '@deepseek-ai/dsh-progress-updates')
    assert.equal(row('delegation'), undefined, 'the workflow engine and its group are gone')
    assert.equal(rows.some((r) => r.id === 'workflow-ptc' || r.id === 'tool-workflow'), false)
    assert.equal(row('tool-registry-ptc').name, '@deepseek-ai/dsh-tool-registry-ptc')
    assert.equal(row('tool-executor-ptc'), undefined)
    assert.equal(row('tool-fs').config, undefined)
    assert.deepEqual(row('tool-skill').config, { excludedSkills: ['official-plugins', 'personalized-pages'] })
    assert.equal(row('tool-document').name, '@deepseek-ai/dsh-tool-document', 'the office probe follows the next generation to tool-document')
    assert.equal(row('tool-office'), undefined)
    assert.deepEqual(row('tool-subagent-control').config, { interrupt: false })
    assert.equal(rows.findIndex((r) => r.id === 'tool-subagent-control'), rows.findIndex((r) => r.id === 'compaction') + 1)
    assert.ok(rows.findIndex((r) => r.id === 'tool-ask-user') > rows.findIndex((r) => r.id === 'tool-subagent-fork'))
    const capability = provided.find(([name]) => name === 'ptcCordisPreset')
    assert.ok(capability, 'the peer capability is published')
    assert.equal(capability[1].pythonRuntime, false, 'alpha.1 has no Python backend: intent is forced off')
    assert.equal(capability[1].pythonBackend, 'node')
    assert.match(capability[1].pythonIssue, /does not provide the experimental Python PTC backend/)
    assert.equal(_internal.readRuntimeSnapshot(join(dir, 'ptc-cordis-runtime.json')).pythonRuntime, false, 'no ON snapshot may survive on alpha.1')
    const summary = logged.find((line) => line.includes('registered declaratively'))
    assert.ok(summary, 'the registration is logged')
    assert.match(summary, /dsh 0\.4\.0-alpha\.1 host rows/)
    assert.match(summary, /optional rows: progress-updates \+ office/)
  } finally {
    console.log = originalLog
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
