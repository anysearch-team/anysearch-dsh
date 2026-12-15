/** AnySearch implementation of the DeepSeek Harness web search provider. */

import { WebError } from '@deepseek-ai/dsh-web'
import type {
  WebSearchProvider,
  WebSearchRequest,
  WebSearchResult,
  WebSearchSource,
} from '@deepseek-ai/dsh-web'
import { AnySearchClient, AnySearchClientError } from './client.ts'
import type { AnySearchResult, AnySearchSearchResponse } from './types.ts'

/** Stable provider id selected through `ctx.web`. */
export const ANYSEARCH_PROVIDER_ID = 'anysearch'

/** Map a validated AnySearch result into the provider-neutral web source. */
export function mapAnySearchResult(result: AnySearchResult): WebSearchSource {
  if (result.url === undefined) throw new TypeError('AnySearch web source must have a URL')
  const title = result.title.trim()
  const snippet = result.snippet?.trim()
  return {
    url: result.url,
    ...title.length > 0 ? { title } : {},
    ...snippet !== undefined && snippet.length > 0 ? { snippet } : {},
  }
}

/** Map a validated AnySearch response into the provider-neutral result. */
export function mapAnySearchResponse(response: AnySearchSearchResponse): WebSearchResult {
  return {
    sources: response.results.filter(hasSourceURL).map(mapAnySearchResult),
    truncated: false,
  }
}

function hasSourceURL(result: AnySearchResult): result is AnySearchResult & { url: string } {
  return result.url !== undefined
}

/** Search provider backed by the shared AnySearch HTTP client. */
export class AnySearchProvider implements WebSearchProvider {
  readonly id = ANYSEARCH_PROVIDER_ID
  readonly title = 'AnySearch'
  readonly description = Object.freeze({
    en: 'Real-time web and vertical search via AnySearch. Works anonymously with limited free quota or with an AnySearch API key.',
    zh: '通过 AnySearch 提供实时网页与垂类搜索。支持免 Key 限额试用，配置 AnySearch API Key 可解锁更高配额。',
  })

  constructor(private readonly client: AnySearchClient) {}

  available(): boolean {
    return this.client.available()
  }

  async search(request: WebSearchRequest, signal?: AbortSignal): Promise<WebSearchResult> {
    try {
      return mapAnySearchResponse(await this.client.search({
        query: request.query,
        ...request.maxResults === undefined ? {} : { maxResults: request.maxResults },
      }, signal))
    } catch (error: unknown) {
      if (error instanceof AnySearchClientError && error.kind === 'aborted') {
        throw new WebError('AnySearch search aborted', 'WEB_ABORTED', { cause: error })
      }
      throw new WebError(
        error instanceof Error ? error.message : `AnySearch search failed: ${String(error)}`,
        'WEB_PROVIDER_ERROR',
        { cause: error },
      )
    }
  }
}
