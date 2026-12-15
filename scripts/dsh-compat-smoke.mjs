import assert from 'node:assert/strict'
import { Context, Service } from '@deepseek-ai/cordis'
import * as llm from '@deepseek-ai/dsh-llm'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import WebRuntime from '@deepseek-ai/dsh-web'
import * as webTools from '@deepseek-ai/dsh-tool-web'
import * as plugin from '@anysearch/anysearch-dsh'

const callId = llm.ToolCallId ?? llm.CallId
assert.equal(typeof callId, 'function', 'DSH call ID constructor missing')
class Credentials extends Service {
  constructor(ctx) { super(ctx, 'credentials') }
  async resolve() { return { value: 'as_sk_compat_fixture', source: 'test' } }
}
// Newer native web tools attach per Agent and check the chat route, so their
// readiness listeners read this service even when no Agent exists yet.
class Agents extends Service {
  constructor(ctx) { super(ctx, 'agents') }
  list() { return [] }
  get() { return undefined }
}
const originalFetch = globalThis.fetch
let requests = 0
globalThis.fetch = async (url, init) => {
  assert.equal(new URL(url).origin, 'https://api.anysearch.test')
  assert.equal(new Headers(init.headers).get('authorization'), 'Bearer as_sk_compat_fixture')
  requests++
  const input = init.body ? JSON.parse(init.body) : {}
  let data
  if (url.endsWith('/v1/domains')) data = { domains: [{ domain: 'web', description: 'Web', sub_domain_count: 1 }] }
  else if (url.endsWith('/v1/extract')) data = { url: input.url, title: 'Fixture', content: 'Compatibility fixture body' }
  else if (url.endsWith('/v1/search')) data = {
    results: [{ title: 'Fixture', url: 'https://example.test/result', snippet: input.query, content: 'Fixture content' }],
    metadata: { total_results: 1, search_time_ms: 1 },
  }
  else throw new Error(`Unexpected HTTP endpoint: ${url}`)
  return new Response(JSON.stringify({ code: 0, message: 'success', request_id: 'compat', data }), {
    headers: { 'content-type': 'application/json' },
  })
}
const ctx = new Context()
try {
  // Newer releases register system-prompt admissions through the session
  // projection registry; DSH 0.3+ requires sessionData to be registered first.
  let SessionDataService
  try { SessionDataService = (await import('@deepseek-ai/dsh-session-data')).SessionDataService } catch {}
  if (SessionDataService !== undefined) await ctx.plugin(SessionDataService)
  let SessionProjectionRegistry
  try { SessionProjectionRegistry = (await import('@deepseek-ai/dsh-session-projection')).default } catch {}
  if (SessionProjectionRegistry !== undefined) await ctx.plugin(SessionProjectionRegistry)
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(WebRuntime, { searchProvider: 'anysearch', fetchProvider: 'anysearch' })
  await ctx.plugin(Credentials)
  await ctx.plugin(Agents)
  // dsh-tools 0.2.2+ executes batches of model calls through a selected root
  // registry; earlier previews dispatch one call directly through the service.
  const batchAPI = typeof ctx.tools.setRoot === 'function'
  if (batchAPI) {
    const { NativeToolRegistry } = await import('@deepseek-ai/dsh-tools/pipeline')
    ctx.tools.setRoot(new NativeToolRegistry('anysearch-compat-smoke'))
  }
  // DSH registers native search; AnySearch fills in fetch only when absent.
  // The host signature grew over the preview: (ctx, maxResults, timeoutMs,
  // fetchEnabled) became (ctx, maxResults, maxQueries, timeoutMs, fetchEnabled)
  // and then (ctx, maxResults, maxQueries, summaryMaxChars, timeoutMs, fetchOffered).
  const maxQueries = webTools.WEB_SEARCH_MAX_QUERIES ?? 4
  if (webTools.applyWebSearchTool.length >= 6) {
    webTools.applyWebSearchTool(ctx, webTools.WEB_SEARCH_MAX_RESULTS, maxQueries,
      webTools.WEB_SEARCH_SUMMARY_MAX_CHARS ?? 800, webTools.DEFAULT_WEB_TOOL_TIMEOUT_MS, () => false)
  } else if (webTools.applyWebSearchTool.length >= 5) {
    webTools.applyWebSearchTool(ctx, webTools.WEB_SEARCH_MAX_RESULTS, maxQueries, webTools.DEFAULT_WEB_TOOL_TIMEOUT_MS, false)
  } else {
    webTools.applyWebSearchTool(ctx, webTools.WEB_SEARCH_MAX_RESULTS, webTools.DEFAULT_WEB_TOOL_TIMEOUT_MS, false)
  }
  const fiber = await ctx.plugin(plugin, { baseURL: 'https://api.anysearch.test' })
  // Newer hosts register the fallback web_fetch through an injected child
  // context, which settles a microtask after the plugin's apply returns.
  await new Promise((resolve) => setTimeout(resolve, 0))
  const assembly = await ctx.systemPrompt.assemble()
  for (const name of ['web_search', 'web_fetch', 'anysearch_search', 'anysearch_capabilities', 'anysearch_batch_search']) {
    assert.ok(assembly.tools.some(tool => tool.name === name), `${name} absent from model schema`)
  }
  assert.ok(!JSON.stringify(assembly).includes('as_sk_compat_fixture'), 'Credential leaked into prompt')
  let counter = 0
  async function call(name, args) {
    const id = callId(`compat-${++counter}`)
    const signal = new AbortController().signal
    const result = batchAPI
      ? (await ctx.tools.execute({
        calls: [{ type: 'tool-call', id, name, arguments: JSON.stringify(args) }],
        signal,
      })).results[0].result
      : await ctx.tools.execute({ callId: id, name, arguments: args, signal })
    assert.equal(result.isError, false, `${name}: ${JSON.stringify(result)}`)
    assert.ok(result.content.some(block => block.type === 'text' && block.text.length), `${name}: missing model output`)
    return result.value
  }
  // Native tools are host-owned and, in the batch-API releases, require a
  // calling Agent for route selection. Call the registered definition directly
  // with a stub Agent so the AnySearch provider behind the seam is still
  // exercised without an Agent runtime.
  async function callNative(name, args) {
    if (!batchAPI) return call(name, args)
    const definition = ctx.tools.get(name)
    assert.ok(definition, `${name} is not registered`)
    const value = await definition.execute(args, {
      agent: { id: 'compat-agent', session: { requestContext: () => undefined } },
      signal: new AbortController().signal,
    })
    const blocks = definition.output.render(args, value)
    assert.ok(blocks.some(block => block.type === 'text' && block.text.length), `${name}: missing model output`)
    return value
  }
  const searchSchema = assembly.tools.find(tool => tool.name === 'web_search')
  const multiQuery = JSON.stringify(searchSchema).includes('"queries"')
  const searched = await callNative('web_search', multiQuery ? { queries: ['fixture one', 'fixture two'] } : { query: 'fixture' })
  assert.ok(Array.isArray(searched.sources) && searched.sources.length > 0, 'web_search returned no sources')
  const fetched = await callNative('web_fetch', { url: 'https://example.test/article' })
  assert.equal(fetched.body.content, 'Compatibility fixture body')
  const domains = await call('anysearch_capabilities', {})
  assert.equal(domains.domains[0].domain, 'web')
  await call('anysearch_search', { query: 'fixture', includeContent: true })
  await call('anysearch_batch_search', { items: [{ query: 'one' }, { query: 'two' }] })
  for (const name of ['anysearch_search', 'anysearch_capabilities', 'anysearch_batch_search']) {
    assert.equal(ctx.tools.get(name)?.host, 'independent', `${name}: missing host='independent'`)
  }
  if (typeof ctx.web.listProviders === 'function') {
    const listed = ctx.web.listProviders()
    for (const kind of ['search', 'fetch']) {
      const entry = listed[kind].find(item => item.id === 'anysearch')
      assert.ok(entry, `anysearch missing from web.listProviders().${kind}`)
      assert.equal(entry.title, 'AnySearch')
      assert.equal(typeof entry.description?.en, 'string')
      assert.equal(typeof entry.description?.zh, 'string')
    }
  }
  await fiber.dispose()
  for (const name of ['web_fetch', 'anysearch_search', 'anysearch_capabilities', 'anysearch_batch_search']) assert.equal(ctx.tools.get(name), undefined)
  await assert.rejects(ctx.web.search({ query: 'disposed' }), { code: 'WEB_PROVIDER_CONFIGURED_MISSING' })
  // Also cover desktops which already provide native fetch.
  webTools.applyWebFetchTool(ctx, webTools.DEFAULT_WEB_TOOL_TIMEOUT_MS, webTools.DEFAULT_FETCH_MAX_OUTPUT_CHARS)
  const existing = ctx.tools.get('web_fetch')
  assert.ok(existing, 'host web_fetch was not registered')
  const second = await ctx.plugin(plugin, { baseURL: 'https://api.anysearch.test' })
  assert.equal(ctx.tools.get('web_fetch'), existing)
  const reused = await callNative('web_fetch', { url: 'https://example.test/article' })
  assert.equal(reused.body.content, 'Compatibility fixture body')
  await second.dispose()
  assert.equal(ctx.tools.get('web_fetch'), existing)
  console.log(`PASS plugin lifecycle, five tools, credentials, native fetch reuse (${batchAPI ? 'batch' : 'single-call'} API); ${requests} fixture HTTP requests`)
} finally {
  globalThis.fetch = originalFetch
}
