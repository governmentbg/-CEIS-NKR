import { describe, expect, it } from "vitest";

import { registryTimeZone } from "@/building-blocks/application/format";
import { str } from "@/building-blocks/application/localization";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { failureKind } from "@/building-blocks/domain/result";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    BgPublicationFormKey,
    type PublicationFormAnswers,
    PublicationFormStatus,
} from "@/building-blocks/publication-forms-shared";
import { answerKey } from "@/building-blocks/publication-forms-shared/domain";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    createConcessionOfficer,
    createOfficerWithSpecialLawConcession,
    createProcedureBornConcession,
    createSpecialLawConcession,
    forceOpenConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { createConcessionExecutionInfoAction } from "../../application/create-concession-execution-info/create-concession-execution-info.action";

const currentYear = Number(
    new Intl.DateTimeFormat("en-GB", {
        timeZone: registryTimeZone,
        year: "numeric",
    }).format(new Date()),
);
const reportingYear = currentYear - 1;
const contractSignedOn = new Date("2024-05-01T00:00:00.000Z");

async function createOpenConcession(): Promise<{
    readonly concessionId: string;
    readonly concedentName: string;
}> {
    const concedentName = uniqueName("Execution Info Concedent");
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("Execution Info Municipality"),
        concedentName,
    });
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        law: ConcessionLaw.Zuchk,
        concessionName: uniqueName("Концесия за информация за изпълнение"),
    });
    await forceOpenConcession({ concessionId });

    return { concessionId, concedentName };
}

// A ЗК concession in force whose register records when its contract was
// signed, which a report may not precede.
async function createOpenZkConcessionSignedOn(
    signedOn: Date,
): Promise<{ readonly concessionId: string }> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("Execution Info Zk Municipality"),
        concedentName: uniqueName("Execution Info Zk Concedent"),
    });
    const { concessionId } = await createProcedureBornConcession({
        concedentOrganizationId: organizationId,
        isAboveEuropeanThreshold: false,
        concessionName: uniqueName("Концесия от процедура за информация"),
    });
    await forceOpenConcession({ concessionId });
    await prisma.concession.update({
        where: { id: concessionId },
        data: { contractSignedOn: signedOn },
    });

    return { concessionId };
}

