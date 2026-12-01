import { describe, expect, it } from "vitest";

import { can32Bindings } from "../../application/providers/eforms/bindings/can-32.bindings";
import { canModif40Bindings } from "../../application/providers/eforms/bindings/can-modif-40.bindings";
import { eformsProvider } from "../../application/providers/eforms/eforms-provider";
import { loadSerializationModel } from "../../application/providers/eforms/sdk/load-serialization-model";
import {
    buildCanModif40InitialAnswers,
    buildCanModif40ReadOnlyNodeKeys,
} from "../../application/providers/eforms/seeds/can-modif-40.seed";
import { can32InstancePath } from "../../application/providers/eforms/subtypes/can-32.rows";
import { findEformsSubtype } from "../../application/providers/eforms/subtypes/registry";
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
import { goldenSdkVersion } from "./fixtures/golden-answers";

const formKey = TedPublicationFormKey.ConcessionAmendmentNotice;

// The repeatable row the app owns, and the reference the modification section
// points at the single settled contract with.
const contractModificationInstancePath = "0.0";
const settledContractIdentifier = "CON-0001";

// A modification-notice draft filled only with content fields, as a real
// submission is: the notice-header metadata is read-only and supplied by the
// provider.
const contentOnlyAnswers: PublicationFormAnswers = {
    formKey,
    providerVersion: goldenSdkVersion,
    repeatableInstances: {},
    values: {
        "BT-24-Procedure#0": "Концесия за морски плаж",
        "BT-21-Lot#0.0": "Морски плаж „Офицерски“",
    },
};

