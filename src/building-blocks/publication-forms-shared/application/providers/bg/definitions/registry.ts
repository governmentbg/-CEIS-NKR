import "server-only";

import type { BgFormDefinition } from "./bg-form-definition";
import { bgFormDefinitionsByFormKey } from "./generated/index.generated";

export type { BgFormDefinition };

const definitionsByFormKey = bgFormDefinitionsByFormKey;

export function getBgFormDefinition(
    formKey: string,
    version: string,
): BgFormDefinition | null {
    return (
        definitionsByFormKey[formKey]?.find(
            (definition) => definition.version === version,
        ) ?? null
    );
}

export function getLatestBgFormDefinition(
    formKey: string,
): BgFormDefinition | null {
    const versions = definitionsByFormKey[formKey];

    return versions?.[versions.length - 1] ?? null;
}

export function listLatestBgFormDefinitions(): readonly BgFormDefinition[] {
    return Object.keys(definitionsByFormKey)
        .map((formKey) => getLatestBgFormDefinition(formKey))
        .filter(
            (definition): definition is BgFormDefinition => definition !== null,
        );
}
