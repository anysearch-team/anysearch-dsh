import { readFileSync } from 'node:fs'
import { createContext, runInContext } from 'node:vm'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it, vi } from 'vitest'

// Evaluates the shipped browser artifact (`lib/row-page.js`) as a classic script
// inside a VM sandbox, exactly as DSH's `__ModuleLoader__` evaluates it in the
// browser. Covers both the bundle format and every slot / component behavior.

const root = fileURLToPath(new URL('..', import.meta.url))
const artifact = path.join(root, 'lib', 'row-page.js')
const shipped = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as {
  exports: Record<string, string>
  dsh: { client?: { platform?: string; inject?: string[] } }
}

const FRAGMENT = Symbol.for('react.fragment')

/** Evaluate the artifact as a classic script and capture its loader entry. */
function loadArtifact(extra: Record<string, unknown> = {}): {
  id: string
  factory: (require: (specifier: string) => any) => any
} {
  const captured: { id?: string; factory?: (require: (specifier: string) => any) => any } = {}
  const loader = {
    load(entry: { id: string; factory: (require: (specifier: string) => any) => any }) {
      captured.id = entry.id
      captured.factory = entry.factory
    },
  }
  const sandbox: Record<string, unknown> = { __ModuleLoader__: loader, setInterval, clearInterval, URL, ...extra }
  sandbox.globalThis = sandbox
  createContext(sandbox)
  runInContext(readFileSync(artifact, 'utf8'), sandbox)
  if (captured.factory === undefined || captured.id === undefined) {
    throw new Error('lib/row-page.js never registered a factory with __ModuleLoader__')
  }
  return { id: captured.id, factory: captured.factory }
}

let activeReact: Record<string, unknown> = {}
const reactShim = new Proxy(
  {},
  {
    get: (_target, key: string) => {
      if (key === 'Fragment') return FRAGMENT
      return (...args: unknown[]) => {
        const hook = activeReact[key] as ((...a: unknown[]) => unknown) | undefined
        if (hook === undefined) throw new Error(`the page called React.${key}, which the shim does not provide`)
        return hook(...args)
      }
    },
  },
) as Record<string, unknown>

interface EffectSlot {
  deps: unknown[] | undefined
  cleanup: (() => void) | undefined
}

function depsChanged(prev: unknown[] | undefined, next: unknown[] | undefined): boolean {
  if (prev === undefined || next === undefined) return true
  if (prev.length !== next.length) return true
  for (let i = 0; i < prev.length; i += 1) {
    if (!Object.is(prev[i], next[i])) return true
  }
  return false
}

interface HookStore {
  byPath: Map<string, unknown[]>
}

function createHookStore(): HookStore {
  return { byPath: new Map() }
}

/** Collect every cleanup registered in a mount's hook store (for StrictMode / unmount simulation). */
function runAllCleanups(store: HookStore): void {
  for (const hooks of store.byPath.values()) {
    for (const slot of hooks) {
      if (slot !== null && typeof slot === 'object' && 'cleanup' in slot) {
        const eff = slot as EffectSlot
        eff.cleanup?.()
        eff.cleanup = undefined
        eff.deps = undefined
      }
    }
  }
}

/**
 * Render a component tree to a settled state with per-component Fiber-isolated
 * hook state, dependency-tracked effects, functional setState, useId, and useSyncExternalStore.
 */
async function renderUntilSettled<T>(
  component: (props: T) => unknown,
  props: T,
  passes = 10,
  store: HookStore = createHookStore(),
): Promise<unknown> {
  let tree: unknown
  for (let pass = 0; pass < passes; pass += 1) {
    buttonSink.current = []
    let changed = false
    const pendingEffects: Array<{ slot: EffectSlot; effect: () => unknown; deps: unknown[] | undefined }> = []
    const stack: Array<{ path: string; hooks: unknown[]; cursor: number; childCounts: Map<string, number> }> = []

    const currentFrame = () => {
      const top = stack[stack.length - 1]
      if (top === undefined) throw new Error('hook called outside render')
      return top
    }

    const invokeComponent = (fn: (p: Record<string, unknown>) => unknown, p: Record<string, unknown>, explicitKey?: unknown): unknown => {
      const parent = stack[stack.length - 1]
      const name = fn.name || 'anon'
      const tag = explicitKey === undefined ? name : `${name}[${String(explicitKey)}]`
      let pathKey: string
      if (parent === undefined) {
        pathKey = `root/${tag}`
      } else {
        const count = parent.childCounts.get(tag) ?? 0
        parent.childCounts.set(tag, count + 1)
        pathKey = `${parent.path}/${tag}#${count}`
      }
      let hooks = store.byPath.get(pathKey)
      if (hooks === undefined) {
        hooks = []
        store.byPath.set(pathKey, hooks)
      }
      stack.push({ path: pathKey, hooks, cursor: 0, childCounts: new Map() })
      try {
        return fn(p)
      } finally {
        stack.pop()
      }
    }

    activeReact = {
      Fragment: FRAGMENT,
      createElement: (type: unknown, componentProps: Record<string, unknown> | null, ...children: unknown[]) => {
        if (type === FRAGMENT) return children
        if (typeof type === 'function') {
          return invokeComponent(
            type as (p: Record<string, unknown>) => unknown,
            { ...(componentProps ?? {}), children },
            componentProps?.key,
          )
        }
        return { type, props: componentProps ?? {}, children }
      },
      useId: () => {
        const frame = currentFrame()
        const index = frame.cursor++
        if (!(index in frame.hooks)) frame.hooks[index] = `:anysearch-${frame.path}-${index}:`
        return frame.hooks[index]
      },
      useState: (initial: unknown) => {
        const frame = currentFrame()
        const index = frame.cursor++
        if (!(index in frame.hooks)) {
          frame.hooks[index] = typeof initial === 'function' ? (initial as () => unknown)() : initial
        }
        const hooksRef = frame.hooks
        return [
          hooksRef[index],
          (next: unknown) => {
            const resolved = typeof next === 'function'
              ? (next as (prev: unknown) => unknown)(hooksRef[index])
              : next
            if (!Object.is(hooksRef[index], resolved)) {
              hooksRef[index] = resolved
              changed = true
            }
          },
        ]
      },
      useRef: (initial: unknown) => {
        const frame = currentFrame()
        const index = frame.cursor++
        if (!(index in frame.hooks)) frame.hooks[index] = { current: initial }
        return frame.hooks[index]
      },
      useCallback: (callback: unknown, deps?: unknown[]) => {
        const frame = currentFrame()
        const index = frame.cursor++
        const existing = frame.hooks[index] as { value: unknown; deps: unknown[] | undefined } | undefined
        if (existing === undefined || depsChanged(existing.deps, deps)) {
          frame.hooks[index] = { value: callback, deps }
        }
        return (frame.hooks[index] as { value: unknown }).value
      },
      useMemo: (factory: () => unknown, deps?: unknown[]) => {
        const frame = currentFrame()
        const index = frame.cursor++
        const existing = frame.hooks[index] as { value: unknown; deps: unknown[] | undefined } | undefined
        if (existing === undefined || depsChanged(existing.deps, deps)) {
          frame.hooks[index] = { value: factory(), deps }
        }
        return (frame.hooks[index] as { value: unknown }).value
      },
      useEffect: (effect: () => unknown, deps?: unknown[]) => {
        const frame = currentFrame()
        const index = frame.cursor++
        let slot = frame.hooks[index] as EffectSlot | undefined
        if (slot === undefined) {
          slot = { deps: undefined, cleanup: undefined }
          frame.hooks[index] = slot
          pendingEffects.push({ slot, effect, deps })
        } else if (depsChanged(slot.deps, deps)) {
          pendingEffects.push({ slot, effect, deps })
        }
      },
      useSyncExternalStore: (subscribe: (listener: () => void) => () => void, read: () => unknown) => {
        const frame = currentFrame()
        const index = frame.cursor++
        if (!(index in frame.hooks)) frame.hooks[index] = null
        const off = subscribe(() => { changed = true })
        off?.()
        return read()
      },
    }
    tree = invokeComponent(component as (p: Record<string, unknown>) => unknown, props as Record<string, unknown>)
    for (const item of pendingEffects) {
      item.slot.cleanup?.()
      item.slot.deps = item.deps
      const returned = item.effect()
      item.slot.cleanup = typeof returned === 'function' ? (returned as () => void) : undefined
    }
    await new Promise((resolve) => setTimeout(resolve, 0))
    if (!changed) break
  }
  return tree
}