function bindingNodeIds(
    bindings: readonly PublicationFormFieldBinding[],
): readonly string[] {
    return bindings.map((binding) =>
        "nodeId" in binding
            ? binding.nodeId
            : parseAnswerKey(binding.nodeKey).nodeId,
    );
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

// Whether this subtype can carry an answer for a node. eForms never lays out
// attribute fields — a currency or a unit is XML decoration on the element of
// the field it decorates — so an attribute counts as carried exactly when that
// field is.
function laysOutNode(schema: PublicationFormSchema, nodeId: string): boolean {
    if (schema.nodes[nodeId] !== undefined) {
        return true;
    }

    const model = loadSerializationModel(goldenSdkVersion);
    if (!model) {
        throw new Error("Expected the vendored serialization model to load.");
    }

    const decoratedFieldId = model.fields[nodeId]?.attributeOf;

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

describe("the ted:can-modif-40 amendment notice", () => {
    describe("success", () => {
        // TED reads these four to select the notice type, and a wrong value is a
        // rejected submission rather than a validation warning.
        it("declares the subtype-40 notice-selection header TED reads", () => {
            // Act
            const subtype = findEformsSubtype(formKey);

            // Assert
            expect(subtype?.noticeId).toBe("40");
            expect(subtype?.ublRootElement).toBe("ContractAwardNotice");
            expect(subtype?.noticeHeader).toEqual({
                "BT-01-notice": "32014L0023",
                "BT-02-notice": "can-modif",
                "BT-03-notice": "cont-modif",
                "OPP-070-notice": "40",
            });
        });

        // Asserted as a subset of subtype 32's rather than re-listed, so the two
        // notices stay provably the same where they describe the same concession.
        it("reuses the award notice's bindings for every node subtype 40 lays out", async () => {
            // Arrange
            const schema = await compileSchema();
            const sharedNodeIds = bindingNodeIds(can32Bindings).filter(
                (nodeId) => laysOutNode(schema, nodeId),
            );

            // Act
            const nodeIds = new Set(bindingNodeIds(canModif40Bindings));

            // Assert
            expect(sharedNodeIds.length).toBeGreaterThan(0);
            for (const nodeId of sharedNodeIds) {
                expect(nodeIds.has(nodeId)).toBe(true);
            }
        });

        // The award notice binds the procedure's estimated value and type, the
        // reference to the preceding notice and the winner-selection status;
        // subtype 40 lays out none of them, and the shared serialization model
        // would still emit an answer written for one — a notice TED rejects.
        it("drops the award notice's bindings for nodes subtype 40 does not lay out", async () => {
            // Arrange
            const schema = await compileSchema();

            // Act
            const nodeIds = bindingNodeIds(canModif40Bindings);

            // Assert
            expect(nodeIds).not.toContain("BT-27-Procedure");
            expect(nodeIds).not.toContain("BT-105-Procedure");
            expect(nodeIds).not.toContain("OPP-090-Procedure");
            expect(nodeIds).not.toContain("BT-27-Lot");
            expect(nodeIds).not.toContain("BT-142-LotResult");
            for (const nodeId of bindingNodeIds(can32Bindings)) {
                if (!laysOutNode(schema, nodeId)) {
                    expect(nodeIds).not.toContain(nodeId);
                }
            }
        });

        it("binds the modified contract to the single settled contract the result section describes", () => {
            // Act
            const binding = canModif40Bindings.find(
                (candidate) =>
                    "nodeKey" in candidate &&
                    candidate.nodeKey ===
                        answerKey(
                            "BT-1501(c)-Contract",
                            contractModificationInstancePath,
                        ),
            );

            // Assert
            expect(binding).toEqual({
                nodeKey: answerKey(
                    "BT-1501(c)-Contract",
                    contractModificationInstancePath,
                ),
                constant: settledContractIdentifier,
            });
        });

        it("seeds the notice being changed from the previous publication's version identifier", () => {
            // Arrange
            const previousNoticeVersionIdentifier =
                "8e2a1e8c-6d2f-4a6f-9d0d-2f4b7a1c9e10-01";
            const changedNoticeKey = answerKey(
                "BT-1501(n)-Contract",
                contractModificationInstancePath,
            );

            // Act
            const seeded = buildCanModif40InitialAnswers({
                previousNoticeVersionIdentifier,
            });

            // Assert
            expect(seeded.values[changedNoticeKey]).toBe(
                previousNoticeVersionIdentifier,
            );
            expect(buildCanModif40ReadOnlyNodeKeys()).toContain(
                changedNoticeKey,
            );
        });

        // A save re-asserts the app's own answers from an empty seed, so writing
        // a blank here would clear the reference the create stored.
        it("leaves the notice being changed alone when the seed carries none", () => {
            // Arrange
            const changedNoticeKey = answerKey(
                "BT-1501(n)-Contract",
                contractModificationInstancePath,
            );

            // Act
            const seeded = buildCanModif40InitialAnswers({});

            // Assert
            expect(seeded.values[changedNoticeKey]).toBeUndefined();
        });

        // The ground was chosen at creation and recorded on the publication row,
        // so the notice states that decision rather than asking the author to
        // restate — or contradict — it.
        it("seeds the modification justification from the recorded ground and locks it", () => {
            // Arrange
            const modificationJustificationCode = "add-wss";
            const justificationKey = answerKey(
                "BT-200-Contract",
                contractModificationInstancePath,
            );

            // Act
            const seeded = buildCanModif40InitialAnswers({
                modificationJustificationCode,
            });

            // Assert
            expect(seeded.values[justificationKey]).toBe(
                modificationJustificationCode,
            );
            expect(buildCanModif40ReadOnlyNodeKeys()).toContain(
                justificationKey,
            );
        });

        it("leaves the modification justification alone when the seed carries none", () => {
            // Arrange
            const justificationKey = answerKey(
                "BT-200-Contract",
                contractModificationInstancePath,
            );

            // Act
            const seeded = buildCanModif40InitialAnswers({});

            // Assert
            expect(seeded.values[justificationKey]).toBeUndefined();
        });

        // Subtype 40 forbids the tendering-party leader flag for a
        // single-member party (TED rule BR-OPT-00170), and this register always
        // seeds exactly one tenderer.
        it("seeds no tendering-party leader flag subtype 40 forbids for a single tenderer", () => {
            // Arrange
            const tenderingPartyLeaderKey = answerKey(
                "OPT-170-Tenderer",
                can32InstancePath.tenderer,
            );

            // Act
            const seeded = buildCanModif40InitialAnswers({});

            // Assert
            expect(seeded.values).not.toHaveProperty(tenderingPartyLeaderKey);
        });

        // The SDK metadata still marks the leader flag mandatory, so the field
        // is hidden for this subtype alone — a hidden node is neither rendered
        // nor required — while the award notice keeps it.
        it("hides the tendering-party leader field the SDK still marks mandatory, as the award notice does", async () => {
            // Arrange
            const awardNoticeSchema = await eformsProvider.compileSchema(
                TedPublicationFormKey.ConcessionAwardNotice,
                goldenSdkVersion,
            );

            // Act
            const schema = await compileSchema();

            // Assert
            expect(schema.nodes["OPT-170-Tenderer"]?.hidden).toBe(true);
            expect(awardNoticeSchema.nodes["OPT-170-Tenderer"]?.hidden).toBe(
                true,
            );
        });

        it("serializes no tendering-party leader element from the seeded answers", async () => {
            // Arrange
            const seeded = buildCanModif40InitialAnswers({});
            const answers: PublicationFormAnswers = {
                ...contentOnlyAnswers,
                repeatableInstances: seeded.repeatableInstances,
                values: { ...seeded.values, ...contentOnlyAnswers.values },
            };

            // Act
            const xml = await serialize(answers);

            // Assert
            expect(xml).not.toContain("GroupLeadIndicator");
        });

        // A draft saved before the seed blanked the flag still holds the "true"
        // the shared can-32 seed wrote, and the hidden field carries no
        // `visibleWhen` gate to prune it — the serializer must drop the
        // subtype-forbidden id itself.
        it("serializes no tendering-party leader element from a stale draft that still answers it", async () => {
            // Arrange
            const seeded = buildCanModif40InitialAnswers({});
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

        // Every answer the app writes behind the author's back has to name a node
        // this subtype actually carries; anything else is serialized into a
        // notice whose own notice type forbids it.
        it("writes only answers subtype 40 lays out", async () => {
            // Arrange
            const schema = await compileSchema();
            const appOwnedKeys = [
                ...boundAnswerKeys(canModif40Bindings),
                ...(Object.keys(
                    buildCanModif40InitialAnswers({}).values,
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

        it("carries the modification section and caps it at the one change it announces", async () => {
            // Act
            const schema = await compileSchema();

            // Assert
            expect(
                schema.sections.some(
                    (section) => section.id === "GR-Modification",
                ),
            ).toBe(true);
            const contractModification = findSection(
                schema,
                "GR-ContractModification",
            );
            expect(contractModification?.repeatable).toBe(true);
            expect(contractModification?.maxInstances).toBe(1);
            expect(contractModification?.structuralInstances).toBe(1);
        });

        it("declares the six modification-justification codes and nothing else", async () => {
            // Act
            const schema = await compileSchema();

            // Assert
            expect(
                schema.nodes["BT-200-Contract"]?.options?.map(
                    (option) => option.value,
                ),
            ).toEqual([
                "add-wss",
                "mod-cir",
                "mod-minv",
                "mod-nons",
                "mod-repl",
                "mod-rev",
            ]);
        });

        // A contract modification is not a correction of a notice, so the Change
        // section stays hidden and the author never reaches it.
        it("hides the corrigendum Change section on a notice that is not one", async () => {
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

        it("injects the subtype-40 selection header TED reads to identify the notice", async () => {
            // Act
            const xml = await serialize(contentOnlyAnswers);

            // Assert
            expect(xml).toContain(
                '<cbc:SubTypeCode listName="notice-subtype">40</cbc:SubTypeCode>',
            );
            expect(xml).toContain(
                "<cbc:RegulatoryDomain>32014L0023</cbc:RegulatoryDomain>",
            );
            expect(xml).toContain(
                '<cbc:NoticeTypeCode listName="cont-modif">can-modif</cbc:NoticeTypeCode>',
            );
            expect(xml).toContain(
                '<ContractAwardNotice xmlns="urn:oasis:names:specification:ubl:schema:xsd:ContractAwardNotice-2"',
            );
        });

        // Subtype 40 makes the conclusion date of the contract it amends
        // mandatory outright, and gates it on the tender reference the contract
        // carries in a repeatable row of its own — so the date has to survive
        // serialization from an instance path above the answer that gates it.
        it("carries the conclusion date of the contract it amends", async () => {
            // Arrange
            const seeded = buildCanModif40InitialAnswers({});
            const answers: PublicationFormAnswers = {
                ...contentOnlyAnswers,
                repeatableInstances: seeded.repeatableInstances,
                values: {
                    ...seeded.values,
                    ...contentOnlyAnswers.values,
                    [answerKey(
                        "BT-150-Contract",
                        can32InstancePath.settledContract,
                    )]: "CONTRACT-0001",
                    [answerKey(
                        "BT-145-Contract",
                        can32InstancePath.settledContract,
                    )]: "2026-07-01",
                },
            };

            // Act
            const xml = await serialize(answers);

            // Assert
            expect(xml).toContain(
                "<cbc:IssueDate>2026-07-01+03:00</cbc:IssueDate>",
            );
        });

        // The amendment notice shares the award notice's UBL root, so it shares
        // the root's mandatory cac:TenderResult and the SDK's OPT-999 filler for
        // it — without which the notice fails the CVS lexical stage.
        it("fills the result element the ContractAwardNotice schema demands", async () => {
            // Act
            const xml = await serialize(contentOnlyAnswers);

            // Assert
            expect(xml).toMatch(
                /<cac:TenderResult>\s*<cbc:AwardDate>2000-01-01Z<\/cbc:AwardDate>\s*<\/cac:TenderResult>/,
            );
            expect(xml).not.toContain("{NOW}");
        });

        // Both new keys stay out of both providers' correction and confirmation
        // sets: an amendment notice has no corrigendum path, and no amendment of
        // any concession waits for a Държавен вестник issue.
        it("returns false for a corrigendum of the amendment notice", () => {
            // Act
            const supportsCorrigendum =
                eformsProvider.supportsCorrigendum?.(formKey);

            // Assert
            expect(supportsCorrigendum).toBe(false);
        });
    });
});
