import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { can32Bindings } from "../../application/providers/eforms/bindings/can-32.bindings";
import { canSocial35Bindings } from "../../application/providers/eforms/bindings/can-social-35.bindings";
import { eformsProvider } from "../../application/providers/eforms/eforms-provider";
import { loadSerializationModel } from "../../application/providers/eforms/sdk/load-serialization-model";
import {
    buildCan32ConcedentOrganizationValues,
    buildCan32InitialAnswers,
    buildCan32ReadOnlyNodeKeys,
} from "../../application/providers/eforms/seeds/can-32.seed";
import {
    buildCanSocial35ConcedentOrganizationValues,
    buildCanSocial35InitialAnswers,
    buildCanSocial35ReadOnlyNodeKeys,
} from "../../application/providers/eforms/seeds/can-social-35.seed";
import { serializeAnswersToUbl } from "../../application/providers/eforms/serialization/serialize-ubl";
import { can32InstancePath } from "../../application/providers/eforms/subtypes/can-32.rows";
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
import type { PublicationFormSchema } from "../../domain/publication-form-schema";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";
import {
    canSocial35GoldenAnswers,
    goldenSdkVersion,
} from "./fixtures/golden-answers";

const formKey = TedPublicationFormKey.ConcessionLightRegimeAwardNotice;
const gpaCoverageNodeId = "BT-115-Lot";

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

// A light-regime award-notice draft filled only with content fields, as a real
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