const buttonSink: { current: Array<{ onClick?: ((event?: unknown) => void) | undefined; disabled?: boolean | undefined; children?: unknown }> } = {
  current: [],
}

function createPrimitives(captured: {
  id?: string | undefined
  hint?: string | undefined
  text?: string | undefined
  disabled?: boolean | undefined
  state?: Record<string, unknown> | undefined
  onEdit?: ((text: string) => void) | undefined
  onSave?: (() => void) | undefined
  buttonOnClick?: ((event?: unknown) => void) | undefined
  buttonDisabled?: boolean | undefined
  buttonText?: unknown
  copiedText?: string | undefined
  stateDots?: Array<Record<string, unknown>>
  buttons?: Array<{ onClick?: ((event?: unknown) => void) | undefined; disabled?: boolean | undefined; children?: unknown }>
}) {
  const SettingsSecretField = (props: {
    id?: string
    hint?: string
    text?: string
    disabled?: boolean
    onEdit?: (text: string) => void
  }) => {
    captured.id = props.id
    captured.hint = props.hint
    captured.text = props.text
    captured.disabled = props.disabled
    captured.onEdit = props.onEdit
    return null
  }
  const SettingsForm = (props: {
    children?: unknown
    state?: Record<string, unknown>
    onSave?: () => void
  }) => {
    captured.state = props.state
    captured.onSave = props.onSave
    return props.children ?? null
  }
  const Button = (props: { onClick?: (event?: unknown) => void; disabled?: boolean; children?: unknown }) => {
    buttonSink.current.push(props)
    captured.buttons = buttonSink.current
    captured.buttonOnClick = props.onClick
    captured.buttonDisabled = props.disabled
    captured.buttonText = props.children
    return null
  }
  const writeClipboard = async (text: string) => {
    captured.copiedText = text
    return true
  }
  const StateDot = (props: Record<string, unknown>) => {
    captured.stateDots = captured.stateDots ?? []
    captured.stateDots.push(props)
    return { type: 'StateDot', props }
  }
  // Matches real DSH `@deepseek-ai/dsh-client-ui-primitives` contract: requires `(timestamp, now)` and returns `{ unit, n }`.
  const relativeTime = (timestamp: number, now?: number) => {
    const elapsed = Math.max(0, (now as number) - timestamp)
    if (elapsed < 60_000) return { unit: 'now', n: 0 }
    if (elapsed < 3_600_000) return { unit: 'minutes', n: Math.floor(elapsed / 60_000) }
    if (elapsed < 86_400_000) return { unit: 'hours', n: Math.floor(elapsed / 3_600_000) }
    return { unit: 'days', n: Math.floor(elapsed / 86_400_000) }
  }
  return { SettingsForm, SettingsSecretField, Button, StateDot, writeClipboard, relativeTime }
}

const WEB_SCHEMA = {
  uid: 4,
  refs: {
    '1': { type: 'string', meta: { volatile: true } },
    '3': { type: 'string', meta: { volatile: true } },
    '4': { type: 'object', meta: { default: {} }, dict: { searchProvider: 1, fetchProvider: 3 } },
  },
}

interface ConfigFormsStub {
  ensures: number
  describe(): {
    getSnapshot(): {
      status?: string
      view?: { namespaces?: Array<{ ns: string; value?: unknown; schema?: unknown }> }
    }
    subscribe(listener: () => void): () => void
    ensure(): void
  }
  get(entryId: string): {
    getSnapshot(): Record<string, unknown>
    subscribe(listener: () => void): () => void
    mutate(ops: unknown[], expectedRevision?: number): Promise<boolean>
  }
}

function createConfigForms(options: {
  namespaces?: Array<{ ns: string; value?: unknown; schema?: unknown }>
  viewLoaded?: boolean
  status?: string
  snapshot?: Record<string, unknown>
  snapshotsByEntry?: Record<string, Record<string, unknown>>
  mutate?: (ops: unknown[], entryId?: string) => Promise<boolean>
}): ConfigFormsStub {
  const namespaces = options.namespaces ?? []
  const viewLoaded = options.viewLoaded ?? true
  const status = options.status ?? 'ready'
  const defaultSnapshot = options.snapshot ?? { status: 'ready', value: {}, writable: true }
  let ensures = 0
  return {
    get ensures() {
      return ensures
    },
    describe: () => ({
      getSnapshot: () => (viewLoaded ? { status, view: { namespaces } } : { status }),
      subscribe: () => () => undefined,
      ensure: () => {
        ensures += 1
      },
    }),
    get: (entryId: string) => ({
      getSnapshot: () => options.snapshotsByEntry?.[entryId] ?? defaultSnapshot,
      subscribe: () => () => undefined,
      mutate: (ops: unknown[]) => (options.mutate ? options.mutate(ops, entryId) : Promise.resolve(true)),
    }),
  }
}

function createContext_(
  dictionaries: Record<string, unknown>[],
  configForms?: ConfigFormsStub,
  extra: {
    remote?: Record<string, unknown>
    injectHandler?: (deps: string[], cb: (subCtx: Record<string, unknown>) => void) => void
  } = {},
) {
  const registered: {
    name: string
    key?: string | undefined
    id?: string | undefined
    inject?: (() => Record<string, unknown>) | undefined
    component: unknown
  }[] = []
  const effects: string[] = []
  return {
    registered,
    effects,
    ctx: {
      effect: (callback: () => void, label?: string) => {
        effects.push(label ?? '')
        callback()
      },
      ...(extra.injectHandler === undefined ? {} : { inject: extra.injectHandler }),
      locale: {
        bind: () => (key: string, params?: Record<string, unknown>) =>
          `${key}:${JSON.stringify(params ?? {})}`,
        register: (namespace: string, table: Record<string, unknown>) => {
          dictionaries.push({ namespace, ...table })
          return () => undefined
        },
      },
      slots: {
        inject: (_name: string, callback: () => unknown) => {
          callback()
          return () => undefined
        },
        register: (
          options: { name: string; key?: string; id?: string; order?: number; locale?: string; inject?: () => Record<string, unknown> },
          component: unknown,
        ) => {
          registered.push({ name: options.name, key: options.key, id: options.id, inject: options.inject, component })
          return component
        },
      },
      ...(extra.remote === undefined ? {} : { remote: extra.remote }),
      ...(configForms === undefined ? {} : { configForms }),
    },
  }
}

/** Find all elements matching a predicate in the virtual tree produced by `renderUntilSettled`. */
function findNodes(node: unknown, predicate: (item: { type: unknown; props: Record<string, unknown>; children: unknown[] }) => boolean): Array<{ type: unknown; props: Record<string, unknown>; children: unknown[] }> {
  const found: Array<{ type: unknown; props: Record<string, unknown>; children: unknown[] }> = []
  const visit = (cur: unknown): void => {
    if (cur === null || cur === undefined || typeof cur !== 'object') return
    if (Array.isArray(cur)) {
      for (const child of cur) visit(child)
      return
    }
    const elem = cur as { type?: unknown; props?: Record<string, unknown>; children?: unknown[] }
    if ('type' in elem && elem.props !== undefined) {
      const normalized = { type: elem.type, props: elem.props, children: elem.children ?? [] }
      if (predicate(normalized)) found.push(normalized)
      for (const child of normalized.children) visit(child)
    }
  }
  visit(node)
  return found
}

async function renderWebSource(options: {
  namespaces?: Array<{ ns: string; value?: unknown; schema?: unknown }>
  viewLoaded?: boolean
  status?: string
  snapshot?: Record<string, unknown>
  mutate?: (ops: unknown[]) => Promise<boolean>
  subject?: string
}): Promise<{
  tree: unknown
  section: (props: Record<string, unknown>) => unknown
  captured: Parameters<typeof createPrimitives>[0]
  hooks: HookStore
  forms: ConfigFormsStub
}> {
  const { factory } = loadArtifact()
  const captured: Parameters<typeof createPrimitives>[0] = {}
  const primitives = createPrimitives(captured)
  const module = factory((specifier: string) => {
    if (specifier === 'react') return reactShim
    if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
    throw new Error(`unexpected specifier: ${specifier}`)
  })
  const forms = createConfigForms(options)
  const harness = createContext_([], forms)
  module.apply(harness.ctx)
  const section = harness.registered.find((row) => row.name === 'plugins.detail.section')?.component as
    | ((props: Record<string, unknown>) => unknown)
    | undefined
  if (section === undefined) throw new Error('the provider card was not registered')
  const props = { subject: { pkg: options.subject ?? '@anysearch/anysearch-dsh' } }
  const hooks = createHookStore()
  const tree = await renderUntilSettled(section, props, 8, hooks)
  return { tree, section, captured, hooks, forms }
}

