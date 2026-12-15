/** AnySearch implementation of the DeepSeek Harness web fetch provider. */
import type { WebFetchProvider, WebFetchRequest, WebFetchResult } from '@deepseek-ai/dsh-web';
import { AnySearchClient } from './client.ts';
import type { AnySearchExtractResponse } from './types.ts';
/** Stable fetch-provider id selected through `ctx.web`. */
export declare const ANYSEARCH_FETCH_PROVIDER_ID = "anysearch";
/** Map cleaned Extract output into the provider-neutral fetch result. */
export declare function mapAnySearchExtractResponse(response: AnySearchExtractResponse): WebFetchResult;
/** Fetch provider backed by the AnySearch Extract HTTP API. */
export declare class AnySearchFetchProvider implements WebFetchProvider {
    private readonly client;
    readonly id = "anysearch";
    readonly title = "AnySearch";
    readonly description: Readonly<{
        en: "Cleaned Markdown page extraction via AnySearch Extract, including JavaScript-rendered pages. Works anonymously with limited free quota or with an AnySearch API key.";
        zh: "通过 AnySearch Extract 提取清洗后的 Markdown 网页正文，支持动态渲染页面。支持免 Key 限额试用，配置 API Key 可解锁更高配额。";
    }>;
    constructor(client: AnySearchClient);
    available(): boolean;
    fetch(request: WebFetchRequest, signal?: AbortSignal): Promise<WebFetchResult>;
}
