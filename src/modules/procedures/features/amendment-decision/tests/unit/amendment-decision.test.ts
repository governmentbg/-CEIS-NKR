import { describe, expect, it } from "vitest";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import { validation } from "@/building-blocks/domain/validation";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import {
    AmendmentDecision,
    type AmendmentDecisionProps,
    type UpdateAmendmentDecisionDataInput,
} from "../../domain/amendment-decision";
import { AmendmentDecisionLegalBasis } from "../../domain/amendment-decision-legal-basis";
import { AmendmentDecisionStatus } from "../../domain/amendment-decision-status";

const VALID_PROCEDURE_ID = "019ee082-1de6-7000-a92b-01af505a2bb6";
const SIGNED_DOCUMENT_ID = "019ee082-3000-7000-a92b-03af505a2bb6";
const DECISION_DATE = new Date("2026-07-01T09:00:00.000Z");

function buildProps(
    overrides: Partial<AmendmentDecisionProps> = {},
): AmendmentDecisionProps {
    return {
        id: "019ee082-2000-7000-a92b-02af505a2bb6",
        procedureId: VALID_PROCEDURE_ID,
        status: AmendmentDecisionStatus.Draft,
        legalBasisCorrection: [],
        additionalLegalBasis: null,
        factualCircumstances: null,
        hasDocumentationChanges: null,
        documentationChanges: [],
        additionalDispositiveItems: [],
        signatoryName: null,
        signedAmendmentDecisionDocumentId: null,
        decisionNumber: null,
        decisionDate: null,
        ...overrides,
    };
}

function buildUpdateInput(
    overrides: Partial<UpdateAmendmentDecisionDataInput> = {},
): UpdateAmendmentDecisionDataInput {
    return {
        legalBasisCorrection: [AmendmentDecisionLegalBasis.Art79_4_5],
        additionalLegalBasis: null,
        factualCircumstances: "Factual circumstances of the correction",
        hasDocumentationChanges: false,
        documentationChanges: [],
        additionalDispositiveItems: [],
        signatoryName: "Ivan Petrov",
        ...overrides,
    };
}

function buildSignInput(
    overrides: Partial<{
        signedDocumentId: string;
        decisionNumber: string | null;
        decisionDate: Date | null;
    }> = {},
) {
    return {
        signedDocumentId: SIGNED_DOCUMENT_ID,
        decisionNumber: "AD-42/2026",
        decisionDate: DECISION_DATE,
        ...overrides,
    };
}

describe("AmendmentDecision.create", () => {
    describe("success", () => {
        it("creates a draft decision with empty multi-value fields and null business fields", () => {
            // Arrange
            const input = { procedureId: VALID_PROCEDURE_ID };

            // Act
            const result = AmendmentDecision.create(input);

            // Assert
            expectSuccessResult(result);
            const { amendmentDecision } = result.value;
            expect(amendmentDecision.procedureId).toBe(input.procedureId);
            expect(amendmentDecision.status).toBe(
                AmendmentDecisionStatus.Draft,
            );
            expect(amendmentDecision.legalBasisCorrection).toEqual([]);
            expect(amendmentDecision.documentationChanges).toEqual([]);
            expect(amendmentDecision.additionalDispositiveItems).toEqual([]);
            expect(amendmentDecision.additionalLegalBasis).toBeNull();
            expect(amendmentDecision.factualCircumstances).toBeNull();
            expect(amendmentDecision.hasDocumentationChanges).toBeNull();
            expect(amendmentDecision.signatoryName).toBeNull();
            expect(
                amendmentDecision.signedAmendmentDecisionDocumentId,
            ).toBeNull();
            expect(amendmentDecision.decisionNumber).toBeNull();
            expect(amendmentDecision.decisionDate).toBeNull();
            expect(amendmentDecision.id).toMatch(
                /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
            );
        });
    });

    describe("failure", () => {
        it("rejects a procedure id that is not a uuid", () => {
            // Arrange
            const input = { procedureId: "not-a-uuid" };

            // Act
            const result = AmendmentDecision.create(input);

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["procedureId"]],
            });
        });
    });
});

