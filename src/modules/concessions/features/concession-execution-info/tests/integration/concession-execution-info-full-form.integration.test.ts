import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { cpvCodes } from "@/building-blocks/domain/nomenclatures";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    answerKey,
    BgPublicationFormKey,
    getFormSchema,
    type PublicationFormAnswerKey,
    type PublicationFormAnswers,
    type PublicationFormAnswerValue,
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
    PublicationFormSubmittedEvent,
} from "@/building-blocks/publication-forms-shared";
import {
    findSection,
    repeatableInstanceKey,
    selectVisibleChildSections,
    selectVisibleRootSections,
} from "@/building-blocks/publication-forms-shared/domain";
import { expectSuccessResult } from "@/tests/default-assertions";
import { capturedDomainEvents } from "@/tests/integration/context";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { buildMinimalExecutionInfoAnswers } from "../../../../tests/integration/concession-execution-info-answers-factory";
import {
    completeSpecialLawConcessionData,
    createConcessionOfficer,
    createProcedureBornConcession,
    createSpecialLawConcession,
    forceOpenConcession,
    updateConcessionExecutionSources,
} from "../../../../tests/integration/concession-initial-data-factory";
import { createConcessionExecutionInfoAction } from "../../application/create-concession-execution-info/create-concession-execution-info.action";
import { PublicationFormStatusChangedSyncConcessionExecutionInfo } from "../../application/domain-event-handlers/publication-form-status-changed-sync-concession-execution-info";
import { PublicationFormSubmittedProcessExecutionInfoSubmission } from "../../application/domain-event-handlers/publication-form-submitted-process-execution-info-submission";
import { publishConcessionExecutionInfoAction } from "../../application/publish-concession-execution-info/publish-concession-execution-info.action";
import { saveConcessionExecutionInfoDraftAction } from "../../application/save-concession-execution-info-draft/save-concession-execution-info-draft.action";
import { validateConcessionExecutionInfoDraftAction } from "../../application/validate-concession-execution-info-draft/validate-concession-execution-info-draft.action";

const formKey = BgPublicationFormKey.ConcessionExecutionInfo;
const rootInstancePath = "0";
const firstRowPath = "0.0";

const currentYear = new Date().getFullYear();
const earlierYear = currentYear - 2;
const laterYear = currentYear - 1;
const zuchkReportingYear = currentYear;

// The register facts the seed reads for a ЗК concession born of a procedure.
const worksVolume = "Изграждане на укрепително съоръжение на брега";
const serviceName = "Поддържане на съоръженията на обекта";
const serviceCpvCode = cpvCodes.all[0].id;
const activityDescription = "Търговска дейност с обекта на концесията";
const investmentProgramAmountEur = 250_000;

// The standing facts a later report restates from an earlier published one.
const fulfilledEntryConditions = {
    "entryConditions.status": "exists",
    "entryConditions.fulfilled": "yes",
    "entryConditions.fulfilledDate": "2024-06-01",
} as const;

const objectTransfer = {
    "objectTransfer.applicability": "applicableForYear",
    "objectTransfer.date": "2024-07-15",
    "objectTransfer.inTime": "yes",
} as const;

interface Report {
    readonly executionInfoId: string;
    readonly publicationFormId: string;
}

async function createZkConcession(): Promise<string> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("Full Form Municipality"),
        concedentName: uniqueName("Full Form Concedent"),
    });
    const { concessionId } = await createProcedureBornConcession({
        concedentOrganizationId: organizationId,
        isAboveEuropeanThreshold: false,
        concessionName: uniqueName("Концесия за строителство и услуги"),
    });
    await updateConcessionExecutionSources({
        concessionId,
        worksVolume,
        services: [
            { name: serviceName, cpvCode: serviceCpvCode, priceEur: 10 },
        ],
        economicActivities: [{ description: activityDescription }],
        investmentProgramAmountEur,
    });
    await forceOpenConcession({ concessionId });

    return concessionId;
}

async function createZuchkConcession(): Promise<string> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("Full Form Seaside Municipality"),
        concedentName: uniqueName("Full Form Seaside Concedent"),
    });
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        law: ConcessionLaw.Zuchk,
        concessionName: uniqueName("Концесия за морски плаж с пълен отчет"),
    });
    await completeSpecialLawConcessionData({ concessionId });
    await forceOpenConcession({ concessionId });

    return concessionId;
}

