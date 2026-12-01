import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { createUuid } from "@/building-blocks/domain/ids";
import { validation } from "@/building-blocks/domain/validation";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ConcessionTerminationBreachingParty } from "../../domain/concession-termination-breaching-party";
import { ConcessionTerminationInfo } from "../../domain/concession-termination-info";
import { ConcessionTerminationInfoStatus } from "../../domain/concession-termination-info-status";
import { ConcessionTerminationLegalBasis } from "../../domain/concession-termination-legal-basis";
import {
    buildSavedZpbTerminationInfo,
    buildTerminationInfo,
    buildZpbDataInput,
    buildZuchkDataInput,
    contractSignedOn,
} from "./concession-termination-info-fixtures";

const errors = str.concessions.errors;
const context = { contractSignedOn };

function issuePaths(
    result: ReturnType<ConcessionTerminationInfo["updateData"]>,
) {
    expectFailureResult(result);
    return (result.error.issues ?? []).map((issue) => issue.path.join("."));
}

describe("ConcessionTerminationInfo.create", () => {
    describe("success", () => {
        it("creates a ЗПБ draft with the trimmed deposit prefill", () => {
            // Arrange
            const concessionId = createUuid();
            const depositName = "Находище „Черни връх“";
            const depositSections = "Север, Юг";
            const resourceType = "строителни материали";

            // Act
            const result = ConcessionTerminationInfo.create({
                concessionId,
                law: ConcessionLaw.Zpb,
                depositName: ` ${depositName} `,
                depositSections,
                resourceType,
            });

            // Assert
            expectSuccessResult(result);
            const { concessionTerminationInfo } = result.value;
            expect(concessionTerminationInfo.concessionId).toBe(concessionId);
            expect(concessionTerminationInfo.law).toBe(ConcessionLaw.Zpb);
            expect(concessionTerminationInfo.status).toBe(
                ConcessionTerminationInfoStatus.Draft,
            );
            expect(concessionTerminationInfo.depositName).toBe(depositName);
            expect(concessionTerminationInfo.depositSections).toBe(
                depositSections,
            );
            expect(concessionTerminationInfo.resourceType).toBe(resourceType);
            expect(concessionTerminationInfo.signedDocumentId).toBeNull();
            expect(concessionTerminationInfo.publishedAt).toBeNull();
        });

        it("drops the deposit prefill of a ЗУЧК record", () => {
            // Arrange
            const law = ConcessionLaw.Zuchk;

            // Act
            const result = ConcessionTerminationInfo.create({
                concessionId: createUuid(),
                law,
                depositName: "Находище",
                depositSections: "Север",
                resourceType: "пясък",
            });

            // Assert
            expectSuccessResult(result);
            const { concessionTerminationInfo } = result.value;
            expect(concessionTerminationInfo.law).toBe(law);
            expect(concessionTerminationInfo.depositName).toBeNull();
            expect(concessionTerminationInfo.depositSections).toBeNull();
            expect(concessionTerminationInfo.resourceType).toBeNull();
        });
    });

    describe("failure", () => {
        it("refuses a ЗК concession", () => {
            // Arrange
            const law = ConcessionLaw.Zk;

            // Act
            const result = ConcessionTerminationInfo.create({
                concessionId: createUuid(),
                law,
                depositName: null,
                depositSections: null,
                resourceType: null,
            });

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                errors.concessionTerminationInfoNotAvailable,
            );
        });
    });
});