describe('the shipped Client artifact', () => {
  it('is a classic script that declares the package id and the row it claims', () => {
    const { id } = loadArtifact()
    expect(id).toBe('@anysearch/anysearch-dsh')

    const source = readFileSync(artifact, 'utf8')
    expect(source).not.toMatch(/^\s*(?:import|export)\s/m)
    expect(source).toContain('@anysearch/anysearch-dsh')
    expect(source).toContain('web-search-anysearch')
  })

  it('is wired in package.json: the export resolves to the artifact and the inject list includes ui-settings', () => {
    expect(shipped.exports['./client']).toBe('./lib/row-page.js')
    expect(shipped.dsh.client?.platform).toBe('web')
    expect(shipped.dsh.client?.inject).toContain('@deepseek-ai/dsh-api-remotes')
    expect(shipped.dsh.client?.inject).toContain('@deepseek-ai/dsh-client-locale')
    expect(shipped.dsh.client?.inject).toContain('@deepseek-ai/dsh-client-ui-settings')
    expect(shipped.dsh.client?.inject).toContain('@deepseek-ai/dsh-client-ui-plugin-manager')
  })

  it('installs native-aligned 760px rules once, using host tokens only', () => {
    const style = { id: '', textContent: '', setAttribute: () => undefined, remove: () => undefined }
    const appended: unknown[] = []
    const documentStub = {
      head: { appendChild: (node: unknown) => { appended.push(node) } },
      createElement: () => style,
      getElementById: () => null,
    }
    const { factory } = loadArtifact({ document: documentStub })
    const primitives = createPrimitives({})
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })
    module.apply(createContext_([]).ctx)

    expect(appended).toHaveLength(1)
    expect(style.id).toBe('anysearch-client-styles')
    const css = style.textContent
    expect(css).toContain('.anysearch-card')
    expect(css).toContain('max-width: 760px')
    expect(css).toContain('var(--dsw-alias-link')
    expect(css).toContain('var(--dsw-alias-interactive-bg-hover)')
    expect(css).toContain('var(--dsw-radius-md)')
    expect(css).not.toMatch(/#[0-9a-f]{3,8}/i)
    expect(css).not.toContain('ops-')
  })

  it('keeps configForms optional in inject and registers all core DSH slots + matching dictionaries', () => {
    const { factory } = loadArtifact()
    const dictionaries: Record<string, unknown>[] = []
    const optionalInjects: string[][] = []
    const harness = createContext_(dictionaries, undefined, {
      injectHandler: (deps) => { optionalInjects.push(deps) },
    })
    const primitives = createPrimitives({})
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })

    // `configForms` must NOT be in mandatory `inject` so older DSH releases still activate.
    expect(module.inject).toEqual(['slots', 'locale', 'remote', 'remote.credentials'])
    module.apply(harness.ctx)

    expect(optionalInjects).toContainEqual(['configForms'])
    expect(harness.registered.map(r => r.name).sort()).toEqual([
      'plugins.bundle.config',
      'plugins.detail.badge',
      'plugins.row.config',
      'settings.section',
    ])
    expect(harness.registered.find(e => e.name === 'plugins.row.config')?.key)
      .toBe('@anysearch/anysearch-dsh#web-search-anysearch')
    expect(harness.registered.find(e => e.name === 'plugins.bundle.config')?.key)
      .toBe('@anysearch/anysearch-dsh')
    expect(harness.registered.find(e => e.name === 'plugins.detail.badge')?.id)
      .toBe('@anysearch/anysearch-dsh.status-badge')
    expect(harness.registered.find(e => e.name === 'settings.section')?.id)
      .toBe('anysearch')

    const dictionary = dictionaries[0] as { zh?: Record<string, string>; en?: Record<string, string> }
    expect(Object.keys(dictionary.zh ?? {}).sort()).toEqual(Object.keys(dictionary.en ?? {}).sort())
    for (const [key, text] of Object.entries(dictionary.en ?? {})) {
      expect(text, `en/${key}`).not.toMatch(/[\u4e00-\u9fff]/)
    }
    expect(dictionary.zh?.apiKeyHint).toContain('{ref}')
    expect(dictionary.en?.apiKeyHint).toContain('{ref}')
  })

  it('never reads un-injected Cordis properties (configForms, remote.anysearchStatus) directly during apply()', () => {
    const { factory } = loadArtifact()
    const primitives = createPrimitives({})
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })
    const allowedTop = new Set(['effect', 'get', 'inject', 'locale', 'slots', 'remote'])
    const harness = createContext_([], undefined, {
      injectHandler: () => undefined,
      remote: new Proxy(
        {
          credentials: {
            describe: async () => ({ ok: true, value: {} }),
            set: async () => ({ ok: true }),
            unset: async () => ({ ok: true }),
          },
          $mount: async () => () => undefined,
          $on(this: unknown) {
            if (this === undefined) throw new TypeError('cannot call remote.$on detached from remote')
            return () => undefined
          },
        },
        {
          get(target, prop: string) {
            if (!(prop in target)) throw new Error(`cannot get property "remote.${prop}" without inject`)
            return target[prop as keyof typeof target]
          },
        },
      ),
    })
    const strictCtx = new Proxy(
      { ...harness.ctx, get: () => undefined },
      {
        get(target, prop: string) {
          if (!allowedTop.has(prop)) throw new Error(`cannot get property "${prop}" without inject`)
          return target[prop as keyof typeof target]
        },
      },
    )
    expect(() => module.apply(strictCtx)).not.toThrow()
  })

  it('writes the reference the row configuration names and generates unique DOM ids via useId', async () => {
    const { factory } = loadArtifact()
    const captured: Parameters<typeof createPrimitives>[0] = {}
    const primitives = createPrimitives(captured)
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })
    const dictionaries: Record<string, unknown>[] = []
    const harness = createContext_(dictionaries)
    module.apply(harness.ctx)
    const component = harness.registered.find(r => r.name === 'plugins.row.config')?.component as (props: Record<string, unknown>) => unknown

    const zh = (dictionaries[0] as { zh: Record<string, string> }).zh
    const t = (key: string, params?: Record<string, unknown>) =>
      (zh[key] ?? key).replace(/\{(\w+)\}/g, (whole, name: string) =>
        params?.[name] === undefined ? whole : String(params[name]),
      )
    const actions = {
      t,
      describe: async () => ({ configured: false, writable: true }),
      setKey: async () => {},
      clearKey: async () => {},
    }

    await renderUntilSettled(component, { view: 'page', form: { state: { value: { apiKeyEnv: 'CUSTOM_REF' } } }, ...actions })
    expect(captured.hint).toContain('CUSTOM_REF')
    expect(captured.hint).not.toContain('{ref}')
    expect(captured.id).toBeTruthy()
    expect(captured.id).not.toBe('anysearch-api-key')

    for (const value of ['', '   ', undefined]) {
      await renderUntilSettled(component, { view: 'page', form: { state: { value: { apiKeyEnv: value } } }, ...actions })
      expect(captured.hint).toContain('ANYSEARCH_API_KEY')
    }
  })

  it('reads a live reference through get(), the way the loader hands it over', async () => {
    const { factory } = loadArtifact()
    const captured: Parameters<typeof createPrimitives>[0] = {}
    const primitives = createPrimitives(captured)
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })
    const dictionaries: Record<string, unknown>[] = []
    const harness = createContext_(dictionaries)
    module.apply(harness.ctx)
    const component = harness.registered.find(r => r.name === 'plugins.row.config')?.component as (props: Record<string, unknown>) => unknown
    const zh = (dictionaries[0] as { zh: Record<string, string> }).zh
    const t = (key: string, params?: Record<string, unknown>) =>
      (zh[key] ?? key).replace(/\{(\w+)\}/g, (whole, name: string) =>
        params?.[name] === undefined ? whole : String(params[name]),
      )
    const actions = {
      t,
      describe: async () => ({ configured: false, writable: true }),
      setKey: async () => {},
      clearKey: async () => {},
    }

    let current = 'LIVE_REF'
    const live = { get: () => current }
    await renderUntilSettled(component, { view: 'page', form: { state: { value: { apiKeyEnv: live } } }, ...actions })
    expect(captured.hint).toContain('LIVE_REF')

    current = 'LIVE_REF_REPOINTED'
    await renderUntilSettled(component, { view: 'page', form: { state: { value: { apiKeyEnv: live } } }, ...actions })
    expect(captured.hint).toContain('LIVE_REF_REPOINTED')
  })

  it('issues no credential read for a summary render', async () => {
    const { factory } = loadArtifact()
    const primitives = createPrimitives({})
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })
    const harness = createContext_([])
    module.apply(harness.ctx)
    const component = harness.registered.find(r => r.name === 'plugins.row.config')?.component as (props: Record<string, unknown>) => unknown
    const described: string[] = []

    await renderUntilSettled(component, {
      view: 'summary',
      form: { state: { value: { apiKeyEnv: 'CUSTOM_REF' } } },
      t: (key: string) => key,
      describe: async (ref: string) => {
        described.push(ref)
        return { configured: false, writable: true }
      },
      setKey: async () => {},
      clearKey: async () => {},
    })

    expect(described).toEqual([])
  })

  it('keeps the field editable when the state read fails, and reports the failure', async () => {
    const { factory } = loadArtifact()
    const captured: Parameters<typeof createPrimitives>[0] = {}
    const primitives = createPrimitives(captured)
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })
    const harness = createContext_([])
    module.apply(harness.ctx)
    const component = harness.registered.find(r => r.name === 'plugins.row.config')?.component as (props: Record<string, unknown>) => unknown

    await renderUntilSettled(component, {
      view: 'page',
      form: { state: { value: { apiKeyEnv: 'CUSTOM_REF' } } },
      t: (key: string) => key,
      describe: async () => {
        throw new Error('credentials plane is down')
      },
      setKey: async () => {},
      clearKey: async () => {},
    })

    expect(captured.disabled).toBe(false)
  })

  it('rejects malformed pasted API keys (Bearer prefix, KEY=VALUE, quotes, placeholder, spaces) before saving', async () => {
    const { factory } = loadArtifact()
    const captured: Parameters<typeof createPrimitives>[0] = {}
    const primitives = createPrimitives(captured)
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })
    const harness = createContext_([])
    module.apply(harness.ctx)
    const component = harness.registered.find(r => r.name === 'plugins.row.config')?.component as (props: Record<string, unknown>) => unknown
    const setKey = vi.fn(async () => {})
    const props = {
      view: 'page' as const,
      form: { state: { value: { apiKeyEnv: 'CUSTOM_REF' } } },
      t: (key: string) => key,
      describe: async () => ({ configured: false, writable: true }),
      setKey,
      clearKey: async () => {},
    }

    const cases: Array<[string, string]> = [
      ['   ', 'keyBlank'],
      ['Bearer as_sk_valid123', 'keyBearerPrefix'],
      ['ANYSEARCH_API_KEY=as_sk_valid123', 'keyEnvLine'],
      ['"as_sk_valid123"', 'keyQuoted'],
      ['as_sk_your_key', 'keyPlaceholder'],
      ['CUSTOM_REF', 'keyPlaceholder'],
      ['as_sk_with space', 'keyIllegalCharacters'],
    ]

    for (const [badInput, expectedKey] of cases) {
      const hooks = createHookStore()
      await renderUntilSettled(component, props, 8, hooks)
      captured.onEdit?.(badInput)
      const tree = await renderUntilSettled(component, props, 8, hooks)
      expect(JSON.stringify(tree), badInput).toContain(expectedKey)
      expect(captured.buttons?.[0]?.disabled, badInput).toBe(true)
      captured.buttons?.[0]?.onClick?.()
    }
    expect(setKey).not.toHaveBeenCalled()
  })

  it('refreshes credential and status automatically on credentials/reference-updated broadcast', async () => {
    const { factory } = loadArtifact()
    const captured: Parameters<typeof createPrimitives>[0] = {}
    const primitives = createPrimitives(captured)
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })

    let onCredUpdate: ((ref: unknown) => void) | undefined
    let configured = false
    const statusCalls: number[] = []
    const harness = createContext_([], undefined, {
      remote: {
        credentials: {
          describe: async () => ({ ok: true, value: { ANYSEARCH_API_KEY: { configured, writable: true, source: configured ? 'file' : undefined } } }),
          set: async () => ({ ok: true }),
          unset: async () => ({ ok: true }),
        },
        anysearchStatus: {
          status: async () => {
            statusCalls.push(1)
            return { ok: true, value: { available: true, checkedAt: Date.now() } }
          },
        },
        $on: (event: string, listener: (ref: unknown) => void) => {
          if (event === 'credentials/reference-updated') onCredUpdate = listener
          return () => undefined
        },
      },
    })
    module.apply(harness.ctx)
    const entry = harness.registered.find(r => r.name === 'plugins.row.config')!
    const component = entry.component as (props: Record<string, unknown>) => unknown
    const injected = entry.inject?.() ?? {}
    const hooks = createHookStore()

    const before = await renderUntilSettled(component, { view: 'page', ...injected }, 10, hooks)
    expect(JSON.stringify(before)).not.toContain('clear:')
    const statusBefore = statusCalls.length

    configured = true
    onCredUpdate?.('ANYSEARCH_API_KEY')
    await new Promise(resolve => setTimeout(resolve, 10))
    const after = await renderUntilSettled(component, { view: 'page', ...injected }, 10, hooks)
    expect(JSON.stringify(after)).toContain('clear:')
    expect(statusCalls.length).toBeGreaterThan(statusBefore)
  })

  it('recovers cleanly under React StrictMode double-mount instead of hanging on statusLoading', async () => {
    const { factory } = loadArtifact()
    const primitives = createPrimitives({})
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })
    const harness = createContext_([])
    module.apply(harness.ctx)
    const component = harness.registered.find(r => r.name === 'plugins.row.config')?.component as (props: Record<string, unknown>) => unknown

    let loadCount = 0
    const props = {
      view: 'page' as const,
      form: { state: { value: { apiKeyEnv: 'ANYSEARCH_API_KEY' } } },
      t: (key: string) => key,
      describe: async () => ({ configured: true, writable: true }),
      setKey: async () => {},
      clearKey: async () => {},
      loadStatus: async () => {
        loadCount += 1
        return { available: true, checkedAt: 100 }
      },
    }

    const hooks = createHookStore()
    // Mount 1
    await renderUntilSettled(component, props, 2, hooks)
    // StrictMode unmount 1
    runAllCleanups(hooks)
    // StrictMode mount 2 (same hook state, fresh effects)
    const settled = await renderUntilSettled(component, props, 10, hooks)
    const text = JSON.stringify(settled)

    expect(loadCount).toBeGreaterThanOrEqual(2)
    expect(text).toContain('statusAvailable')
    expect(text).not.toContain('"statusLoading"')
  })

  it('displays local cooldown countdown and supports Test Connection button', async () => {
    const { factory } = loadArtifact()
    const captured: Parameters<typeof createPrimitives>[0] = {}
    const primitives = createPrimitives(captured)
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })
    const harness = createContext_([])
    module.apply(harness.ctx)
    const component = harness.registered.find(r => r.name === 'plugins.row.config')?.component as (props: Record<string, unknown>) => unknown

    let verified = false
    const verifyConnection = vi.fn(async () => {
      verified = true
      return {
        ok: true,
        authentication: 'credential' as const,
        latencyMs: 123,
        baseURL: 'https://api.anysearch.com',
        domainCount: 9,
        checkedAt: Date.now(),
      }
    })
    const props = {
      view: 'page' as const,
      form: { state: { value: { apiKeyEnv: 'CUSTOM_REF' } } },
      t: (key: string, params?: Record<string, unknown>) => `${key}:${JSON.stringify(params ?? {})}`,
      describe: async () => ({ configured: true, writable: true }),
      setKey: async () => {},
      clearKey: async () => {},
      loadStatus: async () => (verified
        ? { available: true, checkedAt: Date.now() }
        : {
            available: false,
            unavailableReason: 'HTTP 401',
            unavailableUntil: Date.now() + 18_000,
            lastFailure: {
              operation: 'search',
              httpStatus: 401,
              authentication: 'credential',
              requestId: 'req_status',
            },
            checkedAt: Date.now(),
          }),
      verifyConnection,
    }

    const hooks = createHookStore()
    const coolingTree = await renderUntilSettled(component, props, 10, hooks)
    const coolingText = JSON.stringify(coolingTree)
    expect(coolingText).toContain('statusCoolingCountdown')
    expect(coolingText).toContain('request_id req_status')

    // Click the Test Connection button
    const verifyBtn = captured.buttons?.find(b => String(b.children).includes('verifyAction'))
    expect(verifyBtn).toBeDefined()
    verifyBtn?.onClick?.()
    await new Promise(resolve => setTimeout(resolve, 10))
    const verifiedTree = await renderUntilSettled(component, props, 10, hooks)
    const verifiedText = JSON.stringify(verifiedTree)

    expect(verifyConnection).toHaveBeenCalledOnce()
    expect(verifiedText).toContain('verifyOkCredential')
    expect(verifiedText).toContain('123')
    expect(verifiedText).toContain('statusAvailable')
    runAllCleanups(hooks)
  })

  it('labels quota exhaustion with an explicit sign-up CTA instead of claiming healthy', async () => {
    const { factory } = loadArtifact()
    const primitives = createPrimitives({})
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })
    const harness = createContext_([])
    module.apply(harness.ctx)
    const component = harness.registered.find(r => r.name === 'plugins.row.config')?.component as (props: Record<string, unknown>) => unknown
    const props = {
      view: 'page' as const,
      form: { state: { value: { apiKeyEnv: 'CUSTOM_REF' } } },
      t: (key: string) => key,
      describe: async () => ({ configured: false, writable: true }),
      setKey: async () => {},
      clearKey: async () => {},
      loadStatus: async () => ({
        available: true,
        lastFailure: {
          operation: 'search',
          httpStatus: 402,
          authentication: 'anonymous',
          errorCode: 'daily_free_quota_exhausted',
        },
        checkedAt: 9,
      }),
    }

    const tree = await renderUntilSettled(component, props, 10)
    const text = JSON.stringify(tree)
    expect(text).toContain('statusQuotaAnonymous')
    expect(text).toContain('apiKeySignupCta')
    expect(text).not.toContain('statusAvailable')
  })

  it('saves into the reference the field was showing when Save was pressed', async () => {
    const { factory } = loadArtifact()
    const captured: Parameters<typeof createPrimitives>[0] = {}
    const primitives = createPrimitives(captured)
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })
    const harness = createContext_([])
    module.apply(harness.ctx)
    const component = harness.registered.find(r => r.name === 'plugins.row.config')?.component as (props: Record<string, unknown>) => unknown
    const written: Array<[string, string]> = []
    const props = {
      view: 'page' as const,
      form: { state: { value: { apiKeyEnv: 'OLD_REF' } } },
      t: (key: string) => key,
      describe: async () => ({ configured: false, writable: true }),
      setKey: async (ref: string, value: string) => {
        written.push([ref, value])
      },
      clearKey: async () => {},
    }

    const hooks = createHookStore()
    await renderUntilSettled(component, props, 8, hooks)
    captured.onEdit?.('as_sk_typed')
    await renderUntilSettled(component, props, 8, hooks)
    const saveUnderOldReference = captured.buttons?.[0]?.onClick
    const repointed = { ...props, form: { state: { value: { apiKeyEnv: 'NEW_REF' } } } }
    await renderUntilSettled(component, repointed, 8, hooks)
    saveUnderOldReference?.()
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(written).toEqual([['OLD_REF', 'as_sk_typed']])
  })

  it('Settings page follows live apiKeyEnv from configForms, edits Advanced Settings, and copies secret-free diagnostics', async () => {
    const { factory } = loadArtifact()
    const captured: Parameters<typeof createPrimitives>[0] = {}
    const primitives = createPrimitives(captured)
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })
    const mutations: Array<{ entry: string | undefined; ops: unknown[] }> = []
    const forms = createConfigForms({
      namespaces: [
        { ns: 'web', schema: WEB_SCHEMA },
        { ns: 'web-search-anysearch', value: { apiKeyEnv: 'TEAM_ANYSEARCH_KEY', baseURL: 'https://api.anysearch.com', maxRenderedContentChars: 12000 } },
      ],
      snapshotsByEntry: {
        web: { status: 'ready', value: { searchProvider: 'anysearch', fetchProvider: 'anysearch' }, base: { searchProvider: 'anysearch', fetchProvider: 'anysearch' }, writable: true },
        'web-search-anysearch': { status: 'ready', value: { apiKeyEnv: 'TEAM_ANYSEARCH_KEY', baseURL: 'https://api.anysearch.com', maxRenderedContentChars: 12000 }, user: {}, writable: true },
      },
      mutate: async (ops, entry) => {
        mutations.push({ entry, ops })
        return true
      },
    })
    const describedRefs: string[] = []
    const harness = createContext_([], forms, {
      remote: {
        credentials: {
          describe: async (refs: string[]) => {
            describedRefs.push(...refs)
            return { ok: true, value: { TEAM_ANYSEARCH_KEY: { configured: true, writable: true, source: 'file' } } }
          },
          set: async () => ({ ok: true }),
          unset: async () => ({ ok: true }),
        },
        anysearchStatus: {
          status: async () => ({ ok: true, value: { available: true, baseURL: 'https://api.anysearch.com', checkedAt: 1000 } }),
        },
      },
    })
    module.apply(harness.ctx)
    const settingsEntry = harness.registered.find(r => r.name === 'settings.section')!
    const component = settingsEntry.component as (props: Record<string, unknown>) => unknown
    const injected = settingsEntry.inject?.() ?? {}
    const hooks = createHookStore()

    const tree = await renderUntilSettled(component, { view: 'page', ...injected }, 12, hooks)
    const text = JSON.stringify(tree)

    // Settings automatically followed TEAM_ANYSEARCH_KEY instead of hardcoded ANYSEARCH_API_KEY.
    expect(describedRefs).toContain('TEAM_ANYSEARCH_KEY')
    expect(captured.hint).toContain('TEAM_ANYSEARCH_KEY')
    expect(text).toContain('advancedTitle')
    expect(text).toContain('diagnosticsTitle')

    // Click Copy Diagnostics and verify secret-free text lands in clipboard.
    const copyBtn = captured.buttons?.find(b => String(b.children).includes('diagnosticsCopy'))
    expect(copyBtn).toBeDefined()
    copyBtn?.onClick?.()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(captured.copiedText).toContain('credential_ref: TEAM_ANYSEARCH_KEY')
    expect(captured.copiedText).toContain('base_url: https://api.anysearch.com')

    // Edit baseURL input inside collapsible Advanced Settings and click Save Advanced.
    const inputs = findNodes(tree, n => n.type === 'input' && n.props.type === 'url')
    expect(inputs).toHaveLength(1)
    ;(inputs[0]?.props.onChange as ((e: { target: { value: string } }) => void))?.({ target: { value: 'https://cn.anysearch.test' } })
    await renderUntilSettled(component, { view: 'page', ...injected }, 10, hooks)
    const saveAdvBtn = captured.buttons?.find(b => String(b.children).includes('advancedSave'))
    expect(saveAdvBtn?.disabled).toBe(false)
    saveAdvBtn?.onClick?.()
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(mutations).toContainEqual({
      entry: 'web-search-anysearch',
      ops: [{ op: 'set', path: ['baseURL'], value: 'https://cn.anysearch.test' }],
    })
  })

  it('renders plugins.detail.badge on AnySearch detail page only, and exposes plugins.bundle.config', async () => {
    const { factory } = loadArtifact()
    const primitives = createPrimitives({})
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })
    const harness = createContext_([], undefined, {
      remote: {
        credentials: {
          describe: async () => ({ ok: true, value: { ANYSEARCH_API_KEY: { configured: true, writable: true, source: 'env' } } }),
          set: async () => ({ ok: true }),
          unset: async () => ({ ok: true }),
        },
      },
    })
    module.apply(harness.ctx)

    const badgeEntry = harness.registered.find(r => r.name === 'plugins.detail.badge')!
    const badgeComponent = badgeEntry.component as (props: Record<string, unknown>) => unknown
    const injected = badgeEntry.inject?.() ?? {}

    const ownBadge = await renderUntilSettled(badgeComponent, { subject: { pkg: '@anysearch/anysearch-dsh' }, ...injected }, 8)
    expect(JSON.stringify(ownBadge)).toContain('badgeEnv')

    const otherBadge = await renderUntilSettled(badgeComponent, { subject: { pkg: '@someone/other-plugin' }, ...injected }, 8)
    expect(otherBadge).toBeNull()

    const bundleEntry = harness.registered.find(r => r.name === 'plugins.bundle.config')!
    expect(bundleEntry.key).toBe('@anysearch/anysearch-dsh')
    const bundleTree = await renderUntilSettled(
      bundleEntry.component as (props: Record<string, unknown>) => unknown,
      { ...(bundleEntry.inject?.() ?? {}) },
      8,
    )
    expect(JSON.stringify(bundleTree)).toContain('credentialGroup')
  })

  it('reports live native provider selection, defaults official restore to deepseek-official + http, and offers Search API when served', async () => {
    const calls: unknown[][] = []
    const { tree, captured } = await renderWebSource({
      namespaces: [
        { ns: 'web', schema: WEB_SCHEMA },
        { ns: 'web-search-deepseek', value: {} },
        { ns: 'web-deepseek-api', value: {} },
      ],
      snapshot: {
        status: 'ready',
        value: { searchProvider: 'anysearch', fetchProvider: 'anysearch' },
        base: { searchProvider: 'anysearch', fetchProvider: 'anysearch' },
        writable: true,
      },
      mutate: async (ops) => {
        calls.push(ops)
        return true
      },
    })
    const text = JSON.stringify(tree)
    expect(text).toContain('webSourceLeadAnysearch')
    expect(text).toContain('webSourcePresetAnysearch')
    expect(text).toContain('webSourcePresetOfficial')
    expect(text).toContain('webSourcePresetSearchApi')

    // Quick restore button defaults to DeepSeek official default (`deepseek-official` + `http`),
    // NOT the opt-in paid Search API.
    expect(JSON.stringify(captured.buttonText)).toContain('webSourceRestore')
    captured.buttonOnClick?.()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(calls[0]).toEqual([
      { op: 'set', path: ['searchProvider'], value: 'deepseek-official' },
      { op: 'set', path: ['fetchProvider'], value: 'http' },
    ])

    // Explicit Search API preset radio writes `deepseek-search-api` + `deepseek-fetch-api`.
    const searchApiRadio = findNodes(tree, n => n.type === 'button' && n.props['data-preset'] === 'deepseek-search-api')[0]
    expect(searchApiRadio).toBeDefined()
    ;(searchApiRadio?.props.onClick as (() => void))?.()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(calls[1]).toEqual([
      { op: 'set', path: ['searchProvider'], value: 'deepseek-search-api' },
      { op: 'set', path: ['fetchProvider'], value: 'deepseek-fetch-api' },
    ])
  })

  it('switches to AnySearch, clearing the override when the bundle already names it', async () => {
    const calls: unknown[][] = []
    const { captured } = await renderWebSource({
      namespaces: [{ ns: 'web', schema: WEB_SCHEMA }],
      snapshot: {
        status: 'ready',
        value: { searchProvider: 'deepseek-official', fetchProvider: 'http' },
        base: { searchProvider: 'anysearch', fetchProvider: 'anysearch' },
        writable: true,
      },
      mutate: async (ops) => {
        calls.push(ops)
        return true
      },
    })
    captured.buttonOnClick?.()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(calls).toEqual([[
      { op: 'unset', path: ['searchProvider'] },
      { op: 'unset', path: ['fetchProvider'] },
    ]])
  })

  it('reports a refused write, read-only state, loading state, absent web form, and live value discovery', async () => {
    const refused = await renderWebSource({
      namespaces: [{ ns: 'web', schema: WEB_SCHEMA }],
      snapshot: { status: 'ready', value: { searchProvider: 'deepseek-official' }, writable: true },
      mutate: async () => false,
    })
    refused.captured.buttonOnClick?.()
    await new Promise((resolve) => setTimeout(resolve, 0))
    const refusedTree = await renderUntilSettled(refused.section, { subject: { pkg: '@anysearch/anysearch-dsh' } }, 8, refused.hooks)
    expect(JSON.stringify(refusedTree)).toContain('webSourceRefused')

    const readOnly = await renderWebSource({
      namespaces: [{ ns: 'web', schema: WEB_SCHEMA }],
      snapshot: { status: 'ready', value: {}, writable: false },
    })
    expect(JSON.stringify(readOnly.tree)).toContain('webSourceReadOnly')
    expect(readOnly.captured.buttonOnClick).toBeUndefined()

    const absent = await renderWebSource({ namespaces: [] })
    expect(JSON.stringify(absent.tree)).toContain('webSourceUnavailable')

    const elsewhere = await renderWebSource({
      namespaces: [{ ns: 'web', schema: WEB_SCHEMA }],
      subject: 'someone-else',
    })
    expect(elsewhere.tree).toBeNull()

    const loading = await renderWebSource({ viewLoaded: false, status: 'loading' })
    expect(JSON.stringify(loading.tree)).toContain('webSourceLoading')

    const ensured = await renderWebSource({
      namespaces: [{ ns: 'web', value: { searchProvider: 'deepseek-official', fetchProvider: 'http' } }],
      snapshot: { status: 'ready', value: { searchProvider: 'deepseek-official', fetchProvider: 'http' }, writable: true },
    })
    expect(ensured.forms.ensures).toBeGreaterThan(0)
    expect(JSON.stringify(ensured.tree)).toContain('deepseek-official')
  })

  it('matches real DSH StateDot (state prop) and relativeTime ({ unit, n }) contracts without [object Object], and keeps active preset enabled for focus', async () => {
    const { factory } = loadArtifact()
    const captured: Parameters<typeof createPrimitives>[0] = {}
    const primitives = createPrimitives(captured)
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })
    const harness = createContext_([])
    module.apply(harness.ctx)
    const component = harness.registered.find(r => r.name === 'plugins.row.config')?.component as (props: Record<string, unknown>) => unknown

    const now = Date.now()
    const props = {
      view: 'page' as const,
      form: { state: { value: { apiKeyEnv: 'ANYSEARCH_API_KEY' } } },
      t: (key: string, params?: Record<string, unknown>) => {
        if (key === 'statusCheckedAt') return `checked:${String(params?.time)}`
        if (key === 'timeNow') return 'just-now'
        if (key === 'timeMinutes') return `${String(params?.n)}m-ago`
        return key
      },
      describe: async () => ({ configured: true, writable: true, source: 'file' }),
      setKey: async () => {},
      clearKey: async () => {},
      loadStatus: async () => ({ available: true, checkedAt: now - 180_000 }),
    }

    const tree = await renderUntilSettled(component, props, 10)
    const text = JSON.stringify(tree)
    expect(text).toContain('checked:3m-ago')
    expect(text).not.toContain('[object Object]')
    expect(text).not.toContain('NaN')
    // DSH StateDot uses `state: "done" | "warning" | "error"`, not `tone`.
    const lastDot = captured.stateDots?.[captured.stateDots.length - 1]
    expect(lastDot?.state).toBe('done')
    expect(lastDot?.tone).toBeUndefined()

    // Active preset button must stay non-disabled (not dimmed) and ignore redundant clicks.
    const calls: unknown[][] = []
    const web = await renderWebSource({
      namespaces: [{ ns: 'web', schema: WEB_SCHEMA }, { ns: 'web-search-deepseek', value: {} }],
      snapshot: {
        status: 'ready',
        value: { searchProvider: 'anysearch', fetchProvider: 'anysearch' },
        base: { searchProvider: 'anysearch', fetchProvider: 'anysearch' },
        writable: true,
      },
      mutate: async (ops) => {
        calls.push(ops)
        return true
      },
    })
    const activePreset = findNodes(web.tree, n => n.type === 'button' && n.props['data-preset'] === 'anysearch')[0]
    expect(activePreset?.props['data-active']).toBe('true')
    expect(activePreset?.props.disabled).toBe(false)
    ;(activePreset?.props.onClick as (() => void))?.()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(calls).toHaveLength(0)
  })

  it('detects newer compatible stable version via pluginManager.listVersions and runs user-confirmed updateBundle', async () => {
    const { factory } = loadArtifact()
    const captured: Parameters<typeof createPrimitives>[0] = {}
    const primitives = createPrimitives(captured)
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })

    const updateCalls: Array<{ name: string; version: string; options: unknown }> = []
    const registry = { url: 'https://registry.npmjs.org/' }
    const harness = createContext_([], undefined, {
      remote: {
        credentials: {
          describe: async () => ({ ok: true, value: { ANYSEARCH_API_KEY: { configured: false, writable: true } } }),
          set: async () => ({ ok: true }),
          unset: async () => ({ ok: true }),
        },
        pluginManager: {
          listVersions: async () => ({
            ok: true,
            value: {
              status: 'listed',
              installed: '0.2.0',
              registry,
              versions: [
                { version: '0.3.0-rc.1', tags: ['next'], prerelease: true, bundle: true },
                { version: '0.2.5', tags: [], prerelease: false, deprecated: 'yanked', bundle: true },
                { version: '0.2.4', tags: [], prerelease: false, bundle: false },
                { version: '0.2.3', tags: [], prerelease: false, bundle: true, incompatible: { reason: 'peers' } },
                { version: '0.2.2', tags: [], prerelease: false, bundle: true },
                { version: '0.2.1', tags: ['latest'], prerelease: false, bundle: true },
              ],
            },
          }),
          updateBundle: async (name: string, version: string, options: unknown) => {
            updateCalls.push({ name, version, options })
            return {
              ok: true,
              value: {
                from: '0.2.0',
                to: version,
                step: 'install',
                result: { changed: true, application: 'restart-required', target: name },
              },
            }
          },
        },
      },
    })
    module.apply(harness.ctx)

    const bundleEntry = harness.registered.find(r => r.name === 'plugins.bundle.config')!
    const component = bundleEntry.component as (props: Record<string, unknown>) => unknown
    const props = { ...(bundleEntry.inject?.() ?? {}) }
    const hooks = createHookStore()

    const initialTree = await renderUntilSettled(component, props, 10, hooks)
    const initialText = JSON.stringify(initialTree)
    expect(initialText).toContain('updateAvailableTitle')
    expect(initialText).toContain('0.2.1')
    expect(initialText).not.toContain('0.3.0-rc.1')
    expect(initialText).not.toContain('0.2.5')

    const updateBtn = captured.buttons?.find(b => String(b.children).includes('updateAction'))
    expect(updateBtn).toBeDefined()
    updateBtn?.onClick?.()
    const confirmTree = await renderUntilSettled(component, props, 8, hooks)
    expect(JSON.stringify(confirmTree)).toContain('updateCancel')
    expect(captured.buttons?.some(b => String(b.children).includes('updateConfirm'))).toBe(true)
    expect(updateCalls).toHaveLength(0)

    const confirmBtn = captured.buttons?.find(b => String(b.children).includes('updateConfirm'))
    expect(confirmBtn).toBeDefined()
    confirmBtn?.onClick?.()
    await new Promise(resolve => setTimeout(resolve, 0))
    const updatedTree = await renderUntilSettled(component, props, 8, hooks)

    expect(updateCalls).toEqual([{ name: '@anysearch/anysearch-dsh', version: '0.2.1', options: { registry } }])
    expect(JSON.stringify(updatedTree)).toContain('updateSucceededRestart')
  })

  it('shows error and CLI fallback command when updateBundle fails, and suppresses banner on not-updatable', async () => {
    const { factory } = loadArtifact()
    const captured: Parameters<typeof createPrimitives>[0] = {}
    const primitives = createPrimitives(captured)
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })

    const harness = createContext_([], undefined, {
      remote: {
        credentials: {
          describe: async () => ({ ok: true, value: { ANYSEARCH_API_KEY: { configured: false, writable: true } } }),
          set: async () => ({ ok: true }),
          unset: async () => ({ ok: true }),
        },
        pluginManager: {
          listVersions: async () => ({
            ok: true,
            value: {
              status: 'listed',
              installed: '0.2.0',
              versions: [{ version: '0.2.2', tags: ['latest'], prerelease: false, bundle: true }],
            },
          }),
          updateBundle: async () => ({
            ok: true,
            value: {
              from: '0.2.0',
              to: '0.2.2',
              step: 'install',
              result: {
              changed: false,
              application: 'failed',
              target: '@anysearch/anysearch-dsh',
              error: { code: 'operation-error', diagnostic: 'registry offline' },
            },
            },
          }),
        },
      },
    })
    module.apply(harness.ctx)

    const bundleEntry = harness.registered.find(r => r.name === 'plugins.bundle.config')!
    const component = bundleEntry.component as (props: Record<string, unknown>) => unknown
    const props = { ...(bundleEntry.inject?.() ?? {}) }
    const hooks = createHookStore()

    await renderUntilSettled(component, props, 10, hooks)
    captured.buttons?.find(b => String(b.children).includes('updateAction'))?.onClick?.()
    await renderUntilSettled(component, props, 8, hooks)
    captured.buttons?.find(b => String(b.children).includes('updateConfirm'))?.onClick?.()
    await new Promise(resolve => setTimeout(resolve, 0))
    const failedTree = await renderUntilSettled(component, props, 8, hooks)
    const failedText = JSON.stringify(failedTree)

    expect(failedText).toContain('updateFailedPrefix')
    expect(failedText).toContain('operation-error: registry offline')
    expect(failedText).not.toContain('[object Object]')
    expect(failedText).toContain('dsh plugin --profile web add @anysearch/anysearch-dsh@latest')

    const copyBtn = findNodes(failedTree, n => n.type === 'button' && JSON.stringify(n.children).includes('updateCopyCommand'))[0]
    expect(copyBtn).toBeDefined()
    ;(copyBtn?.props.onClick as (() => void))?.()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(captured.copiedText).toBe('dsh plugin --profile web add @anysearch/anysearch-dsh@latest')

    // When listVersions says not-updatable (e.g. git/local checkout), stay silent and never fall back to fetch.
    const fetchSpy = vi.fn()
    const { factory: factory2 } = loadArtifact({ fetch: fetchSpy, setTimeout, clearTimeout })
    const module2 = factory2((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return createPrimitives({})
      throw new Error(`unexpected specifier: ${specifier}`)
    })
    const harness2 = createContext_([], undefined, {
      remote: {
        credentials: {
          describe: async () => ({ ok: true, value: { ANYSEARCH_API_KEY: { configured: false, writable: true } } }),
          set: async () => ({ ok: true }),
          unset: async () => ({ ok: true }),
        },
        pluginManager: {
          listVersions: async () => ({
            ok: true,
            value: { status: 'refused', problem: 'not-updatable', reason: 'git checkout' },
          }),
        },
      },
    })
    module2.apply(harness2.ctx)
    const entry2 = harness2.registered.find(r => r.name === 'plugins.bundle.config')!
    const tree2 = await renderUntilSettled(entry2.component as (p: Record<string, unknown>) => unknown, { ...(entry2.inject?.() ?? {}) }, 10)
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(JSON.stringify(tree2)).not.toContain('updateAvailableTitle')
  })

  it('falls back to npm registry check on older hosts, deduplicates in Settings, and honors Cordis 4 strict context', async () => {
    const fetchSpy = vi.fn(async () => ({
      ok: true,
      json: async () => ({ version: '0.9.0' }),
    }))
    const { factory } = loadArtifact({ fetch: fetchSpy, setTimeout, clearTimeout })
    const captured: Parameters<typeof createPrimitives>[0] = {}
    const primitives = createPrimitives(captured)
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })

    // Simulate a Cordis 4 context proxy that throws on un-injected ctx.remote.pluginManager
    const strictRemote = new Proxy(
      {
        credentials: {
          describe: async () => ({ ok: true, value: { ANYSEARCH_API_KEY: { configured: false, writable: true } } }),
          set: async () => ({ ok: true }),
          unset: async () => ({ ok: true }),
        },
      },
      {
        get(target, prop) {
          if (prop === 'pluginManager' || prop === 'anysearchStatus') {
            throw new Error(`cannot get property "${String(prop)}" without inject`)
          }
          return (target as Record<PropertyKey, unknown>)[prop]
        },
      },
    )
    const harness = createContext_([], undefined, {
      remote: strictRemote as unknown as Record<string, unknown>,
    })
    ;(harness.ctx as Record<string, unknown>).get = (key: string) => {
      if (key === 'remote.credentials') return (strictRemote as Record<string, unknown>).credentials
      return undefined
    }

    expect(() => module.apply(harness.ctx)).not.toThrow()

    const settingsEntry = harness.registered.find(r => r.name === 'settings.section')!
    const component = settingsEntry.component as (props: Record<string, unknown>) => unknown
    const tree = await renderUntilSettled(component, { ...(settingsEntry.inject?.() ?? {}) }, 12)
    const banners = findNodes(tree, n => n.props.className === 'anysearch-update-banner')

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(banners).toHaveLength(1)
    expect(JSON.stringify(banners[0])).toContain('0.9.0')
    expect(JSON.stringify(banners[0])).toContain('dsh plugin --profile web add @anysearch/anysearch-dsh@latest')

    const copyBtn = captured.buttons?.find(b => String(b.children).includes('updateCopyCommand'))
    expect(copyBtn).toBeDefined()
    copyBtn?.onClick?.()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(captured.copiedText).toBe('dsh plugin --profile web add @anysearch/anysearch-dsh@latest')
  })

  it('prevents dblclick penetration into confirm, deduplicates concurrent updateBundle, retries after failure, and clears check cache after upgrade', async () => {
    const { factory } = loadArtifact()
    const captured: Parameters<typeof createPrimitives>[0] = {}
    const primitives = createPrimitives(captured)
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })

    let listVersionsCalls = 0
    let updateAttempts = 0
    let resolveSecondAttempt!: (value: unknown) => void
    const harness = createContext_([], undefined, {
      remote: {
        credentials: {
          describe: async () => ({ ok: true, value: { ANYSEARCH_API_KEY: { configured: false, writable: true } } }),
          set: async () => ({ ok: true }),
          unset: async () => ({ ok: true }),
        },
        pluginManager: {
          listVersions: async () => {
            listVersionsCalls += 1
            return {
              ok: true,
              value: {
                status: 'listed',
                installed: listVersionsCalls >= 2 && updateAttempts >= 2 ? '0.2.3' : '0.2.0',
                versions: [{ version: '0.2.3', tags: ['latest'], prerelease: false, bundle: true }],
              },
            }
          },
          updateBundle: async (name: string, version: string) => {
            updateAttempts += 1
            if (updateAttempts === 1) {
              // Real DSH ManagementError shape: { code, diagnostic } without `message`.
              return {
                ok: true,
                value: {
                  from: '0.2.0',
                  to: version,
                  step: 'install',
                  result: {
                    changed: false,
                    application: 'failed',
                    target: name,
                    error: { code: 'operation-error', diagnostic: 'pnpm install timed out' },
                  },
                },
              }
            }
            return new Promise((resolve) => {
              resolveSecondAttempt = resolve
            })
          },
        },
      },
    })
    module.apply(harness.ctx)

    const bundleEntry = harness.registered.find(r => r.name === 'plugins.bundle.config')!
    const actions = (bundleEntry.inject?.() ?? {}) as {
      checkPluginUpdate: (force?: boolean) => Promise<{ status: string }>
      applyPluginUpdate: (targetVersion: string, registry?: unknown) => Promise<{ ok: boolean; version: string }>
    }
    const component = bundleEntry.component as (props: Record<string, unknown>) => unknown
    const props = { ...actions }
    const hooks = createHookStore()

    // Initial render triggers listVersions once; a second check hits the TTL cache.
    await renderUntilSettled(component, props, 10, hooks)
    await actions.checkPluginUpdate()
    expect(listVersionsCalls).toBe(1)

    // 1. Click "立即更新" once -> enters confirming; top trigger stays disabled in place,
    //    confirmation controls live in a separate `.anysearch-update-confirm-row` below.
    const triggerBtn = captured.buttons?.find(b => String(b.children).includes('updateAction'))
    expect(triggerBtn?.disabled).toBe(false)
    triggerBtn?.onClick?.({ detail: 1 })
    const confirmTree = await renderUntilSettled(component, props, 8, hooks)

    const confirmRows = findNodes(confirmTree, n => n.props.className === 'anysearch-update-confirm-row')
    expect(confirmRows).toHaveLength(1)
    const disabledTopTrigger = captured.buttons?.find(b => String(b.children).includes('updateAction'))
    expect(disabledTopTrigger?.disabled).toBe(true)

    // Native dblclick's second click (detail: 2) must not trigger updateBundle even if dispatched to confirmBtn.
    const confirmBtn = captured.buttons?.find(b => String(b.children).includes('updateConfirm'))
    expect(confirmBtn?.disabled).toBe(false)
    confirmBtn?.onClick?.({ detail: 2 })
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(updateAttempts).toBe(0)

    // 2. Real single click on confirmBtn triggers attempt #1 which fails with ManagementError `{ code, diagnostic }`.
    confirmBtn?.onClick?.({ detail: 1 })
    await new Promise(resolve => setTimeout(resolve, 0))
    const failedTree = await renderUntilSettled(component, props, 8, hooks)
    const failedText = JSON.stringify(failedTree)
    expect(updateAttempts).toBe(1)
    expect(failedText).toContain('operation-error: pnpm install timed out')
    expect(failedText).not.toContain('[object Object]')

    // 3. Retry after failure: two concurrent calls (UI retry + direct action call) dedupe to a single updateBundle call.
    const retryBtn = captured.buttons?.find(b => String(b.children).includes('updateRetry'))
    expect(retryBtn).toBeDefined()
    retryBtn?.onClick?.({ detail: 1 })
    const concurrentPromise = actions.applyPluginUpdate('0.2.3')
    await renderUntilSettled(component, props, 4, hooks)
    expect(updateAttempts).toBe(2)

    resolveSecondAttempt({
      ok: true,
      value: {
        from: '0.2.0',
        to: '0.2.3',
        step: 'install',
        result: { changed: true, application: 'restart-required', target: '@anysearch/anysearch-dsh' },
      },
    })
    const concurrentResult = await concurrentPromise
    expect(concurrentResult).toMatchObject({ ok: true, version: '0.2.3' })
    const updatedTree = await renderUntilSettled(component, props, 8, hooks)
    expect(JSON.stringify(updatedTree)).toContain('updateSucceededRestart')

    // 4. Successful upgrade cleared cachedUpdate, so checkPluginUpdate queries listVersions afresh -> up-to-date.
    const afterUpgradeCheck = await actions.checkPluginUpdate()
    expect(listVersionsCalls).toBe(2)
    expect(afterUpgradeCheck.status).toBe('up-to-date')
  })

  it('formats structured host error payloads (code, diagnostic, reason, details, nested error, empty object) without [object Object]', async () => {
    const { factory } = loadArtifact()
    const primitives = createPrimitives({})
    const module = factory((specifier: string) => {
      if (specifier === 'react') return reactShim
      if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return primitives
      throw new Error(`unexpected specifier: ${specifier}`)
    })

    const payloads: unknown[] = [
      { code: 'bundle-in-use' },
      { code: 'unsupported-platform', platforms: ['linux', 'darwin'] },
      { reason: 'network timeout' },
      { details: ['first line', { diagnostic: 'second line' }] },
      { error: { code: 'ECONNRESET', diagnostic: 'socket hang up' } },
      {},
    ]

    for (const payload of payloads) {
      const harness = createContext_([], undefined, {
        remote: {
          credentials: {
            describe: async () => ({ ok: true, value: {} }),
            set: async () => ({ ok: true }),
            unset: async () => ({ ok: true }),
          },
          pluginManager: {
            updateBundle: async () => ({
              ok: true,
              value: {
                from: '0.2.0',
                to: '0.2.1',
                step: 'install',
                result: { changed: false, application: 'failed', error: payload },
              },
            }),
          },
        },
      })
      module.apply(harness.ctx)
      const entry = harness.registered.find(r => r.name === 'plugins.bundle.config')!
      const actions = (entry.inject?.() ?? {}) as {
        applyPluginUpdate: (version: string) => Promise<{ ok: boolean; error?: string }>
      }
      const res = await actions.applyPluginUpdate('0.2.1')
      expect(res.ok).toBe(false)
      expect(res.error).toBeTruthy()
      expect(res.error).not.toContain('[object Object]')
    }
  })
})
