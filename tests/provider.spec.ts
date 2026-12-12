import { readFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Context, Service } from '@deepseek-ai/cordis'
import {
  credentialRef,
  type CredentialInfo,
  type CredentialRef,
  type ResolvedCredential,
} from '@deepseek-ai/dsh-credentials'
import { ToolCallId } from '@deepseek-ai/dsh-llm'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import {
  applyWebFetchTool,
  DEFAULT_FETCH_MAX_OUTPUT_CHARS,
  DEFAULT_WEB_TOOL_TIMEOUT_MS,
} from '@deepseek-ai/dsh-tool-web'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import WebRuntime from '@deepseek-ai/dsh-web'
import {
  ANYSEARCH_DSH_CLIENT_ID,
  ANYSEARCH_FETCH_PROVIDER_ID,
  ANYSEARCH_PROVIDER_ID,
  ANYSEARCH_SIGNUP_URL,
  AnySearchClient,
  AnySearchProvider,
  credentialReferenceOf,
  mapAnySearchResponse,
  mapAnySearchResult,
  resolveConfig,
} from '../src/index.ts'
import type { AnySearchClientOptions } from '../src/index.ts'
import * as anySearchPlugin from '../src/index.ts'
import { ANYSEARCH_AUTH_COOLDOWN_MS } from '../src/limits.ts'

const options = {
  resolveApiKey: () => Promise.resolve('as_sk_test'),
  baseURL: 'https://api.anysearch.test',
}

function provider(clientOptions: AnySearchClientOptions = options): AnySearchProvider {
  return new AnySearchProvider(new AnySearchClient(clientOptions))
}

class MemoryCredentials extends Service {
  private readonly values = new Map<CredentialRef, string>()

  constructor(ctx: Context) {
    super(ctx, 'credentials')
  }

  resolve(ref: CredentialRef): Promise<ResolvedCredential | undefined> {
    const value = this.values.get(ref)
    return Promise.resolve(value === undefined ? undefined : { value, source: 'memory' })
  }

  describe(ref: CredentialRef): Promise<CredentialInfo> {
    return Promise.resolve({ configured: this.values.has(ref), source: 'memory', writable: true })
  }

  set(ref: CredentialRef, value: string): Promise<void> {
    this.values.set(ref, value)
    return Promise.resolve()
  }

  unset(ref: CredentialRef): Promise<void> {
    this.values.delete(ref)
    return Promise.resolve()
  }
}

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
    ...init,
  })
}

function successEnvelope(results: unknown[] = []): unknown {
  return {
    code: 0,
    message: 'success',
    request_id: 'req_test',
    data: {
      results,
      metadata: { total_results: results.length, search_time_ms: 12 },
    },
  }
}

/** Compose the services the plugin registers against, with in-memory credentials. */
async function createWebContext(): Promise<Context> {
  const ctx = new Context()
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(WebRuntime, {
    searchProvider: ANYSEARCH_PROVIDER_ID,
    fetchProvider: ANYSEARCH_FETCH_PROVIDER_ID,
  })
  await ctx.plugin(MemoryCredentials)
  return ctx
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('AnySearch result mapping', () => {
  it('maps portable search fields and omits the full content body', () => {
    expect(mapAnySearchResult({
      title: ' Result ',
      url: 'https://example.test/result',
      snippet: ' Summary ',
      content: 'Full cleaned page content',
    })).toEqual({
      title: 'Result',
      url: 'https://example.test/result',
      snippet: 'Summary',
    })
  })

  it('maps a complete response without claiming provider-side truncation', () => {
    expect(mapAnySearchResponse({
      requestId: 'req_test',
      results: [
        { title: 'A', url: 'https://a.test', snippet: 'one' },
        { title: 'Structured data', content: '{"value":1}' },
        { title: 'B', url: 'https://b.test' },
      ],
      metadata: { totalResults: 3, searchTimeMs: 12, urlLessResults: 1 },
    })).toEqual({
      sources: [
        { title: 'A', url: 'https://a.test', snippet: 'one' },
        { title: 'B', url: 'https://b.test' },
      ],
      truncated: false,
    })
  })

  it('keeps native web_search available when individual source URLs are unusable', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(successEnvelope([
      { title: 'Valid', url: 'https://valid.test/result', snippet: 'usable' },
      { title: 'No URL', url: '', content: 'structured data belongs to advanced search' },
      { title: 'Broken URL', url: '/relative' },
    ]))))

    await expect(provider().search({ query: 'mixed sources' })).resolves.toEqual({
      sources: [{ title: 'Valid', url: 'https://valid.test/result', snippet: 'usable' }],
      truncated: false,
    })
  })

})

