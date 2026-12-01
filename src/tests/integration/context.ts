// Shared mutable state between the centralized integration mocks (setup.ts) and
// the tests/helpers. Imported dynamically inside vi.mock factories to avoid
// hoisting issues.

export const capturedDomainEvents: Array<{
    type: string;
    payload: Record<string, unknown>;
}> = [];

export const capturedBlobDeletions: Array<{
    bucket: string;
    key: string;
}> = [];

let currentRequestHeaders = new Headers();

export function getCurrentRequestHeaders(): Headers {
    return currentRequestHeaders;
}

export function setCurrentRequestHeaders(headers: Headers): void {
    currentRequestHeaders = headers;
}

export function resetTestRequestState(): void {
    capturedDomainEvents.length = 0;
    capturedBlobDeletions.length = 0;
    currentRequestHeaders = new Headers();
}
