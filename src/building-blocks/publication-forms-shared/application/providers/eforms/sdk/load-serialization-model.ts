import "server-only";

import { vendoredSerializationModels } from "./generated/serialization-model.generated";

// One entry per XML step in a relative XPath: the step tag mapped to its
// position in the XSD content model (drives sibling order during serialization).
export type EformsXsdSequenceOrder = readonly Record<string, number>[];

export interface EformsSerializationField {
    readonly parentNodeId: string;
    readonly xpathRelative: string;
    readonly xsdSequenceOrder: EformsXsdSequenceOrder;
    readonly type: string;
    // The identifier scheme this field owns (type `id`, e.g. "ORG"); its value
    // is auto-assigned per repeatable instance rather than typed by the author.
    readonly idScheme?: string;
    // Set on attribute fields: the id of the field this one decorates as an XML
    // attribute (its own xpathRelative ends in `/@name`).
    readonly attributeOf?: string;
    // The attribute fields that decorate this field's element.
    readonly attributes?: readonly string[];
    readonly presetValue?: string;
}

export interface EformsSerializationNode {
    readonly parentId?: string;
    readonly xpathRelative: string;
    readonly xsdSequenceOrder?: EformsXsdSequenceOrder;
    readonly repeatable?: boolean;
    // The field carrying this repeatable entity's auto-assigned identifier.
    readonly identifierFieldId?: string;
}

export interface EformsSerializationModel {
    readonly nodes: Readonly<Record<string, EformsSerializationNode>>;
    readonly fields: Readonly<Record<string, EformsSerializationField>>;
}

export function loadSerializationModel(
    sdkVersion: string,
): EformsSerializationModel | null {
    const model = vendoredSerializationModels[sdkVersion] as
        | EformsSerializationModel
        | undefined;

    return model ?? null;
}