function compileAwardNoticeSchema(): Promise<PublicationFormSchema> {
    return eformsProvider.compileSchema(
        TedPublicationFormKey.ConcessionAwardNotice,
        goldenSdkVersion,
    );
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

describe("the ted:can-social-35 light-regime award notice", () => {
    describe("success", () => {
        // TED reads these four to select the notice type, and a wrong value is a
        // rejected submission rather than a validation warning.
        it("declares the subtype-35 notice-selection header TED reads", () => {
            // Act
            const subtype = findEformsSubtype(formKey);

            // Assert
            expect(subtype?.noticeId).toBe("35");
            expect(subtype?.ublRootElement).toBe("ContractAwardNotice");
            expect(subtype?.noticeHeader).toEqual({
                "BT-01-notice": "32014L0023",
                "BT-02-notice": "can-social",
                "BT-03-notice": "result",
                "OPP-070-notice": "35",
            });
        });

        // The same array, not an equal copy: a copy would drift the first time
        // one of the two award notices is corrected.
        it("reuses the award notice's bindings outright", () => {
            // Act
            const bindings = canSocial35Bindings;

            // Assert
            expect(bindings).toBe(can32Bindings);
        });

        // Subtype 35 lays out every node the award notice seeds, so the layout
        // filter the seed applies drops nothing today.
        it("seeds what the award notice seeds, dropping no node", () => {
            // Arrange
            const seed = { concedentOrganization };

            // Act
            const seeded = buildCanSocial35InitialAnswers(seed);
            const concedentValues = buildCanSocial35ConcedentOrganizationValues(
                concedentOrganization,
            );
            const readOnlyNodeKeys = buildCanSocial35ReadOnlyNodeKeys();

            // Assert
            expect(Object.keys(seeded.values).length).toBeGreaterThan(0);
            expect(seeded).toEqual(buildCan32InitialAnswers(seed));
            expect(concedentValues).toEqual(
                buildCan32ConcedentOrganizationValues(concedentOrganization),
            );
            expect(readOnlyNodeKeys).toEqual(buildCan32ReadOnlyNodeKeys());
        });

        // Every answer the app writes behind the author's back has to name a node
        // this subtype actually carries; anything else is serialized into a
        // notice whose own notice type forbids it.
        it("writes only answers subtype 35 lays out", async () => {
            // Arrange
            const schema = await compileSchema();
            const appOwnedKeys = [
                ...boundAnswerKeys(canSocial35Bindings),
                ...(Object.keys(
                    buildCanSocial35InitialAnswers({ concedentOrganization })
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

        // Subtype 35 is the award notice's field set minus the GPA coverage
        // statement, which the award notice leaves author-entered and does not
        // bind — so nothing the app writes depends on it.
        it("leaves out the GPA coverage statement the award notice lays out", async () => {
            // Arrange
            const awardNoticeSchema = await compileAwardNoticeSchema();

            // Act
            const schema = await compileSchema();

            // Assert
            expect(schema.nodes[gpaCoverageNodeId]).toBeUndefined();
            expect(awardNoticeSchema.nodes[gpaCoverageNodeId]?.fieldType).toBe(
                "select",
            );
        });

        // Subtype 35 forbids the tendering-party leader flag for a
        // single-member party (TED rule BR-OPT-00170), and this register always
        // seeds exactly one tenderer.
        it("seeds no tendering-party leader flag subtype 35 forbids for a single tenderer", () => {
            // Arrange
            const tenderingPartyLeaderKey = answerKey(
                "OPT-170-Tenderer",
                can32InstancePath.tenderer,
            );

            // Act
            const seeded = buildCanSocial35InitialAnswers({});

            // Assert
            expect(seeded.values).not.toHaveProperty(tenderingPartyLeaderKey);
        });

        // The SDK metadata still marks the leader flag mandatory, so the field
        // is hidden for this subtype alone — a hidden node is neither rendered
        // nor required — as the award notice does.
        it("hides the tendering-party leader field the SDK still marks mandatory, as the award notice does", async () => {
            // Arrange
            const awardNoticeSchema = await compileAwardNoticeSchema();

            // Act
            const schema = await compileSchema();

            // Assert
            expect(schema.nodes["OPT-170-Tenderer"]?.hidden).toBe(true);
            expect(awardNoticeSchema.nodes["OPT-170-Tenderer"]?.hidden).toBe(
                true,
            );
        });

        // A draft saved before the seed blanked the flag still holds the "true"
        // the shared can-32 seed wrote, and the hidden field carries no
        // `visibleWhen` gate to prune it — the serializer must drop the
        // subtype-forbidden id itself.
        it("serializes no tendering-party leader element from a stale draft that still answers it", async () => {
            // Arrange
            const seeded = buildCanSocial35InitialAnswers({});
            const tenderingPartyLeaderKey = answerKey(
                "OPT-170-Tenderer",
                can32InstancePath.tenderer,
            );
            const answers: PublicationFormAnswers = {
                ...contentOnlyAnswers,
                repeatableInstances: seeded.repeatableInstances,
                values: {
                    ...seeded.values,
                    ...contentOnlyAnswers.values,
                    [tenderingPartyLeaderKey]: "true",
                },
            };

            // Act
            const xml = await serialize(answers);

            // Assert
            expect(xml).not.toContain("GroupLeadIndicator");
        });

        it("injects the subtype-35 selection header TED reads to identify the notice", async () => {
            // Act
            const xml = await serialize(contentOnlyAnswers);

            // Assert
            expect(xml).toContain(
                '<cbc:SubTypeCode listName="notice-subtype">35</cbc:SubTypeCode>',
            );
            expect(xml).toContain(
                "<cbc:RegulatoryDomain>32014L0023</cbc:RegulatoryDomain>",
            );
            expect(xml).toContain(
                '<cbc:NoticeTypeCode listName="result">can-social</cbc:NoticeTypeCode>',
            );
            expect(xml).toContain(
                '<ContractAwardNotice xmlns="urn:oasis:names:specification:ubl:schema:xsd:ContractAwardNotice-2"',
            );
        });

        // The light-regime award notice shares the award notice's UBL root, so
        // it shares the root's mandatory cac:TenderResult and the SDK's OPT-999
        // filler for it — without which the notice fails the CVS lexical stage.
        it("fills the result element the ContractAwardNotice schema demands", async () => {
            // Act
            const xml = await serialize(contentOnlyAnswers);

            // Assert
            expect(xml).toMatch(
                /<cac:TenderResult>\s*<cbc:AwardDate>2000-01-01Z<\/cbc:AwardDate>\s*<\/cac:TenderResult>/,
            );
            expect(xml).not.toContain("{NOW}");
        });

        it("matches the committed subtype-35 reference notice byte for byte", () => {
            // Arrange
            const model = loadModel();
            const expected = readFileSync(
                join(
                    dirname(fileURLToPath(import.meta.url)),
                    "fixtures",
                    "can-social-35-reference.xml",
                ),
                "utf8",
            );

            // Act
            const xml = serializeAnswersToUbl(canSocial35GoldenAnswers, model);

            // Assert
            expect(xml).toBe(expected);
        });

        // An award notice has no corrigendum path, whichever regime it is
        // published under.
        it("returns false for a corrigendum of the light-regime award notice", () => {
            // Act
            const supportsCorrigendum =
                eformsProvider.supportsCorrigendum?.(formKey);

            // Assert
            expect(supportsCorrigendum).toBe(false);
        });
    });
});
