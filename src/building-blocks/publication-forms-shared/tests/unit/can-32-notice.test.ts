import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { can32Bindings } from "../../application/providers/eforms/bindings/can-32.bindings";
import { eformsProvider } from "../../application/providers/eforms/eforms-provider";
import { loadSerializationModel } from "../../application/providers/eforms/sdk/load-serialization-model";
import {
    buildCan32ConcedentOrganizationValues,
    buildCan32InitialAnswers,
    buildCan32ReadOnlyNodeKeys,
} from "../../application/providers/eforms/seeds/can-32.seed";
import { serializeAnswersToUbl } from "../../application/providers/eforms/serialization/serialize-ubl";
import type { PublicationFormAnswers } from "../../domain/publication-form-answers";
import {
    answerKey,
    parseAnswerKey,
} from "../../domain/publication-form-answers";
import { findSection } from "../../domain/publication-form-pages";
import { deriveInstanceIdentifier } from "../../domain/publication-form-reference-options";
import type { PublicationFormSection } from "../../domain/publication-form-schema";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";
import {
    can32GoldenAnswers,
    goldenSdkVersion,
} from "./fixtures/golden-answers";

const formKey = TedPublicationFormKey.ConcessionAwardNotice;
const deferredPublicationSectionIdPrefix = "GR-Unpublish";

// An award-notice draft filled only with content fields — the notice-header
// metadata is readOnly/hidden and never entered by the author, mirroring a real
// submission.
const contentOnlyAnswers: PublicationFormAnswers = {
    formKey,
    providerVersion: goldenSdkVersion,
    repeatableInstances: {},
    values: {
        "BT-24-Procedure#0": "Концесия за морски плаж",
        "BT-21-Lot#0.0": "Морски плаж „Офицерски“",
    },
};

function loadModel() {
    const model = loadSerializationModel(goldenSdkVersion);
    if (!model) {
        throw new Error("Expected the vendored serialization model to load.");
    }
    return model;
}

function collectSections(
    sections: readonly PublicationFormSection[],
): readonly PublicationFormSection[] {
    return sections.flatMap((section) => [
        section,
        ...collectSections(
            section.children.flatMap((child) =>
                child.kind === "section" ? [child.section] : [],
            ),
        ),
    ]);
}

// Every instance path a node can be answered at, as a depth: the editor renders
// a root section at "0" and appends a segment for each repeatable section it
// descends into.
function collectInstancePathDepths(
    sections: readonly PublicationFormSection[],
    depth = 1,
    depths: Map<string, Set<number>> = new Map(),
): Map<string, Set<number>> {
    for (const section of sections) {
        const childDepth = section.repeatable ? depth + 1 : depth;

        for (const child of section.children) {
            if (child.kind === "node") {
                const known = depths.get(child.nodeId) ?? new Set<number>();
                known.add(childDepth);
                depths.set(child.nodeId, known);
            } else {
                collectInstancePathDepths([child.section], childDepth, depths);
            }
        }
    }

    return depths;
}

function serialize(answers: PublicationFormAnswers): Promise<string> {
    const serializeOutput = eformsProvider.serializeOutput;
    if (!serializeOutput) {
        throw new Error("Expected the eForms provider to serialize output.");
    }
    return serializeOutput(answers).then((output) => output.content);
}