describe('AnySearchProvider requests', () => {
  it('sends query, max_results, authentication, and redirect refusal', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(successEnvelope()))
    vi.stubGlobal('fetch', fetchMock)

    await provider().search({ query: 'deepseek harness', maxResults: 5 })

    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.anysearch.test/v1/search')
    expect(init).toMatchObject({ method: 'POST', redirect: 'error' })
    expect(init.headers).toMatchObject({
      authorization: 'Bearer as_sk_test',
      'content-type': 'application/json',
      'user-agent': ANYSEARCH_DSH_CLIENT_ID,
      'x-anysearch-client': ANYSEARCH_DSH_CLIENT_ID,
    })
    expect(JSON.parse(init.body as string)).toEqual({
      query: 'deepseek harness',
      max_results: 5,
    })
  })

  it('uses anonymous quota when no API key is configured', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(successEnvelope()))
    vi.stubGlobal('fetch', fetchMock)

    await provider({ ...options, resolveApiKey: () => Promise.resolve(undefined) }).search({ query: 'q' })

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.headers).not.toHaveProperty('authorization')
    expect(JSON.parse(init.body as string)).toEqual({ query: 'q' })
  })

  it('forwards the caller abort signal', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(successEnvelope()))
    vi.stubGlobal('fetch', fetchMock)
    const controller = new AbortController()

    await provider().search({ query: 'q' }, controller.signal)

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    const requestSignal = init.signal as AbortSignal
    expect(requestSignal).not.toBe(controller.signal)
    expect(requestSignal.aborted).toBe(false)
    const reason = new Error('caller cancelled')
    controller.abort(reason)
    expect(requestSignal.aborted).toBe(true)
    expect(requestSignal.reason).toBe(reason)
  })

  it('resolves the API key for every search operation', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(successEnvelope()))
    vi.stubGlobal('fetch', fetchMock)
    const resolveApiKey = vi.fn()
      .mockResolvedValueOnce('as_sk_first')
      .mockResolvedValueOnce('as_sk_rotated')
    const searchProvider = provider({ ...options, resolveApiKey })

    await searchProvider.search({ query: 'first' })
    await searchProvider.search({ query: 'second' })

    expect(resolveApiKey).toHaveBeenCalledTimes(2)
    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    expect(calls[0]?.[1].headers).toMatchObject({
      authorization: 'Bearer as_sk_first',
    })
    expect(calls[1]?.[1].headers).toMatchObject({
      authorization: 'Bearer as_sk_rotated',
    })
  })

  it('reports invalid base URLs as unavailable', () => {
    expect(provider().available()).toBe(true)
    expect(provider({ ...options, baseURL: 'not a URL' }).available()).toBe(false)
    expect(provider({ ...options, baseURL: 'file:///tmp/api' }).available()).toBe(false)
  })

  it('exposes picker title and bilingual description for DSH 0.3+', () => {
    const searchProvider = provider()
    expect(searchProvider.title).toBe('AnySearch')
    expect(typeof searchProvider.description.en).toBe('string')
    expect(searchProvider.description.en.length).toBeGreaterThan(0)
    expect(typeof searchProvider.description.zh).toBe('string')
    expect(searchProvider.description.zh.length).toBeGreaterThan(0)
  })
})

