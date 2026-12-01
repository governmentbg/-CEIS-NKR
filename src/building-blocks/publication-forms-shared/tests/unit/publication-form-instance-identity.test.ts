import { describe, expect, it } from "vitest";

import {
    allocateInstanceIdentifiers,
    clearReferencesToRemovedInstances,
    type PublicationFormAnswers,
    type PublicationFormNode,
    type PublicationFormSchema,
    type PublicationFormSection,
} from "../../domain";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";

const organizationIdNodeId = "OPT-200-Organization-Company";
const organizationNameNodeId = "BT-500-Organization-Company";
const touchPointIdNodeId = "OPT-201-Organization-TouchPoint";
const touchPointNameNodeId = "BT-500-Organization-TouchPoint";
const buyerReferenceNodeId = "OPT-300-Procedure-Buyer";

const touchPoints: PublicationFormSection = {
    id: "GR-Touch-Point",
    label: "Touch point",
    repeatable: true,
    identity: { nodeId: touchPointIdNodeId, scheme: "TPO" },
    children: [
        { kind: "node", nodeId: touchPointIdNodeId },
        { kind: "node", nodeId: touchPointNameNodeId },
    ],
};

const organizations: PublicationFormSection = {
    id: "GR-Organisations",
    label: "Organisations",
    repeatable: true,
    structuralInstances: 3,
    identity: { nodeId: organizationIdNodeId, scheme: "ORG" },
    children: [
        { kind: "node", nodeId: organizationIdNodeId },
        { kind: "node", nodeId: organizationNameNodeId },
        { kind: "section", section: touchPoints },
    ],
};

function node(
    id: string,
    extra: Partial<PublicationFormNode> = {},
): PublicationFormNode {
    return {
        id,
        fieldType: "text",
        label: id,
        repeatable: false,
        readOnly: false,
        ...extra,
    };
}

// Organisations sit one level below the root, as they do in the compiled eForms
// schema, so their rows are `0.N` and a touch point's are `0.N.M`.
const schema: PublicationFormSchema = {
    formKey: TedPublicationFormKey.ConcessionAwardNotice,
    providerVersion: "1.14.0",
    sections: [
        {
            id: "GR-Parties",
            label: "Parties",
            repeatable: false,
            children: [
                { kind: "section", section: organizations },
                { kind: "node", nodeId: buyerReferenceNodeId },
            ],
        },
    ],
    nodes: {
        [organizationIdNodeId]: node(organizationIdNodeId, { hidden: true }),
        [organizationNameNodeId]: node(organizationNameNodeId),
        [buyerReferenceNodeId]: node(buyerReferenceNodeId, {
            fieldType: "select",
            referenceOptions: [
                {
                    scheme: "ORG",
                    identifierNodeId: organizationIdNodeId,
                    labelNodeId: organizationNameNodeId,
                },
            ],
        }),
    },
};

function buildAnswers(
    values: PublicationFormAnswers["values"],
    repeatableInstances: PublicationFormAnswers["repeatableInstances"] = {},
): PublicationFormAnswers {
    return {
        formKey: TedPublicationFormKey.ConcessionAwardNotice,
        providerVersion: "1.14.0",
        values,
        repeatableInstances,
    };
}

