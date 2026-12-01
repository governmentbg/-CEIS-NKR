import { describe, expect, it, vi } from "vitest";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { getFormPageLayout } from "../../application/catalog/get-form-page-layout";
import { buildVisualModel } from "../../application/editing/build-visual-model";

vi.mock(
    "../../application/catalog/get-form-page-layout",
    async (importOriginal) => {
        const actual =
            await importOriginal<
                typeof import("../../application/catalog/get-form-page-layout")
            >();

        return {
            ...actual,
            getFormPageLayout: vi.fn(actual.getFormPageLayout),
        };
    },
);

import { keywords } from "../../../domain/domain-keywords";
import { failure, failureKind } from "../../../domain/result";
import {
    answerKey,
    BgPublicationFormKey,
    findSection,
    type PublicationFormBindingResolver,
    repeatableInstanceKey,
} from "../../domain";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";

const sdkVersion = "1.14.0";
const formKey = TedPublicationFormKey.ConcessionNotice;
const concessionName = "Coastal parking concession";
const lotDescription = "Subject description\n\nObject description";
const additionalCpvCodes = ["34928480", "45233140"];
const additionalCpvSectionId = "GR-Procedure-Scope-AdditionalClassification";

const titleNodeId = "BT-21-Procedure";
const cpvNodeId = "BT-262-Procedure";

function buildResolver(
    resolved: Record<string, string | string[]>,
): PublicationFormBindingResolver {
    return {
        resolve: (sourceIds) => {
            const out: Record<string, string | string[]> = {};
            for (const sourceId of sourceIds) {
                out[sourceId] = resolved[sourceId] ?? "";
            }

            return Promise.resolve(out);
        },
    };
}

function resolverWithOnlyTitle(): PublicationFormBindingResolver {
    return buildResolver({ "procedure.concessionName": concessionName });
}

function emptyStoredAnswers() {
    return {
        formKey,
        providerVersion: sdkVersion,
        values: {},
        repeatableInstances: {},
    };
}

