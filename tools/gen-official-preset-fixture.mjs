/**
 * Regenerate the official preset-row fixture from a dsh checkout at a given tag.
 *
 * The fixture is a capture of the shipped preset rows — `{cordis,ptc}.patch.yml`
 * parsed with the Loader's own dialect and with every `!!js` condition evaluated
 * the way the Loader evaluates it — so the smoke tests can lock this plugin's
 * declarative composition against the official text WITHOUT needing a dsh
 * checkout to run.
 *
 * This plugin spans two dsh lines: 0.2.2 (through 0.2.2-rc.5) and 0.3.x (from
 * 0.3.0-rc.1). Capture one fixture per line and pin it in tests/smoke.mjs:
 *
 *   git -C /path/to/deepseek-harness worktree add --detach /tmp/harness-022rc5 dsh-v0.2.2-rc.5
 *   git -C /path/to/deepseek-harness worktree add --detach /tmp/harness-030rc1 dsh-v0.3.0-rc.1
 *   DSH_CHECKOUT=/tmp/harness-022rc5 DESKTOP_BUILD=/tmp/dsh-022rc5 node tools/gen-official-preset-fixture.mjs
 *   DSH_CHECKOUT=/tmp/harness-030rc1 DESKTOP_BUILD=/tmp/dsh-030rc1 node tools/gen-official-preset-fixture.mjs
 *
 * Usage: node tools/gen-official-preset-fixture.mjs [out.json]
 *        DSH_CHECKOUT=/path/to/deepseek-harness (default: the local checkout, at the tag to capture)
 *
 * The YAML dialect is recreated here with the `yaml` package: newer lines no
 * longer export `entryListSchema` from @deepseek-ai/cordis-plugin-include, so
 * the reader keeps the `!!js` scalar tag the Loader resolves into `{__jsExpr}`.
 * Point DESKTOP_BUILD at any installed dsh tree that carries `yaml`.
 *
 * The default output path is derived from the captured runtime version:
 * tests/fixtures/official-preset-rows.<runtime>.json.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'

const HARNESS = process.env.DSH_CHECKOUT ?? '/Users/kanna/project/deepseek-harness'
const DESKTOP = process.env.DESKTOP_BUILD ?? join(HARNESS, 'apps/desktop/.desktop-build/targets/mac-arm64/dsh')
const req = createRequire(pathToFileURL(join(DESKTOP, 'index.js')).href)
const yaml = req('yaml')
const jsOptions = {
  customTags: [{ tag: 'tag:yaml.org,2002:js', resolve: data => ({ __jsExpr: data }) }],
}
const PRESETS = join(HARNESS, 'packages/bundle/web-app/presets')

const isJsExpr = v => typeof v === 'object' && v !== null && Object.hasOwn(v, '__jsExpr')
const evalJs = (expr, ctx, baseUrl) => new Function('ctx', 'baseUrl', 'process', `return (${expr})`)(ctx, baseUrl, process)
function resolve(value, ctx, baseUrl) {
  if (isJsExpr(value)) return evalJs(value.__jsExpr, ctx, baseUrl)
  if (Array.isArray(value)) return value.map(v => resolve(v, ctx, baseUrl))
  if (value && typeof value === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(value)) out[k] = resolve(v, ctx, baseUrl)
    return out
  }
  return value
}
function official(preset) {
  const file = join(PRESETS, `${preset}.patch.yml`)
  const doc = yaml.parse(readFileSync(file, 'utf8'), jsOptions)
  const row = doc[0].insert.find(r => r.id === `preset-${preset}`)
  const ctx = { get: n => (n === 'profileContext' ? {} : undefined) }
  // Resolve from the installed tree, not the bare checkout: the skill-filesystem
  // expression resolves @deepseek-ai/dsh-agent-preset through createRequire(baseUrl),
  // which a git worktree without node_modules cannot answer. The value is dropped
  // by portable() anyway.
  const baseUrl = pathToFileURL(join(DESKTOP, 'index.js')).href
  return { rows: resolve(row.config.plugins, ctx, baseUrl), conditional: conditionalDisabled(row.config.plugins) }
}

/**
 * Row ids whose `disabled` is a `!!js` condition that reads `process.platform`
 * (spelled the way the smoke tests flatten nested groups: `parent/child`). The
 * capture evaluates those conditions on THIS machine, so a test run on another
 * platform must not compare them (see evaluatedFor in the fixture). Conditions
 * that do not read the platform stay comparable everywhere.
 */
function conditionalDisabled(rows, prefix = '') {
  return rows.flatMap(row => [
    ...(isJsExpr(row.disabled) && /process\.platform/.test(row.disabled.__jsExpr) ? [`${prefix}${row.id}`] : []),
    ...(Array.isArray(row.config) ? conditionalDisabled(row.config, `${prefix}${row.id}/`) : []),
  ])
}
/** Drop the install-layout-specific skills dir; keep every other value verbatim. */
function portable(rows) {
  return rows.map(row => {
    if (Array.isArray(row.config)) return { ...row, config: portable(row.config) }
    if (row.id === 'skill-filesystem') { const copy = { ...row }; delete copy.config; return copy }
    return row
  })
}
const cordis = official('cordis')
const ptc = official('ptc')
const runtime = JSON.parse(readFileSync(join(HARNESS, 'package.json'), 'utf8')).version
const out = {
  $comment: 'Generated from a dsh checkout by tools/gen-official-preset-fixture.mjs; do not hand-edit.',
  source: 'packages/bundle/web-app/presets/{cordis,ptc}.patch.yml',
  runtime,
  evaluatedFor: { platform: process.platform, profileContext: true },
  cordis: portable(cordis.rows),
  ptc: portable(ptc.rows),
  conditionalDisabled: { cordis: cordis.conditional, ptc: ptc.conditional },
}
const target = process.argv[2] ?? new URL(`../tests/fixtures/official-preset-rows.${runtime}.json`, import.meta.url).pathname
writeFileSync(target, JSON.stringify(out, null, 2) + '\n')
console.log('wrote', target, '| runtime', runtime, '| cordis rows', out.cordis.length, '| ptc rows', out.ptc.length,
  '| conditional disabled', out.conditionalDisabled.cordis.length + out.conditionalDisabled.ptc.length)
