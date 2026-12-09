import type { AnySearchVerifyResult } from './client.ts';
import type { AnySearchStatusSnapshot } from './status.ts';
declare function parseStatus(value: unknown): AnySearchStatusSnapshot;
declare function parseVerifyResult(value: unknown): AnySearchVerifyResult;
/** Hand-written host manifest; `create()` returns the output parsers used by the Gateway. */
export declare const TYPERT: Readonly<{
    package: "@anysearch/anysearch-dsh";
    face: "host";
    schemas: readonly never[];
    invocations: readonly (Readonly<{
        id: "@anysearch/anysearch-dsh#anysearchStatus/status";
        service: "anysearchStatus";
        namespace: "anysearchStatus";
        method: "status";
        description: "Read the last observed AnySearch availability and credential state without issuing a request.";
        invocation: Readonly<{
            kind: "direct";
        }>;
        parameters: readonly never[];
        result: Readonly<{
            mode: "strict";
            typeSymbol: "@anysearch/anysearch-dsh#AnySearchStatusSnapshot";
            description: "Current availability, cooldown reason/expiry, base URL, and last failure; no credentials.";
            create: () => {
                parse: typeof parseStatus;
            };
        }>;
    }> | Readonly<{
        id: "@anysearch/anysearch-dsh#anysearchStatus/verify";
        service: "anysearchStatus";
        namespace: "anysearchStatus";
        method: "verify";
        description: "Probe AnySearch connectivity and credential validity with one lightweight GET /v1/domains request.";
        invocation: Readonly<{
            kind: "direct";
        }>;
        parameters: readonly never[];
        result: Readonly<{
            mode: "strict";
            typeSymbol: "@anysearch/anysearch-dsh#AnySearchVerifyResult";
            description: "Connectivity and authentication probe outcome with latency and safe diagnostics; no credentials.";
            create: () => {
                parse: typeof parseVerifyResult;
            };
        }>;
    }>)[];
    model: Readonly<{
        services: readonly never[];
        events: readonly never[];
        objects: readonly never[];
    }>;
}>;
export {};
