import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const packArgs = ['pack', '--dry-run', '--ignore-scripts', '--json']
const command = process.platform === 'win32' ? (process.env.ComSpec || 'cmd.exe') : 'npm'
const args = process.platform === 'win32'
  ? ['/d', '/s', '/c', `npm.cmd ${packArgs.join(' ')}`]
  : packArgs
const packed = spawnSync(command, args, {
  cwd: root,
  encoding: 'utf8',
})

assert.equal(packed.status, 0,
  packed.error?.message || packed.stderr || packed.stdout || 'npm pack --dry-run failed')

// Accept both array and package-keyed npm pack reports.
const packedReport = JSON.parse(packed.stdout)
const [manifest] = Array.isArray(packedReport) ? packedReport : Object.values(packedReport)
assert.ok(manifest, 'npm pack --dry-run returned no package manifest')

const packagedFiles = new Set(manifest.files.map(file => file.path.replaceAll('\\', '/')))
// Test guides stay in the working tree; they are not part of the distributed
// package. `files` negates them, and this guard catches a regression that
// would put a local test document into the tarball.
for (const file of packagedFiles) {
  assert.ok(!file.startsWith('docs/manual-test-'),
    `Local test document must not be packaged: ${file}`)
}
const packageInfo = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
for (const lifecycle of ['preinstall', 'install', 'postinstall', 'prepare', 'prepack', 'prepublish']) {
  assert.equal(packageInfo.scripts?.[lifecycle], undefined,
    `${lifecycle} would require build permission during Git installation`)
}
for (const entry of [packageInfo.main, packageInfo.types, packageInfo.dsh.bundle.patch.replace(/^\.\//, '')]) {
  assert.ok(packagedFiles.has(entry), `Package entry is missing: ${entry}`)
}
// The plugin card reads the icon and the localized meta straight out of the
// installed package, so a missing or unpacked file degrades the card silently.
const cardFiles = [packageInfo.icon, 'locale/zh.json', 'locale/en.json']
for (const entry of cardFiles) {
  assert.ok(entry, 'package.json must declare an icon and ship the locale tables')
  assert.ok(packagedFiles.has(entry.replace(/^\.\//, '')), `Plugin card file is missing from the package: ${entry}`)
}
// Every export target is a subpath someone resolves by name — the browser loads
// `./client`, the host reads `./cordis.patch.yml` — and a target renamed or left
// out of the tarball only fails when that page is opened. Wildcards are patterns,
// not files, so they are skipped.
function exportTargets(value, collected = []) {
  if (typeof value === 'string') collected.push(value)
  else if (Array.isArray(value)) for (const entry of value) exportTargets(entry, collected)
  else if (value !== null && typeof value === 'object') for (const entry of Object.values(value)) exportTargets(entry, collected)
  return collected
}
for (const target of exportTargets(packageInfo.exports)) {
  if (target.includes('*')) continue
  const file = target.replace(/^\.\//, '')
  assert.ok(packagedFiles.has(file), `Export target is missing from the package: ${target}`)
}
const readmes = ['README.md', 'README.zh-CN.md']
const localImages = new Set()

for (const readme of readmes) {
  const content = await readFile(new URL(`../${readme}`, import.meta.url), 'utf8')
  for (const match of content.matchAll(/<img\s+[^>]*src=["']([^"']+)["']/gi)) {
    localImages.add(match[1])
  }
  for (const match of content.matchAll(/!\[[^\]]*]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g)) {
    localImages.add(match[1])
  }
}

for (const image of localImages) {
  if (/^(?:[a-z]+:|\/\/|#)/i.test(image)) continue
  const path = image.split(/[?#]/, 1)[0].replace(/^\.\//, '')
  assert.ok(packagedFiles.has(path), `README image is missing from the package: ${path}`)
}

const localImageCount = [...localImages].filter(image => !/^(?:[a-z]+:|\/\/|#)/i.test(image)).length
process.stdout.write(`PASS package contents (${packagedFiles.size} files, ${localImageCount} local README images checked)\n`)