describe("AmendmentDecision.updateData", () => {
    describe("success", () => {
        it("applies the data and advances a draft decision to READY_FOR_DOWNLOAD", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(buildProps());
            const input = buildUpdateInput({
                legalBasisCorrection: [
                    AmendmentDecisionLegalBasis.Art79_4_5,
                    AmendmentDecisionLegalBasis.Art81_2,
                ],
                additionalLegalBasis: "Additional legal basis",
                additionalDispositiveItems: ["First item", "Second item"],
            });

            // Act
            const result = amendmentDecision.updateData(input);

            // Assert
            expectSuccessResult(result);
            expect(amendmentDecision.legalBasisCorrection).toEqual(
                input.legalBasisCorrection,
            );
            expect(amendmentDecision.additionalLegalBasis).toBe(
                "Additional legal basis",
            );
            expect(amendmentDecision.factualCircumstances).toBe(
                input.factualCircumstances,
            );
            expect(amendmentDecision.additionalDispositiveItems).toEqual([
                "First item",
                "Second item",
            ]);
            expect(amendmentDecision.signatoryName).toBe("Ivan Petrov");
            expect(amendmentDecision.status).toBe(
                AmendmentDecisionStatus.ReadyForDownload,
            );
        });

        it("keeps the status READY_FOR_DOWNLOAD when edited again", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(
                buildProps({
                    status: AmendmentDecisionStatus.ReadyForDownload,
                }),
            );

            // Act
            const result = amendmentDecision.updateData(buildUpdateInput());

            // Assert
            expectSuccessResult(result);
            expect(amendmentDecision.status).toBe(
                AmendmentDecisionStatus.ReadyForDownload,
            );
        });

        it("resets a READY_FOR_SIGN decision to READY_FOR_DOWNLOAD when edited after the document was generated", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(
                buildProps({ status: AmendmentDecisionStatus.ReadyForSign }),
            );

            // Act
            const result = amendmentDecision.updateData(buildUpdateInput());

            // Assert
            expectSuccessResult(result);
            expect(amendmentDecision.status).toBe(
                AmendmentDecisionStatus.ReadyForDownload,
            );
        });

        it("stores the documentation changes when hasDocumentationChanges is true", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(buildProps());
            const documentationChanges = [
                {
                    documentSectionReference: "Раздел II, т. 3, стр. 4",
                    oldText: "Стар текст",
                    newText: "Нов текст",
                },
            ];

            // Act
            const result = amendmentDecision.updateData(
                buildUpdateInput({
                    hasDocumentationChanges: true,
                    documentationChanges,
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(amendmentDecision.hasDocumentationChanges).toBe(true);
            expect(amendmentDecision.documentationChanges).toEqual(
                documentationChanges,
            );
        });

        it("ignores supplied rows and stores an empty array when hasDocumentationChanges is false", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(buildProps());

            // Act
            const result = amendmentDecision.updateData(
                buildUpdateInput({
                    hasDocumentationChanges: false,
                    documentationChanges: [
                        {
                            documentSectionReference: "Раздел II",
                            oldText: "Стар текст",
                            newText: "Нов текст",
                        },
                    ],
                }),
            );

            // Assert
            expectSuccessResult(result);
            expect(amendmentDecision.hasDocumentationChanges).toBe(false);
            expect(amendmentDecision.documentationChanges).toEqual([]);
        });
    });

    describe("failure", () => {
        it("rejects editing once the decision is signed", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(
                buildProps({ status: AmendmentDecisionStatus.Signed }),
            );

            // Act
            const result = amendmentDecision.updateData(buildUpdateInput());

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.amendmentDecisionNotEditable,
            );
        });

        it("requires at least one legal basis for the correction", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(buildProps());

            // Act
            const result = amendmentDecision.updateData(
                buildUpdateInput({ legalBasisCorrection: [] }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["legalBasisCorrection"]],
            });
            expect(result.error.issues?.[0]?.messageKeyword).toBe(
                keywords.procedures.errors.legalBasisCorrectionRequired,
            );
        });

        it("rejects an unknown legal basis value", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(buildProps());

            // Act
            const result = amendmentDecision.updateData(
                buildUpdateInput({
                    legalBasisCorrection: [
                        "UNKNOWN" as AmendmentDecisionLegalBasis,
                    ],
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["legalBasisCorrection", 0]],
            });
        });

        it("requires the factual circumstances", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(buildProps());

            // Act
            const result = amendmentDecision.updateData(
                buildUpdateInput({ factualCircumstances: null }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["factualCircumstances"]],
            });
        });

        it("requires the has-documentation-changes flag", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(buildProps());

            // Act
            const result = amendmentDecision.updateData(
                buildUpdateInput({ hasDocumentationChanges: null }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["hasDocumentationChanges"]],
            });
        });

        it("requires at least one row when hasDocumentationChanges is true", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(buildProps());

            // Act
            const result = amendmentDecision.updateData(
                buildUpdateInput({
                    hasDocumentationChanges: true,
                    documentationChanges: [],
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["documentationChanges"]],
            });
            expect(result.error.issues?.[0]?.messageKeyword).toBe(
                keywords.procedures.errors.documentationChangesRequired,
            );
        });

        it("rejects a documentation-change row missing its new text", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(buildProps());

            // Act
            const result = amendmentDecision.updateData(
                buildUpdateInput({
                    hasDocumentationChanges: true,
                    documentationChanges: [
                        {
                            documentSectionReference: "Раздел II",
                            oldText: "Стар текст",
                            newText: "",
                        },
                    ],
                }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["documentationChanges", 0, "newText"]],
            });
        });

        it("rejects an empty additional dispositive item", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(buildProps());

            // Act
            const result = amendmentDecision.updateData(
                buildUpdateInput({ additionalDispositiveItems: [""] }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["additionalDispositiveItems", 0]],
            });
        });

        it("rejects a signatory name with fewer than two words", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(buildProps());

            // Act
            const result = amendmentDecision.updateData(
                buildUpdateInput({ signatoryName: "Иван" }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["signatoryName"]],
            });
            expect(result.error.issues?.[0]?.messageKeyword).toBe(
                keywords.procedures.errors.signatoryNameTooFewWords,
            );
        });

        it("requires the signatory name", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(buildProps());

            // Act
            const result = amendmentDecision.updateData(
                buildUpdateInput({ signatoryName: null }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["signatoryName"]],
            });
            expect(result.error.issues?.[0]?.messageKeyword).toBe(
                validation.keywords.required,
            );
            expect(amendmentDecision.status).toBe(
                AmendmentDecisionStatus.Draft,
            );
        });

        it("rejects additional legal basis longer than the maximum", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(buildProps());

            // Act
            const result = amendmentDecision.updateData(
                buildUpdateInput({ additionalLegalBasis: "x".repeat(501) }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["additionalLegalBasis"]],
            });
        });
    });
});