describe("buildVisualModel", () => {
    describe("failure", () => {
        it("returns the page layout failure when the layout does not fit the schema", async () => {
            // Arrange
            const layoutFailure = failure({
                kind: failureKind.validation,
                messageKeyword: keywords.publicationForms.errors.invalid,
                resource: formKey,
            });
            vi.mocked(getFormPageLayout).mockReturnValueOnce(layoutFailure);

            // Act
            const result = await buildVisualModel(
                formKey,
                sdkVersion,
                emptyStoredAnswers(),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result).toBe(layoutFailure);
        });
    });

    describe("success", () => {
        it("locks the procedure-bound title answer and prefills it from the resolver", async () => {
            // Arrange
            const resolver = resolverWithOnlyTitle();

            // Act
            const result = await buildVisualModel(
                formKey,
                sdkVersion,
                emptyStoredAnswers(),
                resolver,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.readOnlyNodeKeys).toContain(
                answerKey(titleNodeId),
            );
            expect(result.value.answers.values[answerKey(titleNodeId)]).toBe(
                concessionName,
            );
            expect(result.value.boundFieldSources[answerKey(titleNodeId)]).toBe(
                "basicData",
            );
        });

        it("keeps a procedure-bound answer locked even when the procedure has no value yet", async () => {
            // Arrange
            const resolver = resolverWithOnlyTitle();

            // Act
            const result = await buildVisualModel(
                formKey,
                sdkVersion,
                emptyStoredAnswers(),
                resolver,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.readOnlyNodeKeys).toContain(
                answerKey(cpvNodeId),
            );
            expect(result.value.answers.values[answerKey(cpvNodeId)]).toBe("");
        });

        it("prefills the lot fields from the resolver at the lot instance path", async () => {
            // Arrange
            const resolver = buildResolver({
                "procedure.concessionName": concessionName,
                "procedure.lotDescription": lotDescription,
                "procedure.contractNature": "works",
                "procedure.euFundedCode": "eu-funds",
            });

            // Act
            const result = await buildVisualModel(
                formKey,
                sdkVersion,
                emptyStoredAnswers(),
                resolver,
            );

            // Assert
            expectSuccessResult(result);
            const values = result.value.answers.values;
            expect(values[answerKey("BT-21-Lot", "0.0")]).toBe(concessionName);
            expect(values[answerKey("BT-24-Lot", "0.0")]).toBe(lotDescription);
            expect(values[answerKey("BT-23-Lot", "0.0")]).toBe("works");
            expect(values[answerKey("BT-60-Lot", "0.0")]).toBe("eu-funds");
            expect(result.value.readOnlyNodeKeys).toEqual(
                expect.arrayContaining([
                    answerKey("BT-21-Lot", "0.0"),
                    answerKey("BT-60-Lot", "0.0"),
                ]),
            );
        });

        it("fans the additional CPV codes into read-only classification rows", async () => {
            // Arrange
            const resolver = buildResolver({
                "procedure.concessionName": concessionName,
                "procedure.cpvAdditional": additionalCpvCodes,
            });

            // Act
            const result = await buildVisualModel(
                formKey,
                sdkVersion,
                emptyStoredAnswers(),
                resolver,
            );

            // Assert
            expectSuccessResult(result);
            const values = result.value.answers.values;
            expect(values[answerKey("BT-263-Procedure", "0.0")]).toBe(
                additionalCpvCodes[0],
            );
            expect(values[answerKey("BT-263-Procedure", "0.1")]).toBe(
                additionalCpvCodes[1],
            );
            expect(values[answerKey("BT-26(a)-Procedure", "0.0")]).toBe("cpv");
            expect(
                result.value.answers.repeatableInstances[
                    repeatableInstanceKey(additionalCpvSectionId, "0")
                ],
            ).toBe(additionalCpvCodes.length);
            expect(
                findSection(result.value.schema, additionalCpvSectionId)
                    ?.readOnly,
            ).toBe(true);
            expect(
                result.value.boundFieldSources[
                    answerKey("BT-263-Procedure", "0.1")
                ],
            ).toBe("basicData");
            expect(
                result.value.boundFieldSources[
                    answerKey("BT-26(a)-Procedure", "0.1")
                ],
            ).toBeUndefined();
        });

        it("locks the app-owned organisation and reference answers in their own rows", async () => {
            // Arrange
            const resolver = resolverWithOnlyTitle();
            const seededCountryKey = answerKey(
                "BT-514-Organization-Company",
                "0.0",
            );
            const seededBuyerKey = answerKey("OPT-300-Procedure-Buyer", "0.0");
            const storedAnswers = {
                ...emptyStoredAnswers(),
                values: {
                    [seededCountryKey]: "BGR",
                    [seededBuyerKey]: "ORG-0001",
                },
            };

            // Act
            const result = await buildVisualModel(
                formKey,
                sdkVersion,
                storedAnswers,
                resolver,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.readOnlyNodeKeys).toEqual(
                expect.arrayContaining([seededCountryKey, seededBuyerKey]),
            );
            // The same node stays the author's in a row the app does not fill.
            expect(result.value.readOnlyNodeKeys).not.toContain(
                answerKey("BT-514-Organization-Company", "0.2"),
            );
            expect(
                result.value.schema.nodes["BT-500-Organization-Company"]
                    ?.readOnly,
            ).toBe(false);
        });

        // The concedent's contact details own these fields, so the lock does not
        // wait for one to hold a value: an empty box means the profile is empty,
        // and the next profile sync would overwrite anything typed past it.
        it("locks an app-owned answer the seed never filled", async () => {
            // Arrange
            const resolver = resolverWithOnlyTitle();

            // Act
            const result = await buildVisualModel(
                formKey,
                sdkVersion,
                emptyStoredAnswers(),
                resolver,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.readOnlyNodeKeys).toContain(
                answerKey("BT-513-Organization-Company", "0.0"),
            );
            expect(
                result.value.boundFieldSources[
                    answerKey("BT-513-Organization-Company", "0.0")
                ],
            ).toBe("concedentContactDetails");
        });

        it("identifies the concedent organisation name, not the buyer reference, as sourced from the concedent name", async () => {
            // Arrange
            const resolver = resolverWithOnlyTitle();
            const concedentNameKey = answerKey(
                "BT-500-Organization-Company",
                "0.0",
            );
            const buyerReferenceKey = answerKey(
                "OPT-300-Procedure-Buyer",
                "0.0",
            );

            // Act
            const result = await buildVisualModel(
                formKey,
                sdkVersion,
                emptyStoredAnswers(),
                resolver,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value.boundFieldSources[concedentNameKey]).toBe(
                "concedentName",
            );
            expect(
                result.value.boundFieldSources[buyerReferenceKey],
            ).toBeUndefined();
            expect(
                result.value.boundFieldSources[
                    answerKey("BT-500-Organization-Company", "0.1")
                ],
            ).toBeUndefined();
        });

        it("identifies a Bulgarian-form grantor name as sourced from the basic data", async () => {
            // Arrange
            const bgFormKey = BgPublicationFormKey.ZkConcessionAwardNotice;
            const storedAnswers = {
                formKey: bgFormKey,
                providerVersion: "v1",
                values: {},
                repeatableInstances: {},
            };

            // Act
            const result = await buildVisualModel(
                bgFormKey,
                storedAnswers.providerVersion,
                storedAnswers,
                buildResolver({}),
            );

            // Assert
            expectSuccessResult(result);
            expect(
                result.value.boundFieldSources[answerKey("grantor.name")],
            ).toBe("basicData");
        });

        it("prefills the constant currency and classification-type companions", async () => {
            // Arrange
            const resolver = resolverWithOnlyTitle();

            // Act
            const result = await buildVisualModel(
                formKey,
                sdkVersion,
                emptyStoredAnswers(),
                resolver,
            );

            // Assert
            expectSuccessResult(result);
            const values = result.value.answers.values;
            expect(values[answerKey("BT-27-Procedure-Currency")]).toBe("EUR");
            expect(values[answerKey("BT-26(m)-Procedure")]).toBe("cpv");
            expect(values[answerKey("BT-27-Lot-Currency", "0.0")]).toBe("EUR");
            expect(values[answerKey("BT-99-Lot", "0.0")]).toContain("КЗК");
            expect(
                result.value.boundFieldSources[
                    answerKey("BT-27-Procedure-Currency")
                ],
            ).toBeUndefined();
        });

        it("identifies Bulgarian-form fields sourced from basic data and concedent contact details", async () => {
            // Arrange
            const bgFormKey = BgPublicationFormKey.ProcedureOpeningNotice;
            const resolver = buildResolver({
                "procedure.concessionName": concessionName,
            });
            const storedAnswers = {
                formKey: bgFormKey,
                providerVersion: "v1",
                values: {},
                repeatableInstances: {},
            };

            // Act
            const result = await buildVisualModel(
                bgFormKey,
                storedAnswers.providerVersion,
                storedAnswers,
                resolver,
            );

            // Assert
            expectSuccessResult(result);
            expect(
                result.value.boundFieldSources[answerKey("concessionName")],
            ).toBe("basicData");
            expect(
                result.value.boundFieldSources[answerKey("grantor.email")],
            ).toBe("concedentContactDetails");
            expect(
                result.value.boundFieldSources[
                    answerKey("reviewInformation.reviewBody.email")
                ],
            ).toBeUndefined();
        });
    });
});
