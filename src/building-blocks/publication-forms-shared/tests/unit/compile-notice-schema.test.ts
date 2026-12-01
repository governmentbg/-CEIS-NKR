import { afterEach, describe, expect, it, vi } from "vitest";

import { compileNoticeSchema } from "../../application/providers/eforms/compile-notice-schema";
import { vendoredFieldMetadata } from "../../application/providers/eforms/sdk/generated/field-metadata.generated";
import { loadCodelistOptions } from "../../application/providers/eforms/sdk/load-codelist";
import type { EformsFieldMetadata } from "../../application/providers/eforms/sdk/load-field-metadata";
import { loadFieldMetadata } from "../../application/providers/eforms/sdk/load-field-metadata";
import type { EformsContentNode } from "../../application/providers/eforms/sdk/load-notice-type";
import { loadNoticeType } from "../../application/providers/eforms/sdk/load-notice-type";
import { findSection } from "../../domain/publication-form-pages";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";

const sdkVersion = "1.14.0";
const formKey = TedPublicationFormKey.ConcessionNotice;
const awardFormKey = TedPublicationFormKey.ConcessionAwardNotice;

const controlledSdkVersion = "controlled-sdk";
const controlledNoticeId = "19";
const controlledGroupId = "GR-Controlled";
const fieldMetadataModulePath =
    "../../application/providers/eforms/sdk/generated/field-metadata.generated";
const codelistsModulePath =
    "../../application/providers/eforms/sdk/generated/codelists.generated";

type ControlledSdkData = {
    readonly fieldMetadata?: Record<string, unknown>;
    readonly codelists?: Record<string, unknown>;
};

async function compileWithControlledSdk(
    children: readonly EformsContentNode[],
    { fieldMetadata = {}, codelists = {} }: ControlledSdkData = {},
) {
    vi.doMock(fieldMetadataModulePath, () => ({
        vendoredFieldMetadata: {
            [controlledSdkVersion]: { [controlledNoticeId]: fieldMetadata },
        },
    }));
    vi.doMock(codelistsModulePath, () => ({
        vendoredCodelists: { [controlledSdkVersion]: codelists },
    }));
    vi.resetModules();
    const { compileNoticeSchema: compileWithMockedSdk } = await import(
        "../../application/providers/eforms/compile-notice-schema"
    );

    return compileWithMockedSdk(formKey, {
        sdkVersion: controlledSdkVersion,
        noticeId: controlledNoticeId,
        content: [
            {
                id: controlledGroupId,
                contentType: "group",
                displayType: "",
                content: children,
            },
        ],
    });
}

afterEach(() => {
    vi.doUnmock(fieldMetadataModulePath);
    vi.doUnmock(codelistsModulePath);
    vi.resetModules();
});

