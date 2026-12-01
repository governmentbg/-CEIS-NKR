import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { failureKind } from "@/building-blocks/domain/result";
import { prisma } from "@/building-blocks/infrastructure/database";
import {
    type PublicationFormAnswers,
    PublicationFormStatus,
} from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { buildMinimalExecutionInfoAnswers } from "../../../../tests/integration/concession-execution-info-answers-factory";
import {
    createConcessionOfficer,
    createSpecialLawConcession,
    forceOpenConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { createConcessionExecutionInfoAction } from "../../application/create-concession-execution-info/create-concession-execution-info.action";
import { deleteConcessionExecutionInfoAction } from "../../application/delete-concession-execution-info/delete-concession-execution-info.action";
import { saveConcessionExecutionInfoDraftAction } from "../../application/save-concession-execution-info-draft/save-concession-execution-info-draft.action";
import { validateConcessionExecutionInfoDraftAction } from "../../application/validate-concession-execution-info-draft/validate-concession-execution-info-draft.action";

const reportingYear = new Date().getFullYear() - 1;

async function createReport(): Promise<{
    readonly executionInfoId: string;
    readonly publicationFormId: string;
}> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("Delete Report Municipality"),
        concedentName: uniqueName("Delete Report Concedent"),
    });
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        law: ConcessionLaw.Zuchk,
        concessionName: uniqueName("Концесия за изтриване на отчет"),
    });
    await forceOpenConcession({ concessionId });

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

async function expectGone(
    executionInfoId: string,
    publicationFormId: string,
): Promise<void> {
    expect(
        await prisma.concessionExecutionInfo.findUnique({
            where: { id: executionInfoId },
        }),
    ).toBeNull();
    expect(
        await prisma.publicationForm.findUnique({
            where: { id: publicationFormId },
        }),
    ).toBeNull();
}

describe("deleteConcessionExecutionInfoAction", () => {
    describe("success", () => {
        it("deletes a draft report together with its form", async () => {
            // Arrange
            const { executionInfoId, publicationFormId } = await createReport();

            // Act
            const result = await deleteConcessionExecutionInfoAction({
                executionInfoId,
            });

            // Assert
            expectSuccessResult(result);
            await expectGone(executionInfoId, publicationFormId);
        });

        it("deletes a validated report together with its form", async () => {
            // Arrange
            const { executionInfoId, publicationFormId } = await createReport();
            const form = await prisma.publicationForm.findUniqueOrThrow({
                where: { id: publicationFormId },
                select: { answers: true },
            });
            expectSuccessResult(
                await saveConcessionExecutionInfoDraftAction({
                    executionInfoId,
                    answers: buildMinimalExecutionInfoAnswers(
                        form.answers as unknown as PublicationFormAnswers,
                    ),
                }),
            );
            const validation = await validateConcessionExecutionInfoDraftAction(
                { executionInfoId },
            );
            expectSuccessResult(validation);
            expect(validation.value.passed).toBe(true);

            // Act
            const result = await deleteConcessionExecutionInfoAction({
                executionInfoId,
            });

            // Assert
            expectSuccessResult(result);
            await expectGone(executionInfoId, publicationFormId);
        });
    });

    describe("failure", () => {
        it("refuses to delete a published report", async () => {
            // Arrange
            const { executionInfoId, publicationFormId } = await createReport();
            await prisma.publicationForm.update({
                where: { id: publicationFormId },
                data: { status: PublicationFormStatus.Published },
            });

            // Act
            const result = await deleteConcessionExecutionInfoAction({
                executionInfoId,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                str.concessions.executionInfo.errors.alreadyPublished,
            );
            expect(
                await prisma.concessionExecutionInfo.findUnique({
                    where: { id: executionInfoId },
                }),
            ).not.toBeNull();
        });
    });
});
