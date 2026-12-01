import { describe, expect, it } from "vitest";

import {
    type PublicationFormNode,
    type PublicationFormSchema,
    type PublicationFormSection,
    releaseReadOnly,
} from "../../domain";

function buildNode(id: string, readOnly: boolean): PublicationFormNode {
    return { id, fieldType: "text", label: id, repeatable: false, readOnly };
}

function buildSection(
    id: string,
    readOnly: boolean | undefined,
    children: PublicationFormSection["children"] = [],
): PublicationFormSection {
    return {
        id,
        label: id,
        repeatable: true,
        ...(readOnly === undefined ? {} : { readOnly }),
        children,
    };
}

const releasedNodeId = "awardDecision.number";
const lockedNodeId = "concessionName";
const editableNodeId = "otherConcessionInformation";
const releasedSectionId = "seaBeachLocations";
const lockedSectionId = "concessionaireInfo.consortiumMembers";
const authoredSectionId = "awardCriteria";

function buildSchema(): PublicationFormSchema {
    return {
        formKey: "bg:zuchk-concession-award-notice",
        providerVersion: "v1",
        sections: [
            {
                id: "2",
                label: "2",
                repeatable: false,
                children: [
                    { kind: "node", nodeId: releasedNodeId },
                    {
                        kind: "section",
                        section: buildSection(releasedSectionId, true),
                    },
                    {
                        kind: "section",
                        section: buildSection(lockedSectionId, true),
                    },
                    {
                        kind: "section",
                        section: buildSection(authoredSectionId, undefined),
                    },
                ],
            },
        ],
        nodes: {
            [releasedNodeId]: buildNode(releasedNodeId, true),
            [lockedNodeId]: buildNode(lockedNodeId, true),
            [editableNodeId]: buildNode(editableNodeId, false),
        },
    };
}

function nestedSection(
    schema: PublicationFormSchema,
    sectionId: string,
): PublicationFormSection | undefined {
    const child = schema.sections[0]?.children.find(
        (candidate) =>
            candidate.kind === "section" && candidate.section.id === sectionId,
    );

    return child?.kind === "section" ? child.section : undefined;
}

describe("releaseReadOnly", () => {
    describe("success", () => {
        it("returns the same schema when nothing is released", () => {
            // Arrange
            const schema = buildSchema();

            // Act
            const released = releaseReadOnly(schema, {
                nodeIds: new Set(),
                sectionIds: new Set(),
            });

            // Assert
            expect(released).toBe(schema);
        });

        it("clears the baked read-only mark of a listed node only", () => {
            // Arrange
            const schema = buildSchema();

            // Act
            const released = releaseReadOnly(schema, {
                nodeIds: new Set([releasedNodeId, editableNodeId]),
                sectionIds: new Set(),
            });

            // Assert
            expect(released.nodes[releasedNodeId]?.readOnly).toBe(false);
            expect(released.nodes[lockedNodeId]?.readOnly).toBe(true);
            expect(released.nodes[editableNodeId]).toBe(
                schema.nodes[editableNodeId],
            );
            expect(schema.nodes[releasedNodeId]?.readOnly).toBe(true);
        });

        it("clears the baked read-only mark of a listed nested section only", () => {
            // Arrange
            const schema = buildSchema();

            // Act
            const released = releaseReadOnly(schema, {
                nodeIds: new Set(),
                sectionIds: new Set([releasedSectionId, authoredSectionId]),
            });

            // Assert
            expect(nestedSection(released, releasedSectionId)?.readOnly).toBe(
                false,
            );
            expect(nestedSection(released, lockedSectionId)?.readOnly).toBe(
                true,
            );
            expect(
                nestedSection(released, authoredSectionId)?.readOnly,
            ).toBeUndefined();
            expect(nestedSection(schema, releasedSectionId)?.readOnly).toBe(
                true,
            );
        });
    });
});
