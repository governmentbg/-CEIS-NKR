import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { answerKey } from "@/building-blocks/publication-forms-shared/domain";
import { expectSuccessResult } from "@/tests/default-assertions";
import { completeAnswers } from "@/tests/integration/publication-form-answers";
import { createConcedent } from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    attachConcessionAmendmentNotice,
    attachConcessionDocument,
    attachRequiredConcessionDocuments,
    completeSpecialLawConcessionData,
    createConcessionOfficer,
    createSpecialLawConcession,
    forceOpenConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { ConcessionDocumentType } from "../../../concession-documents/domain/concession-document-type";
import { createConcessionPublicationAction } from "../../../concession-publication/application/create-concession-publication/create-concession-publication.action";
import { getConcessionPublicationView } from "../../../concession-publication/application/get-concession-publication/get-concession-publication";
import { saveConcessionPublicationDraftAction } from "../../../concession-publication/application/save-concession-publication-draft/save-concession-publication-draft.action";
import { validateConcessionPublicationDraftAction } from "../../../concession-publication/application/validate-concession-publication-draft/validate-concession-publication-draft.action";
import {
    confirmZkGazettePublication,
    createSubmittedZkConcession,
    openZkConcession,
} from "../../../concession-publication/tests/integration/zk-gazette-publication-fixture";
import { createConcessionAmendmentAction } from "../../application/create-concession-amendment/create-concession-amendment.action";
import { getConcessionStepCompletion } from "../../application/get-concession-step-completion/get-concession-step-completion";
import { terminateConcession } from "../../application/terminate-concession/terminate-concession";

const terminatedOn = new Date("2026-09-30T00:00:00.000Z");

// The one ЗУЧК rule no single field owns, so no per-field issue points at it:
// the award criteria must weigh up to one hundred.
const zuchkFormLevelAnswers = {
    [answerKey("awardCriteria.relativeWeight", "0.0")]: "100",
};

async function createDraftConcession(
    label: string,
): Promise<{ readonly concessionId: string }> {
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName(`StepCompletion ${label} Municipality`),
        concedentName: uniqueName(`StepCompletion ${label} Concedent`),
    });
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        law: ConcessionLaw.Zuchk,
        concessionName: uniqueName(`StepCompletion ${label} Концесия`),
    });

    return { concessionId };
}

// A draft with its basic data and its law's required documents complete, which
// leaves only the award notice between it and the publish gate.
async function createPublishableDraft(
    label: string,
): Promise<{ readonly concessionId: string }> {
    const { concessionId } = await createDraftConcession(label);
    await completeSpecialLawConcessionData({ concessionId });
    await attachRequiredConcessionDocuments({
        concessionId,
        law: ConcessionLaw.Zuchk,
    });

    return { concessionId };
}

async function createValidatedAwardNotice(
    concessionId: string,
): Promise<string> {
    const createResult = await createConcessionPublicationAction({
        concessionId,
    });
    expectSuccessResult(createResult);
    const { concessionPublicationId } = createResult.value;

    const view = await getConcessionPublicationView(
        concessionId,
        concessionPublicationId,
    );
    expectSuccessResult(view);
    const model = view.value.publication?.model;
    if (!model) {
        throw new Error("Expected the publication form to be rendered.");
    }

    expectSuccessResult(
        await saveConcessionPublicationDraftAction({
            concessionPublicationId,
            answers: completeAnswers(
                model.schema,
                model.answers,
                zuchkFormLevelAnswers,
            ),
        }),
    );
    const validationResult = await validateConcessionPublicationDraftAction({
        concessionPublicationId,
    });
    expectSuccessResult(validationResult);
    expect(validationResult.value.passed).toBe(true);

    return concessionPublicationId;
}

async function createConcessionInForce(
    label: string,
): Promise<{ readonly concessionId: string }> {
    const { concessionId } = await createPublishableDraft(label);
    await forceOpenConcession({ concessionId });

    return { concessionId };
}

async function createAmendment(concessionId: string): Promise<string> {
    const result = await createConcessionAmendmentAction({ concessionId });
    expectSuccessResult(result);

    return result.value.amendmentId;
}

