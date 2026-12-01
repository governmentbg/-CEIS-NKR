import "server-only";

import { bgProvider } from "./bg/bg-provider";
import { eformsProvider } from "./eforms/eforms-provider";
import type { PublicationFormProvider } from "./publication-form-provider";

const providers: readonly PublicationFormProvider[] = [
    eformsProvider,
    bgProvider,
];

export function listProviders(): readonly PublicationFormProvider[] {
    return providers;
}

export function getProviderForFormKey(
    formKey: string,
): PublicationFormProvider | null {
    return (
        providers.find((provider) =>
            formKey.startsWith(provider.formKeyPrefix),
        ) ?? null
    );
}
