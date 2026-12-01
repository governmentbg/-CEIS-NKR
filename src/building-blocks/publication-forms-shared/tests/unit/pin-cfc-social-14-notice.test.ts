import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { cn19Bindings } from "../../application/providers/eforms/bindings/cn-19.bindings";
import { pinCfcSocial14Bindings } from "../../application/providers/eforms/bindings/pin-cfc-social-14.bindings";
import { eformsProvider } from "../../application/providers/eforms/eforms-provider";
import { loadSerializationModel } from "../../application/providers/eforms/sdk/load-serialization-model";
import {
    buildCn19ConcedentOrganizationValues,
    buildCn19InitialAnswers,
    buildCn19ReadOnlyNodeKeys,
} from "../../application/providers/eforms/seeds/cn-19.seed";
import {
    buildPinCfcSocial14ConcedentOrganizationValues,
    buildPinCfcSocial14InitialAnswers,
    buildPinCfcSocial14ReadOnlyNodeKeys,
} from "../../application/providers/eforms/seeds/pin-cfc-social-14.seed";
import { serializeAnswersToUbl } from "../../application/providers/eforms/serialization/serialize-ubl";
import { cn19InstancePath } from "../../application/providers/eforms/subtypes/cn-19.rows";
import { findEformsSubtype } from "../../application/providers/eforms/subtypes/registry";
import type { ConcedentOrganizationSeedData } from "../../domain";
import type {
    PublicationFormAnswerKey,
    PublicationFormAnswers,
} from "../../domain/publication-form-answers";
import {
    answerKey,
    parseAnswerKey,
} from "../../domain/publication-form-answers";
import type { PublicationFormFieldBinding } from "../../domain/publication-form-binding";
import { findSection } from "../../domain/publication-form-pages";
import type { PublicationFormSchema } from "../../domain/publication-form-schema";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";
import {
    goldenSdkVersion,
    pinCfcSocial14GoldenAnswers,
} from "./fixtures/golden-answers";

const formKey = TedPublicationFormKey.PriorInformationNotice;
const { lot: lotInstancePath } = cn19InstancePath;

// Subtype 14 forbids the tender-receipt and request-receipt deadline pairs the
// concession notice binds, and asks for the interest-expression deadline pair
// instead.
const deadlineNodeIdsForbiddenBySubtype14 = [
    "BT-131(d)-Lot",
    "BT-131(t)-Lot",
    "BT-1311(d)-Lot",
    "BT-1311(t)-Lot",
];
const interestExpressionDeadlineBindings: readonly PublicationFormFieldBinding[] =
    [
        {
            nodeKey: answerKey("BT-630(d)-Lot", lotInstancePath),
            sourceId: "procedure.interestExpressionDeadlineDate",
        },
        {
            nodeKey: answerKey("BT-630(t)-Lot", lotInstancePath),
            sourceId: "procedure.interestExpressionDeadlineTime",
        },
    ];

const concedentOrganization: ConcedentOrganizationSeedData = {
    name: "Община Варна",
    streetAddress: "бул. Осми приморски полк 43",
    cityName: "Варна",
    postCode: "9000",
    email: "office@varna.test",
    websiteUrl: "https://varna.test",
    phoneNumber: "+359888123456",
    touchPoint: {
        serviceName: "Дирекция „Социални дейности“",
        postCode: "9001",
        email: "social@varna.test",
        phoneNumber: "+359888999888",
    },
};

// A prior-information-notice draft filled only with content fields, as a real
// submission is: the notice-header metadata is read-only and supplied by the
// provider.
const contentOnlyAnswers: PublicationFormAnswers = {
    formKey,
    providerVersion: goldenSdkVersion,
    repeatableInstances: {},
    values: {
        "BT-24-Procedure#0": "Концесия за социални услуги",
        "BT-21-Lot#0.0": "Социални услуги в общински домове",
    },
};

function bindingNodeId(binding: PublicationFormFieldBinding): string {
    return "nodeId" in binding
        ? binding.nodeId
        : parseAnswerKey(binding.nodeKey).nodeId;
}

