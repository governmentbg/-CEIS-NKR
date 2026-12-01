import { describe, expect, it } from "vitest";

import {
    answerKey,
    type PublicationFormAnswers,
    type PublicationFormNode,
    type PublicationFormSection,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared/domain";
import {
    removeRepeatableInstance,
    repeatableInstanceKey,
    setRepeatableInstanceCount,
} from "../../publication-form-context";

const lotsSection: PublicationFormSection = {
    id: "lots",
    label: "Lots",
    repeatable: true,
    children: [
        { kind: "node", nodeId: "lotName" },
        { kind: "node", nodeId: "lotDuration" },
        {
            kind: "section",
            section: {
                id: "lotItems",
                label: "Items",
                repeatable: true,
                children: [{ kind: "node", nodeId: "itemName" }],
            },
        },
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

// `lotDuration` is a measure: its unit lives in a companion answer key that is
// never a child of the section, so it only reaches row removal via the node map.
const lotsNodes: Readonly<Record<string, PublicationFormNode>> = {
    lotName: node("lotName"),
    lotDuration: node("lotDuration", {
        fieldType: "number",
        unit: {
            nodeId: "lotDuration-Unit",
            options: [{ value: "MONTH", label: { en: "Month", bg: "Месец" } }],
        },
    }),
    itemName: node("itemName"),
};

function answersWith(
    values: PublicationFormAnswers["values"],
    repeatableInstances: PublicationFormAnswers["repeatableInstances"],
): PublicationFormAnswers {
    return {
        formKey: TedPublicationFormKey.ConcessionNotice,
        providerVersion: "1.14.0",
        repeatableInstances,
        values,
    };
}

describe("setRepeatableInstanceCount", () => {
    describe("success", () => {
        it("writes the count under a key scoped to the parent instance path", () => {
            // Arrange
            const answers = answersWith(
                {},
                { [repeatableInstanceKey("lotItems", "0.0")]: 1 },
            );

            // Act
            const result = setRepeatableInstanceCount(
                answers,
                "lotItems",
                "0.1",
                3,
            );

            // Assert
            expect(result.repeatableInstances).toEqual({
                [repeatableInstanceKey("lotItems", "0.0")]: 1,
                [repeatableInstanceKey("lotItems", "0.1")]: 3,
            });
        });
    });
});

describe("removeRepeatableInstance", () => {
    describe("success", () => {
        it("drops the removed row and shifts later rows down across nested values and counts", () => {
            // Arrange
            const answers = answersWith(
                {
                    [answerKey("lotName", "0")]: "root-level",
                    [answerKey("lotName", "0.0")]: "A",
                    [answerKey("lotName", "0.1")]: "B",
                    [answerKey("lotName", "0.2")]: "C",
                    [answerKey("itemName", "0.0.0")]: "a0",
                    [answerKey("itemName", "0.1.0")]: "b0",
                    [answerKey("itemName", "0.2.0")]: "c0",
                    [answerKey("itemName", "0.2.1")]: "c1",
                    [answerKey("otherSectionField", "0.0")]: "keep",
                },
                {
                    [repeatableInstanceKey("lots", "0")]: 3,
                    [repeatableInstanceKey("lotItems", "0.0")]: 1,
                    [repeatableInstanceKey("lotItems", "0.1")]: 2,
                    [repeatableInstanceKey("lotItems", "0.2")]: 3,
                    [repeatableInstanceKey("otherSection", "0.1")]: 5,
                },
            );

            // Act
            const result = removeRepeatableInstance(
                answers,
                lotsSection,
                lotsNodes,
                "0",
                1,
            );

            // Assert
            expect(result.values).toEqual({
                [answerKey("lotName", "0")]: "root-level",
                [answerKey("lotName", "0.0")]: "A",
                [answerKey("lotName", "0.1")]: "C",
                [answerKey("itemName", "0.0.0")]: "a0",
                [answerKey("itemName", "0.1.0")]: "c0",
                [answerKey("itemName", "0.1.1")]: "c1",
                [answerKey("otherSectionField", "0.0")]: "keep",
            });
            expect(result.repeatableInstances).toEqual({
                [repeatableInstanceKey("lots", "0")]: 2,
                [repeatableInstanceKey("lotItems", "0.0")]: 1,
                [repeatableInstanceKey("lotItems", "0.1")]: 3,
                [repeatableInstanceKey("otherSection", "0.1")]: 5,
            });
        });

        it("removes only the last row's data and count when the last index is removed", () => {
            // Arrange
            const answers = answersWith(
                {
                    [answerKey("lotName", "0.0")]: "A",
                    [answerKey("lotName", "0.1")]: "B",
                    [answerKey("lotName", "0.2")]: "C",
                    [answerKey("itemName", "0.2.0")]: "c0",
                },
                {
                    [repeatableInstanceKey("lots", "0")]: 3,
                    [repeatableInstanceKey("lotItems", "0.2")]: 1,
                },
            );

            // Act
            const result = removeRepeatableInstance(
                answers,
                lotsSection,
                lotsNodes,
                "0",
                2,
            );

            // Assert
            expect(result.values).toEqual({
                [answerKey("lotName", "0.0")]: "A",
                [answerKey("lotName", "0.1")]: "B",
            });
            expect(result.repeatableInstances).toEqual({
                [repeatableInstanceKey("lots", "0")]: 2,
            });
        });

        it("leaves answers belonging to sibling sections untouched", () => {
            // Arrange
            const siblingKey = answerKey("otherSectionField", "0.1");
            const answers = answersWith(
                {
                    [answerKey("lotName", "0.0")]: "A",
                    [answerKey("lotName", "0.1")]: "B",
                    [siblingKey]: "sibling",
                },
                { [repeatableInstanceKey("lots", "0")]: 2 },
            );

            // Act
            const result = removeRepeatableInstance(
                answers,
                lotsSection,
                lotsNodes,
                "0",
                0,
            );

            // Assert
            expect(result.values[siblingKey]).toBe("sibling");
            expect(result.values[answerKey("lotName", "0.0")]).toBe("B");
        });

        it("drops and shifts a measure's companion unit alongside its own value", () => {
            // Arrange
            const answers = answersWith(
                {
                    [answerKey("lotDuration", "0.0")]: "6",
                    [answerKey("lotDuration-Unit", "0.0")]: "DAY",
                    [answerKey("lotDuration", "0.1")]: "6",
                    [answerKey("lotDuration-Unit", "0.1")]: "MONTH",
                },
                { [repeatableInstanceKey("lots", "0")]: 2 },
            );

            // Act
            const result = removeRepeatableInstance(
                answers,
                lotsSection,
                lotsNodes,
                "0",
                0,
            );

            // Assert
            expect(result.values).toEqual({
                [answerKey("lotDuration", "0.0")]: "6",
                [answerKey("lotDuration-Unit", "0.0")]: "MONTH",
            });
        });

        // Removal renumbers the rows after the one dropped, which is why the
        // technical identifier is stored on the row rather than derived from its
        // position: it has to travel with its own row so a reference elsewhere
        // keeps naming the same entity.
        it("carries a row's technical identifier along when an earlier row is removed", () => {
            // Arrange
            const identityNodeId = "lotId";
            const organizations: PublicationFormSection = {
                id: "lots",
                label: "Lots",
                repeatable: true,
                identity: { nodeId: identityNodeId, scheme: "LOT" },
                children: [
                    { kind: "node", nodeId: identityNodeId },
                    { kind: "node", nodeId: "lotName" },
                ],
            };
            const answers: PublicationFormAnswers = {
                formKey: TedPublicationFormKey.ConcessionAwardNotice,
                providerVersion: "1.14.0",
                values: {
                    [answerKey(identityNodeId, "0.0")]: "LOT-0001",
                    [answerKey("lotName", "0.0")]: "First",
                    [answerKey(identityNodeId, "0.1")]: "LOT-0002",
                    [answerKey("lotName", "0.1")]: "Second",
                },
                repeatableInstances: {
                    [repeatableInstanceKey("lots", "0")]: 2,
                },
            };

            // Act
            const result = removeRepeatableInstance(
                answers,
                organizations,
                {
                    [identityNodeId]: node(identityNodeId),
                    lotName: node("lotName"),
                },
                "0",
                0,
            );

            // Assert
            expect(result.values[answerKey("lotName", "0.0")]).toBe("Second");
            expect(result.values[answerKey(identityNodeId, "0.0")]).toBe(
                "LOT-0002",
            );
        });
    });
});
