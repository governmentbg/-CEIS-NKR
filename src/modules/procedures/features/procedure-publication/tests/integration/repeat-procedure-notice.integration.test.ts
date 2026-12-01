import { describe, expect, it } from "vitest";

import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import {
    answerKey,
    BgPublicationFormKey,
    type PublicationFormAnswerValue,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared/domain";
import { expectSuccessResult } from "@/tests/default-assertions";
import { completeAnswers } from "@/tests/integration/publication-form-answers";
import { attachRequiredProcedureDocuments } from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { amendmentDecisionTestingRepository } from "../../../amendment-decision/tests/integration/amendment-decision-testing-repository";
import { createProcedureAmendmentAction } from "../../../procedure/application/create-procedure-amendment/create-procedure-amendment.action";
import { getProcedureAwardNoticeSource } from "../../../procedure/application/get-procedure-award-notice-source/get-procedure-award-notice-source";
import { publishProcedureAction } from "../../../procedure/application/publish-procedure/publish-procedure.action";
import { publishProcedureAmendmentAction } from "../../../procedure/application/publish-procedure-amendment/publish-procedure-amendment.action";
import { terminateProcedureAction } from "../../../procedure/application/terminate-procedure/terminate-procedure.action";
import { updateDraftBasicDataAction } from "../../../procedure/application/update-draft-basic-data/update-draft-basic-data.action";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { createTerminationDecisionAction } from "../../../termination-decision/application/create-termination-decision/create-termination-decision.action";
import type { UpdateTerminationDecisionInitialDataFormInput } from "../../../termination-decision/application/update-termination-decision-initial-data/update-termination-decision-initial-data.validation";
import { RepeatProcedureConditionType } from "../../../termination-decision/domain/repeat-procedure-condition-type";
import { TerminationDecisionType } from "../../../termination-decision/domain/termination-decision-type";
import { TerminationLegalBasis } from "../../../termination-decision/domain/termination-legal-basis";
import { getTerminationLegalBasisText } from "../../../termination-decision/domain/termination-legal-basis-text";
import {
    createLiveProcedureWithTerminationDecision,
    reachSigned,
    TERMINATION_DECISION_NUMBER,
    TERMINATION_FACTUAL_CIRCUMSTANCES,
} from "../../../termination-decision/tests/integration/termination-decision-initial-data-factory";
import { confirmProcedureGazettePublicationAction } from "../../application/confirm-procedure-gazette-publication/confirm-procedure-gazette-publication.action";
import { createProcedureCorrigendumAction } from "../../application/create-procedure-corrigendum/create-procedure-corrigendum.action";
import { createProcedurePublicationAction } from "../../application/create-procedure-publication/create-procedure-publication.action";
import { PublicationFormPublishedOpenProcedureSubmission } from "../../application/domain-event-handlers/publication-form-published-open-procedure-submission";
import { PublicationFormStatusChangedSyncProcedurePublication } from "../../application/domain-event-handlers/publication-form-status-changed-sync-procedure-publication";
import { getProcedurePublicationView } from "../../application/get-procedure-publication";
import { publishProcedureWithoutStateGazetteIssueAction } from "../../application/publish-procedure-without-state-gazette-issue/publish-procedure-without-state-gazette-issue.action";
import { recordProcedureStateGazetteIssueAction } from "../../application/record-procedure-state-gazette-issue/record-procedure-state-gazette-issue.action";
import { saveProcedurePublicationDraftAction } from "../../application/save-procedure-publication-draft/save-procedure-publication-draft.action";
import { validateProcedurePublicationDraftAction } from "../../application/validate-procedure-publication-draft/validate-procedure-publication-draft.action";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import { ProcedurePublicationStatus } from "../../domain/procedure-publication-status";
import {
    capturedStatusChangedEvent,
    createPublicationAwaitingConfirmation,
    mintedPublicationNumberPattern,
    openPublishedProcedure,
    processScheduledSubmission,
    stateGazetteIssue,
} from "./bgp001-publication-fixture";
import { procedurePublicationTestingRepository } from "./procedure-publication-testing-repository";

const repeatSubmissionDeadline = new Date(
    Date.now() + 90 * 24 * 60 * 60 * 1000,
);
const tedNoticeNumber = "123456-2026";
const tedNoticePublishedAt = new Date("2026-05-04T08:00:00.000Z");
const tedCorrigendumNumber = "234567-2026";
const tedCorrigendumPublishedAt = new Date("2026-06-02T08:00:00.000Z");
const repeatStateGazetteIssue = {
    number: "бр. 88 от 2026 г.",
    date: new Date("2026-10-20T00:00:00.000Z"),
} as const;

const approvedChanges: Pick<
    UpdateTerminationDecisionInitialDataFormInput,
    "openingNoticeChanges" | "documentationChanges"
> = {
    openingNoticeChanges: [
        {
            noticeSectionReference: "Раздел II, т. 2.8",
            oldText: "",
            newText: "Добавено условие за подизпълнение.",
        },
    ],
    documentationChanges: [
        {
            documentSectionReference: "Раздел V, т. 3, стр. 12",
            oldText: "Две гаранции",
            newText: "Една гаранция",
        },
    ],
};

const repeatDecisionInput = (
    repeatProcedureConditionType: RepeatProcedureConditionType,
): Partial<UpdateTerminationDecisionInitialDataFormInput> => ({
    terminationDecisionType:
        TerminationDecisionType.TerminateAndRepeatProcedure,
    terminationLegalBasis: TerminationLegalBasis.Art117_1_1,
    repeatProcedureConditionType,
    ...(repeatProcedureConditionType ===
    RepeatProcedureConditionType.WithApprovedChanges
        ? approvedChanges
        : {}),
});

// The answers whose rules no single field owns: one means of communication and
// where information on appeal deadlines is given.
const formLevelAnswers: Record<string, PublicationFormAnswerValue> = {
    [answerKey("communicationMeans.postal")]: "true",
    [answerKey("communicationMeans.postal.addressFromGrantor")]: "true",
    [answerKey("appeals.informationOffice.source")]: "grantorAddress",
};

const previousNoticeNumberRuleId = "previousNoticePublicationNumberRequired";

async function terminateWithRepeat(
    procedureId: string,
    terminationDecisionId: string,
    repeatProcedureConditionType: RepeatProcedureConditionType,
): Promise<string> {
    await reachSigned(
        terminationDecisionId,
        repeatDecisionInput(repeatProcedureConditionType),
    );
    const terminateResult = await terminateProcedureAction({ procedureId });
    expectSuccessResult(terminateResult);
    const { repeatProcedureId } = terminateResult.value;
    if (!repeatProcedureId) {
        throw new Error("Expected the termination to create a repeat.");
    }

    return repeatProcedureId;
}

// The repeat inherits the terminated procedure's basic data but never its
// deadline, so the officer enters a new one before the notice can bind it.
async function prepareRepeat(repeatProcedureId: string): Promise<void> {
    const repeat = await procedureTestingRepository.findById(repeatProcedureId);
    if (!repeat) {
        throw new Error("Expected the repeat procedure to exist.");
    }

    expectSuccessResult(
        await updateDraftBasicDataAction({
            procedureId: repeatProcedureId,
            concessionName: repeat.concessionName,
            submissionDeadline: repeatSubmissionDeadline,
        }),
    );
    await attachRequiredProcedureDocuments(repeatProcedureId);
}

async function createRepeatNotice(repeatProcedureId: string) {
    const publicationResult = await createProcedurePublicationAction({
        procedureId: repeatProcedureId,
    });
    expectSuccessResult(publicationResult);
    const link = await procedurePublicationTestingRepository.findLinkById(
        publicationResult.value.procedurePublicationId,
    );
    if (!link) {
        throw new Error("Expected the repeat notice link to exist.");
    }
    const answers = await procedurePublicationTestingRepository.findFormAnswers(
        link.publicationFormId,
    );

    return { link, values: answers?.values ?? {} };
}

async function fillAndValidate(
    procedureId: string,
    procedurePublicationId: string,
) {
    const view = await getProcedurePublicationView(
        procedureId,
        procedurePublicationId,
    );
    expectSuccessResult(view);
    const model = view.value.publication?.model;
    if (!model) {
        throw new Error("Expected the repeat notice to be rendered.");
    }

    // The author completes everything the form lets them type. A bound number
    // the register lacks is not theirs to fill, so the completion leaves the rule
    // that guards it to the server's validation, which runs the full definition.
    const authorRules = model.schema.rules?.filter(
        (rule) => rule.ruleId !== previousNoticeNumberRuleId,
    );
    expectSuccessResult(
        await saveProcedurePublicationDraftAction({
            procedurePublicationId,
            answers: completeAnswers(
                { ...model.schema, rules: authorRules },
                model.answers,
                formLevelAnswers,
            ),
        }),
    );

    const validationResult = await validateProcedurePublicationDraftAction({
        procedurePublicationId,
    });
    expectSuccessResult(validationResult);

    return validationResult.value;
}

async function deliverPublishedEvents(publicationFormId: string) {
    const publishedEvent = capturedStatusChangedEvent(
        publicationFormId,
        PublicationFormStatus.Published,
    );
    await PublicationFormStatusChangedSyncProcedurePublication.handle(
        publishedEvent,
    );
    await PublicationFormPublishedOpenProcedureSubmission.handle(
        publishedEvent,
    );
}

// Submits the repeat notice, which parks for its Държавен вестник issue, and
// confirms the issue the way the officer does.
async function publishRepeatNotice(
    repeatProcedureId: string,
    procedurePublicationId: string,
    publicationFormId: string,
) {
    expectSuccessResult(
        await publishProcedureAction({ procedureId: repeatProcedureId }),
    );
    await processScheduledSubmission(publicationFormId);

    const submitted = await procedurePublicationTestingRepository.findLinkById(
        procedurePublicationId,
    );
    expect(submitted?.status).toBe(ProcedurePublicationStatus.Submitted);

    expectSuccessResult(
        await confirmProcedureGazettePublicationAction({
            procedurePublicationId,
            stateGazetteIssueNumber: repeatStateGazetteIssue.number,
            stateGazetteIssueDate: repeatStateGazetteIssue.date,
        }),
    );
    await deliverPublishedEvents(publicationFormId);
}

async function createAboveThresholdSourceWithTedHistory() {
    const live = await createLiveProcedureWithTerminationDecision({
        organizationName: uniqueName("Repeat TED Muni"),
        concedentName: uniqueName("Repeat TED Concedent"),
        concessionName: uniqueName("Repeat TED Concession"),
        isAboveEuropeanThreshold: true,
        withCompleteBasicData: true,
    });
    const notice =
        await procedurePublicationTestingRepository.insertPublishedTedPublication(
            {
                procedureId: live.procedureId,
                kind: ProcedurePublicationKind.ConcessionNotice,
                formKey: TedPublicationFormKey.ConcessionNotice,
                publicationNumber: tedNoticeNumber,
                publishedAt: tedNoticePublishedAt,
            },
        );
    await procedurePublicationTestingRepository.insertPublishedTedPublication({
        procedureId: live.procedureId,
        kind: ProcedurePublicationKind.Corrigendum,
        formKey: TedPublicationFormKey.ConcessionNotice,
        correctsPublicationId: notice.id,
        publicationNumber: tedCorrigendumNumber,
        publishedAt: tedCorrigendumPublishedAt,
    });

    return live;
}

describe("the repeat procedure notice", { timeout: 300_000 }, () => {
    describe("success", () => {
        it("cites the terminated above-threshold procedure's TED history and the decision's approved changes", async () => {
            // Arrange
            const source = await createAboveThresholdSourceWithTedHistory();
            const repeatProcedureId = await terminateWithRepeat(
                source.procedureId,
                source.terminationDecisionId,
                RepeatProcedureConditionType.WithApprovedChanges,
            );
            await prepareRepeat(repeatProcedureId);

            // Act
            const { link, values } =
                await createRepeatNotice(repeatProcedureId);

            // Assert
            expect(link.formKey).toBe(
                BgPublicationFormKey.RepeatProcedureNotice,
            );
            expect(link.kind).toBe(ProcedurePublicationKind.ConcessionNotice);
            expect(values[answerKey("grantor.email")]).not.toBeUndefined();
            expect(
                values[
                    answerKey(
                        "previousProcedure.initialNotice.publicationSource",
                    )
                ],
            ).toBe("OJ_EU");
            expect(
                values[
                    answerKey(
                        "previousProcedure.initialNotice.publicationNumber",
                    )
                ],
            ).toBe(tedNoticeNumber);
            expect(
                values[
                    answerKey("previousProcedure.initialNotice.publicationDate")
                ],
            ).toBe("2026-05-04");
            expect(
                values[answerKey("previousProcedure.corrections.exists")],
            ).toBe("yes");
            expect(
                values[
                    answerKey(
                        "previousProcedure.corrections.publicationNumber",
                        "0.0",
                    )
                ],
            ).toBe(tedCorrigendumNumber);
            expect(values[answerKey("previousProcedure.registryId")]).toBe(
                source.publicationNumber,
            );
            expect(values[answerKey("terminationDecision.legalBasis")]).toBe(
                getTerminationLegalBasisText(TerminationLegalBasis.Art117_1_1),
            );
            expect(
                values[answerKey("terminationDecision.factualCircumstances")],
            ).toBe(TERMINATION_FACTUAL_CIRCUMSTANCES);
            expect(values[answerKey("terminationDecision.number")]).toBe(
                TERMINATION_DECISION_NUMBER,
            );
            expect(values[answerKey("repeatProcedure.conditionsMode")]).toBe(
                "NON_SUBSTANTIAL_CHANGES",
            );
            expect(
                values[
                    answerKey("repeatProcedure.noticeChanges.location", "0.0")
                ],
            ).toBe(
                approvedChanges.openingNoticeChanges?.[0]
                    ?.noticeSectionReference,
            );
            expect(
                values[
                    answerKey(
                        "repeatProcedure.noticeChanges.previousText",
                        "0.0",
                    )
                ],
            ).toBeUndefined();
            expect(
                values[
                    answerKey(
                        "repeatProcedure.documentationChanges.newText",
                        "0.0",
                    )
                ],
            ).toBe(approvedChanges.documentationChanges?.[0]?.newText);
        });

        it("publishes an above-threshold repeat in the registry, not in TED, and its award cites no Official Journal notice", async () => {
            // Arrange
            const source = await createAboveThresholdSourceWithTedHistory();
            const repeatProcedureId = await terminateWithRepeat(
                source.procedureId,
                source.terminationDecisionId,
                RepeatProcedureConditionType.SameConditionsExceptDeadlines,
            );
            await prepareRepeat(repeatProcedureId);
            const { link } = await createRepeatNotice(repeatProcedureId);
            const validation = await fillAndValidate(
                repeatProcedureId,
                link.id,
            );
            expect(validation.passed).toBe(true);

            // Act
            await publishRepeatNotice(
                repeatProcedureId,
                link.id,
                link.publicationFormId,
            );

            // Assert
            const repeat =
                await procedureTestingRepository.findById(repeatProcedureId);
            expect(repeat?.status).toBe(ProcedureStatus.Open);
            const awardNoticeSource =
                await getProcedureAwardNoticeSource(repeatProcedureId);
            expect(awardNoticeSource?.previousNoticeIdentifier).toBeNull();
            expect(
                awardNoticeSource?.previousNoticePublicationNumber,
            ).toBeNull();
        });

        it("opens a below-threshold repeat in the registry file it continues once its Gazette issue is confirmed", async () => {
            // Arrange
            const source = await openPublishedProcedure();
            const sourceProcedure = await procedureTestingRepository.findById(
                source.procedureId,
            );
            const terminationResult = await createTerminationDecisionAction({
                procedureId: source.procedureId,
            });
            expectSuccessResult(terminationResult);
            const repeatProcedureId = await terminateWithRepeat(
                source.procedureId,
                terminationResult.value.terminationDecisionId,
                RepeatProcedureConditionType.SameConditionsExceptDeadlines,
            );
            await prepareRepeat(repeatProcedureId);
            const { link, values } =
                await createRepeatNotice(repeatProcedureId);
            const validation = await fillAndValidate(
                repeatProcedureId,
                link.id,
            );
            expect(validation.passed).toBe(true);

            // Act
            await publishRepeatNotice(
                repeatProcedureId,
                link.id,
                link.publicationFormId,
            );

            // Assert
            expect(
                values[
                    answerKey(
                        "previousProcedure.initialNotice.publicationSource",
                    )
                ],
            ).toBe("STATE_GAZETTE");
            expect(
                values[
                    answerKey(
                        "previousProcedure.initialNotice.publicationNumber",
                    )
                ],
            ).toBe(stateGazetteIssue.number);
            expect(
                values[
                    answerKey("previousProcedure.initialNotice.publicationDate")
                ],
            ).toBe("2026-07-28");
            expect(values[answerKey("repeatProcedure.conditionsMode")]).toBe(
                "SAME_CONDITIONS",
            );
            expect(
                values[
                    answerKey("repeatProcedure.noticeChanges.location", "0.0")
                ],
            ).toBeUndefined();

            const repeat =
                await procedureTestingRepository.findById(repeatProcedureId);
            expect(repeat?.status).toBe(ProcedureStatus.Open);
            expect(repeat?.batchId).toBe(sourceProcedure?.batchId);
            const published =
                await procedurePublicationTestingRepository.findLinkById(
                    link.id,
                );
            expect(published?.status).toBe(
                ProcedurePublicationStatus.Published,
            );
            expect(published?.publicationNumber).toMatch(
                mintedPublicationNumberPattern,
            );
            expect(published?.stateGazetteIssueNumber).toBe(
                repeatStateGazetteIssue.number,
            );
        });

        it("corrects the published repeat notice on its own key, keeps Section III and awaits its own Gazette issue", async () => {
            // Arrange
            const source = await createAboveThresholdSourceWithTedHistory();
            const repeatProcedureId = await terminateWithRepeat(
                source.procedureId,
                source.terminationDecisionId,
                RepeatProcedureConditionType.SameConditionsExceptDeadlines,
            );
            await prepareRepeat(repeatProcedureId);
            const notice = await createRepeatNotice(repeatProcedureId);
            expect(
                (await fillAndValidate(repeatProcedureId, notice.link.id))
                    .passed,
            ).toBe(true);
            await publishRepeatNotice(
                repeatProcedureId,
                notice.link.id,
                notice.link.publicationFormId,
            );
            const publishedNotice =
                await procedurePublicationTestingRepository.findLinkById(
                    notice.link.id,
                );
            const amendmentResult = await createProcedureAmendmentAction({
                procedureId: repeatProcedureId,
            });
            expectSuccessResult(amendmentResult);
            const { amendmentId } = amendmentResult.value;
            await amendmentDecisionTestingRepository.markSigned(amendmentId);

            // Act
            const corrigendumResult = await createProcedureCorrigendumAction({
                procedureId: amendmentId,
            });

            // Assert
            expectSuccessResult(corrigendumResult);
            const corrigendum =
                await procedurePublicationTestingRepository.findLinkById(
                    corrigendumResult.value.procedurePublicationId,
                );
            expect(corrigendum?.formKey).toBe(
                BgPublicationFormKey.RepeatProcedureNotice,
            );
            expect(corrigendum?.kind).toBe(
                ProcedurePublicationKind.Corrigendum,
            );
            const corrigendumAnswers =
                await procedurePublicationTestingRepository.findFormAnswers(
                    corrigendum?.publicationFormId ?? "",
                );
            expect(
                corrigendumAnswers?.values[
                    answerKey("change.correctedNoticeVersionIdentifier")
                ],
            ).toBe(`${publishedNotice?.noticeIdentifier}-01`);
            expect(
                corrigendumAnswers?.values[
                    answerKey(
                        "previousProcedure.initialNotice.publicationNumber",
                    )
                ],
            ).toBe(tedNoticeNumber);
            expect(
                corrigendumAnswers?.values[
                    answerKey("previousProcedure.registryId")
                ],
            ).toBe(source.publicationNumber);

            const corrigendumValidation = await fillAndValidate(
                amendmentId,
                corrigendumResult.value.procedurePublicationId,
            );
            expect(corrigendumValidation.passed).toBe(true);
            const publishResult = await publishProcedureAmendmentAction({
                procedureId: amendmentId,
            });
            expectSuccessResult(publishResult);
            await processScheduledSubmission(
                corrigendum?.publicationFormId ?? "",
            );
            const submittedCorrigendum =
                await procedurePublicationTestingRepository.findLinkById(
                    corrigendumResult.value.procedurePublicationId,
                );
            expect(submittedCorrigendum?.status).toBe(
                ProcedurePublicationStatus.Submitted,
            );
        });

        it("clears the missing initial-notice number once the source's Gazette issue is recorded", async () => {
            // Arrange
            const source = await createPublicationAwaitingConfirmation();
            expectSuccessResult(
                await publishProcedureWithoutStateGazetteIssueAction({
                    procedurePublicationId: source.procedurePublicationId,
                }),
            );
            await deliverPublishedEvents(source.publicationFormId);
            const terminationResult = await createTerminationDecisionAction({
                procedureId: source.procedureId,
            });
            expectSuccessResult(terminationResult);
            const repeatProcedureId = await terminateWithRepeat(
                source.procedureId,
                terminationResult.value.terminationDecisionId,
                RepeatProcedureConditionType.SameConditionsExceptDeadlines,
            );
            await prepareRepeat(repeatProcedureId);
            const { link } = await createRepeatNotice(repeatProcedureId);
            const blocked = await fillAndValidate(repeatProcedureId, link.id);

            // Act
            expectSuccessResult(
                await recordProcedureStateGazetteIssueAction({
                    procedurePublicationId: source.procedurePublicationId,
                    stateGazetteIssueNumber: stateGazetteIssue.number,
                    stateGazetteIssueDate: stateGazetteIssue.date,
                }),
            );
            const cleared = await fillAndValidate(repeatProcedureId, link.id);

            // Assert
            expect(blocked.passed).toBe(false);
            expect(blocked.issues.map((issue) => issue.ruleId)).toEqual([
                previousNoticeNumberRuleId,
            ]);
            expect(cleared.passed).toBe(true);
        });
    });
});