function bindingNodeIds(
    bindings: readonly PublicationFormFieldBinding[],
): readonly string[] {
    return bindings.map(bindingNodeId);
}

function boundAnswerKeys(
    bindings: readonly PublicationFormFieldBinding[],
): readonly PublicationFormAnswerKey[] {
    return bindings.flatMap((binding) =>
        "nodeId" in binding
            ? [
                  answerKey(binding.nodeId, `${binding.parentInstancePath}.0`),
                  ...Object.keys(binding.constants ?? {}).map((nodeId) =>
                      answerKey(nodeId, `${binding.parentInstancePath}.0`),
                  ),
              ]
            : [binding.nodeKey],
    );
}

function compileSchema(): Promise<PublicationFormSchema> {
    return eformsProvider.compileSchema(formKey, goldenSdkVersion);
}

function loadModel() {
    const model = loadSerializationModel(goldenSdkVersion);
    if (!model) {
        throw new Error("Expected the vendored serialization model to load.");
    }
    return model;
}

// Whether this subtype can carry an answer for a node. eForms never lays out
// attribute fields — a currency or a unit is XML decoration on the element of
// the field it decorates — so an attribute counts as carried exactly when that
// field is.
function laysOutNode(schema: PublicationFormSchema, nodeId: string): boolean {
    if (schema.nodes[nodeId] !== undefined) {
        return true;
    }

    const decoratedFieldId = loadModel().fields[nodeId]?.attributeOf;

    return (
        decoratedFieldId !== undefined &&
        schema.nodes[decoratedFieldId] !== undefined
    );
}

function serialize(answers: PublicationFormAnswers): Promise<string> {
    const serializeOutput = eformsProvider.serializeOutput;
    if (!serializeOutput) {
        throw new Error("Expected the eForms provider to serialize output.");
    }
    return serializeOutput(answers).then((output) => output.content);
}

