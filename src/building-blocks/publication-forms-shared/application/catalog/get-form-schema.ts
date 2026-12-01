import "server-only";

import type { PublicationFormSchema } from "../../domain";
import { getProviderForFormKey } from "../providers/provider-registry";

const schemaCache = new Map<string, PublicationFormSchema>();

export async function getFormSchema(
    formKey: string,
    version: string,
): Promise<PublicationFormSchema> {
    const cacheKey = `${formKey}@${version}`;
    const cached = schemaCache.get(cacheKey);

    if (cached) {
        return cached;
    }

    const provider = getProviderForFormKey(formKey);

    if (!provider) {
        throw new Error(`No provider registered for form key "${formKey}".`);
    }

    const schema = await provider.compileSchema(formKey, version);
    schemaCache.set(cacheKey, schema);

    return schema;
}