describe("compileNoticeSchema", () => {
    describe("success", () => {
        it("compiles the vendored subtype-19 notice into ordered sections and a node registry", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);

            // Assert
            expect(schema.formKey).toBe(formKey);
            expect(schema.providerVersion).toBe(sdkVersion);
            expect(schema.sections.length).toBeGreaterThan(0);
            expect(Object.keys(schema.nodes).length).toBeGreaterThan(0);
        });

        it("labels every section and node with its publication-form keyword", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const buyerSectionId = "GR-Buyer";
            const titleFieldId = "BT-21-Procedure";
            const parenthesisedFieldId = "BT-01(c)-Procedure";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);
            const buyerSection = schema.sections.find(
                (section) => section.id === buyerSectionId,
            );

            // Assert
            expect(buyerSection?.label).toBe("str_publication_form_GR-Buyer");
            expect(schema.nodes[titleFieldId]?.label).toBe(
                "str_publication_form_BT-21-Procedure",
            );
            expect(schema.nodes[parenthesisedFieldId]?.label).toBe(
                "str_publication_form_BT-01(c)-Procedure",
            );
        });

        it("carries both locales on codelist option labels", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const mainNatureFieldId = "BT-23-Procedure";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);
            const worksOption = schema.nodes[mainNatureFieldId]?.options?.find(
                (option) => option.value === "works",
            );

            // Assert
            expect(worksOption?.label).toEqual({
                en: "Works",
                bg: "Строителство",
            });
        });

        it("attaches currency options to an amount node so the author can pick a currency", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);
            const amount = schema.nodes["BT-27-Procedure"];
            const euroOption = amount?.currency?.options.find(
                (option) => option.value === "EUR",
            );

            // Assert
            expect(amount?.fieldType).toBe("amount");
            expect(amount?.currency?.nodeId).toBe("BT-27-Procedure-Currency");
            expect(euroOption?.label).toEqual({ en: "Euro", bg: "Евро" });
            expect(
                amount?.currency?.options.some(
                    (option) => option.value === "BGN",
                ),
            ).toBe(true);
        });

        it("carries the SDK preset value on a hidden prefilled node", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const crossBorderLawIdFieldId = "BT-09(a)-Procedure";
            const crossBorderLawDescriptionFieldId = "BT-09(b)-Procedure";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);

            // Assert
            expect(schema.nodes[crossBorderLawIdFieldId]?.presetValue).toBe(
                "CrossBorderLaw",
            );
            expect(schema.nodes[crossBorderLawIdFieldId]?.hidden).toBe(true);
            expect(
                schema.nodes[crossBorderLawDescriptionFieldId]?.presetValue,
            ).toBeUndefined();
        });

        it("preserves the SDK group order in the top-level sections", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const expectedRootOrder = noticeType.content
                .filter((node) => node.contentType === "group")
                .map((node) => node.id);

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);

            // Assert
            expect(schema.sections.map((section) => section.id)).toEqual(
                expectedRootOrder,
            );
        });

        it("maps a TEXTAREA field to the textarea field type in the node registry", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const textareaFieldId = "BT-88-Procedure";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);

            // Assert
            expect(schema.nodes[textareaFieldId]?.fieldType).toBe("textarea");
        });

        it("resolves codelist options for a code field", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const mainNatureFieldId = "BT-23-Procedure";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);
            const node = schema.nodes[mainNatureFieldId];

            // Assert
            expect(node?.fieldType).toBe("select");
            expect(node?.options?.length).toBeGreaterThan(0);
            expect(
                node?.options?.some((option) => option.value === "works"),
            ).toBe(true);
        });

        it("points a CPV code field at the shared nomenclature instead of embedding the codelist", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const mainCpvFieldId = "BT-262-Procedure";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);
            const node = schema.nodes[mainCpvFieldId];

            // Assert
            expect(node?.fieldType).toBe("combobox");
            expect(node?.nomenclature).toEqual({ source: "cpv" });
            expect(node?.options).toBeUndefined();
        });

        it("points a NUTS code field at the shared nomenclature restricted to its lowest level", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const placeNutsFieldId = "BT-5071-Lot";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);
            const node = schema.nodes[placeNutsFieldId];

            // Assert
            expect(node?.fieldType).toBe("combobox");
            expect(node?.nomenclature).toEqual({
                source: "nuts",
                leavesOnly: true,
            });
            expect(node?.options).toBeUndefined();
        });

        it("renders a large codelist without a nomenclature as a combobox with embedded options", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const countryFieldId = "BT-514-Organization-Company";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);
            const node = schema.nodes[countryFieldId];

            // Assert
            expect(node?.fieldType).toBe("combobox");
            expect(node?.nomenclature).toBeUndefined();
            expect(node?.options?.length ?? 0).toBeGreaterThan(40);
        });

        it("maps the field max length from the SDK field metadata", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const titleFieldId = "BT-21-Procedure";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);

            // Assert
            expect(schema.nodes[titleFieldId]?.constraints?.maxLength).toBe(
                400,
            );
        });

        it("marks an unconditionally mandatory field as required", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const mandatoryFieldId = "BT-24-Procedure";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);

            // Assert
            expect(schema.nodes[mandatoryFieldId]?.constraints?.required).toBe(
                true,
            );
        });

        it("does not mark a conditionally mandatory field as required", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const conditionallyMandatoryFieldId = "BT-728-Procedure";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);

            // Assert
            expect(
                schema.nodes[conditionallyMandatoryFieldId]?.constraints
                    ?.required,
            ).toBeUndefined();
        });

        it("does not mark a field as required when its visibility gates only on hidden preset siblings", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const localLegalBasisDescriptionFieldId = "BT-01(f)-Procedure";
            const crossBorderLawDescriptionFieldId = "BT-09(b)-Procedure";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);

            // Assert
            expect(
                schema.nodes[localLegalBasisDescriptionFieldId]?.constraints
                    ?.required,
            ).toBeUndefined();
            expect(
                schema.nodes[localLegalBasisDescriptionFieldId]?.constraints
                    ?.visibleWhen,
            ).toBeDefined();
            expect(
                schema.nodes[crossBorderLawDescriptionFieldId]?.constraints
                    ?.required,
            ).toBeUndefined();
        });

        it("leaves an optional field without a required constraint", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const optionalFieldId = "BT-508-Procedure-Buyer";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);

            // Assert
            expect(
                schema.nodes[optionalFieldId]?.constraints?.required,
            ).toBeUndefined();
        });

        it("wires a reference field to its identifier scheme sources", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const buyerReferenceFieldId = "OPT-300-Procedure-Buyer";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);
            const node = schema.nodes[buyerReferenceFieldId];

            // Assert
            expect(node?.referenceOptions).toEqual([
                {
                    scheme: "ORG",
                    identifierNodeId: "OPT-200-Organization-Company",
                    labelNodeId: "BT-500-Organization-Company",
                },
            ]);
        });

        it("compiles the SDK forbidden condition into a visibleWhen predicate", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const legalFormDescriptionFieldId = "BT-76-Lot";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);

            // Assert
            expect(
                schema.nodes[legalFormDescriptionFieldId]?.constraints
                    ?.visibleWhen,
            ).toEqual({
                op: "eq",
                field: { id: "BT-761-Lot", absolute: false },
                value: "true",
            });
        });

        it("leaves a field without a conditional forbidden rule free of visibleWhen", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const alwaysShownFieldId = "BT-24-Procedure";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);

            // Assert
            expect(
                schema.nodes[alwaysShownFieldId]?.constraints?.visibleWhen,
            ).toBeUndefined();
        });

        // The tender's technical id is assigned by this app and materializes only
        // at serialization, so a gate waiting for an answer to it would hide the
        // fields it guards for good — the concession revenue terms among them.
        it("drops a gate on a system-assigned identifier from the field it guards", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "32");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const tenderGatedFieldIds = [
                "BT-160-Tender",
                "BT-3201-Tender",
                "OPT-310-Tender",
            ];

            // Act
            const schema = compileNoticeSchema(awardFormKey, noticeType);

            // Assert
            for (const fieldId of tenderGatedFieldIds) {
                const node = schema.nodes[fieldId];
                expect(node?.constraints?.visibleWhen).toBeUndefined();
                expect(node?.hidden).toBeUndefined();
            }
        });

        // The same rule read from the identifier's side: the gates on the fields
        // it guards are folded away because the id is taken to be always present,
        // so the id itself cannot be conditional — the SDK's gate on it would
        // otherwise drop the cbc:ID out of a row whose other answers still emit it.
        it("leaves a system-assigned identifier ungated so it is emitted with every row that carries it", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "32");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const gatedIdentifierFieldIds = [
                "OPT-316-Contract",
                "OPT-321-Tender",
            ];

            // Act
            const schema = compileNoticeSchema(awardFormKey, noticeType);

            // Assert
            for (const fieldId of gatedIdentifierFieldIds) {
                const node = schema.nodes[fieldId];
                expect(
                    loadFieldMetadata(sdkVersion, "32", fieldId)?.visibleWhen,
                ).toBeDefined();
                expect(node?.constraints?.visibleWhen).toBeUndefined();
                expect(node?.hidden).toBe(true);
            }
        });

        it("keeps the author-answered half of a gate that also tests an identifier", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "32");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const contractReferenceFieldId = "OPT-315-LotResult";

            // Act
            const schema = compileNoticeSchema(awardFormKey, noticeType);

            // Assert
            expect(
                schema.nodes[contractReferenceFieldId]?.constraints
                    ?.visibleWhen,
            ).toEqual({
                op: "eq",
                field: { id: "BT-142-LotResult", absolute: false },
                value: "selec-w",
            });
        });

        it("keeps a gate on an author-entered identifier that owns no scheme", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "32");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const contractConclusionDateFieldId = "BT-145-Contract";

            // Act
            const schema = compileNoticeSchema(awardFormKey, noticeType);

            // Assert
            expect(
                schema.nodes[contractConclusionDateFieldId]?.constraints
                    ?.visibleWhen,
            ).toEqual({
                op: "not",
                operand: {
                    op: "absent",
                    field: { id: "BT-3202-Contract", absolute: false },
                },
            });
        });

        it("attaches the regex pattern and numeric bounds from the SDK metadata", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const boundedNumberFieldId = "BT-31-Procedure";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);
            const constraints = schema.nodes[boundedNumberFieldId]?.constraints;

            // Assert
            expect(constraints?.pattern).toBe("^(\\d+)$");
            expect(constraints?.min).toBe(0);
            expect(constraints?.max).toBe(9999);
        });

        it("compiles a conditional mandatory rule into requiredWhen alongside visibleWhen", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const lateInfoDescriptionFieldId = "BT-772-Lot";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);
            const constraints =
                schema.nodes[lateInfoDescriptionFieldId]?.constraints;

            // Assert
            expect(constraints?.requiredWhen).toEqual({
                op: "eq",
                field: { id: "BT-771-Lot", absolute: false },
                value: "late-some",
            });
            expect(constraints?.visibleWhen).toBeDefined();
        });

        it("does not attach requiredWhen to an unconditionally mandatory field", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const unconditionallyMandatoryFieldId = "BT-24-Procedure";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);
            const constraints =
                schema.nodes[unconditionallyMandatoryFieldId]?.constraints;

            // Assert
            expect(constraints?.required).toBe(true);
            expect(constraints?.requiredWhen).toBeUndefined();
        });

        it("hides scheme-owning identifier fields so they are not rendered as inputs", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const organizationIdentifierFieldId =
                "OPT-200-Organization-Company";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);

            // Assert
            expect(schema.nodes[organizationIdentifierFieldId]?.hidden).toBe(
                true,
            );
        });

        it("keeps an author-entered identifier field without a scheme visible", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const previousNoticeReferenceFieldId = "OPP-090-Procedure";
            const legalBasisIdFieldId = "BT-01(c)-Procedure";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);

            // Assert
            expect(
                schema.nodes[previousNoticeReferenceFieldId]?.hidden,
            ).toBeUndefined();
            expect(schema.nodes[legalBasisIdFieldId]?.hidden).toBeUndefined();
        });

        it("carries the app-owned organisation row count the subtype declares", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }

            // Act
            const schema = compileNoticeSchema(formKey, noticeType, {
                "GR-Organisations": 2,
            });
            const section = findSection(schema, "GR-Organisations");

            // Assert
            expect(section?.repeatable).toBe(true);
            expect(section?.structuralInstances).toBe(2);
        });

        it("leaves the organisation row count unset when the subtype declares none", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);
            const section = findSection(schema, "GR-Organisations");

            // Assert
            expect(section?.structuralInstances).toBeUndefined();
        });

        it("caps the lot section at a single instance", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const lotSectionId = "GR-Lot";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);
            const section = schema.sections.find(
                (candidate) => candidate.id === lotSectionId,
            );

            // Assert
            expect(section?.repeatable).toBe(true);
            expect(section?.maxInstances).toBe(1);
        });

        it("hides the group-of-lots section entirely", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const lotsGroupSectionId = "GR-LotsGroup";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);
            const section = schema.sections.find(
                (candidate) => candidate.id === lotsGroupSectionId,
            );

            // Assert
            expect(section?.hidden).toBe(true);
            expect(section?.visibleWhen).toBeUndefined();
        });

        it("hides the lots-distribution section nested in the procedure section", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const lotsDistributionSectionId = "GR-Procedure-LotDistribution";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);
            const section = findSection(schema, lotsDistributionSectionId);

            // Assert
            expect(section?.hidden).toBe(true);
            expect(section?.visibleWhen).toBeUndefined();
        });

        it("shows the change section only when the change-version identifier is present", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const changeSectionId = "GR-Change";

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);
            const section = schema.sections.find(
                (candidate) => candidate.id === changeSectionId,
            );

            // Assert
            expect(section?.visibleWhen).toEqual({
                op: "present",
                field: { id: "BT-758-notice", absolute: false },
            });
        });

        it("leaves always-shown top-level sections without section visibility", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const alwaysShownSectionIds = [
                "GR-Buyer",
                "GR-Lot",
                "GR-Organisations-Section",
            ];

            // Act
            const schema = compileNoticeSchema(formKey, noticeType);

            // Assert
            for (const sectionId of alwaysShownSectionIds) {
                const section = schema.sections.find(
                    (candidate) => candidate.id === sectionId,
                );
                expect(section?.visibleWhen).toBeUndefined();
                expect(section?.hidden).toBeUndefined();
            }
        });

        // `unitCode` is XSD-mandatory on a measure, so a unit field whose
        // codelist cannot be resolved compiles to a node with no unit picker and
        // only fails when the author submits. Catch an SDK asset mismatch here
        // instead.
        it("resolves a unit codelist for every measure field the vendored SDK declares", () => {
            // Arrange
            const measureFields = Object.entries(
                vendoredFieldMetadata[sdkVersion] ?? {},
            ).flatMap(([noticeId, byField]) =>
                Object.entries(byField)
                    .filter(
                        ([, metadata]) =>
                            typeof (metadata as EformsFieldMetadata)
                                .unitFieldId === "string",
                    )
                    .map(([fieldId]) => ({ noticeId, fieldId })),
            );

            // Act
            const unresolved = measureFields.filter(({ noticeId, fieldId }) => {
                const unitFieldId = loadFieldMetadata(
                    sdkVersion,
                    noticeId,
                    fieldId,
                )?.unitFieldId;
                const codeListId = unitFieldId
                    ? loadFieldMetadata(sdkVersion, noticeId, unitFieldId)
                          ?.codeListId
                    : undefined;
                const options = codeListId
                    ? loadCodelistOptions(sdkVersion, codeListId)
                    : null;

                return !options?.length;
            });

            // Assert
            expect(measureFields.length).toBeGreaterThan(0);
            expect(unresolved).toEqual([]);
        });

        it("keeps a group without content as a section with no children", async () => {
            // Arrange
            const groupId = "GR-Empty";
            const content: readonly EformsContentNode[] = [
                { id: groupId, contentType: "group", displayType: "" },
            ];

            // Act
            const schema = await compileWithControlledSdk(content);

            // Assert
            expect(schema.sections[0].children).toEqual([
                {
                    kind: "section",
                    section: expect.objectContaining({
                        id: groupId,
                        children: [],
                    }),
                },
            ]);
        });

        it("registers a field that appears twice in one group once in the node registry", async () => {
            // Arrange
            const fieldId = "TX-1";
            const field: EformsContentNode = {
                id: fieldId,
                contentType: "field",
                displayType: "TEXTBOX",
            };
            const content: readonly EformsContentNode[] = [field, field];

            // Act
            const schema = await compileWithControlledSdk(content);

            // Assert
            expect(Object.keys(schema.nodes)).toEqual([fieldId]);
            expect(schema.sections[0].children).toEqual([
                { kind: "node", nodeId: fieldId },
                { kind: "node", nodeId: fieldId },
            ]);
        });

        it("renders a field whose codelist is not vendored as a select without options", async () => {
            // Arrange
            const fieldId = "CL-1";
            const missingCodelistId = "missing-codelist";
            const content: readonly EformsContentNode[] = [
                { id: fieldId, contentType: "field", displayType: "COMBOBOX" },
            ];

            // Act
            const schema = await compileWithControlledSdk(content, {
                fieldMetadata: {
                    [fieldId]: { type: "code", codeListId: missingCodelistId },
                },
            });

            // Assert
            expect(schema.nodes[fieldId].fieldType).toBe("select");
            expect(schema.nodes[fieldId].options).toBeUndefined();
        });

        it("takes the field type from the display type when the field has no SDK metadata", async () => {
            // Arrange
            const fieldId = "NB-1";
            const content: readonly EformsContentNode[] = [
                { id: fieldId, contentType: "field", displayType: "NUMBER" },
            ];

            // Act
            const schema = await compileWithControlledSdk(content);

            // Assert
            expect(schema.nodes[fieldId].fieldType).toBe("number");
        });

        it("falls back to a text field for a display type the registry does not map", async () => {
            // Arrange
            const fieldId = "TX-2";
            const unmappedDisplayType = "UNMAPPED_WIDGET";
            const content: readonly EformsContentNode[] = [
                {
                    id: fieldId,
                    contentType: "field",
                    displayType: unmappedDisplayType,
                },
            ];

            // Act
            const schema = await compileWithControlledSdk(content);

            // Assert
            expect(schema.nodes[fieldId].fieldType).toBe("text");
        });

        it("renders a url-typed field laid out as a TEXTBOX as a url field", async () => {
            // Arrange
            const fieldId = "OPT-110-Lot-FiscalLegis";
            const content: readonly EformsContentNode[] = [
                { id: fieldId, contentType: "field", displayType: "TEXTBOX" },
            ];

            // Act
            const schema = await compileWithControlledSdk(content, {
                fieldMetadata: { [fieldId]: { type: "url" } },
            });

            // Assert
            expect(schema.nodes[fieldId].fieldType).toBe("url");
        });

        it.each([
            ["BT-506-Organization-Company", "email", "email"],
            ["BT-503-Organization-Company", "phone", "phone"],
            ["BT-739-Organization-Company", "phone", "fax"],
        ] as const)(
            "gives %s (type %s) the %s placeholder",
            async (fieldId, type, placeholder) => {
                // Arrange
                const content: readonly EformsContentNode[] = [
                    {
                        id: fieldId,
                        contentType: "field",
                        displayType: "TEXTBOX",
                    },
                ];

                // Act
                const schema = await compileWithControlledSdk(content, {
                    fieldMetadata: { [fieldId]: { type } },
                });

                // Assert
                expect(schema.nodes[fieldId].placeholder).toBe(placeholder);
            },
        );

        it("omits the placeholder for a plain text field", async () => {
            // Arrange
            const fieldId = "BT-500-Organization-Company";
            const content: readonly EformsContentNode[] = [
                { id: fieldId, contentType: "field", displayType: "TEXTBOX" },
            ];

            // Act
            const schema = await compileWithControlledSdk(content, {
                fieldMetadata: { [fieldId]: { type: "text" } },
            });

            // Assert
            expect(schema.nodes[fieldId].placeholder).toBeUndefined();
        });

        it("omits the measure unit when the unit field carries no codelist", async () => {
            // Arrange
            const measureId = "AM-1";
            const unitFieldId = `${measureId}-Unit`;
            const content: readonly EformsContentNode[] = [
                { id: measureId, contentType: "field", displayType: "TEXTBOX" },
            ];

            // Act
            const schema = await compileWithControlledSdk(content, {
                fieldMetadata: {
                    [measureId]: { type: "measure", unitFieldId },
                },
            });

            // Assert
            expect(schema.nodes[measureId].fieldType).toBe("number");
            expect(schema.nodes[measureId].unit).toBeUndefined();
        });

        it("omits the measure unit when the unit codelist is not vendored", async () => {
            // Arrange
            const measureId = "AM-2";
            const unitFieldId = `${measureId}-Unit`;
            const content: readonly EformsContentNode[] = [
                { id: measureId, contentType: "field", displayType: "TEXTBOX" },
            ];

            // Act
            const schema = await compileWithControlledSdk(content, {
                fieldMetadata: {
                    [measureId]: { type: "measure", unitFieldId },
                    [unitFieldId]: {
                        type: "code",
                        codeListId: "missing-unit-codelist",
                    },
                },
            });

            // Assert
            expect(schema.nodes[measureId].unit).toBeUndefined();
        });

        it("omits the amount currency when the currency codelist is not vendored", async () => {
            // Arrange
            const amountId = "AM-3";
            const content: readonly EformsContentNode[] = [
                { id: amountId, contentType: "field", displayType: "AMOUNT" },
            ];

            // Act
            const schema = await compileWithControlledSdk(content, {
                fieldMetadata: { [amountId]: { type: "amount" } },
                codelists: {},
            });

            // Assert
            expect(schema.nodes[amountId].fieldType).toBe("amount");
            expect(schema.nodes[amountId].currency).toBeUndefined();
        });

        it("omits reference sources when none of the referenced identifier schemes exists in the notice", async () => {
            // Arrange
            const referenceId = "RF-1";
            const content: readonly EformsContentNode[] = [
                {
                    id: referenceId,
                    contentType: "field",
                    displayType: "TEXTBOX",
                },
            ];

            // Act
            const schema = await compileWithControlledSdk(content, {
                fieldMetadata: {
                    [referenceId]: { type: "id-ref", idSchemes: ["ORG"] },
                },
            });

            // Assert
            expect(schema.nodes[referenceId].referenceOptions).toBeUndefined();
        });

        it("keeps a field visible when an or-gate is satisfied by a present scheme-owning identifier", async () => {
            // Arrange
            const gatedFieldId = "TX-GATED";
            const identifierFieldId = "ORG-ID";
            const content: readonly EformsContentNode[] = [
                {
                    id: gatedFieldId,
                    contentType: "field",
                    displayType: "TEXTBOX",
                },
            ];

            // Act
            const schema = await compileWithControlledSdk(content, {
                fieldMetadata: {
                    [identifierFieldId]: { type: "id", idScheme: "ORG" },
                    [gatedFieldId]: {
                        type: "text",
                        visibleWhen: {
                            op: "or",
                            operands: [
                                {
                                    op: "present",
                                    field: {
                                        id: identifierFieldId,
                                        absolute: false,
                                    },
                                },
                                {
                                    op: "present",
                                    field: {
                                        id: "TX-OTHER",
                                        absolute: false,
                                    },
                                },
                            ],
                        },
                    },
                },
            });

            // Assert
            expect(schema.nodes[gatedFieldId].hidden).toBeUndefined();
            expect(schema.nodes[gatedFieldId].constraints).toBeUndefined();
        });
    });
});