describe("ConcessionTerminationInfo.updateData", () => {
    describe("success", () => {
        it("stores the full ЗПБ data and moves a draft to ready for download", () => {
            // Arrange
            const terminationInfo = buildTerminationInfo();
            const input = buildZpbDataInput({ signatoryName: " Иван Петров " });

            // Act
            const result = terminationInfo.updateData(input, context);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ changed: true });
            expect(terminationInfo.status).toBe(
                ConcessionTerminationInfoStatus.ReadyForDownload,
            );
            expect(terminationInfo.depositName).toBe(input.depositName);
            expect(terminationInfo.depositSections).toBe(input.depositSections);
            expect(terminationInfo.resourceType).toBe(input.resourceType);
            expect(terminationInfo.terminationDate).toEqual(
                input.terminationDate,
            );
            expect(terminationInfo.legalBasis).toBe(input.legalBasis);
            expect(terminationInfo.signatoryName).toBe("Иван Петров");
            expect(terminationInfo.actName).toBe(input.actName);
            expect(terminationInfo.actNumber).toBe(input.actNumber);
            expect(terminationInfo.actDate).toEqual(input.actDate);
            expect(terminationInfo.objectAcceptanceDate).toEqual(
                input.objectAcceptanceDate,
            );
            expect(terminationInfo.handoverProtocolNumber).toBe(
                input.handoverProtocolNumber,
            );
            expect(terminationInfo.handoverProtocolDate).toEqual(
                input.handoverProtocolDate,
            );
            expect(terminationInfo.breachingParty).toBeNull();
            expect(terminationInfo.otherLegalBasis).toBeNull();
        });

        it("keeps the status when the save changes nothing", () => {
            // Arrange
            const terminationInfo = buildSavedZpbTerminationInfo(
                ConcessionTerminationInfoStatus.ReadyForSign,
            );

            // Act
            const result = terminationInfo.updateData(
                buildZpbDataInput(),
                context,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ changed: false });
            expect(terminationInfo.status).toBe(
                ConcessionTerminationInfoStatus.ReadyForSign,
            );
        });

        it("drops a record ready for sign back to ready for download when the data changes", () => {
            // Arrange
            const terminationInfo = buildSavedZpbTerminationInfo(
                ConcessionTerminationInfoStatus.ReadyForSign,
            );
            const actNumber = "РД-16-999";

            // Act
            const result = terminationInfo.updateData(
                buildZpbDataInput({ actNumber }),
                context,
            );

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ changed: true });
            expect(terminationInfo.actNumber).toBe(actNumber);
            expect(terminationInfo.status).toBe(
                ConcessionTerminationInfoStatus.ReadyForDownload,
            );
        });

        it("drops conditional text that does not apply to the chosen ground", () => {
            // Arrange
            const terminationInfo = buildTerminationInfo();
            const input = buildZpbDataInput({
                legalBasis: ConcessionTerminationLegalBasis.MutualAgreement,
                otherBasis: "текст за друго основание",
                otherContractualBasis: "текст за договорно основание",
                stateEnterpriseOtherCondition: "текст за условие",
            });

            // Act
            const result = terminationInfo.updateData(input, context);

            // Assert
            expectSuccessResult(result);
            expect(terminationInfo.otherBasis).toBeNull();
            expect(terminationInfo.otherContractualBasis).toBeNull();
            expect(terminationInfo.stateEnterpriseOtherCondition).toBeNull();
        });

        it("stores the conditional text of the chosen ground", () => {
            // Arrange
            const terminationInfo = buildTerminationInfo();
            const otherBasis = "Решение на Министерския съвет";
            const input = buildZpbDataInput({
                legalBasis: ConcessionTerminationLegalBasis.Other,
                otherBasis,
            });

            // Act
            const result = terminationInfo.updateData(input, context);

            // Assert
            expectSuccessResult(result);
            expect(terminationInfo.otherBasis).toBe(otherBasis);
        });

        it("stores the breaching party of a ЗУЧК contract breach", () => {
            // Arrange
            const terminationInfo = buildTerminationInfo({
                law: ConcessionLaw.Zuchk,
            });
            const input = buildZuchkDataInput({
                breachingParty: ConcessionTerminationBreachingParty.Grantor,
            });

            // Act
            const result = terminationInfo.updateData(input, context);

            // Assert
            expectSuccessResult(result);
            expect(terminationInfo.legalBasis).toBe(input.legalBasis);
            expect(terminationInfo.breachingParty).toBe(input.breachingParty);
            expect(terminationInfo.depositName).toBeNull();
            expect(terminationInfo.actName).toBeNull();
        });

        it("drops the breaching party when the ЗУЧК ground is not a contract breach", () => {
            // Arrange
            const terminationInfo = buildTerminationInfo({
                law: ConcessionLaw.Zuchk,
            });
            const input = buildZuchkDataInput({
                legalBasis: ConcessionTerminationLegalBasis.TermExpiration,
            });

            // Act
            const result = terminationInfo.updateData(input, context);

            // Assert
            expectSuccessResult(result);
            expect(terminationInfo.breachingParty).toBeNull();
        });

        it("skips the contract-signing date rule for a concession without a signing date", () => {
            // Arrange
            const terminationInfo = buildTerminationInfo();
            const terminationDate = new Date("2001-01-01T00:00:00.000Z");

            // Act
            const result = terminationInfo.updateData(
                buildZpbDataInput({
                    terminationDate,
                    actDate: terminationDate,
                }),
                { contractSignedOn: null },
            );

            // Assert
            expectSuccessResult(result);
            expect(terminationInfo.terminationDate).toEqual(terminationDate);
        });
    });

    describe("failure", () => {
        it("refuses a published record", () => {
            // Arrange
            const terminationInfo = buildSavedZpbTerminationInfo(
                ConcessionTerminationInfoStatus.Published,
                createUuid(),
            );

            // Act
            const result = terminationInfo.updateData(
                buildZpbDataInput({ actNumber: "99" }),
                context,
            );

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                errors.concessionTerminationInfoNotEditable,
            );
        });

        it("refuses a record with a signed file attached", () => {
            // Arrange
            const signedDocumentId = createUuid();
            const terminationInfo = buildSavedZpbTerminationInfo(
                ConcessionTerminationInfoStatus.Signed,
                signedDocumentId,
            );
            const originalActNumber = terminationInfo.actNumber;

            // Act
            const result = terminationInfo.updateData(
                buildZpbDataInput({ actNumber: "РД-16-999" }),
                context,
            );

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                errors.concessionTerminationInfoSignedDocumentAttached,
            );
            expect(terminationInfo.actNumber).toBe(originalActNumber);
            expect(terminationInfo.signedDocumentId).toBe(signedDocumentId);
            expect(terminationInfo.status).toBe(
                ConcessionTerminationInfoStatus.Signed,
            );
        });

        it("refuses data of the other law", () => {
            // Arrange
            const terminationInfo = buildTerminationInfo();

            // Act
            const result = terminationInfo.updateData(
                buildZuchkDataInput(),
                context,
            );

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                validation.keywords.invalid,
            );
            expect(terminationInfo.status).toBe(
                ConcessionTerminationInfoStatus.Draft,
            );
        });

        it("requires every ЗПБ field but the sections and the other information", () => {
            // Arrange
            const terminationInfo = buildTerminationInfo();
            const input = buildZpbDataInput({
                depositName: null,
                depositSections: null,
                resourceType: " ",
                terminationDate: null,
                legalBasis: null,
                additionalInformation: null,
                signatoryName: null,
                actName: null,
                actNumber: null,
                actDate: null,
                objectAcceptanceDate: null,
                handoverProtocolNumber: null,
                handoverProtocolDate: null,
            });

            // Act
            const result = terminationInfo.updateData(input, context);

            // Assert
            expect(issuePaths(result).sort()).toEqual(
                [
                    "actDate",
                    "actName",
                    "actNumber",
                    "depositName",
                    "handoverProtocolDate",
                    "handoverProtocolNumber",
                    "legalBasis",
                    "objectAcceptanceDate",
                    "resourceType",
                    "signatoryName",
                    "terminationDate",
                ].sort(),
            );
        });

        it("refuses a ground the record's law does not allow", () => {
            // Arrange
            const terminationInfo = buildTerminationInfo();

            // Act
            const result = terminationInfo.updateData(
                buildZpbDataInput({
                    legalBasis:
                        ConcessionTerminationLegalBasis.ExclusionAtSigning,
                }),
                context,
            );

            // Assert
            expect(issuePaths(result)).toEqual(["legalBasis"]);
        });

        it.each([
            [
                ConcessionTerminationLegalBasis.OtherContractualGround,
                "otherContractualBasis",
            ],
            [
                ConcessionTerminationLegalBasis.StateEnterpriseOtherCondition,
                "stateEnterpriseOtherCondition",
            ],
            [ConcessionTerminationLegalBasis.Other, "otherBasis"],
        ])(
            "requires the conditional text of the ЗПБ ground %s",
            (legalBasis, path) => {
                // Arrange
                const terminationInfo = buildTerminationInfo();

                // Act
                const result = terminationInfo.updateData(
                    buildZpbDataInput({ legalBasis }),
                    context,
                );

                // Assert
                expect(issuePaths(result)).toEqual([path]);
            },
        );

        it("requires the breaching party and the other legal ground of a ЗУЧК record", () => {
            // Arrange
            const terminationInfo = buildTerminationInfo({
                law: ConcessionLaw.Zuchk,
            });

            // Act
            const breachResult = terminationInfo.updateData(
                buildZuchkDataInput({ breachingParty: null }),
                context,
            );
            const otherLegalResult = terminationInfo.updateData(
                buildZuchkDataInput({
                    legalBasis:
                        ConcessionTerminationLegalBasis.OtherLegalGround,
                }),
                context,
            );

            // Assert
            expect(issuePaths(breachResult)).toEqual(["breachingParty"]);
            expect(issuePaths(otherLegalResult)).toEqual(["otherLegalBasis"]);
        });

        it("refuses termination and act dates before the contract was signed", () => {
            // Arrange
            const terminationInfo = buildTerminationInfo();
            const dayBeforeSigning = new Date("2020-03-09T00:00:00.000Z");

            // Act
            const result = terminationInfo.updateData(
                buildZpbDataInput({
                    terminationDate: dayBeforeSigning,
                    actDate: dayBeforeSigning,
                }),
                context,
            );

            // Assert
            expectFailureResult(result);
            expect(result.error.issues).toEqual([
                {
                    path: ["terminationDate"],
                    messageKeyword: errors.terminationDateBeforeContractSigning,
                },
                {
                    path: ["actDate"],
                    messageKeyword:
                        errors.terminationActDateBeforeContractSigning,
                },
            ]);
        });

        it("refuses a signatory name over 250 characters", () => {
            // Arrange
            const terminationInfo = buildTerminationInfo();

            // Act
            const result = terminationInfo.updateData(
                buildZpbDataInput({ signatoryName: "а".repeat(251) }),
                context,
            );

            // Assert
            expect(issuePaths(result)).toEqual(["signatoryName"]);
        });
    });
});