async function createReport(
    concessionId: string,
    reportingYear: number,
): Promise<Report> {
    const created = await createConcessionExecutionInfoAction({
        concessionId,
        reportingYear,
    });
    expectSuccessResult(created);

    return {
        executionInfoId: created.value.executionInfoId,
        publicationFormId: created.value.publicationFormId,
    };
}

async function readAnswers(
    publicationFormId: string,
): Promise<PublicationFormAnswers> {
    const form = await prisma.publicationForm.findUniqueOrThrow({
        where: { id: publicationFormId },
        select: { answers: true },
    });

    return form.answers as unknown as PublicationFormAnswers;
}

function withAnswers(
    answers: PublicationFormAnswers,
    values: Readonly<Record<string, string>>,
    rowCounts: Readonly<Record<string, number>> = {},
): PublicationFormAnswers {
    const merged: Record<PublicationFormAnswerKey, PublicationFormAnswerValue> =
        { ...answers.values };

    for (const [key, value] of Object.entries(values)) {
        const [nodeId, instancePath = rootInstancePath] = key.split("#");
        merged[answerKey(nodeId, instancePath)] = value;
    }

    return {
        ...answers,
        values: merged,
        repeatableInstances: { ...answers.repeatableInstances, ...rowCounts },
    };
}

// A ЗК report answered on every section the law shows, taking the branch that
// opens something wherever the specification offers one, so every repeatable
// and every conditional group the definition lays out is exercised.
function buildZkReportAnswers(
    seeded: PublicationFormAnswers,
): PublicationFormAnswers {
    return withAnswers(
        seeded,
        {
            ...fulfilledEntryConditions,
            ...objectTransfer,
            "concessionaire.isPublicPrivateCompany": "no",
            "concessionaire.isProjectCompany": "yes",
            "concessionaire.changedDuringYear": "yes",
            "concessionaire.changeBasis": "Вливане по чл. 262 ТЗ",
            [`construction.items.contractDeadline#${firstRowPath}`]:
                "2025-12-31",
            [`construction.items.deadlineStatus#${firstRowPath}`]: "yes",
            [`construction.items.completionDate#${firstRowPath}`]: "2025-11-20",
            [`construction.items.qualityStatus#${firstRowPath}`]: "yes",
            [`services.items.volumeStatus#${firstRowPath}`]: "yes",
            [`services.items.termsStatus#${firstRowPath}`]: "yes",
            [`services.items.qualityStatus#${firstRowPath}`]: "no",
            [`services.items.qualityDetails#${firstRowPath}`]:
                "Две рекламации през лятото.",
            [`services.items.priceStatus#${firstRowPath}`]: "yes",
            [`businessActivities.items.volumeStatus#${firstRowPath}`]: "yes",
            [`businessActivities.items.termsStatus#${firstRowPath}`]:
                "notApplicable",
            [`businessActivities.items.qualityStatus#${firstRowPath}`]: "yes",
            "investmentProgram.applicability": "applicableForYear",
            "investmentProgram.currentYear.contractAmount": "50000",
            "investmentProgram.currentYear.deadline": "2025-12-31",
            "investmentProgram.currentYear.inTime": "no",
            "investmentProgram.currentYear.failureReason":
                "Забавени доставки на материали.",
            "investmentProgram.executedCurrentYear": "42000",
            "investmentProgram.executedCumulative": "92000",
            "concessionPayment.applicability": "applicableForYear",
            "concessionPayment.currentYear.amountDue": "12000",
            "concessionPayment.currentYear.executionStatus": "partial",
            "concessionPayment.currentYear.partialAmount": "9000",
            "concessionPayment.currentYear.inTime": "yes",
            "concessionPayment.previousYears.hasDueAmounts": "yes",
            "concessionPayment.previousYears.amountDue": "3000",
            "concessionPayment.previousYears.hasPaidAmounts": "no",
            "interest.currentYear.hasDueAmounts": "yes",
            "interest.currentYear.amountDue": "150.5",
            "interest.currentYear.paymentStatus": "full",
            "interest.previousYears.hasDueAmounts": "no",
            "penalties.currentYear.hasDueAmounts": "no",
            "penalties.previousYears.hasDueAmounts": "no",
            "guarantees.concessionPayment.exists": "yes",
            "guarantees.concessionPayment.type": "Банкова гаранция",
            "guarantees.concessionPayment.periodType": "otherPeriod",
            "guarantees.concessionPayment.otherPeriod":
                "01.01.2025 – 30.06.2025",
            "guarantees.concessionPayment.amount": "6000",
            "guarantees.concessionPayment.provisionStatus": "yes",
            "guarantees.concessionPayment.sanctionStatus": "notProvided",
            "guarantees.concessionPayment.used": "notApplicable",
            "guarantees.investment.exists": "no",
            "guarantees.hasOther": "yes",
            [`guarantees.other.securedObligation#${firstRowPath}`]:
                "Опазване на околната среда",
            [`guarantees.other.type#${firstRowPath}`]: "Паричен депозит",
            [`guarantees.other.periodType#${firstRowPath}`]: "fullYear",
            [`guarantees.other.amount#${firstRowPath}`]: "2500",
            [`guarantees.other.provisionStatus#${firstRowPath}`]: "no",
            [`guarantees.other.provisionDetails#${firstRowPath}`]:
                "Предоставена с 10 дни закъснение.",
            [`guarantees.other.sanctionStatus#${firstRowPath}`]: "yes",
            [`guarantees.other.used#${firstRowPath}`]: "yes",
            [`guarantees.other.useDetails#${firstRowPath}`]:
                "Усвоени 500 EUR за неустойка.",
            "otherSecurities.exists": "yes",
            [`otherSecurities.items.type#${firstRowPath}`]: "Ипотека",
            [`otherSecurities.items.securedObligation#${firstRowPath}`]:
                "Инвестиционна програма",
            "breaches.exists": "yes",
            [`breaches.items.authority#${firstRowPath}`]: "Концедентът",
            [`breaches.items.detectedDate#${firstRowPath}`]: "2025-03-10",
            [`breaches.items.durationMonths#${firstRowPath}`]: "3",
            [`breaches.items.obligation#${firstRowPath}`]:
                "Застраховане на обекта",
            [`breaches.items.failureType#${firstRowPath}`]: "delayed",
            [`breaches.items.sanctionsApplied#${firstRowPath}`]: "no",
            [`breaches.items.noSanctionReason#${firstRowPath}`]:
                "Отстранено в дадения срок.",
            "grantorPayment.applicability": "notApplicableForConcession",
            "financialReport.applicable": "applicable",
            "financialReport.revenueCurrentYear": "300000",
            "financialReport.revenueCumulative": "640000",
            "financialReport.expensesCurrentYear": "210000",
            "financialReport.expensesCumulative": "455000",
            "financialReport.depreciationCurrentYear": "18000",
            "financialReport.depreciationCumulative": "36000",
            "financialReport.resultKind": "profit",
            "financialReport.taxableProfitCurrentYear": "72000",
            "financialReport.netProfitCurrentYear": "64800",
            "financialReport.taxableProfitCumulative": "149000",
            "financialReport.netProfitCumulative": "134100",
            "financialReport.modelReturnRate": "8.5",
            "financialReport.actualReturnRate": "-1.2",
            "contractAmendment.proposed": "yes",
            "contractAmendment.proposalDetails":
                "Удължаване на срока с 2 години.",
            "contractAmendment.proposedBy": "concessionaire",
            "contractAmendment.accepted": "no",
            "contractAmendment.rejectionDetails": "Липса на правно основание.",
            "contractAmendment.hasAgreements": "yes",
            [`contractAmendment.agreements.signed#${firstRowPath}`]: "no",
            [`contractAmendment.agreements.notSignedReason#${firstRowPath}`]:
                "Страните не постигнаха съгласие.",
            "exclusionGround.applicable": "applicable",
            "exclusionGround.concessionaire.exists": "yes",
            "exclusionGround.concessionaire.details": "чл. 60, ал. 1, т. 3 ЗК",
            "exclusionGround.subcontractor.exists": "no",
            "exclusionGround.thirdParty.exists": "no",
            "exclusionGround.detectedBy": "grantor",
            "exclusionGround.notificationSubmitted": "yes",
            "termination.terminatedDuringYear": "no",
            additionalInformation: "Без други забележки.",
        },
        {
            [repeatableInstanceKey("guarantees.other", rootInstancePath)]: 1,
            [repeatableInstanceKey("otherSecurities.items", rootInstancePath)]:
                1,
            [repeatableInstanceKey("breaches.items", rootInstancePath)]: 1,
            [repeatableInstanceKey(
                "contractAmendment.agreements",
                rootInstancePath,
            )]: 1,
        },
    );
}

