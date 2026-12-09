#!/usr/bin/env node
// Client-artifact bundler for the browser half (`src/client/index.tsx` -> `lib/row-page.js`).
//
// Bundles modular TSX + CSS into a single classic script compatible with DSH's
// `window.__ModuleLoader__.load({ id, factory })` lazy CJS module table while keeping
// `react` and `@deepseek-ai/dsh-client-ui-primitives` external to the host shell.

import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { build } from 'esbuild'

import {
  CLIENT_ARTIFACT,
  CLIENT_ENTRY,
  CLIENT_PACKAGE_ID,
  CLIENT_SOURCEMAP,
  moduleSyntax,
  normalizeArtifact,
  registersModuleLoader,
  withoutComments,
} from './client-artifact.mjs'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const BANNER = `(function () {
  var loader = typeof globalThis !== "undefined" ? globalThis.__ModuleLoader__ : undefined;
  if (loader === undefined) return;
  loader.load({
    id: ${JSON.stringify(CLIENT_PACKAGE_ID)},
    factory: function (require) {
      var module = { exports: {} };
      var exports = module.exports;`

const FOOTER = `      return module.exports;
    }
  });
})();`

/**
 * Bundle `src/client/index.tsx` into `outDir/row-page.js` and `outDir/row-page.js.map`.
 *
 * Uses `write: false` anchored at `lib/row-page.js` so source-map paths stay
 * deterministic (`../src/client/...`) regardless of `outDir` or host OS.
 */
export async function buildClientBundle({ outDir = path.join(repoRoot, 'lib'), write = true } = {}) {
  const result = await build({
    absWorkingDir: repoRoot,
    entryPoints: [CLIENT_ENTRY],
    bundle: true,
    format: 'cjs',
    platform: 'browser',
    target: ['es2022'],
    jsx: 'transform',
    jsxFactory: 'React.createElement',
    jsxFragment: 'React.Fragment',
    external: ['react', '@deepseek-ai/dsh-client-ui-primitives'],
    loader: { '.css': 'text' },
    sourcemap: true,
    charset: 'utf8',
    legalComments: 'none',
    outfile: path.join('lib', CLIENT_ARTIFACT),
    write: false,
    banner: { js: BANNER },
    footer: { js: FOOTER },
  })

  const jsFile = result.outputFiles.find(file => file.path.endsWith(CLIENT_ARTIFACT))
  const mapFile = result.outputFiles.find(file => file.path.endsWith(CLIENT_SOURCEMAP))
  if (jsFile === undefined || mapFile === undefined) {
    throw new Error('build-client: esbuild did not emit both bundle and source map')
  }

  const jsText = normalizeArtifact(jsFile.text)
  const parsedMap = JSON.parse(mapFile.text)
  if (Array.isArray(parsedMap.sources)) {
    parsedMap.sources = parsedMap.sources.map(source =>
      typeof source === 'string' ? source.replaceAll('\\', '/') : source,
    )
  }
  const mapText = `${JSON.stringify(parsedMap, null, 2)}\n`

  const syntax = moduleSyntax(jsText)
  if (syntax !== undefined) {
    throw new Error(`build-client: FAIL — lib/${CLIENT_ARTIFACT} carries module syntax (${syntax})`)
  }
  const code = withoutComments(jsText)
  if (!registersModuleLoader(code)) {
    throw new Error(`build-client: FAIL — lib/${CLIENT_ARTIFACT} never registers with __ModuleLoader__.load`)
  }

  if (write) {
    await mkdir(outDir, { recursive: true })
    await writeFile(path.join(outDir, CLIENT_ARTIFACT), jsText, 'utf8')
    await writeFile(path.join(outDir, CLIENT_SOURCEMAP), mapText, 'utf8')
  }

  return { jsText, mapText }
}

const isDirectExecution = process.argv[1] !== undefined
  && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href

if (isDirectExecution) {
  try {
    const { jsText } = await buildClientBundle()
    const kb = (Buffer.byteLength(jsText, 'utf8') / 1024).toFixed(1)
    console.log(`build-client: OK — lib/${CLIENT_ARTIFACT} (${kb} KB) + ${CLIENT_SOURCEMAP}`)
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  }
}