describe("ConcessionTerminationInfo.ensureCanGenerateDocument", () => {
    describe("success", () => {
        it.each([
            ConcessionTerminationInfoStatus.ReadyForDownload,
            ConcessionTerminationInfoStatus.ReadyForSign,
        ])("allows generating at %s", (status) => {
            // Arrange
            const terminationInfo = buildSavedZpbTerminationInfo(status);

            // Act
            const result = terminationInfo.ensureCanGenerateDocument();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it.each([
            [
                ConcessionTerminationInfoStatus.Draft,
                errors.concessionTerminationInfoNotReadyForDownload,
            ],
            [
                ConcessionTerminationInfoStatus.Signed,
                errors.concessionTerminationInfoSignedDocumentAttached,
            ],
            [
                ConcessionTerminationInfoStatus.Published,
                errors.concessionTerminationInfoNotEditable,
            ],
        ])("refuses generating at %s", (status, messageKeyword) => {
            // Arrange
            const terminationInfo = buildTerminationInfo({ status });

            // Act
            const result = terminationInfo.ensureCanGenerateDocument();

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(messageKeyword);
        });
    });
});

describe("ConcessionTerminationInfo.markReadyForSign", () => {
    describe("success", () => {
        it("moves a record ready for download to ready for sign", () => {
            // Arrange
            const terminationInfo = buildSavedZpbTerminationInfo(
                ConcessionTerminationInfoStatus.ReadyForDownload,
            );

            // Act
            const result = terminationInfo.markReadyForSign();

            // Assert
            expectSuccessResult(result);
            expect(terminationInfo.status).toBe(
                ConcessionTerminationInfoStatus.ReadyForSign,
            );
        });
    });

    describe("failure", () => {
        it("refuses a draft", () => {
            // Arrange
            const terminationInfo = buildTerminationInfo();

            // Act
            const result = terminationInfo.markReadyForSign();

            // Assert
            expectFailureResult(result);
            expect(terminationInfo.status).toBe(
                ConcessionTerminationInfoStatus.Draft,
            );
        });
    });
});

describe("ConcessionTerminationInfo.attachSignedDocument", () => {
    describe("success", () => {
        it("attaches the first signed file", () => {
            // Arrange
            const terminationInfo = buildSavedZpbTerminationInfo(
                ConcessionTerminationInfoStatus.ReadyForSign,
            );
            const documentId = createUuid();

            // Act
            const result = terminationInfo.attachSignedDocument(documentId);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ replacedDocumentId: null });
            expect(terminationInfo.signedDocumentId).toBe(documentId);
            expect(terminationInfo.status).toBe(
                ConcessionTerminationInfoStatus.Signed,
            );
        });

        it("replaces an attached signed file and hands back the old one", () => {
            // Arrange
            const replacedDocumentId = createUuid();
            const terminationInfo = buildSavedZpbTerminationInfo(
                ConcessionTerminationInfoStatus.Signed,
                replacedDocumentId,
            );
            const documentId = createUuid();

            // Act
            const result = terminationInfo.attachSignedDocument(documentId);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ replacedDocumentId });
            expect(terminationInfo.signedDocumentId).toBe(documentId);
        });
    });

    describe("failure", () => {
        it.each([
            [
                ConcessionTerminationInfoStatus.ReadyForDownload,
                errors.concessionTerminationInfoNotReadyForSign,
            ],
            [
                ConcessionTerminationInfoStatus.Published,
                errors.concessionTerminationInfoNotEditable,
            ],
        ])("refuses attaching at %s", (status, messageKeyword) => {
            // Arrange
            const terminationInfo = buildSavedZpbTerminationInfo(status);

            // Act
            const result = terminationInfo.attachSignedDocument(createUuid());

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(messageKeyword);
        });
    });
});