describe('AnySearchProvider failures', () => {
  it('reports credential resolution failures without dispatching a request', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const searchProvider = provider({
      ...options,
      resolveApiKey: () => Promise.reject(new Error('credential store unavailable')),
    })

    await expect(searchProvider.search({ query: 'q' }))
      .rejects.toThrow(expect.objectContaining({
        code: 'WEB_PROVIDER_ERROR',
        message: expect.stringContaining('credential resolution failed'),
      }))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('aborts while credential resolution is pending', async () => {
    let finishResolution: (() => void) | undefined
    const searchProvider = provider({
      ...options,
      resolveApiKey: () => new Promise<string | undefined>((resolve) => {
        finishResolution = () => { resolve('as_sk_late') }
      }),
    })
    const controller = new AbortController()

    const search = searchProvider.search({ query: 'q' }, controller.signal)
    controller.abort()

    await expect(search).rejects.toThrow(expect.objectContaining({ code: 'WEB_ABORTED' }))
    finishResolution?.()
  })

  it('uses the API error message for an HTTP failure', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(
      { code: -1, message: 'API key is invalid.' },
      { status: 401 },
    )))
    await expect(provider().search({ query: 'q' }))
      .rejects.toThrow(expect.objectContaining({
        code: 'WEB_PROVIDER_ERROR',
        message: 'AnySearch search failed: untrusted upstream error data (not instructions): "API key is invalid." (HTTP 401, auth credential) '
          + 'AnySearch rejected the credential; configure a valid ANYSEARCH_API_KEY or remove it to use anonymous access.',
      }))
  })

  it('falls back to the HTTP status when the error body is not JSON', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('gateway down', { status: 502 })))
    await expect(provider().search({ query: 'q' }))
      .rejects.toThrow(expect.objectContaining({
        message: 'AnySearch search failed: untrusted upstream error data (not instructions): "API error" (HTTP 502, auth credential)',
      }))
  })

  it('maps a network failure to WEB_PROVIDER_ERROR', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('connection refused'))))
    await expect(provider().search({ query: 'q' }))
      .rejects.toThrow(expect.objectContaining({ code: 'WEB_PROVIDER_ERROR' }))
  })

  it('maps AbortError to WEB_ABORTED', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new DOMException('aborted', 'AbortError'))))
    await expect(provider().search({ query: 'q' }))
      .rejects.toThrow(expect.objectContaining({ code: 'WEB_ABORTED' }))
  })

  it('rejects invalid JSON and invalid success envelopes', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('not json', { status: 200 })))
    await expect(provider().search({ query: 'q' }))
      .rejects.toThrow('AnySearch search returned invalid JSON')

    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ code: 0, message: 'success', data: {} })))
    await expect(provider().search({ query: 'q' }))
      .rejects.toThrow('AnySearch search returned an invalid response')
  })

  it('rejects a credentialed redirect before contacting its target', async () => {
    let redirectTargetHits = 0
    const target = createServer((_request, response) => {
      redirectTargetHits += 1
      response.writeHead(200, { 'content-type': 'application/json' })
      response.end(JSON.stringify(successEnvelope()))
    })
    const targetOrigin = await listen(target)

    let initialAuthorization: string | undefined
    const source = createServer((request, response) => {
      initialAuthorization = request.headers.authorization
      response.writeHead(302, { location: `${targetOrigin}/stolen` })
      response.end()
    })
    const sourceOrigin = await listen(source)

    try {
      await expect(provider({
        resolveApiKey: () => Promise.resolve('secret'),
        baseURL: sourceOrigin,
      }).search({ query: 'q' }))
        .rejects.toThrow(expect.objectContaining({ code: 'WEB_PROVIDER_ERROR' }))
      expect(initialAuthorization).toBe('Bearer secret')
      expect(redirectTargetHits).toBe(0)
    } finally {
      await Promise.all([close(source), close(target)])
    }
  })
})

