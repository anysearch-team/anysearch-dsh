# Changelog

## Unreleased

### Added

- Extended compatibility and installation verification to the DSH 0.4 line:
  `0.4.0-alpha.1`, `0.4.0-alpha.2`, `0.4.0-alpha.3`, and `0.4.0-rc.1` (host
  smoke + Desktop Client half). DSH 0.4 moved associated Cordis service keys
  from `.` to `:`, removed `agentCarrier` and `ctx.agentLoop.create()`, and
  moved session content search to `ctx.sessionSearch`; this plugin uses none of
  those surfaces directly, and the host keeps the `.` compatibility shim for the
  Client half. `0.4.0-rc.1` was verified against the DSH Desktop runtime.

## 0.2.0 — 2026-12-15

### Added

- Declared `host: 'independent'` on `anysearch_capabilities`, `anysearch_search`,
  and `anysearch_batch_search` so the advanced tools run cleanly across DSH
  0.3.0+ remote execution hosts.
- Added `title` and localized `description` (`en`/`zh`) to `AnySearchProvider`
  and `AnySearchFetchProvider` for DSH 0.3.0's Web Search & Fetch provider
  picker.
- Extended compatibility and installation verification to DSH `0.3.0-rc.1` and
  `0.3.0-rc.2`.
- Added an in-card update banner in Settings and Plugin config surfaces that
  detects newer stable `@anysearch/anysearch-dsh` releases via Host
  `remote.pluginManager.listVersions` (with npm registry fallback on older
  hosts), triggers user-confirmed upgrades via `updateBundle`, or copies the
  CLI upgrade command when manual update is needed.

### Fixed

- Guarded startup `ctx.tools.get('web_fetch')` probes against
  `TOOL_REGISTRY_UNAVAILABLE` when no root tool registry is selected yet.
- Wrapped optional `AnySearchStatusService` (`typert-protocol`) initialization
  in `try/catch` so host protocol mismatches degrade gracefully without
  blocking core search/fetch registration.

## 0.1.9 — 2026-12-09

### Changed

- Both plugin surfaces now speak the host's card language. The API-key row page
  and the native-provider card share one hairline card
  (`--dsw-alias-border-l2`, `--dsw-radius-lg`, 14px padding, 10px gap) around a
  sunken body (`--dsw-alias-interactive-bg-hover`, `--dsw-radius-md`, 12px
  padding): a 13px/600 title with a 12px/1.5 tertiary hint, the editable field
  inside the card, and Save after it with Clear as a quiet 12px text action.
- The provider card keeps its title row and moves the state into one lead line,
  a native description-list facts grid (max-content label column, baseline
  alignment, 14px column gap) and one note — the same structure the host's
  status cards use.
- Every colour, radius and border is a host token. No hex fallback, and the
  page's class names carry this package's prefix so they cannot claim another
  plugin's namespace.