describe("allocateInstanceIdentifiers", () => {
    describe("success", () => {
        it("numbers the rows of a section that has none", () => {
            // Act
            const allocated = allocateInstanceIdentifiers(
                schema,
                organizations,
                buildAnswers({}),
                "0",
                3,
            );

            // Assert
            expect(allocated.values[`${organizationIdNodeId}#0.0`]).toBe(
                "ORG-0001",
            );
            expect(allocated.values[`${organizationIdNodeId}#0.1`]).toBe(
                "ORG-0002",
            );
            expect(allocated.values[`${organizationIdNodeId}#0.2`]).toBe(
                "ORG-0003",
            );
        });

        it("returns the answers unchanged when no row needs an identifier", () => {
            // Arrange
            const answers = buildAnswers({});

            // Act
            const allocated = allocateInstanceIdentifiers(
                schema,
                organizations,
                answers,
                "0",
                0,
            );

            // Assert
            expect(allocated).toBe(answers);
        });

        it("reads an identifier stored as a list and numbers the next row after its sequence", () => {
            // Arrange
            const storedKey = `${organizationIdNodeId}#0.0`;
            const answers = buildAnswers({ [storedKey]: ["ORG-0004"] });

            // Act
            const allocated = allocateInstanceIdentifiers(
                schema,
                organizations,
                answers,
                "0",
                2,
            );

            // Assert
            expect(allocated.values[storedKey]).toEqual(["ORG-0004"]);
            expect(allocated.values[`${organizationIdNodeId}#0.1`]).toBe(
                "ORG-0005",
            );
        });

        it("allocates the position's sequence to a row whose identifier list is empty", () => {
            // Arrange
            const answers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: [],
            });

            // Act
            const allocated = allocateInstanceIdentifiers(
                schema,
                organizations,
                answers,
                "0",
                1,
            );

            // Assert
            expect(allocated.values[`${organizationIdNodeId}#0.0`]).toBe(
                "ORG-0001",
            );
        });

        it("treats an identifier stored under another scheme as the one its position implies", () => {
            // Arrange
            const answers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "TPO-0007",
            });

            // Act
            const allocated = allocateInstanceIdentifiers(
                schema,
                organizations,
                answers,
                "0",
                2,
            );

            // Assert
            expect(allocated.values[`${organizationIdNodeId}#0.1`]).toBe(
                "ORG-0002",
            );
        });

        it("treats an identifier with a non-numeric sequence as the one its position implies", () => {
            // Arrange
            const answers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "ORG-abc",
            });

            // Act
            const allocated = allocateInstanceIdentifiers(
                schema,
                organizations,
                answers,
                "0",
                2,
            );

            // Assert
            expect(allocated.values[`${organizationIdNodeId}#0.1`]).toBe(
                "ORG-0002",
            );
        });

        it("does not reserve a sequence for an answer at a path too shallow for the section", () => {
            // Arrange
            const answers = buildAnswers({
                [`${organizationNameNodeId}#0`]: "Shallow answer",
            });

            // Act
            const allocated = allocateInstanceIdentifiers(
                schema,
                organizations,
                answers,
                "0",
                1,
            );

            // Assert
            expect(allocated.values[`${organizationIdNodeId}#0.0`]).toBe(
                "ORG-0001",
            );
        });

        it("reserves sequence one for a row path whose last segment is not numeric", () => {
            // Arrange
            const answers = buildAnswers({
                [`${organizationNameNodeId}#0.x`]: "Unnumbered row",
            });

            // Act
            const allocated = allocateInstanceIdentifiers(
                schema,
                organizations,
                answers,
                "0",
                1,
            );

            // Assert
            expect(allocated.values[`${organizationIdNodeId}#0.0`]).toBe(
                "ORG-0002",
            );
        });

        it("leaves a row that already carries an identifier untouched", () => {
            // Arrange
            const answers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "ORG-0007",
            });

            // Act
            const allocated = allocateInstanceIdentifiers(
                schema,
                organizations,
                answers,
                "0",
                2,
            );

            // Assert
            expect(allocated.values[`${organizationIdNodeId}#0.0`]).toBe(
                "ORG-0007",
            );
            expect(allocated.values[`${organizationIdNodeId}#0.1`]).toBe(
                "ORG-0008",
            );
        });

        // A freed sequence handed to a new row would inherit every reference
        // that still pointed at the row it belonged to.
        it("never reissues a sequence a removed row had taken", () => {
            // Arrange
            const answers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "ORG-0001",
                [`${organizationIdNodeId}#0.1`]: "ORG-0004",
            });

            // Act
            const allocated = allocateInstanceIdentifiers(
                schema,
                organizations,
                answers,
                "0",
                3,
            );

            // Assert
            expect(allocated.values[`${organizationIdNodeId}#0.2`]).toBe(
                "ORG-0005",
            );
        });

        // A form created before identifiers were stored has rows answering to the
        // sequence their position derives. Renaming them would break every
        // reference already pointing at them.
        it("keeps the identifier a row without one already answered to", () => {
            // Arrange
            const answers = buildAnswers(
                {
                    [`${organizationNameNodeId}#0.0`]: "Concedent",
                    [`${organizationNameNodeId}#0.1`]: "Review body",
                },
                { "GR-Organisations#0": 2 },
            );

            // Act
            const allocated = allocateInstanceIdentifiers(
                schema,
                organizations,
                answers,
                "0",
                2,
            );

            // Assert
            expect(allocated.values[`${organizationIdNodeId}#0.0`]).toBe(
                "ORG-0001",
            );
            expect(allocated.values[`${organizationIdNodeId}#0.1`]).toBe(
                "ORG-0002",
            );
        });

        it("gives a row added to a form that stored no identifiers the next free sequence", () => {
            // Arrange
            const answers = buildAnswers(
                {
                    [`${organizationNameNodeId}#0.0`]: "Concedent",
                    [`${organizationNameNodeId}#0.1`]: "Review body",
                },
                { "GR-Organisations#0": 2 },
            );

            // Act
            const allocated = allocateInstanceIdentifiers(
                schema,
                organizations,
                answers,
                "0",
                3,
            );

            // Assert
            expect(allocated.values[`${organizationIdNodeId}#0.0`]).toBe(
                "ORG-0001",
            );
            expect(allocated.values[`${organizationIdNodeId}#0.1`]).toBe(
                "ORG-0002",
            );
            expect(allocated.values[`${organizationIdNodeId}#0.2`]).toBe(
                "ORG-0003",
            );
        });

        // The rows of a nested repeatable share one scheme across every parent, so
        // the first touch point under the second organisation cannot take TPO-0001
        // just because it is the first row of its own list.
        it("does not reuse a sibling parent's derived identifier for a nested row", () => {
            // Arrange
            const answers = buildAnswers({
                [`${touchPointNameNodeId}#0.0.0`]: "Concedent service",
            });

            // Act
            const allocated = allocateInstanceIdentifiers(
                schema,
                touchPoints,
                answers,
                "0.1",
                1,
            );

            // Assert
            expect(allocated.values[`${touchPointIdNodeId}#0.1.0`]).toBe(
                "TPO-0002",
            );
        });

        it("returns the answers unchanged for a section with no identity", () => {
            // Arrange
            const answers = buildAnswers({});
            const plainSection: PublicationFormSection = {
                id: "GR-Plain",
                label: "Plain",
                repeatable: true,
                children: [],
            };

            // Act
            const allocated = allocateInstanceIdentifiers(
                schema,
                plainSection,
                answers,
                "0",
                2,
            );

            // Assert
            expect(allocated).toBe(answers);
        });
    });
});