describe("AmendmentDecision.sign", () => {
    describe("success", () => {
        it("records the signed document and decision details and advances READY_FOR_SIGN to SIGNED", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(
                buildProps({ status: AmendmentDecisionStatus.ReadyForSign }),
            );
            const input = buildSignInput();

            // Act
            const result = amendmentDecision.sign(input);

            // Assert
            expectSuccessResult(result);
            expect(amendmentDecision.status).toBe(
                AmendmentDecisionStatus.Signed,
            );
            expect(amendmentDecision.signedAmendmentDecisionDocumentId).toBe(
                input.signedDocumentId,
            );
            expect(amendmentDecision.decisionNumber).toBe(input.decisionNumber);
            expect(amendmentDecision.decisionDate).toEqual(input.decisionDate);
        });
    });

    describe("failure", () => {
        it.each([
            AmendmentDecisionStatus.Draft,
            AmendmentDecisionStatus.ReadyForDownload,
            AmendmentDecisionStatus.Signed,
        ])("rejects signing when the decision is in %s", (status) => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(
                buildProps({ status }),
            );

            // Act
            const result = amendmentDecision.sign(buildSignInput());

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.amendmentDecisionCannotBeSigned,
            );
        });

        it("rejects a signed document id that is not a uuid", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(
                buildProps({ status: AmendmentDecisionStatus.ReadyForSign }),
            );

            // Act
            const result = amendmentDecision.sign(
                buildSignInput({ signedDocumentId: "not-a-uuid" }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["signedDocumentId"]],
            });
            expect(amendmentDecision.status).toBe(
                AmendmentDecisionStatus.ReadyForSign,
            );
        });

        it("requires the decision number and the decision date", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(
                buildProps({ status: AmendmentDecisionStatus.ReadyForSign }),
            );

            // Act
            const result = amendmentDecision.sign(
                buildSignInput({ decisionNumber: null, decisionDate: null }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["decisionNumber"], ["decisionDate"]],
            });
        });

        it("rejects a decision date that is not a valid date", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(
                buildProps({ status: AmendmentDecisionStatus.ReadyForSign }),
            );

            // Act
            const result = amendmentDecision.sign(
                buildSignInput({ decisionDate: new Date("not-a-date") }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["decisionDate"]],
            });
            expect(result.error.issues?.[0]?.messageKeyword).toBe(
                validation.keywords.invalid,
            );
            expect(amendmentDecision.status).toBe(
                AmendmentDecisionStatus.ReadyForSign,
            );
        });

        it("rejects a decision date in the future", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(
                buildProps({ status: AmendmentDecisionStatus.ReadyForSign }),
            );

            // Act
            const result = amendmentDecision.sign(
                buildSignInput({ decisionDate: new Date("2999-01-01") }),
            );

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["decisionDate"]],
            });
            expect(result.error.issues?.[0]?.messageKeyword).toBe(
                keywords.procedures.errors.decisionDateMustNotBeInFuture,
            );
        });
    });
});

