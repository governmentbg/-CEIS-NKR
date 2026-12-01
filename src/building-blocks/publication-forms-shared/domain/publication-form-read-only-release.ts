import type {
    PublicationFormNode,
    PublicationFormSchema,
    PublicationFormSection,
} from "./publication-form-schema";

export interface PublicationFormReadOnlyRelease {
    readonly nodeIds: ReadonlySet<string>;
    readonly sectionIds: ReadonlySet<string>;
}

// A compiled definition marks every bound node and bound repeatable section
// read-only. Where a resolver switches a binding off for one form, the field is
// the author's there, so the mark the definition baked in is lifted before the
// editor renders it or the evaluator counts its rows.
export function releaseReadOnly(
    schema: PublicationFormSchema,
    release: PublicationFormReadOnlyRelease,
): PublicationFormSchema {
    if (release.nodeIds.size === 0 && release.sectionIds.size === 0) {
        return schema;
    }

    const nodes: Record<string, PublicationFormNode> = {};
    for (const [nodeId, node] of Object.entries(schema.nodes)) {
        nodes[nodeId] =
            release.nodeIds.has(nodeId) && node.readOnly
                ? { ...node, readOnly: false }
                : node;
    }

    return {
        ...schema,
        nodes,
        sections: schema.sections.map((section) =>
            releaseSection(section, release.sectionIds),
        ),
    };
}

function releaseSection(
    section: PublicationFormSection,
    sectionIds: ReadonlySet<string>,
): PublicationFormSection {
    const children = section.children.map((child) =>
        child.kind === "section"
            ? {
                  kind: "section" as const,
                  section: releaseSection(child.section, sectionIds),
              }
            : child,
    );

    return {
        ...section,
        readOnly:
            sectionIds.has(section.id) && section.readOnly === true
                ? false
                : section.readOnly,
        children,
    };
}
