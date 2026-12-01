import { describe, expect, it } from "vitest";

import {
    collectPointNumbersByNodeId,
    withPointNumber,
} from "../../domain/publication-form-point-number";
import type {
    PublicationFormNode,
    PublicationFormSchema,
    PublicationFormSection,
} from "../../domain/publication-form-schema";

function sectionOf(
    id: string,
    children: PublicationFormSection["children"],
    pointNumber?: string,
): PublicationFormSection {
    return {
        id,
        label: `str_bg_form_section_${id}`,
        repeatable: false,
        ...(pointNumber !== undefined ? { pointNumber } : {}),
        children,
    };
}

function nodeChild(nodeId: string): PublicationFormSection["children"][number] {
    return { kind: "node", nodeId };
}

// Every field the sections place, declared as a node so the lookup reads the
// field's own point number where one is given.
function schemaOf(
    sections: readonly PublicationFormSection[],
    pointNumberByNodeId: Readonly<Record<string, string>> = {},
): PublicationFormSchema {
    const nodes: Record<string, PublicationFormNode> = {};

    const collect = (section: PublicationFormSection): void => {
        for (const child of section.children) {
            if (child.kind === "node") {
                nodes[child.nodeId] = {
                    id: child.nodeId,
                    fieldType: "text",
                    label: `str_bg_form_field_${child.nodeId}`,
                    ...(pointNumberByNodeId[child.nodeId] !== undefined
                        ? { pointNumber: pointNumberByNodeId[child.nodeId] }
                        : {}),
                    repeatable: false,
                    readOnly: false,
                };
            } else {
                collect(child.section);
            }
        }
    };

    for (const section of sections) {
        collect(section);
    }

    return {
        formKey: "bg:test",
        providerVersion: "v1",
        sections,
        nodes,
    };
}

describe("withPointNumber", () => {
    describe("success", () => {
        it("prefixes the text with the point number", () => {
            // Arrange
            const text = "Адрес на концедента";
            const pointNumber = "1.2";

            // Act
            const composed = withPointNumber(text, pointNumber);

            // Assert
            expect(composed).toBe(`${pointNumber} ${text}`);
        });

        it("returns the text unchanged when there is no point number", () => {
            // Arrange
            const text = "Критерии за възлагане";

            // Act
            const composed = withPointNumber(text, undefined);

            // Assert
            expect(composed).toBe(text);
        });
    });
});

describe("collectPointNumbersByNodeId", () => {
    describe("success", () => {
        it("files a field under its own section's point number", () => {
            // Arrange
            const pointNumber = "1.2";
            const sections = [
                sectionOf(
                    pointNumber,
                    [nodeChild("grantor.address.settlement")],
                    pointNumber,
                ),
            ];

            // Act
            const byNodeId = collectPointNumbersByNodeId(schemaOf(sections));

            // Assert
            expect(byNodeId.get("grantor.address.settlement")).toBe(
                pointNumber,
            );
        });

        it("files a field in an unnumbered group under the nearest numbered ancestor", () => {
            // Arrange
            const pointNumber = "3.6";
            const sections = [
                sectionOf(
                    pointNumber,
                    [
                        {
                            kind: "section",
                            section: sectionOf("awardCriteria", [
                                nodeChild("awardCriteria.criterion"),
                            ]),
                        },
                    ],
                    pointNumber,
                ),
            ];

            // Act
            const byNodeId = collectPointNumbersByNodeId(schemaOf(sections));

            // Assert
            expect(byNodeId.get("awardCriteria.criterion")).toBe(pointNumber);
        });

        it("prefers a nested group's own point number over its ancestor's", () => {
            // Arrange
            const sections = [
                sectionOf(
                    "2.2.5",
                    [
                        {
                            kind: "section",
                            section: sectionOf(
                                "concessionObject.locations",
                                [
                                    nodeChild(
                                        "concessionObject.locations.nutsCode",
                                    ),
                                ],
                                "2.2.5.1",
                            ),
                        },
                    ],
                    "2.2.5",
                ),
            ];

            // Act
            const byNodeId = collectPointNumbersByNodeId(schemaOf(sections));

            // Assert
            expect(byNodeId.get("concessionObject.locations.nutsCode")).toBe(
                "2.2.5.1",
            );
        });

        it("prefers the field's own point number over its section's, where the point is the field alone", () => {
            // Arrange
            const sections = [
                sectionOf(
                    "3",
                    [nodeChild("procedureType"), nodeChild("procedureNotes")],
                    "3",
                ),
            ];

            // Act
            const byNodeId = collectPointNumbersByNodeId(
                schemaOf(sections, { procedureType: "3.1" }),
            );

            // Assert
            expect(byNodeId.get("procedureType")).toBe("3.1");
            expect(byNodeId.get("procedureNotes")).toBe("3");
        });

        it("omits a field no numbered section encloses", () => {
            // Arrange
            const sections = [sectionOf("GR-Lot", [nodeChild("BT-21-Lot")])];

            // Act
            const byNodeId = collectPointNumbersByNodeId(schemaOf(sections));

            // Assert
            expect(byNodeId.has("BT-21-Lot")).toBe(false);
        });
    });
});
