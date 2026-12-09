// Shared rules for the Client (browser) artifact this package ships.
//
// `src/client/index.tsx` and its sibling modules are bundled by `esbuild` into
// `lib/row-page.js` (+ `lib/row-page.js.map`) wrapped as a classic script that
// registers a lazy CJS factory with `globalThis.__ModuleLoader__.load({ id, factory })`.
//
// Because the browser module table evaluates a Client artifact as a CLASSIC script,
// top-level `import` / `export` statements would be a SyntaxError. Both the build
// step and `scripts/check-dist.mjs` enforce these invariants.

/** Basename, inside `lib/`, of the Client artifact the browser loads. */
export const CLIENT_ARTIFACT = 'row-page.js'

/** Basename, inside `lib/`, of the Client source map paired with the bundle. */
export const CLIENT_SOURCEMAP = 'row-page.js.map'

/** Client TypeScript entry point relative to repository root. */
export const CLIENT_ENTRY = 'src/client/index.tsx'

/** Package id under which the browser module loader registers the factory. */
export const CLIENT_PACKAGE_ID = '@anysearch/anysearch-dsh'

/** Normalize line endings so every rule matches across Windows and POSIX checkouts. */
export function normalizeArtifact(text) {
  return text.replaceAll('\r\n', '\n')
}

/** Remove comments so code-level assertions cannot be satisfied by prose. */
export function withoutComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
}

/** The first top-level `import`/`export` statement, or `undefined` when the script has none. */
export function moduleSyntax(text) {
  return text.match(/^\s*(?:import|export)\s.*$/m)?.[0].trim()
}

/**
 * Whether comment-free code performs the classic-script registration:
 * a `__ModuleLoader__` lookup followed by a `.load({ … })` call on it.
 */
export function registersModuleLoader(code) {
  return /__ModuleLoader__[\s\S]*?\.load\s*\(\s*\{/.test(code)
}