describe("AmendmentDecision.ensureSigned", () => {
    describe("success", () => {
        it("passes for a signed amendment decision", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(
                buildProps({ status: AmendmentDecisionStatus.Signed }),
            );

            // Act
            const result = amendmentDecision.ensureSigned();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("rejects an amendment decision that is not yet signed", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(
                buildProps({ status: AmendmentDecisionStatus.ReadyForSign }),
            );

            // Act
            const result = amendmentDecision.ensureSigned();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.amendmentDecisionNotSigned,
            );
        });
    });
});

describe("AmendmentDecision.markReadyForSign", () => {
    describe("success", () => {
        it("advances READY_FOR_DOWNLOAD to READY_FOR_SIGN", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(
                buildProps({
                    status: AmendmentDecisionStatus.ReadyForDownload,
                }),
            );

            // Act
            amendmentDecision.markReadyForSign();

            // Assert
            expect(amendmentDecision.status).toBe(
                AmendmentDecisionStatus.ReadyForSign,
            );
        });

        it.each([
            AmendmentDecisionStatus.Draft,
            AmendmentDecisionStatus.Signed,
        ])(
            "leaves the status untouched when the decision is in %s",
            (status) => {
                // Arrange
                const amendmentDecision = new AmendmentDecision(
                    buildProps({ status }),
                );

                // Act
                amendmentDecision.markReadyForSign();

                // Assert
                expect(amendmentDecision.status).toBe(status);
            },
        );
    });
});

describe("AmendmentDecision.ensureCanGenerateDocument", () => {
    describe("success", () => {
        it.each([
            AmendmentDecisionStatus.ReadyForDownload,
            AmendmentDecisionStatus.ReadyForSign,
        ])("allows generating the document while in %s", (status) => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(
                buildProps({ status }),
            );

            // Act
            const result = amendmentDecision.ensureCanGenerateDocument();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("rejects generating the document while still in draft", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(
                buildProps({ status: AmendmentDecisionStatus.Draft }),
            );

            // Act
            const result = amendmentDecision.ensureCanGenerateDocument();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.amendmentDecisionNotReadyForDownload,
            );
        });

        it("rejects generating the document once the decision is signed", () => {
            // Arrange
            const amendmentDecision = new AmendmentDecision(
                buildProps({ status: AmendmentDecisionStatus.Signed }),
            );

            // Act
            const result = amendmentDecision.ensureCanGenerateDocument();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.procedures.errors.amendmentDecisionNotEditable,
            );
        });
    });
});