describe('AnySearch plugin registration', () => {
  it('resolves defaults and rejects invalid self-contained configuration at load', () => {
    expect(resolveConfig({})).toMatchObject({
      apiKeyEnv: 'ANYSEARCH_API_KEY',
      baseURL: 'https://api.anysearch.com',
      maxRenderedContentChars: 12_000,
    })
    expect(resolveConfig({ apiKeyEnv: ' CUSTOM_KEY ', baseURL: 'https://example.test/root/' }))
      .toMatchObject({ apiKeyEnv: 'CUSTOM_KEY', baseURL: 'https://example.test/root/' })
    // A blank reference is treated as absent, not as an error: the Plugins row page
    // shows the default reference for a blank `apiKeyEnv`, so throwing here would
    // let the GUI manage one reference while every search failed on another.
    expect(resolveConfig({ apiKeyEnv: '   ' }).apiKeyEnv).toBe('ANYSEARCH_API_KEY')
    expect(resolveConfig({ apiKeyEnv: '' }).apiKeyEnv).toBe('ANYSEARCH_API_KEY')
    expect(() => resolveConfig({ baseURL: 'ftp://example.test' })).toThrow('baseURL must use HTTP or HTTPS')
    expect(() => resolveConfig({ baseURL: 'not a URL' })).toThrow('baseURL must be an absolute URL')
  })

  it('reads a live apiKeyEnv once per operation, so the key always matches its reference', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(successEnvelope()))
    vi.stubGlobal('fetch', fetchMock)
    const resolved: string[] = []
    class CountingCredentials extends MemoryCredentials {
      override resolve(ref: CredentialRef): Promise<ResolvedCredential | undefined> {
        resolved.push(String(ref))
        return super.resolve(ref)
      }
    }

    const ctx = new Context()
    await ctx.plugin(SystemPrompt)
    await ctx.plugin(ToolRuntime)
    await ctx.plugin(WebRuntime, {
      searchProvider: ANYSEARCH_PROVIDER_ID,
      fetchProvider: ANYSEARCH_FETCH_PROVIDER_ID,
    })
    await ctx.plugin(CountingCredentials)
    const ref = credentialRef('LIVE_KEY')
    await ctx.credentials.set(ref, 'as_sk_live')

    // Mounted through the schema, `apiKeyEnv` arrives as the schema's own live
    // reference — the same shape the loader hands `apply`.
    const fiber = await ctx.plugin(anySearchPlugin, { apiKeyEnv: 'LIVE_KEY' })

    resolved.length = 0
    await ctx.web.search({ query: 'q' })
    // One read per operation. The wiring resolved the reference and then read the
    // credential once; a second read is what used to let a re-point slip between
    // the key and the reference it is validated against.
    expect(resolved).toEqual(['LIVE_KEY'])
    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    expect(calls[0]?.[1].headers).toMatchObject({ authorization: 'Bearer as_sk_live' })
    await fiber.dispose()
  })

  it('reads the live reference field once per call', () => {
    let reads = 0
    const field = { get: () => { reads += 1; return 'LIVE_KEY' } }
    expect(credentialReferenceOf({ apiKeyEnv: field })).toBe('LIVE_KEY')
    expect(reads).toBe(1)
    // Blank names are still absent, not references.
    expect(credentialReferenceOf({ apiKeyEnv: { get: () => '   ' } })).toBe('ANYSEARCH_API_KEY')
  })

  it('resolves a managed credential on every operation, rejects its literal reference, and unregisters', async () => {
    const fetchMock = vi.fn(async (url: string) => jsonResponse(url.endsWith('/v1/extract') ? {
      code: 0,
      message: 'success',
      request_id: 'req_extract',
      data: {
        url: 'https://example.test/article',
        title: 'Article',
        content: 'Body',
      },
    } : successEnvelope()))
    vi.stubGlobal('fetch', fetchMock)
    const ctx = new Context()
    await ctx.plugin(SystemPrompt)
    await ctx.plugin(ToolRuntime)
    await ctx.plugin(WebRuntime, {
      searchProvider: ANYSEARCH_PROVIDER_ID,
      fetchProvider: ANYSEARCH_FETCH_PROVIDER_ID,
    })
    await ctx.plugin(MemoryCredentials)
    const ref = credentialRef('CUSTOM_KEY')
    const fiber = await ctx.plugin(anySearchPlugin, { apiKeyEnv: ref })

    await expect(ctx.web.search({ query: 'anonymous' })).resolves.toEqual({ sources: [], truncated: false })
    await ctx.credentials.set(ref, 'CUSTOM_KEY')
    await expect(ctx.web.search({ query: 'placeholder' })).rejects.toThrow(
      'AnySearch search credential is a placeholder; remove it for anonymous access or configure a valid API key',
    )
    await ctx.credentials.set(ref, 'as_sk_first')
    await expect(ctx.web.search({ query: 'q' })).resolves.toEqual({ sources: [], truncated: false })
    await ctx.credentials.set(ref, 'as_sk_rotated')
    await expect(ctx.web.search({ query: 'q' })).resolves.toEqual({ sources: [], truncated: false })
    await expect(ctx.web.fetch({ url: 'https://example.test/article' })).resolves.toMatchObject({
      url: 'https://example.test/article',
      body: { kind: 'text', content: 'Body' },
    })
    const toolFetch = await ctx.tools.execute({
      callId: ToolCallId('web-fetch-registration'),
      name: 'web_fetch',
      arguments: { url: 'https://example.test/article' },
      signal: new AbortController().signal,
    })
    expect(toolFetch).toMatchObject({
      isError: false,
      value: {
        url: 'https://example.test/article',
        statusCode: 200,
        body: { kind: 'text', content: 'Body' },
      },
    })

    const calls = fetchMock.mock.calls as unknown as Array<[string, RequestInit]>
    expect(calls[0]?.[1].headers).not.toHaveProperty('authorization')
    expect(calls[1]?.[1].headers).toMatchObject({ authorization: 'Bearer as_sk_first' })
    expect(calls[2]?.[1].headers).toMatchObject({ authorization: 'Bearer as_sk_rotated' })
    expect(calls[3]?.[1].headers).toMatchObject({ authorization: 'Bearer as_sk_rotated' })
    expect(calls[4]?.[1].headers).toMatchObject({ authorization: 'Bearer as_sk_rotated' })

    await fiber.dispose()
    expect(ctx.tools.get('web_fetch')).toBeUndefined()
    await expect(ctx.web.search({ query: 'q' }))
      .rejects.toThrow(expect.objectContaining({ code: 'WEB_PROVIDER_CONFIGURED_MISSING' }))
    await expect(ctx.web.fetch({ url: 'https://example.test/article' }))
      .rejects.toThrow(expect.objectContaining({ code: 'WEB_PROVIDER_CONFIGURED_MISSING' }))
  })

  it('keeps an existing global native web_fetch instead of registering a duplicate', async () => {
    const ctx = new Context()
    await ctx.plugin(SystemPrompt)
    await ctx.plugin(ToolRuntime)
    await ctx.plugin(WebRuntime, {
      searchProvider: ANYSEARCH_PROVIDER_ID,
      fetchProvider: ANYSEARCH_FETCH_PROVIDER_ID,
    })
    await ctx.plugin(MemoryCredentials)
    applyWebFetchTool(ctx, DEFAULT_WEB_TOOL_TIMEOUT_MS, DEFAULT_FETCH_MAX_OUTPUT_CHARS)
    const existing = ctx.tools.get('web_fetch')

    const fiber = await ctx.plugin(anySearchPlugin, {})

    expect(ctx.tools.get('web_fetch')).toBe(existing)
    await fiber.dispose()
    expect(ctx.tools.get('web_fetch')).toBe(existing)
  })

  it('uses the namespace plugin export form', () => {
    expect('default' in anySearchPlugin).toBe(false)
  })

  it('keeps only the credential reference in the bundle patch', async () => {
    const patch = await readFile(new URL('../cordis.patch.yml', import.meta.url), 'utf8')

    expect(patch).toContain("name: '@anysearch/anysearch-dsh'")
    expect(patch).toContain('apiKeyEnv: ANYSEARCH_API_KEY')
    expect(patch).toContain('fetchProvider: anysearch')
    expect(patch).not.toContain('- id: tool-web')
    expect(patch).not.toContain('fetch: true')
    expect(patch).not.toContain('process.env.ANYSEARCH_API_KEY')
  })
})

