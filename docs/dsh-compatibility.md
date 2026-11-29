# DSH compatibility

This plugin allows new DSH versions by default through wildcard (`*`) DSH peer
dependencies. The matrix below records tested releases, not an installation
allowlist. Untested releases are allowed but are not verified compatible.
These changes target plugin `0.1.9`. The npm release `0.1.8` does not include
the Cordis and Schemastery ranges that admit DSH `0.2.3-alpha.3`.

As checked on 2026-11-29, the DSH npm `latest` and `next` tags point to
`0.2.2-rc.5`; `alpha` points to `0.2.3-alpha.3`.
Sources: [npm metadata](https://registry.npmjs.org/@deepseek-ai/dsh),
[upstream releases](https://github.com/deepseek-ai/deepseek-harness/releases).

The DSH launcher checks DSH peer ranges before importing a plugin or its bundle.
The published `0.2.0-rc.2` and `0.2.1-alpha.1` launchers include prereleases in
that check, so `*` accepts stable, alpha, and rc versions without a version
exemption. Future DSH releases do not require a manifest update solely for their
version number, provided this upstream check remains unchanged. Independently
versioned Cordis retains its own range; development dependencies stay pinned.
Actual API changes can still require a plugin fix.

Cordis publishes prerelease-only lines, and npm admits a prerelease only when
the range names a comparator with the same `major.minor.patch` tuple. DSH
`0.2.3-alpha.3` moved to Cordis `4.2.0-alpha.2`, so the Cordis peer range
enumerates that line explicitly; without it a strict peer install fails before
the plugin can load. Schemastery is a runtime dependency rather than a peer, so
a host version outside its range nests a plugin-local copy instead of blocking
the install. The build uses the oldest release that range accepts, which keeps
the emitted declarations compatible with every accepted Schemastery version.

## Tested release matrix

| Release line | Tested versions |
| --- | --- |
| 0.0.1 | rc.5 |
| 0.1.0 | rc.2, rc.3, rc.6, rc.7, rc.8 |
| 0.1.1 | rc.1, rc.2 |
| 0.1.2 | alpha.2, alpha.3, alpha.4, alpha.5, rc.1 |
| 0.1.3 | alpha.2 |
| 0.1.5 | alpha.1, alpha.2, rc.1, rc.2, rc.3 |
| 0.1.6 | alpha.1, alpha.2 |
| 0.1.7 | alpha.1, alpha.2, rc.1, rc.2 |
| 0.2.0 | rc.1, rc.2 |
| 0.2.1 | alpha.1 |
| 0.2.3 | alpha.3 |

The two earlier releases, `0.0.1-rc.1` and `0.0.1-rc.2`, cannot currently be
installed with their complete published peer dependency graphs. Their
`dsh-agent` and `dsh-session` packages require `@deepseek-ai/dsh-type-meta`,
whose npm registry endpoint returns HTTP 404. They are not claimed as verified
compatible. An already bundled desktop may contain that dependency, but needs
separate validation against that actual bundle.

## What the checks prove

`scripts/check-dsh-compat.mjs` packs the built plugin and creates a fresh temporary
project for each release. It pins every DSH dependency and peer in the required
component graph to the requested release, uses the host's declared Cordis and
Schemastery dependencies (including prereleases), installs with strict peer validation,
and type-checks the plugin source against those installed declarations.

The runtime check uses actual released Cordis, credentials interfaces, system
prompt, tool registry, web service, and native web tools. It checks:

- Plugin registration, model-visible schemas, and disposal.
- Native `web_search`, including the old single-query and newer multi-query schemas.
- Native `web_fetch`, both when the plugin supplies it and when the host already has it.
- `anysearch_capabilities`, `anysearch_search`, and `anysearch_batch_search`.
- Credential forwarding and absence of the credential from the assembled prompt.
- Requests and responses through the AnySearch HTTP adapter.
- Both tool-execution generations: the older single-call `ctx.tools.execute`
  and the newer batch calls through a selected root registry. Newer releases
  also attach the native web tools per Agent, so those tool bodies run against
  a stub Agent while the AnySearch provider behind the seam is still exercised.

When the host composes no native `web_fetch`, the plugin registers the host's
own helper. Releases whose helper is Agent-scoped read `ctx.agents`, so the
plugin starts that registration under a child context that injects the Agents
service; older helpers run directly. The plugin never requires the Agents
service itself, and its model-facing tools still load in compositions that do
not mount one.

HTTP responses use deterministic fixtures. This is a released-component
integration check, not a live AnySearch API, desktop application, or model-driven
Agent E2E test. The ordinary unit suite remains part of `pnpm run check` and uses
DSH `0.2.1-alpha.1` as its development baseline. The matrix continues to check
older releases. Native search registration adapts to the older and newer
parameter signatures, including query limits, summary caps, and timeouts.

## Run the checks

```sh
pnpm install --frozen-lockfile
pnpm run test:compat

# Select particular releases:
pnpm run test:compat 0.1.0-rc.6 0.2.0-rc.2 0.2.3-alpha.3

# Check the current registry catalog, excluding the two documented unavailable releases:
pnpm run test:compat --published

# Audit all historical releases, including the two expected installation failures:
pnpm run test:compat --all
```

The command prints its temporary evidence directory and preserves a JSON result
list, per-version logs, dependency manifests, lockfiles, and installed packages.
Any failed version produces a nonzero exit code. A failed install or unavailable
dependency is not recorded as a successful runtime check.

CI checks the complete tested matrix for pushes and pull requests. A weekly
scheduled run discovers newly published versions and checks installation, types,
and runtime behavior. Failures are investigated as compatibility issues; new DSH
version numbers alone do not require changing the wildcard peer ranges. Add
releases to the tested matrix after validation passes. Users can report runtime
breakage through the repository issues.

## Git and package installation

The repository includes the compiled JavaScript and declarations in `lib/`.
Installation runs no `prepare`, `prepack`, or install lifecycle scripts, so Git
installs do not require pnpm build permission or a local TypeScript compiler.
After editing source, run `pnpm run build` and include the resulting `lib/`
changes. `pnpm run check` independently compiles into a temporary directory and
fails on missing, extra, or stale build files; it does not silently repair them.
`test:compat` and `test:e2e` enforce the same check before running.

CI installs both a packed package and a complete temporary Git snapshot into
fresh DSH Web profiles on Windows, Linux, and macOS, without compatibility exemptions
or build allowlists. It checks package entries and both composed providers.
To repeat with an installed DSH CLI:

```sh
node scripts/check-dsh-install.mjs /path/to/node_modules/@deepseek-ai/dsh/lib/bin.js
```

This installation check does not contact the AnySearch API or run a model.
The Web profile composes native `web_search` per agent preset; its absence
from the global registry alone does not mean that search is unavailable.

## Desktop versions and issue #12

The plugin does not reject a host based on its CLI or desktop display version.
Its version declarations constrain the DSH component packages supplied by the
host. A missing or placeholder desktop version does not by itself establish
compatibility or incompatibility. For such a host, inspect the actual component
versions and run the tool checks against its bundle.

The plugin therefore has no version-check switch to downgrade to a warning.
If an installer or desktop loader blocks a package, capture its exact error and
component versions. Do not use a forced installation as evidence of compatibility.