describe("clearReferencesToRemovedInstances", () => {
    describe("success", () => {
        it("clears a multi-value reference whose every value names a removed row", () => {
            // Arrange
            const previousAnswers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "ORG-0001",
                [`${organizationIdNodeId}#0.1`]: "ORG-0002",
                [`${buyerReferenceNodeId}#0`]: ["ORG-0002"],
            });
            const answers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "ORG-0001",
                [`${buyerReferenceNodeId}#0`]: ["ORG-0002"],
            });

            // Act
            const cleared = clearReferencesToRemovedInstances(
                schema,
                previousAnswers,
                answers,
            );

            // Assert
            expect(cleared.values[`${buyerReferenceNodeId}#0`]).toBeUndefined();
        });

        it("leaves a list reference untouched when none of its values was released", () => {
            // Arrange
            const previousAnswers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "ORG-0001",
                [`${organizationIdNodeId}#0.1`]: "ORG-0002",
                [`${buyerReferenceNodeId}#0`]: ["ORG-0001"],
            });
            const answers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "ORG-0001",
                [`${buyerReferenceNodeId}#0`]: ["ORG-0001"],
            });

            // Act
            const cleared = clearReferencesToRemovedInstances(
                schema,
                previousAnswers,
                answers,
            );

            // Assert
            expect(cleared).toBe(answers);
        });

        it("clears a reference to the identifier a removed row carried", () => {
            // Arrange
            const previousAnswers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "ORG-0001",
                [`${organizationIdNodeId}#0.1`]: "ORG-0002",
                [`${buyerReferenceNodeId}#0`]: "ORG-0002",
            });
            const answers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "ORG-0001",
                [`${buyerReferenceNodeId}#0`]: "ORG-0002",
            });

            // Act
            const cleared = clearReferencesToRemovedInstances(
                schema,
                previousAnswers,
                answers,
            );

            // Assert
            expect(cleared.values[`${buyerReferenceNodeId}#0`]).toBeUndefined();
        });

        // The rows after a removed one shift down, so a surviving row answers at a
        // new path while keeping the identifier the reference names.
        it("keeps a reference to a row that survived under a new index", () => {
            // Arrange
            const previousAnswers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "ORG-0001",
                [`${organizationIdNodeId}#0.1`]: "ORG-0002",
                [`${buyerReferenceNodeId}#0`]: "ORG-0002",
            });
            const answers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "ORG-0002",
                [`${buyerReferenceNodeId}#0`]: "ORG-0002",
            });

            // Act
            const cleared = clearReferencesToRemovedInstances(
                schema,
                previousAnswers,
                answers,
            );

            // Assert
            expect(cleared.values[`${buyerReferenceNodeId}#0`]).toBe(
                "ORG-0002",
            );
        });

        it("drops only the removed identifier from a multi-value reference", () => {
            // Arrange
            const previousAnswers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "ORG-0001",
                [`${organizationIdNodeId}#0.1`]: "ORG-0002",
                [`${buyerReferenceNodeId}#0`]: ["ORG-0001", "ORG-0002"],
            });
            const answers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "ORG-0001",
                [`${buyerReferenceNodeId}#0`]: ["ORG-0001", "ORG-0002"],
            });

            // Act
            const cleared = clearReferencesToRemovedInstances(
                schema,
                previousAnswers,
                answers,
            );

            // Assert
            expect(cleared.values[`${buyerReferenceNodeId}#0`]).toEqual([
                "ORG-0001",
            ]);
        });

        // A form created before identifiers were stored has rows answering to the
        // sequence their position derives, and those references are just as real.
        it("clears a reference to a removed row that stored no identifier", () => {
            // Arrange
            const previousAnswers = buildAnswers({
                [`${organizationNameNodeId}#0.0`]: "Concedent",
                [`${organizationNameNodeId}#0.1`]: "Review body",
                [`${buyerReferenceNodeId}#0`]: "ORG-0002",
            });
            const answers = buildAnswers({
                [`${organizationNameNodeId}#0.0`]: "Concedent",
                [`${buyerReferenceNodeId}#0`]: "ORG-0002",
            });

            // Act
            const cleared = clearReferencesToRemovedInstances(
                schema,
                previousAnswers,
                answers,
            );

            // Assert
            expect(cleared.values[`${buyerReferenceNodeId}#0`]).toBeUndefined();
        });

        it("leaves an answer that is not a reference field untouched", () => {
            // Arrange
            const previousAnswers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "ORG-0001",
                [`${organizationIdNodeId}#0.1`]: "ORG-0002",
                [`${organizationNameNodeId}#0.0`]: "ORG-0002",
            });
            const answers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "ORG-0001",
                [`${organizationNameNodeId}#0.0`]: "ORG-0002",
            });

            // Act
            const cleared = clearReferencesToRemovedInstances(
                schema,
                previousAnswers,
                answers,
            );

            // Assert
            expect(cleared.values[`${organizationNameNodeId}#0.0`]).toBe(
                "ORG-0002",
            );
        });

        it("returns the answers unchanged when no identifier was released", () => {
            // Arrange
            const previousAnswers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "ORG-0001",
                [`${buyerReferenceNodeId}#0`]: "ORG-0001",
            });
            const answers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "ORG-0001",
                [`${organizationNameNodeId}#0.0`]: "Concedent",
                [`${buyerReferenceNodeId}#0`]: "ORG-0001",
            });

            // Act
            const cleared = clearReferencesToRemovedInstances(
                schema,
                previousAnswers,
                answers,
            );

            // Assert
            expect(cleared).toBe(answers);
        });

        // Removing the highest row frees its sequence, so the next row added takes
        // it back: what must not survive the removal is a reference still naming
        // it, which would silently come to mean the new row.
        it("leaves no reference behind for a sequence a later row is reissued", () => {
            // Arrange
            const previousAnswers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "ORG-0001",
                [`${organizationIdNodeId}#0.1`]: "ORG-0002",
                [`${organizationIdNodeId}#0.2`]: "ORG-0003",
                [`${buyerReferenceNodeId}#0`]: "ORG-0003",
            });
            const answers = buildAnswers({
                [`${organizationIdNodeId}#0.0`]: "ORG-0001",
                [`${organizationIdNodeId}#0.1`]: "ORG-0002",
                [`${buyerReferenceNodeId}#0`]: "ORG-0003",
            });

            // Act
            const cleared = clearReferencesToRemovedInstances(
                schema,
                previousAnswers,
                answers,
            );
            const reallocated = allocateInstanceIdentifiers(
                schema,
                organizations,
                cleared,
                "0",
                3,
            );

            // Assert
            expect(reallocated.values[`${organizationIdNodeId}#0.2`]).toBe(
                "ORG-0003",
            );
            expect(
                reallocated.values[`${buyerReferenceNodeId}#0`],
            ).toBeUndefined();
        });
    });
});