describe("ConcessionTerminationInfo.removeSignedDocument", () => {
    describe("success", () => {
        it("detaches the signed file and returns to ready for sign", () => {
            // Arrange
            const signedDocumentId = createUuid();
            const terminationInfo = buildSavedZpbTerminationInfo(
                ConcessionTerminationInfoStatus.Signed,
                signedDocumentId,
            );

            // Act
            const result = terminationInfo.removeSignedDocument();

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({
                detachedDocumentId: signedDocumentId,
            });
            expect(terminationInfo.signedDocumentId).toBeNull();
            expect(terminationInfo.status).toBe(
                ConcessionTerminationInfoStatus.ReadyForSign,
            );
        });
    });

    describe("failure", () => {
        it("refuses a record without a signed file", () => {
            // Arrange
            const terminationInfo = buildSavedZpbTerminationInfo(
                ConcessionTerminationInfoStatus.ReadyForSign,
            );

            // Act
            const result = terminationInfo.removeSignedDocument();

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                errors.concessionTerminationInfoNotSigned,
            );
        });
    });
});

describe("ConcessionTerminationInfo.publish", () => {
    describe("success", () => {
        it("publishes a signed record and stamps the publication time", () => {
            // Arrange
            const terminationInfo = buildSavedZpbTerminationInfo(
                ConcessionTerminationInfoStatus.Signed,
                createUuid(),
            );
            const now = new Date("2026-06-03T09:30:00.000Z");

            // Act
            const result = terminationInfo.publish(now);

            // Assert
            expectSuccessResult(result);
            expect(terminationInfo.status).toBe(
                ConcessionTerminationInfoStatus.Published,
            );
            expect(terminationInfo.publishedAt).toEqual(now);
            expect(terminationInfo.isPublished).toBe(true);
        });
    });

    describe("failure", () => {
        it.each([
            [
                ConcessionTerminationInfoStatus.ReadyForSign,
                errors.concessionTerminationInfoNotSigned,
            ],
            [
                ConcessionTerminationInfoStatus.Published,
                errors.concessionTerminationInfoNotEditable,
            ],
        ])("refuses publishing at %s", (status, messageKeyword) => {
            // Arrange
            const terminationInfo = buildSavedZpbTerminationInfo(
                status,
                createUuid(),
            );

            // Act
            const result = terminationInfo.publish(new Date());

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(messageKeyword);
        });
    });
});

describe("ConcessionTerminationInfo.ensureDeletable", () => {
    describe("success", () => {
        it("allows deleting a signed, unpublished record", () => {
            // Arrange
            const terminationInfo = buildSavedZpbTerminationInfo(
                ConcessionTerminationInfoStatus.Signed,
                createUuid(),
            );

            // Act
            const result = terminationInfo.ensureDeletable();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("refuses a published record", () => {
            // Arrange
            const terminationInfo = buildSavedZpbTerminationInfo(
                ConcessionTerminationInfoStatus.Published,
                createUuid(),
            );

            // Act
            const result = terminationInfo.ensureDeletable();

            // Assert
            expectFailureResult(result);
            expect(result.error.messageKeyword).toBe(
                errors.concessionTerminationInfoNotDeletable,
            );
        });
    });
});
