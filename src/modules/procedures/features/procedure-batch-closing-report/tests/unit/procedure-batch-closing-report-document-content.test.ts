import { describe, expect, it } from "vitest";

import { ContractSigningSubject } from "../../../concessionaire-selection-decision";
import { ConcessionSubjectType } from "../../../procedure";
import { TerminationDecisionType } from "../../../termination-decision";
import type { ClosingReportSource } from "../../application/closing-report-source";
import {
    buildClosingReportDocument,
    type ClosingReportBlock,
    type ClosingReportDocumentModel,
} from "../../documents/procedure-batch-closing-report-document-content";
import {
    AppealActType,
    CpcAppealResult,
    CpcAppealStatus,
    emptyClosingReportAppeal,
} from "../../domain/closing-report-appeal";
import { ProcedureOutcome } from "../../domain/closing-report-options";
import {
    completedOpenProcedureContext,
    completeOpenProcedureAnswers,
} from "./closing-report-fixtures";

const publicationNumber = "1127-371/11.07.2025";
const awardDecisionNumber = "РД-15";
const terminationLegalBasisText = "чл. 117, ал. 1, т. 1 ЗК";

const completedSource: ClosingReportSource = {
    batchId: "019ee082-1de6-7000-a92b-01af505a2bc1",
    publicationNumber,
    latestProcedureId: "019ee082-1de6-7000-a92b-01af505a2bc3",
    context: completedOpenProcedureContext,
    concedent: {
        authorities: [
            { name: "Кмет на Община Варна", typeName: "Кмет на община" },
        ],
        isJoint: false,
        organizationName: "Община Варна",
        settlementName: "гр. Варна",
        nutsCode: "BG331",
        postCode: "9000",
        streetAddress: "бул. Осми приморски полк 43",
        email: null,
        websiteUrl: null,
        phoneNumber: null,
        faxNumber: null,
    },
    concessionName: "Плаж Варна",
    concessionSubjectType: ConcessionSubjectType.Services,
    isAboveEuropeanThreshold: false,
    isReservedConcession: false,
    isSectorActivity: true,
    openingDecision: {
        kind: "openingDecision",
        number: "РД-1",
        date: new Date("2026-01-10T00:00:00.000Z"),
    },
    awardDecision: {
        number: awardDecisionNumber,
        date: new Date("2026-05-20T00:00:00.000Z"),
        isSecondRankedSelected: false,
        contractSigningSubject: ContractSigningSubject.AwardedParticipant,
        awardedParticipant: {
            name: "Първи участник ЕООД",
            registrationData: "123456789",
            nationalityName: "България",
            isGroup: false,
        },
        concessionValueEur: 150_000,
    },
    terminationDecision: null,
    estimatedValueEur: 200_000,
    maxDurationMonths: 120,
};

const terminatedSource: ClosingReportSource = {
    ...completedSource,
    context: {
        ...completedOpenProcedureContext,
        outcome: ProcedureOutcome.Terminated,
    },
    awardDecision: null,
    terminationDecision: {
        number: "РД-30",
        date: new Date("2026-05-20T00:00:00.000Z"),
        decisionType: TerminationDecisionType.TerminateOnly,
        legalBasisText: terminationLegalBasisText,
        additionalLegalBasis: null,
        factualCircumstances: "Няма подадени оферти.",
    },
};

function findBlock(
    model: ClosingReportDocumentModel,
    number: string,
): ClosingReportBlock | undefined {
    return model.sections
        .flatMap((section) => section.blocks)
        .find((block) => block.number === number);
}

function blockValue(model: ClosingReportDocumentModel, number: string) {
    const block = findBlock(model, number);
    return block?.value;
}