// A ЗУЧК report: the seaside section on its failure branches, and 3.1 and 3.2
// answered so the ЗК-only groups the seed filled are simply never reached.
function buildZuchkReportAnswers(
    seeded: PublicationFormAnswers,
): PublicationFormAnswers {
    return buildMinimalExecutionInfoAnswers(
        withAnswers(seeded, {
            ...fulfilledEntryConditions,
            ...objectTransfer,
            "concessionaire.isPublicPrivateCompany": "no",
            "concessionaire.isProjectCompany": "no",
            "concessionaire.changedDuringYear": "no",
            "blackSeaCoast.mandatoryActivitiesFulfilled": "no",
            "blackSeaCoast.mandatoryActivitiesFailure":
                "Спасителните постове не бяха обезпечени през септември.",
            "blackSeaCoast.beachServicesFulfilled": "yes",
            "interest.currentYear.hasDueAmounts": "yes",
            "interest.currentYear.amountDue": "80",
            "interest.currentYear.paymentStatus": "partial",
            "interest.currentYear.partialAmount": "40",
            "termination.terminatedDuringYear": "yes",
            "termination.date": "2025-10-01",
            "termination.kind": "early",
            "termination.earlyType": "other",
            "termination.otherLegalBasis": "чл. 8, ал. 3 от договора",
            "termination.factualBasis": "Прекратена дейност на концесионера.",
        }),
    );
}

