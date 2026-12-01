import { describe, expect, it } from "vitest";

import { str } from "../../../application/localization/keywords";
import type { Translator } from "../../../application/localization/translator-core";
import {
    answerKey,
    type PublicationFormAnswers,
    repeatableInstanceKey,
} from "../../domain/publication-form-answers";
import { diffPublicationFormAnswers } from "../../domain/publication-form-answers-diff";
import type {
    PublicationFormNode,
    PublicationFormSchema,
    PublicationFormSection,
} from "../../domain/publication-form-schema";

const translate: Translator = (key, values) =>
    values ? `${key}(${JSON.stringify(values)})` : key;

function textNode(
    id: string,
    overrides: Partial<PublicationFormNode> = {},
): PublicationFormNode {
    return {
        id,
        fieldType: "text",
        label: `${id}-label`,
        repeatable: false,
        readOnly: false,
        hidden: false,
        ...overrides,
    };
}

const contactsSection: PublicationFormSection = {
    id: "contacts",
    label: "contacts-label",
    repeatable: true,
    identity: { nodeId: "contactId", scheme: "CONTACT" },
    children: [{ kind: "node", nodeId: "contactName" }],
};

const lotsSection: PublicationFormSection = {
    id: "lots",
    label: "lots-label",
    repeatable: true,
    children: [{ kind: "node", nodeId: "lotName" }],
};

// Mirrors a real eForms shape: a non-repeatable wrapper (e.g. "Buyer and
// service provider") whose children mix a plain field with a nested
// repeatable section (e.g. "Contracting authority") and another field after
// it — the shape that exposed both the field/group ordering bug and a
// missing-heading regression for non-repeatable sections.
const generalSection: PublicationFormSection = {
    id: "general",
    label: "general-label",
    repeatable: false,
    children: [
        { kind: "node", nodeId: "name" },
        { kind: "section", section: contactsSection },
        { kind: "section", section: lotsSection },
        { kind: "node", nodeId: "changeReason" },
        { kind: "node", nodeId: "controller" },
        { kind: "node", nodeId: "conditionallyHidden" },
    ],
};

const schema: PublicationFormSchema = {
    formKey: "test-form",
    providerVersion: "v1",
    sections: [generalSection],
    nodes: {
        name: textNode("name"),
        contactId: textNode("contactId", { hidden: true }),
        contactName: textNode("contactName"),
        lotName: textNode("lotName"),
        changeReason: textNode("changeReason"),
        controller: textNode("controller"),
        // Visible only while "controller" answers "on" — matches the print
        // model and UBL serializer's handling of a `visibleWhen`-gated field.
        conditionallyHidden: textNode("conditionallyHidden", {
            constraints: {
                visibleWhen: {
                    op: "eq",
                    field: { id: "controller", absolute: false },
                    value: "on",
                },
            },
        }),
    },
};

function buildAnswers(
    values: Record<string, string>,
    repeatableInstances: Record<string, number>,
): PublicationFormAnswers {
    const keyedValues: Record<string, string> = {};

    for (const [key, value] of Object.entries(values)) {
        keyedValues[key] = value;
    }

    return {
        formKey: "test-form",
        providerVersion: "v1",
        values: keyedValues,
        repeatableInstances,
    };
}