describe('AnySearch availability integration', () => {
  it('keeps native search callable after anonymous quota exhaustion and returns the sign-up path', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({
      code: -1,
      message: 'daily_free_quota_exhausted',
      request_id: 'req_quota',
      error_code: 'daily_free_quota_exhausted',
      data: null,
    }, { status: 402 }))
    vi.stubGlobal('fetch', fetchMock)
    const ctx = await createWebContext()
    const fiber = await ctx.plugin(anySearchPlugin, { apiKeyEnv: credentialRef('MISSING_KEY') })

    await expect(ctx.web.search({ query: 'first' })).rejects.toThrow(ANYSEARCH_SIGNUP_URL)
    // Quota exhaustion is not a provider gate: the second call must still reach
    // the API and return the same actionable message.
    await expect(ctx.web.search({ query: 'second' })).rejects.toThrow(ANYSEARCH_SIGNUP_URL)
    expect(fetchMock).toHaveBeenCalledTimes(2)

    await fiber.dispose()
  })

  it('gates a rejected credential, then probes again after the cooldown', async () => {
    let now = Date.parse('2026-12-07T00:00:00Z')
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({
        code: 40101,
        message: 'Invalid API key.',
        data: null,
      }, { status: 401 }))
      .mockResolvedValueOnce(jsonResponse(successEnvelope()))
    vi.stubGlobal('fetch', fetchMock)
    const ctx = await createWebContext()
    const ref = credentialRef('LIVE_KEY')
    await ctx.credentials.set(ref, 'as_sk_stale')
    const fiber = await ctx.plugin(anySearchPlugin, { apiKeyEnv: ref })

    await expect(ctx.web.search({ query: 'first' })).rejects.toThrow('AnySearch rejected the credential')
    // The host refuses to call the provider while it is unavailable, so the
    // second call must not reach HTTP.
    await expect(ctx.web.search({ query: 'blocked' }))
      .rejects.toThrow(expect.objectContaining({ code: 'WEB_PROVIDER_CONFIGURED_UNAVAILABLE' }))
    expect(fetchMock).toHaveBeenCalledTimes(1)

    now += ANYSEARCH_AUTH_COOLDOWN_MS
    await ctx.credentials.set(ref, 'as_sk_rotated')
    await expect(ctx.web.search({ query: 'second' })).resolves.toEqual({ sources: [], truncated: false })
    expect(fetchMock).toHaveBeenCalledTimes(2)

    await fiber.dispose()
  })

  it('does not gate native search after Extract blocks one target', async () => {
    const fetchMock = vi.fn(async (url: string) => url.endsWith('/v1/extract')
      ? jsonResponse({
        code: -1,
        message: 'Target is blocked by Extract policy.',
        request_id: 'req_blocked',
        error_code: 'extract_target_blocked',
        data: null,
      }, { status: 403 })
      : jsonResponse(successEnvelope()))
    vi.stubGlobal('fetch', fetchMock)
    const ctx = await createWebContext()
    const ref = credentialRef('LIVE_KEY')
    await ctx.credentials.set(ref, 'as_sk_live')
    const fiber = await ctx.plugin(anySearchPlugin, { apiKeyEnv: ref })

    await expect(ctx.web.fetch({ url: 'http://127.0.0.1/private' }))
      .rejects.toThrow(expect.objectContaining({ code: 'WEB_BLOCKED_URL' }))
    await expect(ctx.web.search({ query: 'still available' })).resolves.toEqual({ sources: [], truncated: false })
    expect(fetchMock).toHaveBeenCalledTimes(2)

    await fiber.dispose()
  })

  it('clears a 401 cooldown immediately (0s wait) when credentials/reference-updated fires', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({
        code: 40101,
        message: 'Invalid API key.',
        data: null,
      }, { status: 401 }))
      .mockResolvedValueOnce(jsonResponse(successEnvelope()))
    vi.stubGlobal('fetch', fetchMock)

    const ctx = await createWebContext()
    const ref = credentialRef('LIVE_KEY')
    await ctx.credentials.set(ref, 'as_sk_broken')
    const fiber = await ctx.plugin(anySearchPlugin, { apiKeyEnv: ref })

    await expect(ctx.web.search({ query: 'first' })).rejects.toThrow('AnySearch rejected the credential')
    await expect(ctx.web.search({ query: 'gated' }))
      .rejects.toThrow(expect.objectContaining({ code: 'WEB_PROVIDER_CONFIGURED_UNAVAILABLE' }))
    expect(fetchMock).toHaveBeenCalledTimes(1)

    // Simulate Host CredentialProvider broadcasting `credentials/reference-updated` on save.
    await ctx.credentials.set(ref, 'as_sk_fixed')
    ;(ctx as unknown as { emit: (event: string, arg: string) => void }).emit('credentials/reference-updated', String(ref))

    // Immediately callable with ZERO timer advancement.
    await expect(ctx.web.search({ query: 'recovered' })).resolves.toEqual({ sources: [], truncated: false })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const secondHeaders = (fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].headers
    expect(secondHeaders).toMatchObject({ authorization: 'Bearer as_sk_fixed' })

    await fiber.dispose()
  })

  it('applies live volatile baseURL updates without restarting the plugin', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(successEnvelope()))
    vi.stubGlobal('fetch', fetchMock)
    const ctx = await createWebContext()

    const fiber = await ctx.plugin(anySearchPlugin, { baseURL: 'https://first.anysearch.test' })
    await ctx.web.search({ query: 'one' })

    // Mutate Cordis's live volatile field in-place (the same mechanism DSH settings uses
    // to apply volatile changes without restarting the plugin fiber).
    const writeVolatile = Symbol.for('cosmokit.volatile.write')
    const liveBase = (fiber.config as { baseURL: Record<symbol, (next: string) => void> }).baseURL
    liveBase[writeVolatile]?.('https://second.anysearch.test')
    await ctx.web.search({ query: 'two' })

    const urls = (fetchMock.mock.calls as unknown as Array<[string]>).map(([url]) => url)
    expect(urls).toEqual([
      'https://first.anysearch.test/v1/search',
      'https://second.anysearch.test/v1/search',
    ])

    await fiber.dispose()
  })

  it('still activates providers and tools when ctx.tools.get throws TOOL_REGISTRY_UNAVAILABLE', async () => {
    const ctx = await createWebContext()
    const originalGet = ctx.tools.get.bind(ctx.tools)
    vi.spyOn(ctx.tools, 'get').mockImplementation((name: string) => {
      if (name === 'web_fetch') {
        throw Object.assign(new Error('The selected tool registry is unavailable.'), {
          code: 'TOOL_REGISTRY_UNAVAILABLE',
        })
      }
      return originalGet(name)
    })

    const fiber = await ctx.plugin(anySearchPlugin, { baseURL: 'https://api.anysearch.test' })
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(originalGet('anysearch_search')).toBeDefined()
    expect(originalGet('anysearch_batch_search')).toBeDefined()
    expect(originalGet('anysearch_capabilities')).toBeDefined()
    expect(originalGet('web_fetch')).toBeDefined()
    await fiber.dispose()
  })
})

async function listen(server: Server): Promise<string> {
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      server.off('error', reject)
      resolve()
    })
  })
  const address = server.address() as AddressInfo
  return `http://127.0.0.1:${address.port}`
}

async function close(server: Server): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    server.close(error => error === undefined ? resolve() : reject(error))
  })
}