describe("the ted:can-32 award notice", () => {
    describe("success", () => {
        it("compiles against its own vendored subtype schema", async () => {
            // Act
            const schema = await eformsProvider.compileSchema(
                formKey,
                goldenSdkVersion,
            );

            // Assert
            expect(schema.formKey).toBe(formKey);
            expect(schema.providerVersion).toBe(goldenSdkVersion);
            expect(
                schema.sections.some((section) => section.id === "GR-Result"),
            ).toBe(true);
            expect(findSection(schema, "GR-LotTender")).not.toBeNull();
        });

        // The concession-specific business terms subtype 32 adds over subtype 19.
        it("carries the concession revenue terms and the GPA coverage statement", async () => {
            // Act
            const schema = await eformsProvider.compileSchema(
                formKey,
                goldenSdkVersion,
            );

            // Assert
            expect(schema.nodes["BT-160-Tender"]?.fieldType).toBe("amount");
            expect(schema.nodes["BT-162-Tender"]?.fieldType).toBe("amount");
            expect(schema.nodes["BT-163-Tender"]?.fieldType).toBe("textarea");
            expect(schema.nodes["BT-115-Lot"]?.fieldType).toBe("select");
        });

        // eForms pairs withholdable fields with a "published later" group, but the
        // TED editor never offers one, so neither does this registry.
        it("hides every deferred-publication group the SDK pairs with a withholdable field", async () => {
            // Arrange
            const schema = await eformsProvider.compileSchema(
                formKey,
                goldenSdkVersion,
            );

            // Act
            const deferredPublicationSections = collectSections(
                schema.sections,
            ).filter((section) =>
                section.id.startsWith(deferredPublicationSectionIdPrefix),
            );

            // Assert
            expect(deferredPublicationSections.length).toBeGreaterThan(0);
            expect(
                deferredPublicationSections.filter(
                    (section) => !section.hidden,
                ),
            ).toEqual([]);
        });

        it("offers the legal bases its own subtype codelist admits", async () => {
            // Act
            const schema = await eformsProvider.compileSchema(
                formKey,
                goldenSdkVersion,
            );

            // Assert
            expect(
                schema.nodes["BT-01-notice"]?.options?.map(
                    (option) => option.value,
                ),
            ).toEqual(["32014L0023", "other"]);
        });

        it("injects the subtype-32 selection header TED reads to identify the notice", async () => {
            // Act
            const xml = await serialize(contentOnlyAnswers);

            // Assert
            expect(xml).toContain(
                '<cbc:SubTypeCode listName="notice-subtype">32</cbc:SubTypeCode>',
            );
            expect(xml).toContain(
                "<cbc:RegulatoryDomain>32014L0023</cbc:RegulatoryDomain>",
            );
            expect(xml).toContain(
                '<cbc:NoticeTypeCode listName="result">can-standard</cbc:NoticeTypeCode>',
            );
        });

        it("serializes into a ContractAwardNotice rather than a ContractNotice", async () => {
            // Act
            const xml = await serialize(contentOnlyAnswers);

            // Assert
            expect(xml).toContain(
                '<ContractAwardNotice xmlns="urn:oasis:names:specification:ubl:schema:xsd:ContractAwardNotice-2"',
            );
            expect(xml).toContain("</ContractAwardNotice>");
        });

        // The UBL ContractAwardNotice schema makes cac:TenderResult mandatory
        // while eForms reports the award in its own extension, so the SDK fills
        // the element through the hidden OPT-999 dummy award date. Missing it,
        // the notice fails the CVS lexical stage before a single rule runs.
        it("fills the result element the ContractAwardNotice schema demands", async () => {
            // Act
            const xml = await serialize(contentOnlyAnswers);

            // Assert
            expect(xml).toMatch(
                /<cac:TenderResult>\s*<cbc:AwardDate>2000-01-01Z<\/cbc:AwardDate>\s*<\/cac:TenderResult>/,
            );
            expect(xml).not.toContain("{NOW}");
        });

        // The settled contract states the tender it accepted in a repeatable row
        // of its own, and the SDK gates the contract's conclusion date on that
        // reference. TED reads the gate as XPath over the notice and demands the
        // date whenever the reference is there, so the date has to survive
        // serialization even though the answer it is gated on sits a row deeper.
        it("carries the contract conclusion date its child-row gate depends on", async () => {
            // Act
            const xml = await serialize(can32GoldenAnswers);

            // Assert
            expect(xml).toContain(
                "<cbc:IssueDate>2026-07-01+03:00</cbc:IssueDate>",
            );
        });

        // The SDK gates the contract's technical id on the author-entered contract
        // identifier, but the row's other answers — the award decision date the
        // register binds, the tender reference the seed writes — carry no such
        // gate, so the row is in the notice before the author reaches BT-150. A
        // SettledContract without the cbc:ID the XSD puts first fails the lexical
        // stage before a single rule can name the blank field.
        it("keeps the settled contract's technical identifier while the contract identifier is still blank", async () => {
            // Arrange
            const settledContractIdentifier = "CON-0001";
            const awardDecisionDate = "2026-06-15";
            const answers: PublicationFormAnswers = {
                ...contentOnlyAnswers,
                values: {
                    ...contentOnlyAnswers.values,
                    ...buildCan32InitialAnswers({}).values,
                    [answerKey("BT-1451-Contract", "0.0")]: awardDecisionDate,
                },
            };

            // Act
            const xml = await serialize(answers);

            // Assert
            expect(xml).toMatch(
                new RegExp(
                    `<efac:SettledContract>\\s*<cbc:ID schemeName="contract">${settledContractIdentifier}</cbc:ID>\\s*<cbc:AwardDate>${awardDecisionDate}`,
                ),
            );
        });

        // The tendering party has the concessionaire as its only member, and
        // TED rule BR-OPT-00170 forbids the leader flag then.
        it("hides the tendering-party leader field and seeds no answer for it", async () => {
            // Act
            const schema = await eformsProvider.compileSchema(
                formKey,
                goldenSdkVersion,
            );
            const seeded = buildCan32InitialAnswers({});

            // Assert
            expect(schema.nodes["OPT-170-Tenderer"]?.hidden).toBe(true);
            expect(
                Object.keys(seeded.values).some((key) =>
                    key.startsWith("OPT-170-Tenderer#"),
                ),
            ).toBe(false);
        });

        // A draft created before the seed stopped writing the flag still holds
        // its locked "true"; the serializer drops the subtype-forbidden id.
        it("serializes no tendering-party leader element from a stale draft that still answers it", async () => {
            // Arrange
            const seeded = buildCan32InitialAnswers({});
            const answers: PublicationFormAnswers = {
                ...contentOnlyAnswers,
                repeatableInstances: seeded.repeatableInstances,
                values: {
                    ...seeded.values,
                    ...contentOnlyAnswers.values,
                    [answerKey("OPT-170-Tenderer", "0.0.0")]: "true",
                },
            };

            // Act
            const xml = await serialize(answers);

            // Assert
            expect(xml).not.toContain("GroupLeadIndicator");
        });

        it("matches the committed subtype-32 reference notice byte for byte", () => {
            // Arrange
            const model = loadModel();
            const expected = readFileSync(
                join(
                    dirname(fileURLToPath(import.meta.url)),
                    "fixtures",
                    "can-32-reference.xml",
                ),
                "utf8",
            );

            // Act
            const xml = serializeAnswersToUbl(can32GoldenAnswers, model);

            // Assert
            expect(xml).toBe(expected);
        });

        it("binds only nodes its own schema declares", async () => {
            // Arrange
            const schema = await eformsProvider.compileSchema(
                formKey,
                goldenSdkVersion,
            );
            const boundNodeIds = can32Bindings.flatMap((binding) =>
                "nodeKey" in binding
                    ? [parseAnswerKey(binding.nodeKey).nodeId]
                    : [binding.nodeId, ...Object.keys(binding.constants ?? {})],
            );
            // A currency or unit selector is not a node of its own: the schema
            // declares it on the amount or measure it decorates.
            const companionNodeIds = new Set(
                Object.values(schema.nodes).flatMap((node) =>
                    [node.currency?.nodeId, node.unit?.nodeId].filter(
                        (nodeId): nodeId is string => nodeId !== undefined,
                    ),
                ),
            );

            // Act
            const unknown = boundNodeIds.filter(
                (nodeId) =>
                    schema.nodes[nodeId] === undefined &&
                    !companionNodeIds.has(nodeId),
            );

            // Assert
            expect(boundNodeIds.length).toBeGreaterThan(0);
            expect(unknown).toEqual([]);
        });

        it("maps the concedent profile street address onto the organization address", () => {
            // Act
            const values = buildCan32ConcedentOrganizationValues({
                name: "Община Бургас",
                streetAddress: "ул. Александровска 26",
                cityName: "Бургас",
            });

            // Assert
            expect(
                values[answerKey("BT-510(a)-Organization-Company", "0.0")],
            ).toBe("ул. Александровска 26");
        });

        // BT-3201 is gated on the tender's technical id, which the app
        // synthesizes only when serializing, so no author can ever reach the
        // reference TED requires on an awarded tender.
        it("seeds the awarded tender's reference the author cannot reach", () => {
            // Arrange
            const tenderReferenceKey = answerKey("BT-3201-Tender", "0.0");

            // Act
            const { values } = buildCan32InitialAnswers({});

            // Assert
            expect(values[tenderReferenceKey]).toBe(
                can32GoldenAnswers.values[tenderReferenceKey],
            );
            expect(buildCan32ReadOnlyNodeKeys()).toContain(tenderReferenceKey);
        });

        // The seed stores each entity's technical identifier rather than leaving
        // the serializer to derive it from the row's position. On a fresh notice
        // the two agree exactly — that is what makes storing them a change of
        // where the identifier comes from and not of what the notice says.
        it("seeds the identifier each row would otherwise have been given by its position", async () => {
            // Arrange
            const schema = await eformsProvider.compileSchema(
                formKey,
                goldenSdkVersion,
            );
            const identityByNodeId = new Map<string, string>();
            const collect = (section: PublicationFormSection): void => {
                if (section.identity) {
                    identityByNodeId.set(
                        section.identity.nodeId,
                        section.identity.scheme,
                    );
                }
                for (const child of section.children) {
                    if (child.kind === "section") {
                        collect(child.section);
                    }
                }
            };
            for (const section of schema.sections) {
                collect(section);
            }

            // Act
            const seeded = Object.entries(
                buildCan32InitialAnswers({}).values,
            ).filter(([key]) =>
                identityByNodeId.has(parseAnswerKey(key as never).nodeId),
            );

            // Assert
            expect(seeded.length).toBeGreaterThan(0);
            for (const [key, value] of seeded) {
                const { nodeId, instancePath } = parseAnswerKey(key as never);

                expect(value).toBe(
                    deriveInstanceIdentifier(
                        identityByNodeId.get(nodeId) as string,
                        instancePath,
                    ),
                );
            }
        });

        // An answer key addresses a row, and how many segments its instance path
        // has is fixed by how many repeatable sections enclose the node — a
        // nested repeatable such as the organisation's legal identifier sits one
        // level below its organisation. A seed or binding that targets the
        // enclosing row instead writes an answer no field renders and no notice
        // carries, silently, so the depth is checked against the schema itself.
        it("seeds and binds every answer at the instance depth its section nesting requires", async () => {
            // Arrange
            const schema = await eformsProvider.compileSchema(
                formKey,
                goldenSdkVersion,
            );
            const depthsByNodeId = collectInstancePathDepths(schema.sections);
            const targetedKeys = [
                ...buildCan32ReadOnlyNodeKeys(),
                ...can32Bindings.map((binding) =>
                    "nodeKey" in binding
                        ? binding.nodeKey
                        : answerKey(
                              binding.nodeId,
                              `${binding.parentInstancePath}.0`,
                          ),
                ),
            ];

            // Act
            const misplaced = targetedKeys.filter((key) => {
                const { nodeId, instancePath } = parseAnswerKey(key);
                const depths = depthsByNodeId.get(nodeId);

                return (
                    depths !== undefined &&
                    !depths.has(instancePath.split(".").length)
                );
            });

            // Assert
            expect(misplaced).toEqual([]);
        });

        it("seeds only nodes its own schema declares", async () => {
            // Arrange
            const schema = await eformsProvider.compileSchema(
                formKey,
                goldenSdkVersion,
            );

            // Act
            const unknown = buildCan32ReadOnlyNodeKeys()
                .map((key) => parseAnswerKey(key).nodeId)
                .filter((nodeId) => schema.nodes[nodeId] === undefined);

            // Assert
            expect(unknown).toEqual([]);
        });

        // The register holds the concessionaire's name and registration data and
        // nothing else about it, so the winner's row is locked exactly there
        // while the rest of its contact details stay the author's — even though
        // the very same nodes are app-owned in the concedent's row.
        it("locks the winner organisation's name and identifier while leaving its contact details to the author", () => {
            // Arrange
            const winnerInstancePath = "0.2";
            const winnerIdentifierInstancePath = "0.2.0";
            const organizationNameNodeId = "BT-500-Organization-Company";
            const organizationIdentifierNodeId = "BT-501-Organization-Company";
            const lockedKeys = new Set(buildCan32ReadOnlyNodeKeys());

            // Act
            const boundKeys = new Set(
                can32Bindings.flatMap((binding) =>
                    "nodeKey" in binding ? [binding.nodeKey] : [],
                ),
            );

            // Assert
            expect(
                boundKeys.has(
                    answerKey(organizationNameNodeId, winnerInstancePath),
                ),
            ).toBe(true);
            expect(
                boundKeys.has(
                    answerKey(
                        organizationIdentifierNodeId,
                        winnerIdentifierInstancePath,
                    ),
                ),
            ).toBe(true);
            expect(
                lockedKeys.has(answerKey(organizationNameNodeId, "0.0")),
            ).toBe(true);
            expect(
                lockedKeys.has(
                    answerKey(organizationIdentifierNodeId, "0.0.0"),
                ),
            ).toBe(false);
            for (const nodeId of [
                "BT-513-Organization-Company",
                "BT-512-Organization-Company",
                "BT-506-Organization-Company",
                "BT-503-Organization-Company",
            ]) {
                expect(
                    lockedKeys.has(answerKey(nodeId, winnerInstancePath)),
                ).toBe(false);
            }
        });

        // The register does not store BT-162/BT-163 or the counts at all, and it
        // stores the concedent's payments only as a nullable amount, which the
        // required BT-160 cannot be answered from without publishing a zero
        // nobody stated — so all of them stay the author's.
        it("leaves the concession revenue terms and the received-submission counts to the author", () => {
            // Act
            const lockedNodeIds = new Set([
                ...buildCan32ReadOnlyNodeKeys().map(
                    (key) => parseAnswerKey(key).nodeId,
                ),
                ...can32Bindings.map((binding) =>
                    "nodeKey" in binding
                        ? parseAnswerKey(binding.nodeKey).nodeId
                        : binding.nodeId,
                ),
            ]);

            // Assert
            for (const nodeId of [
                "BT-160-Tender",
                "BT-162-Tender",
                "BT-163-Tender",
                "BT-115-Lot",
                "BT-759-LotResult",
                "BT-760-LotResult",
            ]) {
                expect(lockedNodeIds.has(nodeId)).toBe(false);
            }
        });

        it("binds the EU-funding answer and the award decision date from the register", () => {
            // Act
            const sourceIdsByNodeKey = new Map(
                can32Bindings.flatMap((binding) =>
                    "nodeKey" in binding && "sourceId" in binding
                        ? [[binding.nodeKey, binding.sourceId]]
                        : [],
                ),
            );

            // Assert
            expect(sourceIdsByNodeKey.get(answerKey("BT-60-Lot", "0.0"))).toBe(
                "concession.euFundedCode",
            );
            expect(
                sourceIdsByNodeKey.get(answerKey("BT-1451-Contract", "0.0")),
            ).toBe("concession.awardDecisionDate");
        });

        // One notice row per register site, the country riding each row as a
        // constant: the group is filled from the whole placesOfPerformance
        // collection rather than pinned to the primary site. The NUTS code is
        // claimed only where the register's is level 3, the sole level the
        // notice's codelist takes, so a coarser site leaves its row's code to
        // the author.
        it("fills the place-of-performance group one row per register site", () => {
            // Act
            const placeBindings = can32Bindings.filter(
                (binding) =>
                    "sectionId" in binding &&
                    binding.sectionId === "GR-Lot-PlaceOfPerformance",
            );

            // Assert
            expect(placeBindings).toEqual([
                expect.objectContaining({
                    parentInstancePath: "0.0",
                    nodeId: "BT-5131-Lot",
                    sourceId: "concession.placeSettlementNames",
                    constants: { "BT-5141-Lot": "BGR" },
                }),
                expect.objectContaining({
                    parentInstancePath: "0.0",
                    nodeId: "BT-5071-Lot",
                    sourceId: "concession.placeNutsLvl3Codes",
                    omitWhenEmpty: true,
                }),
            ]);
        });

        // The procedure-level place group asks the same question as the lot's
        // above, so it binds the same register sites rather than the free text
        // the procedure's own concession notice once seeded here.
        it("fills the procedure-level place-of-performance group from the same register sites as the lot's", () => {
            // Act
            const placeBindings = can32Bindings.filter(
                (binding) =>
                    "sectionId" in binding &&
                    binding.sectionId === "GR-Procedure-PlaceOfPerformance",
            );

            // Assert
            expect(placeBindings).toEqual([
                expect.objectContaining({
                    parentInstancePath: "0",
                    nodeId: "BT-5131-Procedure",
                    sourceId: "concession.placeSettlementNames",
                    constants: { "BT-5141-Procedure": "BGR" },
                }),
                expect.objectContaining({
                    parentInstancePath: "0",
                    nodeId: "BT-5071-Procedure",
                    sourceId: "concession.placeNutsLvl3Codes",
                    omitWhenEmpty: true,
                }),
            ]);
        });
    });
});
