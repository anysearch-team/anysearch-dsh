import type * as ReactNamespace from 'react'

/**
 * Direct reference to the DSH host's `react` module via the module-loader
 * factory `require`. Avoiding synthetic ESM namespace cloning (`__toESM`)
 * preserves proxy/getter semantics and keeps the bundle smaller.
 */
export const React = require('react') as typeof ReactNamespace
