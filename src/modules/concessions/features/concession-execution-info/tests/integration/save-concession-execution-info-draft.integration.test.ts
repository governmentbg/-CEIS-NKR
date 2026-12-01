import { describe, expect, it } from "vitest";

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
import { saveConcessionExecutionInfoDraftAction } from "../../application/save-concession-execution-info-draft/save-concession-execution-info-draft.action";
import { validateConcessionExecutionInfoDraftAction } from "../../application/validate-concession-execution-info-draft/validate-concession-execution-info-draft.action";

const reportingYear = new Date().getFullYear() - 1;

async function createValidatedReport(): Promise<{
    readonly executionInfoId: string;
    readonly publicationFormId: string;
    readonly answers: PublicationFormAnswers;
}> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("Save Draft Municipality"),
        concedentName: uniqueName("Save Draft Concedent"),
    });
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        law: ConcessionLaw.Zuchk,
        concessionName: uniqueName("Концесия за чернова"),
    });
    await forceOpenConcession({ concessionId });

    const created = await createConcessionExecutionInfoAction({
        concessionId,
        reportingYear,
    });
    expectSuccessResult(created);
    await fillMinimalAnswers(
        created.value.executionInfoId,
        created.value.publicationFormId,
    );

    const validation = await validateConcessionExecutionInfoDraftAction({
        executionInfoId: created.value.executionInfoId,
    });
    expectSuccessResult(validation);
    expect(validation.value.passed).toBe(true);

    const form = await prisma.publicationForm.findUniqueOrThrow({
        where: { id: created.value.publicationFormId },
    });
    expect(form.status).toBe(PublicationFormStatus.ReadyToSubmit);

    return {
        executionInfoId: created.value.executionInfoId,
        publicationFormId: created.value.publicationFormId,
        answers: form.answers as unknown as PublicationFormAnswers,
    };
}

async function fillMinimalAnswers(
    executionInfoId: string,
    publicationFormId: string,
): Promise<void> {
    const form = await prisma.publicationForm.findUniqueOrThrow({
        where: { id: publicationFormId },
        select: { answers: true },
    });
    const saved = await saveConcessionExecutionInfoDraftAction({
        executionInfoId,
        answers: buildMinimalExecutionInfoAnswers(
            form.answers as unknown as PublicationFormAnswers,
        ),
    });
    expectSuccessResult(saved);
}

async function formStatus(publicationFormId: string): Promise<string> {
    const form = await prisma.publicationForm.findUniqueOrThrow({
        where: { id: publicationFormId },
        select: { status: true },
    });

    return form.status;
}

describe("saveConcessionExecutionInfoDraftAction", () => {
    describe("success", () => {
        it("returns a validated report to Draft when the answers change", async () => {
            // Arrange
            const { executionInfoId, publicationFormId, answers } =
                await createValidatedReport();
            const changedAnswers: PublicationFormAnswers = {
                ...answers,
                values: { ...answers.values, "note#0": "Допълнение" },
            };

            // Act
            const result = await saveConcessionExecutionInfoDraftAction({
                executionInfoId,
                answers: changedAnswers,
            });

            // Assert
            expectSuccessResult(result);
            expect(await formStatus(publicationFormId)).toBe(
                PublicationFormStatus.Draft,
            );
        });

        it("keeps the checkpoint when the saved answers are identical", async () => {
            // Arrange
            const { executionInfoId, publicationFormId, answers } =
                await createValidatedReport();

            // Act
            const result = await saveConcessionExecutionInfoDraftAction({
                executionInfoId,
                answers,
            });

            // Assert
            expectSuccessResult(result);
            expect(await formStatus(publicationFormId)).toBe(
                PublicationFormStatus.ReadyToSubmit,
            );
        });
    });

    describe("failure", () => {
        it("refuses to change a published report", async () => {
            // Arrange
            const { executionInfoId, publicationFormId, answers } =
                await createValidatedReport();
            await prisma.publicationForm.update({
                where: { id: publicationFormId },
                data: { status: PublicationFormStatus.Published },
            });

            // Act
            const result = await saveConcessionExecutionInfoDraftAction({
                executionInfoId,
                answers: {
                    ...answers,
                    values: { ...answers.values, "note#0": "Допълнение" },
                },
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(await formStatus(publicationFormId)).toBe(
                PublicationFormStatus.Published,
            );
        });
    });
});
