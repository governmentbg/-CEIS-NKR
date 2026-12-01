import "server-only";

import { listProviders } from "../providers/provider-registry";
import type { PublicationFormCatalogEntry } from "../providers/publication-form-provider";

export async function listForms(): Promise<PublicationFormCatalogEntry[]> {
    const perProvider = await Promise.all(
        listProviders().map((provider) => provider.listForms()),
    );

    return perProvider.flat();
}