describe("getConcessionStepCompletion", { timeout: 240_000 }, () => {
    describe("success", () => {
        it("marks every step of a freshly created draft as in progress", async () => {
            // Arrange
            const { concessionId } = await createDraftConcession("Fresh");

            // Act
            const completion = await getConcessionStepCompletion(concessionId);

            // Assert
            expect(completion).toEqual({
                basicData: "inProgress",
                documents: "inProgress",
                publicationForms: "inProgress",
                publicationFormsById: {},
                publication: null,
            });
        });

        it("marks every publish precondition of a validated draft as complete", async () => {
            // Arrange
            const { concessionId } = await createPublishableDraft("Validated");
            const concessionPublicationId =
                await createValidatedAwardNotice(concessionId);

            // Act
            const completion = await getConcessionStepCompletion(concessionId);

            // Assert
            expect(completion).toEqual({
                basicData: "complete",
                documents: "complete",
                publicationForms: "complete",
                publicationFormsById: { [concessionPublicationId]: "complete" },
                publication: null,
            });
        });

        it("shows the pencil on the publication step while the award notice awaits its Държавен вестник issue and clears it once recorded", async () => {
            // Arrange
            const publication = await createSubmittedZkConcession(
                "StepCompletionGazette",
            );
            const whileAwaiting = await getConcessionStepCompletion(
                publication.concessionId,
            );
            await confirmZkGazettePublication(publication);

            // Act
            const afterConfirmation = await getConcessionStepCompletion(
                publication.concessionId,
            );

            // Assert
            expect(whileAwaiting).toEqual({
                basicData: "locked",
                documents: "locked",
                publicationForms: "locked",
                publicationFormsById: {
                    [publication.concessionPublicationId]: "locked",
                },
                publication: "inProgress",
            });
            expect(afterConfirmation).toEqual({
                basicData: "locked",
                documents: "locked",
                publicationForms: "locked",
                publicationFormsById: {
                    [publication.concessionPublicationId]: "locked",
                },
                publication: null,
            });
        });

        it("keeps only the documents step open on a concession in force", async () => {
            // Arrange
            const publication = await openZkConcession("StepCompletionOpen");

            // Act
            const completion = await getConcessionStepCompletion(
                publication.concessionId,
            );

            // Assert
            expect(completion).toEqual({
                basicData: "locked",
                documents: "inProgress",
                publicationForms: "locked",
                publicationFormsById: {
                    [publication.concessionPublicationId]: "locked",
                },
                publication: null,
            });
        });

        it("freezes the original's documents once an amendment exists and keeps the pencil on the amendment's steps it still owes", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce("Amended");
            const amendmentId = await createAmendment(concessionId);

            // Act
            const [originalCompletion, amendmentCompletion] = await Promise.all(
                [
                    getConcessionStepCompletion(concessionId),
                    getConcessionStepCompletion(amendmentId),
                ],
            );

            // Assert
            expect(originalCompletion).toEqual({
                basicData: "locked",
                documents: "locked",
                publicationForms: "locked",
                publicationFormsById: {},
                publication: null,
            });
            expect(amendmentCompletion).toEqual({
                basicData: "complete",
                documents: "inProgress",
                publicationForms: "inProgress",
                publicationFormsById: {},
                publication: null,
            });
        });

        it("tracks the amendment's own notice and its required споразумение, without a решение", async () => {
            // Arrange
            const { concessionId } = await createConcessionInForce("Notice");
            const amendmentId = await createAmendment(concessionId);
            const { concessionPublicationId } =
                await attachConcessionAmendmentNotice({
                    concessionId: amendmentId,
                });
            await attachConcessionDocument({
                concessionId: amendmentId,
                type: ConcessionDocumentType.AmendmentAgreement,
            });

            // Act
            const completion = await getConcessionStepCompletion(amendmentId);

            // Assert
            expect(completion).toEqual({
                basicData: "complete",
                documents: "complete",
                publicationForms: "inProgress",
                publicationFormsById: {
                    [concessionPublicationId]: "inProgress",
                },
                publication: null,
            });
        });

        it("reads a terminated concession as locked throughout", async () => {
            // Arrange
            const { concessionId } =
                await createConcessionInForce("Terminated");
            await attachConcessionDocument({
                concessionId,
                type: ConcessionDocumentType.TerminationAct,
            });
            expectSuccessResult(
                await terminateConcession(concessionId, terminatedOn),
            );

            // Act
            const completion = await getConcessionStepCompletion(concessionId);

            // Assert
            expect(completion).toEqual({
                basicData: "locked",
                documents: "locked",
                publicationForms: "locked",
                publicationFormsById: {},
                publication: null,
            });
        });
    });

    describe("failure", () => {
        it("forbids an officer from reading the step completion of another organization's concession", async () => {
            // Arrange
            const { concessionId } = await createDraftConcession("Foreign");
            await createConcedent({
                organizationName: uniqueName(
                    "StepCompletion Other Municipality",
                ),
                concedentName: uniqueName("StepCompletion Other Concedent"),
                roles: [authorizationRoleNames.organizationOfficer],
                signInAsConcedent: true,
            });

            // Act / Assert
            await expect(
                getConcessionStepCompletion(concessionId),
            ).rejects.toThrow();
        });
    });
});