describe("diffPublicationFormAnswers", () => {
    describe("success", () => {
        it("returns no diff for two structurally identical answers", () => {
            // Arrange
            const answers = buildAnswers(
                { [answerKey("name", "0")]: "Same name" },
                {},
            );

            // Act
            const result = diffPublicationFormAnswers({
                schema,
                oldAnswers: answers,
                newAnswers: answers,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result).toEqual({ entries: [] });
        });

        it("files each change under its own point number, or its nearest numbered section's", () => {
            // Arrange
            const numberedSchema: PublicationFormSchema = {
                ...schema,
                sections: [
                    {
                        ...generalSection,
                        pointNumber: "2",
                        children: [
                            { kind: "node", nodeId: "name" },
                            {
                                kind: "section",
                                section: { ...lotsSection, pointNumber: "2.5" },
                            },
                        ],
                    },
                ],
                nodes: {
                    ...schema.nodes,
                    name: textNode("name", { pointNumber: "2.1" }),
                },
            };
            const oldAnswers = buildAnswers(
                {
                    [answerKey("name", "0")]: "Old name",
                    [answerKey("lotName", "0.0")]: "Old lot",
                },
                {},
            );
            const newAnswers = buildAnswers(
                {
                    [answerKey("name", "0")]: "New name",
                    [answerKey("lotName", "0.0")]: "New lot",
                },
                {},
            );

            // Act
            const result = diffPublicationFormAnswers({
                schema: numberedSchema,
                oldAnswers,
                newAnswers,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.entries).toEqual([
                {
                    kind: "group",
                    pointNumber: "2",
                    heading: "general-label",
                    countChangeMessage: null,
                    entries: [
                        {
                            kind: "field",
                            pointNumber: "2.1",
                            label: "name-label",
                            oldValue: "Old name",
                            newValue: "New name",
                        },
                        {
                            kind: "group",
                            pointNumber: "2.5",
                            heading: "lots-label",
                            countChangeMessage: null,
                            entries: [
                                {
                                    kind: "field",
                                    pointNumber: "2.5",
                                    label: "lotName-label",
                                    oldValue: "Old lot",
                                    newValue: "New lot",
                                },
                            ],
                        },
                    ],
                },
            ]);
        });

        it("wraps a changed field in its non-repeatable section's heading", () => {
            // Arrange
            const oldAnswers = buildAnswers(
                { [answerKey("name", "0")]: "Old name" },
                {},
            );
            const newAnswers = buildAnswers(
                { [answerKey("name", "0")]: "New name" },
                {},
            );

            // Act
            const result = diffPublicationFormAnswers({
                schema,
                oldAnswers,
                newAnswers,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.entries).toEqual([
                {
                    kind: "group",
                    pointNumber: null,
                    heading: "general-label",
                    entries: [
                        {
                            kind: "field",
                            pointNumber: null,
                            label: "name-label",
                            oldValue: "Old name",
                            newValue: "New name",
                        },
                    ],
                    countChangeMessage: null,
                },
            ]);
        });

        it("matches a reordered repeatable instance by its identity field", () => {
            // Arrange
            const oldAnswers = buildAnswers(
                {
                    [answerKey("contactId", "0.0")]: "C1",
                    [answerKey("contactName", "0.0")]: "Alice",
                    [answerKey("contactId", "0.1")]: "C2",
                    [answerKey("contactName", "0.1")]: "Bob",
                },
                { [repeatableInstanceKey("contacts", "0")]: 2 },
            );
            const newAnswers = buildAnswers(
                {
                    [answerKey("contactId", "0.0")]: "C2",
                    [answerKey("contactName", "0.0")]: "Bob updated",
                    [answerKey("contactId", "0.1")]: "C1",
                    [answerKey("contactName", "0.1")]: "Alice",
                },
                { [repeatableInstanceKey("contacts", "0")]: 2 },
            );

            // Act
            const result = diffPublicationFormAnswers({
                schema,
                oldAnswers,
                newAnswers,
                locale: "bg",
                translate,
            });

            // Assert: only the identity-matched C2 row changed, despite the
            // reorder, and it nests under its non-repeatable parent's heading
            expect(result.entries).toEqual([
                {
                    kind: "group",
                    pointNumber: null,
                    heading: "general-label",
                    entries: [
                        {
                            kind: "group",
                            pointNumber: null,
                            heading: "contacts-label",
                            entries: [
                                {
                                    kind: "field",
                                    pointNumber: null,
                                    label: "contactName-label",
                                    oldValue: "Bob",
                                    newValue: "Bob updated",
                                },
                            ],
                            countChangeMessage: null,
                        },
                    ],
                    countChangeMessage: null,
                },
            ]);
        });

        it("emits only a count-changed message when a no-identity repeatable's count changes", () => {
            // Arrange
            const oldAnswers = buildAnswers(
                { [answerKey("lotName", "0.0")]: "Lot A" },
                { [repeatableInstanceKey("lots", "0")]: 1 },
            );
            const newAnswers = buildAnswers(
                {
                    [answerKey("lotName", "0.0")]: "Lot A",
                    [answerKey("lotName", "0.1")]: "Lot B",
                },
                { [repeatableInstanceKey("lots", "0")]: 2 },
            );

            // Act
            const result = diffPublicationFormAnswers({
                schema,
                oldAnswers,
                newAnswers,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.entries).toEqual([
                {
                    kind: "group",
                    pointNumber: null,
                    heading: "general-label",
                    entries: [
                        {
                            kind: "group",
                            pointNumber: null,
                            heading: "lots-label",
                            entries: [],
                            countChangeMessage: translate(
                                str.publicationForms.diff.instanceCountChanged,
                                { oldCount: 1, newCount: 2 },
                            ),
                        },
                    ],
                    countChangeMessage: null,
                },
            ]);
        });

        it("keeps a field after a repeatable section's group in schema order", () => {
            // Arrange
            const oldAnswers = buildAnswers(
                {
                    [answerKey("lotName", "0.0")]: "Lot A",
                    [answerKey("changeReason", "0")]: "Old reason",
                },
                { [repeatableInstanceKey("lots", "0")]: 1 },
            );
            const newAnswers = buildAnswers(
                {
                    [answerKey("lotName", "0.0")]: "Lot A updated",
                    [answerKey("changeReason", "0")]: "New reason",
                },
                { [repeatableInstanceKey("lots", "0")]: 1 },
            );

            // Act
            const result = diffPublicationFormAnswers({
                schema,
                oldAnswers,
                newAnswers,
                locale: "bg",
                translate,
            });

            // Assert: "lots" comes before "changeReason" in the schema, so its
            // group must come before the changeReason field here too — not
            // after it, as it would if fields and groups were collected into
            // two separate arrays.
            expect(result.entries).toEqual([
                {
                    kind: "group",
                    pointNumber: null,
                    heading: "general-label",
                    entries: [
                        {
                            kind: "group",
                            pointNumber: null,
                            heading: "lots-label",
                            entries: [
                                {
                                    kind: "field",
                                    pointNumber: null,
                                    label: "lotName-label",
                                    oldValue: "Lot A",
                                    newValue: "Lot A updated",
                                },
                            ],
                            countChangeMessage: null,
                        },
                        {
                            kind: "field",
                            pointNumber: null,
                            label: "changeReason-label",
                            oldValue: "Old reason",
                            newValue: "New reason",
                        },
                    ],
                    countChangeMessage: null,
                },
            ]);
        });

        it("reports a change in row 0 of a repeatable whose count was never written", () => {
            // Arrange: no repeatableInstanceKey("lots", "0") entry in either
            // snapshot, mirroring a section whose count is written only once
            // the author adds a second row
            const oldAnswers = buildAnswers(
                { [answerKey("lotName", "0.0")]: "Lot A" },
                {},
            );
            const newAnswers = buildAnswers(
                { [answerKey("lotName", "0.0")]: "Lot A updated" },
                {},
            );

            // Act
            const result = diffPublicationFormAnswers({
                schema,
                oldAnswers,
                newAnswers,
                locale: "bg",
                translate,
            });

            // Assert: the unwritten count is treated as one instance, not
            // zero, so the change to row 0 is not silently dropped
            expect(result.entries).toEqual([
                {
                    kind: "group",
                    pointNumber: null,
                    heading: "general-label",
                    entries: [
                        {
                            kind: "group",
                            pointNumber: null,
                            heading: "lots-label",
                            entries: [
                                {
                                    kind: "field",
                                    pointNumber: null,
                                    label: "lotName-label",
                                    oldValue: "Lot A",
                                    newValue: "Lot A updated",
                                },
                            ],
                            countChangeMessage: null,
                        },
                    ],
                    countChangeMessage: null,
                },
            ]);
        });

        it("matches an identity value with surrounding whitespace to its trimmed counterpart", () => {
            // Arrange
            const oldAnswers = buildAnswers(
                {
                    [answerKey("contactId", "0.0")]: "C1",
                    [answerKey("contactName", "0.0")]: "Alice",
                },
                { [repeatableInstanceKey("contacts", "0")]: 1 },
            );
            const newAnswers = buildAnswers(
                {
                    [answerKey("contactId", "0.0")]: " C1 ",
                    [answerKey("contactName", "0.0")]: "Alice updated",
                },
                { [repeatableInstanceKey("contacts", "0")]: 1 },
            );

            // Act
            const result = diffPublicationFormAnswers({
                schema,
                oldAnswers,
                newAnswers,
                locale: "bg",
                translate,
            });

            // Assert: "C1" and " C1 " are the same identity, so the row is
            // compared rather than reported as removed and added
            expect(result.entries).toEqual([
                {
                    kind: "group",
                    pointNumber: null,
                    heading: "general-label",
                    entries: [
                        {
                            kind: "group",
                            pointNumber: null,
                            heading: "contacts-label",
                            entries: [
                                {
                                    kind: "field",
                                    pointNumber: null,
                                    label: "contactName-label",
                                    oldValue: "Alice",
                                    newValue: "Alice updated",
                                },
                            ],
                            countChangeMessage: null,
                        },
                    ],
                    countChangeMessage: null,
                },
            ]);
        });

        it("matches identity-less contact rows positionally instead of dropping them", () => {
            // Arrange: neither snapshot answered "contactId" for row 0, so
            // identity-based matching alone would neither compare nor report it
            const oldAnswers = buildAnswers(
                { [answerKey("contactName", "0.0")]: "Bob" },
                { [repeatableInstanceKey("contacts", "0")]: 1 },
            );
            const newAnswers = buildAnswers(
                { [answerKey("contactName", "0.0")]: "Bob updated" },
                { [repeatableInstanceKey("contacts", "0")]: 1 },
            );

            // Act
            const result = diffPublicationFormAnswers({
                schema,
                oldAnswers,
                newAnswers,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.entries).toEqual([
                {
                    kind: "group",
                    pointNumber: null,
                    heading: "general-label",
                    entries: [
                        {
                            kind: "group",
                            pointNumber: null,
                            heading: "contacts-label",
                            entries: [
                                {
                                    kind: "field",
                                    pointNumber: null,
                                    label: "contactName-label",
                                    oldValue: "Bob",
                                    newValue: "Bob updated",
                                },
                            ],
                            countChangeMessage: null,
                        },
                    ],
                    countChangeMessage: null,
                },
            ]);
        });

        it("reports an identity-less contact row added beyond the matched rows", () => {
            // Arrange: row 0 keeps the same identity on both sides; row 1 is
            // new and never answered "contactId"
            const oldAnswers = buildAnswers(
                {
                    [answerKey("contactId", "0.0")]: "C1",
                    [answerKey("contactName", "0.0")]: "Alice",
                },
                { [repeatableInstanceKey("contacts", "0")]: 1 },
            );
            const newAnswers = buildAnswers(
                {
                    [answerKey("contactId", "0.0")]: "C1",
                    [answerKey("contactName", "0.0")]: "Alice",
                    [answerKey("contactName", "0.1")]: "Charlie",
                },
                { [repeatableInstanceKey("contacts", "0")]: 2 },
            );

            // Act
            const result = diffPublicationFormAnswers({
                schema,
                oldAnswers,
                newAnswers,
                locale: "bg",
                translate,
            });

            // Assert: row 0 is unchanged once matched by identity, and the
            // unidentified new row is reported as added rather than ignored
            expect(result.entries).toEqual([
                {
                    kind: "group",
                    pointNumber: null,
                    heading: "general-label",
                    entries: [
                        {
                            kind: "group",
                            pointNumber: null,
                            heading: `contacts-label — ${str.publicationForms.diff.instanceAdded}`,
                            entries: [],
                            countChangeMessage: null,
                        },
                    ],
                    countChangeMessage: null,
                },
            ]);
        });

        it("ignores a stale value on a node hidden by visibleWhen in both snapshots", () => {
            // Arrange: "controller" stays "off" on both sides, so
            // "conditionallyHidden" stays hidden even though its stored value
            // changed underneath it
            const oldAnswers = buildAnswers(
                {
                    [answerKey("controller", "0")]: "off",
                    [answerKey("conditionallyHidden", "0")]: "old stale value",
                },
                {},
            );
            const newAnswers = buildAnswers(
                {
                    [answerKey("controller", "0")]: "off",
                    [answerKey("conditionallyHidden", "0")]: "new stale value",
                },
                {},
            );

            // Act
            const result = diffPublicationFormAnswers({
                schema,
                oldAnswers,
                newAnswers,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.entries).toEqual([]);
        });

        it("reports a node's change once visibleWhen turns true in the new snapshot, with no stale old value", () => {
            // Arrange: the old snapshot stores a value under the node that its
            // own predicate hid, so that notice never showed it
            const oldAnswers = buildAnswers(
                {
                    [answerKey("controller", "0")]: "off",
                    [answerKey("conditionallyHidden", "0")]: "old stale value",
                },
                {},
            );
            const newAnswers = buildAnswers(
                {
                    [answerKey("controller", "0")]: "on",
                    [answerKey("conditionallyHidden", "0")]: "new value",
                },
                {},
            );

            // Act
            const result = diffPublicationFormAnswers({
                schema,
                oldAnswers,
                newAnswers,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.entries).toEqual([
                {
                    kind: "group",
                    pointNumber: null,
                    heading: "general-label",
                    entries: [
                        {
                            kind: "field",
                            pointNumber: null,
                            label: "controller-label",
                            oldValue: "off",
                            newValue: "on",
                        },
                        {
                            kind: "field",
                            pointNumber: null,
                            label: "conditionallyHidden-label",
                            oldValue: "",
                            newValue: "new value",
                        },
                    ],
                    countChangeMessage: null,
                },
            ]);
        });

        it("reports a node hidden by visibleWhen in the new snapshot as emptied, not as its stale value", () => {
            // Arrange
            const oldAnswers = buildAnswers(
                {
                    [answerKey("controller", "0")]: "on",
                    [answerKey("conditionallyHidden", "0")]: "same value",
                },
                {},
            );
            const newAnswers = buildAnswers(
                {
                    [answerKey("controller", "0")]: "off",
                    [answerKey("conditionallyHidden", "0")]: "same value",
                },
                {},
            );

            // Act
            const result = diffPublicationFormAnswers({
                schema,
                oldAnswers,
                newAnswers,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.entries).toEqual([
                {
                    kind: "group",
                    pointNumber: null,
                    heading: "general-label",
                    entries: [
                        {
                            kind: "field",
                            pointNumber: null,
                            label: "controller-label",
                            oldValue: "on",
                            newValue: "off",
                        },
                        {
                            kind: "field",
                            pointNumber: null,
                            label: "conditionallyHidden-label",
                            oldValue: "same value",
                            newValue: "",
                        },
                    ],
                    countChangeMessage: null,
                },
            ]);
        });

        it("skips changed values on hidden and unknown nodes", () => {
            // Arrange
            const hiddenSchema: PublicationFormSchema = {
                formKey: "test-form",
                providerVersion: "v1",
                sections: [
                    {
                        id: "internal",
                        label: "internal-label",
                        repeatable: false,
                        children: [
                            { kind: "node", nodeId: "secret" },
                            { kind: "node", nodeId: "unknown" },
                        ],
                    },
                ],
                nodes: { secret: textNode("secret", { hidden: true }) },
            };
            const oldAnswers = buildAnswers(
                {
                    [answerKey("secret", "0")]: "old secret",
                    [answerKey("unknown", "0")]: "old unknown",
                },
                {},
            );
            const newAnswers = buildAnswers(
                {
                    [answerKey("secret", "0")]: "new secret",
                    [answerKey("unknown", "0")]: "new unknown",
                },
                {},
            );

            // Act
            const result = diffPublicationFormAnswers({
                schema: hiddenSchema,
                oldAnswers,
                newAnswers,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result).toEqual({ entries: [] });
        });

        it("numbers the heading of a changed row in a multi-row repeatable without identity", () => {
            // Arrange
            const lotCount = { [repeatableInstanceKey("lots", "0")]: 2 };
            const oldAnswers = buildAnswers(
                {
                    [answerKey("lotName", "0.0")]: "Lot A",
                    [answerKey("lotName", "0.1")]: "Lot B",
                },
                lotCount,
            );
            const newAnswers = buildAnswers(
                {
                    [answerKey("lotName", "0.0")]: "Lot A",
                    [answerKey("lotName", "0.1")]: "Lot B updated",
                },
                lotCount,
            );

            // Act
            const result = diffPublicationFormAnswers({
                schema,
                oldAnswers,
                newAnswers,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.entries).toEqual([
                {
                    kind: "group",
                    pointNumber: null,
                    heading: "general-label",
                    entries: [
                        {
                            kind: "group",
                            pointNumber: null,
                            heading: "lots-label 2",
                            entries: [
                                {
                                    kind: "field",
                                    pointNumber: null,
                                    label: "lotName-label",
                                    oldValue: "Lot B",
                                    newValue: "Lot B updated",
                                },
                            ],
                            countChangeMessage: null,
                        },
                    ],
                    countChangeMessage: null,
                },
            ]);
        });

        it("reports a contact whose identity disappeared as removed and the new identity as added", () => {
            // Arrange
            const contactCount = {
                [repeatableInstanceKey("contacts", "0")]: 1,
            };
            const oldAnswers = buildAnswers(
                {
                    [answerKey("contactId", "0.0")]: "C1",
                    [answerKey("contactName", "0.0")]: "Alice",
                },
                contactCount,
            );
            const newAnswers = buildAnswers(
                {
                    [answerKey("contactId", "0.0")]: "C2",
                    [answerKey("contactName", "0.0")]: "Bob",
                },
                contactCount,
            );

            // Act
            const result = diffPublicationFormAnswers({
                schema,
                oldAnswers,
                newAnswers,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.entries).toEqual([
                {
                    kind: "group",
                    pointNumber: null,
                    heading: "general-label",
                    entries: [
                        {
                            kind: "group",
                            pointNumber: null,
                            heading: `contacts-label — ${str.publicationForms.diff.instanceRemoved}`,
                            entries: [],
                            countChangeMessage: null,
                        },
                        {
                            kind: "group",
                            pointNumber: null,
                            heading: `contacts-label — ${str.publicationForms.diff.instanceAdded}`,
                            entries: [],
                            countChangeMessage: null,
                        },
                    ],
                    countChangeMessage: null,
                },
            ]);
        });

        it("reports an identity-less contact row removed beyond the matched rows", () => {
            // Arrange
            const oldAnswers = buildAnswers(
                {
                    [answerKey("contactId", "0.0")]: "C1",
                    [answerKey("contactName", "0.0")]: "Alice",
                    [answerKey("contactName", "0.1")]: "Charlie",
                },
                { [repeatableInstanceKey("contacts", "0")]: 2 },
            );
            const newAnswers = buildAnswers(
                {
                    [answerKey("contactId", "0.0")]: "C1",
                    [answerKey("contactName", "0.0")]: "Alice",
                },
                { [repeatableInstanceKey("contacts", "0")]: 1 },
            );

            // Act
            const result = diffPublicationFormAnswers({
                schema,
                oldAnswers,
                newAnswers,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.entries).toEqual([
                {
                    kind: "group",
                    pointNumber: null,
                    heading: "general-label",
                    entries: [
                        {
                            kind: "group",
                            pointNumber: null,
                            heading: `contacts-label — ${str.publicationForms.diff.instanceRemoved}`,
                            entries: [],
                            countChangeMessage: null,
                        },
                    ],
                    countChangeMessage: null,
                },
            ]);
        });

        it("matches a multi-value identity by its first value", () => {
            // Arrange
            const contactCount = {
                [repeatableInstanceKey("contacts", "0")]: 1,
            };
            const oldAnswers: PublicationFormAnswers = {
                formKey: "test-form",
                providerVersion: "v1",
                values: {
                    [answerKey("contactId", "0.0")]: ["C1", "C9"],
                    [answerKey("contactName", "0.0")]: "Alice",
                },
                repeatableInstances: contactCount,
            };
            const newAnswers = buildAnswers(
                {
                    [answerKey("contactId", "0.0")]: "C1",
                    [answerKey("contactName", "0.0")]: "Alice updated",
                },
                contactCount,
            );

            // Act
            const result = diffPublicationFormAnswers({
                schema,
                oldAnswers,
                newAnswers,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.entries).toEqual([
                {
                    kind: "group",
                    pointNumber: null,
                    heading: "general-label",
                    entries: [
                        {
                            kind: "group",
                            pointNumber: null,
                            heading: "contacts-label",
                            entries: [
                                {
                                    kind: "field",
                                    pointNumber: null,
                                    label: "contactName-label",
                                    oldValue: "Alice",
                                    newValue: "Alice updated",
                                },
                            ],
                            countChangeMessage: null,
                        },
                    ],
                    countChangeMessage: null,
                },
            ]);
        });

        it("matches a contact with a blank identity positionally like an unanswered one", () => {
            // Arrange
            const contactCount = {
                [repeatableInstanceKey("contacts", "0")]: 1,
            };
            const oldAnswers = buildAnswers(
                {
                    [answerKey("contactId", "0.0")]: "   ",
                    [answerKey("contactName", "0.0")]: "Bob",
                },
                contactCount,
            );
            const newAnswers = buildAnswers(
                { [answerKey("contactName", "0.0")]: "Bob updated" },
                contactCount,
            );

            // Act
            const result = diffPublicationFormAnswers({
                schema,
                oldAnswers,
                newAnswers,
                locale: "bg",
                translate,
            });

            // Assert
            expect(result.entries).toEqual([
                {
                    kind: "group",
                    pointNumber: null,
                    heading: "general-label",
                    entries: [
                        {
                            kind: "group",
                            pointNumber: null,
                            heading: "contacts-label",
                            entries: [
                                {
                                    kind: "field",
                                    pointNumber: null,
                                    label: "contactName-label",
                                    oldValue: "Bob",
                                    newValue: "Bob updated",
                                },
                            ],
                            countChangeMessage: null,
                        },
                    ],
                    countChangeMessage: null,
                },
            ]);
        });
    });
});