async function saveAnswers(
    report: Report,
    answers: PublicationFormAnswers,
): Promise<void> {
    expectSuccessResult(
        await saveConcessionExecutionInfoDraftAction({
            executionInfoId: report.executionInfoId,
            answers,
        }),
    );
}

async function validateReport(
    report: Report,
): Promise<{ readonly passed: boolean; readonly issueNodeKeys: string[] }> {
    const validation = await validateConcessionExecutionInfoDraftAction({
        executionInfoId: report.executionInfoId,
    });
    expectSuccessResult(validation);

    return {
        passed: validation.value.passed,
        issueNodeKeys: validation.value.issues.map(
            (issue) => issue.nodeKey ?? issue.ruleId,
        ),
    };
}

// Validates, publishes, and drives the report through the worker pass the
// publish schedules — this feature's own submitted handler, which the bg
// provider completes as published on the spot — then mirrors the outcome
// onto the report row.
async function publishReport(report: Report): Promise<void> {
    const validation = await validateReport(report);
    expect(validation.issueNodeKeys).toEqual([]);
    expect(validation.passed).toBe(true);

    const published = await publishConcessionExecutionInfoAction({
        executionInfoId: report.executionInfoId,
    });
    expectSuccessResult(published);
    expect(published.value.outcome).toBe("submitted");

    const submittedEvent = capturedDomainEvents.find(
        (event) =>
            event.type === PublicationFormSubmittedEvent.type &&
            event.payload.publicationFormId === report.publicationFormId,
    );
    if (!submittedEvent) {
        throw new Error("Expected a publication-form-submitted event.");
    }
    await PublicationFormSubmittedProcessExecutionInfoSubmission.handle(
        PublicationFormSubmittedEvent.create({
            publicationFormId: report.publicationFormId,
            submissionId: String(submittedEvent.payload.submissionId),
        }),
    );

    const publishedEvent = capturedDomainEvents.find(
        (event) =>
            event.type === PublicationFormStatusChangedEvent.type &&
            event.payload.publicationFormId === report.publicationFormId &&
            event.payload.status === PublicationFormStatus.Published,
    );
    if (!publishedEvent) {
        throw new Error("Expected a published status-changed event.");
    }
    await PublicationFormStatusChangedSyncConcessionExecutionInfo.handle(
        publishedEvent as unknown as PublicationFormStatusChangedEvent,
    );
}

async function visibleSectionIds(
    answers: PublicationFormAnswers,
): Promise<{ readonly roots: string[]; readonly executionTabs: string[] }> {
    const schema = await getFormSchema(formKey, answers.providerVersion);
    const executionA = findSection(schema, "execution-a");
    if (!executionA) {
        throw new Error("Expected the execution-a root section.");
    }

    return {
        roots: selectVisibleRootSections(schema, answers).map(
            (section) => section.id,
        ),
        executionTabs: selectVisibleChildSections(
            executionA,
            answers,
            rootInstancePath,
        ).map((section) => section.id),
    };
}

