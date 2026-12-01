import type { PublicationFormSchema } from "./publication-form-schema";

export function withPointNumber(
    text: string,
    pointNumber: string | undefined,
): string {
    return pointNumber ? `${pointNumber} ${text}` : text;
}

// The point number every field is filed under: its own, where the specification
// numbers a point the field alone makes up; otherwise its section's, or the
// nearest numbered ancestor's where the section is an unnumbered grouping. Built
// once per evaluation so an issue can name the point without its reader walking
// the schema.
export function collectPointNumbersByNodeId(
    schema: PublicationFormSchema,
): ReadonlyMap<string, string> {
    const byNodeId = new Map<string, string>();

    const walk = (
        section: PublicationFormSchema["sections"][number],
        inherited: string | undefined,
    ): void => {
        const pointNumber = section.pointNumber ?? inherited;

        for (const child of section.children) {
            if (child.kind === "node") {
                const own = schema.nodes[child.nodeId]?.pointNumber;
                const filedUnder = own ?? pointNumber;

                if (filedUnder !== undefined) {
                    byNodeId.set(child.nodeId, filedUnder);
                }
            } else {
                walk(child.section, pointNumber);
            }
        }
    };

    for (const section of schema.sections) {
        walk(section, undefined);
    }

    return byNodeId;
}
