import type { AnySearchStatusSnapshot } from './status.ts';
declare function parseStatus(value: unknown): AnySearchStatusSnapshot;
/** Hand-written host manifest; `create()` returns the output parser used by the Gateway. */
export declare const TYPERT: Readonly<{
    package: "@anysearch/anysearch-dsh";
    face: "host";
    schemas: readonly never[];
    invocations: readonly Readonly<{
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
            description: "Current availability, cooldown reason, and last upstream failure; no credentials.";
            create: () => {
                parse: typeof parseStatus;
            };
        }>;
    }>[];
    model: Readonly<{
        services: readonly never[];
        events: readonly never[];
        objects: readonly never[];
    }>;
}>;
export {};
