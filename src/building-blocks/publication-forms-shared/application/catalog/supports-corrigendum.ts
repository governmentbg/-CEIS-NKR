import "server-only";

import { getProviderForFormKey } from "../providers/provider-registry";

// Whether a corrigendum may be created for this form key. The answer belongs to
// the provider that publishes the notice family — a provider that declares no
// capability supports none — so a caller states "this kind of notice cannot be
// corrected" instead of naming a condition that is not the reason.
export function supportsCorrigendum(formKey: string): boolean {
    const provider = getProviderForFormKey(formKey);

    return provider?.supportsCorrigendum?.(formKey) ?? false;
}