describe("buildClosingReportDocument", () => {
    describe("success", () => {
        it("labels item 2.1.1 with the predecessor's termination decision for a repeat", () => {
            // Arrange
            const repeatOpeningDecision = {
                kind: "repeatTerminationDecision" as const,
                number: "РД-9",
                date: new Date("2026-02-10T00:00:00.000Z"),
            };
            const source: ClosingReportSource = {
                ...completedSource,
                openingDecision: repeatOpeningDecision,
            };

            // Act
            const model = buildClosingReportDocument(
                source,
                completeOpenProcedureAnswers,
            );

            // Assert
            expect(findBlock(model, "2.1.1.")).toMatchObject({
                label: "Решение за прекратяване и откриване на повторна процедура",
                value: `№ ${repeatOpeningDecision.number} от 10.02.2026 г.`,
            });
        });

        it("lays out a completed procedure with its results and the file number in the title", () => {
            // Arrange
            const answers = completeOpenProcedureAnswers;

            // Act
            const model = buildClosingReportDocument(completedSource, answers);

            // Assert
            expect(model.titleLines).toContain(
                `С ИДЕНТИФИКАТОР НА ПАРТИДАТА В НКР ${publicationNumber}`,
            );
            expect(model.sections.map((section) => section.title)).toHaveLength(
                5,
            );
            expect(blockValue(model, "2.2.")).toBe(
                `№ ${awardDecisionNumber} от 20.05.2026 г.`,
            );
            expect(blockValue(model, "2.3.")).toBe("02.03.2026 г.");
            expect(blockValue(model, "2.6.1.")).toBe(
                "Първи участник ЕООД; ЕИК / регистрация: 123456789; националност: България; форма на участие: самостоятелно",
            );
            expect(blockValue(model, "4.3.2.")).toBe("120 месеца");
            expect(blockValue(model, "1.2.2.4.")).toBe("Да");
            expect(blockValue(model, "2.4.2.")).toBe("Не");
            expect(blockValue(model, "4.1.2.")).toBe(
                "Участника, определен за концесионер",
            );
        });

        it("lays out a terminated procedure without results and with its termination basis", () => {
            // Arrange
            const answers = {
                ...completeOpenProcedureAnswers,
                rankedParticipants: [],
            };

            // Act
            const model = buildClosingReportDocument(terminatedSource, answers);

            // Assert
            expect(
                model.sections.map((section) => section.title),
            ).not.toContain("IV. РЕЗУЛТАТИ ОТ ПРОЦЕДУРАТА");
            expect(blockValue(model, "2.6.")).toBe("не е приложимо");
            expect(
                model.sections
                    .flatMap((section) => section.blocks)
                    .some(
                        (block) =>
                            block.label === "Правно основание" &&
                            block.value === terminationLegalBasisText,
                    ),
            ).toBe(true);
        });

        it("shows only the marked appeal answers and numbers the suspension after the applicable points", () => {
            // Arrange
            const notAppealed = {
                ...emptyClosingReportAppeal,
                cpcStatus: CpcAppealStatus.NotAppealed,
            };
            const answers = {
                ...completeOpenProcedureAnswers,
                hasAppeals: true,
                openingDecisionAppeal: {
                    ...emptyClosingReportAppeal,
                    cpcStatus: CpcAppealStatus.Appealed,
                    cpcCaseNumber: "КЗК/120/2026",
                    cpcActType: AppealActType.Decision,
                    cpcActNumber: "450",
                    cpcActDate: new Date("2026-04-02T00:00:00.000Z"),
                    cpcResult: CpcAppealResult.ComplaintRejected,
                    sacAppealed: false,
                },
                awardDecisionAppeal: notAppealed,
                otherActionAppeal: notAppealed,
                awardDecisionPreliminaryExecution: "NOT_REQUESTED" as const,
                wasSuspended: true,
                suspensionGrounds: ["Временна мярка на КЗК"],
            };

            // Act
            const model = buildClosingReportDocument(completedSource, answers);

            // Assert
            expect(blockValue(model, "3.2.1.")).toBe(
                "Да. Производство № КЗК/120/2026",
            );
            expect(blockValue(model, "3.2.2.")).toBe("Не");
            expect(blockValue(model, "3.3.1.")).toBe("Не");
            expect(findBlock(model, "3.5.")).toMatchObject({
                label: "Спиране на процедурата:",
                value: "Да",
            });
            expect(blockValue(model, "3.5.1.1.")).toBe("Временна мярка на КЗК");
        });
    });
});