function pick(
    answers: PublicationFormAnswers,
    nodeIds: readonly string[],
): Record<string, PublicationFormAnswerValue | undefined> {
    return Object.fromEntries(
        nodeIds.map((nodeId) => [nodeId, answers.values[answerKey(nodeId)]]),
    );
}

describe("concession execution info full form", () => {
    describe("success", () => {
        it("seeds a ЗК report from the register and shows it every section, then publishes it filled through the definition", async () => {
            // Arrange
            const concessionId = await createZkConcession();
            const report = await createReport(concessionId, earlierYear);
            const seeded = await readAnswers(report.publicationFormId);

            // Act
            await saveAnswers(report, buildZkReportAnswers(seeded));
            await publishReport(report);

            // Assert
            expect(seeded.values[answerKey("concessionLaw")]).toBe(
                ConcessionLaw.Zk,
            );
            expect(
                pick(seeded, [
                    "concessionaire.name",
                    "concessionaire.registrationId",
                    "concessionaire.nationality",
                    "construction.applicable",
                    "services.applicable",
                    "businessActivities.applicable",
                    "investmentProgram.totalContracted",
                ]),
            ).toEqual({
                "concessionaire.name": "Концесионер ЕООД",
                "concessionaire.registrationId": "ЕИК 205123456",
                "concessionaire.nationality": "BGR",
                "construction.applicable": "applicable",
                "services.applicable": "applicable",
                "businessActivities.applicable": "applicable",
                "investmentProgram.totalContracted": String(
                    investmentProgramAmountEur,
                ),
            });
            expect(
                seeded.values[
                    answerKey("construction.items.description", firstRowPath)
                ],
            ).toBe(worksVolume);
            expect(
                seeded.values[
                    answerKey("services.items.description", firstRowPath)
                ],
            ).toBe(serviceName);
            expect(
                seeded.values[
                    answerKey("services.items.cpvCode", firstRowPath)
                ],
            ).toBe(serviceCpvCode);
            expect(
                seeded.values[
                    answerKey(
                        "businessActivities.items.description",
                        firstRowPath,
                    )
                ],
            ).toBe(activityDescription);
            expect(seeded.repeatableInstances).toEqual({
                [repeatableInstanceKey("construction.items", rootInstancePath)]:
                    1,
                [repeatableInstanceKey("services.items", rootInstancePath)]: 1,
                [repeatableInstanceKey(
                    "businessActivities.items",
                    rootInstancePath,
                )]: 1,
            });
            expect(await visibleSectionIds(seeded)).toEqual({
                roots: [
                    "parties",
                    "execution-a",
                    "execution-b",
                    "execution-c",
                    "4",
                    "5",
                    "6",
                    "closing",
                ],
                executionTabs: [
                    "entryConditions",
                    "objectTransfer",
                    "construction",
                    "services",
                    "businessActivities",
                ],
            });
            const row = await prisma.concessionExecutionInfo.findUniqueOrThrow({
                where: { id: report.executionInfoId },
            });
            expect(row.status).toBe(PublicationFormStatus.Published);
            expect(row.publishedAt).not.toBeNull();
        });

        it("carries 3.1 and 3.2 from the previous year's published report into the next one, which then publishes too", async () => {
            // Arrange
            const concessionId = await createZkConcession();
            const earlierReport = await createReport(concessionId, earlierYear);
            await saveAnswers(
                earlierReport,
                buildZkReportAnswers(
                    await readAnswers(earlierReport.publicationFormId),
                ),
            );
            await publishReport(earlierReport);

            // Act
            const laterReport = await createReport(concessionId, laterYear);
            const carried = await readAnswers(laterReport.publicationFormId);
            await saveAnswers(laterReport, buildZkReportAnswers(carried));
            await publishReport(laterReport);

            // Assert
            expect(
                pick(carried, [
                    ...Object.keys(fulfilledEntryConditions),
                    ...Object.keys(objectTransfer),
                ]),
            ).toEqual({ ...fulfilledEntryConditions, ...objectTransfer });
            expect(
                pick(carried, [
                    "concessionPayment.applicability",
                    "interest.currentYear.hasDueAmounts",
                    "guarantees.hasOther",
                    "contractAmendment.proposed",
                    "additionalInformation",
                ]),
            ).toEqual({
                "concessionPayment.applicability": undefined,
                "interest.currentYear.hasDueAmounts": undefined,
                "guarantees.hasOther": undefined,
                "contractAmendment.proposed": undefined,
                additionalInformation: undefined,
            });
            expect(carried.values[answerKey("reportingYear")]).toBe(
                String(laterYear),
            );
            expect(
                carried.values[
                    answerKey("construction.items.description", firstRowPath)
                ],
            ).toBe(worksVolume);
            expect(carried.repeatableInstances).toEqual({
                [repeatableInstanceKey("construction.items", rootInstancePath)]:
                    1,
                [repeatableInstanceKey("services.items", rootInstancePath)]: 1,
                [repeatableInstanceKey(
                    "businessActivities.items",
                    rootInstancePath,
                )]: 1,
            });
            const rows = await prisma.concessionExecutionInfo.findMany({
                where: { concessionId },
                orderBy: { reportingYear: "asc" },
                select: { reportingYear: true, status: true },
            });
            expect(rows).toEqual([
                {
                    reportingYear: earlierYear,
                    status: PublicationFormStatus.Published,
                },
                {
                    reportingYear: laterYear,
                    status: PublicationFormStatus.Published,
                },
            ]);
        });

        it("carries nothing from an earlier report that never published", async () => {
            // Arrange
            const concessionId = await createZkConcession();
            const draftReport = await createReport(concessionId, earlierYear);
            await saveAnswers(
                draftReport,
                buildZkReportAnswers(
                    await readAnswers(draftReport.publicationFormId),
                ),
            );

            // Act
            const laterReport = await createReport(concessionId, laterYear);
            const answers = await readAnswers(laterReport.publicationFormId);

            // Assert
            expect(
                pick(answers, [
                    ...Object.keys(fulfilledEntryConditions),
                    ...Object.keys(objectTransfer),
                ]),
            ).toEqual({
                "entryConditions.status": undefined,
                "entryConditions.fulfilled": undefined,
                "entryConditions.fulfilledDate": undefined,
                "objectTransfer.applicability": undefined,
                "objectTransfer.date": undefined,
                "objectTransfer.inTime": undefined,
            });
        });

        it("hides the ЗК-only sections from a ЗУЧК report and publishes it filled through the seaside section", async () => {
            // Arrange
            const concessionId = await createZuchkConcession();
            const report = await createReport(concessionId, zuchkReportingYear);
            const seeded = await readAnswers(report.publicationFormId);

            // Act
            await saveAnswers(report, buildZuchkReportAnswers(seeded));
            await publishReport(report);

            // Assert
            expect(seeded.values[answerKey("concessionLaw")]).toBe(
                ConcessionLaw.Zuchk,
            );
            // A special-law register does not hold the concessionaire, so the
            // report starts without one and the author states it.
            expect(
                seeded.values[answerKey("concessionaire.name")],
            ).toBeUndefined();
            expect(await visibleSectionIds(seeded)).toEqual({
                roots: [
                    "parties",
                    "execution-a",
                    "execution-b",
                    "execution-c",
                    "5",
                    "closing",
                ],
                executionTabs: [
                    "entryConditions",
                    "objectTransfer",
                    "blackSeaCoast",
                ],
            });
            const row = await prisma.concessionExecutionInfo.findUniqueOrThrow({
                where: { id: report.executionInfoId },
            });
            expect(row.status).toBe(PublicationFormStatus.Published);
        });
    });

    describe("failure", () => {
        it("reports the unanswered gates of a fresh ЗК report section by section rather than passing it", async () => {
            // Arrange
            const concessionId = await createZkConcession();
            const report = await createReport(concessionId, earlierYear);

            // Act
            const validation = await validateReport(report);

            // Assert
            expect(validation.passed).toBe(false);
            expect(validation.issueNodeKeys).toEqual(
                expect.arrayContaining([
                    answerKey("concessionaire.isPublicPrivateCompany"),
                    answerKey("entryConditions.status"),
                    answerKey(
                        "construction.items.contractDeadline",
                        firstRowPath,
                    ),
                    answerKey("services.items.volumeStatus", firstRowPath),
                    answerKey("financialReport.applicable"),
                    answerKey("exclusionGround.applicable"),
                    answerKey("termination.terminatedDuringYear"),
                ]),
            );
            expect(validation.issueNodeKeys).not.toContain(
                answerKey("mining.performed"),
            );
            expect(validation.issueNodeKeys).not.toContain(
                answerKey("blackSeaCoast.mandatoryActivitiesFulfilled"),
            );
        });
    });
});