describe("the ted:pin-cfc-social-14 prior information notice", () => {
    describe("success", () => {
        // TED reads these four to select the notice type, and a wrong value is a
        // rejected submission rather than a validation warning.
        it("declares the subtype-14 notice-selection header TED reads", () => {
            // Act
            const subtype = findEformsSubtype(formKey);

            // Assert
            expect(subtype?.noticeId).toBe("14");
            expect(subtype?.ublRootElement).toBe("PriorInformationNotice");
            expect(subtype?.noticeHeader).toEqual({
                "BT-01-notice": "32014L0023",
                "BT-02-notice": "pin-cfc-social",
                "BT-03-notice": "competition",
                "OPP-070-notice": "14",
            });
        });

        // Asserted as a difference from subtype 19's rather than re-listed, so
        // the two opening notices stay provably the same where they describe
        // the same procedure.
        it("reuses the concession notice's bindings minus the deadline pairs it forbids, plus the interest-expression deadline pair", () => {
            // Arrange
            const sharedBindings = cn19Bindings.filter(
                (binding) =>
                    !deadlineNodeIdsForbiddenBySubtype14.includes(
                        bindingNodeId(binding),
                    ),
            );

            // Act
            const bindings = pinCfcSocial14Bindings;

            // Assert
            expect(cn19Bindings.length - sharedBindings.length).toBe(
                deadlineNodeIdsForbiddenBySubtype14.length,
            );
            expect(bindings).toEqual([
                ...sharedBindings,
                ...interestExpressionDeadlineBindings,
            ]);
        });

        it("binds neither deadline pair the concession notice binds", () => {
            // Act
            const nodeIds = bindingNodeIds(pinCfcSocial14Bindings);

            // Assert
            for (const nodeId of deadlineNodeIdsForbiddenBySubtype14) {
                expect(bindingNodeIds(cn19Bindings)).toContain(nodeId);
                expect(nodeIds).not.toContain(nodeId);
            }
        });

        // Every answer the app writes behind the author's back has to name a node
        // this subtype actually carries; anything else is serialized into a
        // notice whose own notice type forbids it.
        it("writes only answers subtype 14 lays out", async () => {
            // Arrange
            const schema = await compileSchema();
            const appOwnedKeys = [
                ...boundAnswerKeys(pinCfcSocial14Bindings),
                ...(Object.keys(
                    buildPinCfcSocial14InitialAnswers({ concedentOrganization })
                        .values,
                ) as PublicationFormAnswerKey[]),
            ];

            // Act
            const unknownNodeIds = [
                ...new Set(
                    appOwnedKeys
                        .map((key) => parseAnswerKey(key).nodeId)
                        .filter((nodeId) => !laysOutNode(schema, nodeId)),
                ),
            ];

            // Assert
            expect(appOwnedKeys.length).toBeGreaterThan(0);
            expect(unknownNodeIds).toEqual([]);
        });

        // Subtype 14 lays out every node the concession notice seeds, so the
        // layout filter the seed applies drops nothing today.
        it("seeds what the concession notice seeds, dropping no node", () => {
            // Arrange
            const seed = { concedentOrganization };

            // Act
            const seeded = buildPinCfcSocial14InitialAnswers(seed);
            const concedentValues =
                buildPinCfcSocial14ConcedentOrganizationValues(
                    concedentOrganization,
                );
            const readOnlyNodeKeys = buildPinCfcSocial14ReadOnlyNodeKeys();

            // Assert
            expect(Object.keys(seeded.values).length).toBeGreaterThan(0);
            expect(seeded).toEqual(buildCn19InitialAnswers(seed));
            expect(concedentValues).toEqual(
                buildCn19ConcedentOrganizationValues(concedentOrganization),
            );
            expect(readOnlyNodeKeys).toEqual(buildCn19ReadOnlyNodeKeys());
        });

        it("injects the subtype-14 selection header TED reads to identify the notice", async () => {
            // Act
            const xml = await serialize(contentOnlyAnswers);

            // Assert
            expect(xml).toContain(
                '<cbc:SubTypeCode listName="notice-subtype">14</cbc:SubTypeCode>',
            );
            expect(xml).toContain(
                "<cbc:RegulatoryDomain>32014L0023</cbc:RegulatoryDomain>",
            );
            expect(xml).toContain(
                '<cbc:NoticeTypeCode listName="competition">pin-cfc-social</cbc:NoticeTypeCode>',
            );
        });

        it("serializes into a PriorInformationNotice rather than a ContractNotice", async () => {
            // Act
            const xml = await serialize(contentOnlyAnswers);

            // Assert
            expect(xml).toContain(
                '<PriorInformationNotice xmlns="urn:oasis:names:specification:ubl:schema:xsd:PriorInformationNotice-2"',
            );
            expect(xml).toContain("</PriorInformationNotice>");
        });

        it("matches the committed subtype-14 reference notice byte for byte", () => {
            // Arrange
            const model = loadModel();
            const expected = readFileSync(
                join(
                    dirname(fileURLToPath(import.meta.url)),
                    "fixtures",
                    "pin-cfc-social-14-reference.xml",
                ),
                "utf8",
            );

            // Act
            const xml = serializeAnswersToUbl(
                pinCfcSocial14GoldenAnswers,
                model,
            );

            // Assert
            expect(xml).toBe(expected);
        });

        // A correction of a 14 is a 14, so the Change section stays there and
        // shows exactly when the corrigendum seed names the notice being changed.
        it("shows the corrigendum Change section only when the change-version identifier is present", async () => {
            // Act
            const schema = await compileSchema();

            // Assert
            const change = findSection(schema, "GR-Change");
            expect(change).not.toBeNull();
            expect(change?.visibleWhen).toEqual({
                op: "present",
                field: { id: "BT-758-notice", absolute: false },
            });
        });

        it("returns true for a corrigendum of the prior information notice", () => {
            // Act
            const supportsCorrigendum =
                eformsProvider.supportsCorrigendum?.(formKey);

            // Assert
            expect(supportsCorrigendum).toBe(true);
        });
    });
});