describe("createConcessionExecutionInfoAction", () => {
    describe("success", () => {
        it("creates a draft report on an open concession with the law, the year and the grantor bound into the form", async () => {
            // Arrange
            const { concessionId, concedentName } =
                await createOpenConcession();

            // Act
            const result = await createConcessionExecutionInfoAction({
                concessionId,
                reportingYear,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.firstSectionId).not.toBeNull();
            const row = await prisma.concessionExecutionInfo.findUniqueOrThrow({
                where: { id: result.value.executionInfoId },
            });
            expect(row.concessionId).toBe(concessionId);
            expect(row.reportingYear).toBe(reportingYear);
            expect(row.status).toBe(PublicationFormStatus.Draft);
            expect(row.publishedAt).toBeNull();
            expect(row.formKey).toBe(
                BgPublicationFormKey.ConcessionExecutionInfo,
            );
            const form = await prisma.publicationForm.findUniqueOrThrow({
                where: { id: result.value.publicationFormId },
            });
            expect(form.formKey).toBe(
                BgPublicationFormKey.ConcessionExecutionInfo,
            );
            const answers = form.answers as unknown as PublicationFormAnswers;
            expect(answers.values[answerKey("concessionLaw")]).toBe(
                ConcessionLaw.Zuchk,
            );
            expect(answers.values[answerKey("reportingYear")]).toBe(
                String(reportingYear),
            );
            expect(answers.values[answerKey("grantor.type")]).toBe("mayor");
            expect(answers.values[answerKey("grantor.name")]).toBe(
                concedentName,
            );
        });

        it("creates a report on a terminated concession", async () => {
            // Arrange
            const { concessionId } = await createOpenConcession();
            await prisma.concession.update({
                where: { id: concessionId },
                data: {
                    status: ConcessionStatus.Terminated,
                    terminatedOn: new Date("2026-01-15T00:00:00.000Z"),
                },
            });

            // Act
            const result = await createConcessionExecutionInfoAction({
                concessionId,
                reportingYear,
            });

            // Assert
            expectSuccessResult(result);
        });

        it("allows a second report for the same year", async () => {
            // Arrange
            const { concessionId } = await createOpenConcession();
            expectSuccessResult(
                await createConcessionExecutionInfoAction({
                    concessionId,
                    reportingYear,
                }),
            );

            // Act
            const result = await createConcessionExecutionInfoAction({
                concessionId,
                reportingYear,
            });

            // Assert
            expectSuccessResult(result);
            const count = await prisma.concessionExecutionInfo.count({
                where: { concessionId, reportingYear },
            });
            expect(count).toBe(2);
        });

        // A special-law register does not hold the signing date, so a value
        // left in its hidden column must not decide the year
        // (docs/adr/0037-special-law-concession-basic-data-reduction.md).
        it("ignores a stale contract-signing date left on a special-law concession", async () => {
            // Arrange
            const { concessionId } = await createOpenConcession();
            await prisma.concession.update({
                where: { id: concessionId },
                data: { contractSignedOn },
            });
            const yearBeforeSigning = contractSignedOn.getUTCFullYear() - 1;

            // Act
            const result = await createConcessionExecutionInfoAction({
                concessionId,
                reportingYear: yearBeforeSigning,
            });

            // Assert
            expectSuccessResult(result);
            const row = await prisma.concessionExecutionInfo.findUniqueOrThrow({
                where: { id: result.value.executionInfoId },
            });
            expect(row.reportingYear).toBe(yearBeforeSigning);
        });
    });

    describe("failure", () => {
        it("refuses a concession that is still a draft", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithSpecialLawConcession();

            // Act
            const result = await createConcessionExecutionInfoAction({
                concessionId,
                reportingYear,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.executionInfo.errors.concessionNotOpen,
            );
        });

        it("refuses an amendment working copy", async () => {
            // Arrange
            const { concessionId: originalId } = await createOpenConcession();
            const { concessionId: amendmentId } =
                await createSpecialLawConcession({
                    concedentOrganizationId: (
                        await prisma.concession.findUniqueOrThrow({
                            where: { id: originalId },
                            select: { concedentOrganizationId: true },
                        })
                    ).concedentOrganizationId,
                    law: ConcessionLaw.Zuchk,
                    concessionName: uniqueName("Изменение на концесия"),
                });
            await prisma.concession.update({
                where: { id: amendmentId },
                data: {
                    status: ConcessionStatus.Open,
                    amendmentOfConcessionId: originalId,
                },
            });

            // Act
            const result = await createConcessionExecutionInfoAction({
                concessionId: amendmentId,
                reportingYear,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });

        it("refuses a reporting year after the current one", async () => {
            // Arrange
            const { concessionId } = await createOpenConcession();

            // Act
            const result = await createConcessionExecutionInfoAction({
                concessionId,
                reportingYear: currentYear + 1,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["reportingYear"]],
            });
            expect(result.error.messageKeyword).toBe(
                str.concessions.executionInfo.errors.yearInFuture,
            );
        });

        it("refuses a reporting year before the contract of a ЗК concession was signed", async () => {
            // Arrange
            const { concessionId } =
                await createOpenZkConcessionSignedOn(contractSignedOn);

            // Act
            const result = await createConcessionExecutionInfoAction({
                concessionId,
                reportingYear: contractSignedOn.getUTCFullYear() - 1,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["reportingYear"]],
            });
            expect(result.error.messageKeyword).toBe(
                str.concessions.executionInfo.errors.yearBeforeContract,
            );
        });

        it("forbids an officer of another concedent", async () => {
            // Arrange
            const { concessionId } = await createOpenConcession();
            await createConcessionOfficer({
                organizationName: uniqueName("Other Municipality"),
                concedentName: uniqueName("Other Concedent"),
            });

            // Act / Assert
            await expect(
                createConcessionExecutionInfoAction({
                    concessionId,
                    reportingYear,
                }),
            ).rejects.toThrow();
        });
    });
});
