import { expect } from "vitest";

import {
    cpvCodes,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    PublicationFormStatus,
    PublicationFormStatusChangedEvent,
    PublicationFormSubmittedEvent,
} from "@/building-blocks/publication-forms-shared";
import {
    answerKey,
    type PublicationFormAnswerValue,
} from "@/building-blocks/publication-forms-shared/domain";
import { expectSuccessResult } from "@/tests/default-assertions";
import { capturedDomainEvents } from "@/tests/integration/context";
import {
    completeAnswers,
    isoDate,
} from "@/tests/integration/publication-form-answers";
import {
    attachRequiredProcedureDocuments,
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { openingDecisionTestingRepository } from "../../../opening-decision/tests/integration/opening-decision-testing-repository";
import { createProcedureAction } from "../../../procedure/application/create-procedure/create-procedure.action";
import { publishProcedureAction } from "../../../procedure/application/publish-procedure/publish-procedure.action";
import { updateDraftBasicDataAction } from "../../../procedure/application/update-draft-basic-data/update-draft-basic-data.action";
import { ConcessionSubjectType } from "../../../procedure/domain/concession-subject-type";
import { ProcedureType } from "../../../procedure/domain/procedure-type";
import { ServicesSubType } from "../../../procedure/domain/services-sub-type";
import { confirmProcedureGazettePublicationAction } from "../../application/confirm-procedure-gazette-publication/confirm-procedure-gazette-publication.action";
import { createProcedurePublicationAction } from "../../application/create-procedure-publication/create-procedure-publication.action";
import { PublicationFormPublishedOpenProcedureSubmission } from "../../application/domain-event-handlers/publication-form-published-open-procedure-submission";
import { PublicationFormStatusChangedSyncProcedurePublication } from "../../application/domain-event-handlers/publication-form-status-changed-sync-procedure-publication";
import { PublicationFormSubmittedSubmitToTed } from "../../application/domain-event-handlers/publication-form-submitted-submit-to-ted";
import { getProcedurePublicationView } from "../../application/get-procedure-publication";
import { saveProcedurePublicationDraftAction } from "../../application/save-procedure-publication-draft/save-procedure-publication-draft.action";
import { validateProcedurePublicationDraftAction } from "../../application/validate-procedure-publication-draft/validate-procedure-publication-draft.action";
import { procedurePublicationTestingRepository } from "./procedure-publication-testing-repository";

// Shared scaffolding for the below-threshold (bg:bgp001) integration specs: it
// drives a real procedure through create, complete, certify, publish and — where
// asked — all the way to open for submissions, through the same Server Actions
// and domain-event handlers production uses. Kept beside the specs that use it
// because completing a 157-field authored notice is too much machinery to state
// twice.

const seededSettlement = settlements.all[0];
const seededCpv = cpvCodes.all[0];
const seededNutsCode = nutsCodes.all[0];
const decisionNumber = "РД-11-2/2026";
const decisionDate = new Date("2026-01-15T00:00:00.000Z");
const daysToSubmissionDeadline = 120;
const submissionDeadline = new Date(
    Date.now() + daysToSubmissionDeadline * 24 * 60 * 60 * 1000,
);

// The shape of the identifier the registry mints for a Bulgarian notice it
// publishes itself, asserted by every spec that reaches a published notice.
export const uuidV4Pattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// The shape of the publication number the registry mints for a Bulgarian notice
// no provider numbers, drawn from the registry-wide counter shared with the
// concession module.
export const mintedPublicationNumberPattern = /^F-\d{6,}$/;

// The answers whose rules no single field owns, so no per-field issue points at
// them: one communication means, one documentation-access option and one place
// of receipt, plus the gazette date the 25-day rule compares the bound deadline
// against.
function answersForFormLevelRules(): Record<
    string,
    PublicationFormAnswerValue
> {
    return {
        [answerKey("communicationMeans.postal")]: "true",
        [answerKey("communicationMeans.postal.addressFromGrantor")]: "true",
        [answerKey("concessionDocumentationAccess.nkrFullAccess")]: "true",
        [answerKey("submissionDeadline.places.grantorAddress")]: "true",
        [answerKey("stateGazetteSubmissionDate")]: isoDate(new Date()),
    };
}

export interface BelowThresholdPublication {
    readonly procedureId: string;
    readonly procedurePublicationId: string;
    readonly publicationFormId: string;
    readonly publisherEmail: string;
    readonly concedentId: string;
    readonly organizationId: string;
}

export async function createBelowThresholdPublication({
    jointConcedentOrganizationIds = [],
}: {
    readonly jointConcedentOrganizationIds?: readonly string[];
} = {}): Promise<BelowThresholdPublication> {
    const concedent = await createConcedent({
        organizationName: uniqueName("BGP001 Publish Municipality"),
        concedentName: uniqueName("BGP001 Publish Concedent"),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);

    const concessionName = uniqueName("BGP001 Publish Concession");
    const createResult = await createProcedureAction({
        concessionName,
        isAboveEuropeanThreshold: false,
        jointConcedentOrganizationIds: [...jointConcedentOrganizationIds],
    });
    expectSuccessResult(createResult);
    const { procedureId } = createResult.value;

    const basicDataResult = await updateDraftBasicDataAction({
        procedureId,
        concessionName,
        concessionSubjectType: ConcessionSubjectType.Services,
        servicesSubTypes: [ServicesSubType.Business],
        isSectorActivity: false,
        isReservedConcession: false,
        subjectShortDescription: "x".repeat(60),
        cpvMain: seededCpv.id,
        objectSettlement: seededSettlement.id,
        objectMunicipality: seededSettlement.municipalityId,
        objectNutsCode: seededNutsCode.id,
        objectShortDescription: "y".repeat(40),
        geoLat: 42,
        geoLng: 23,
        estimatedValueEur: 900_000,
        maxDurationMonths: 120,
        durationCanChangeByOffer: false,
        procedureType: ProcedureType.Open,
        submissionDeadline,
        awardCriteria: [
            { criterionName: "Годишно възнаграждение", relativeWeight: 100 },
        ],
        euFunded: false,
    });
    expectSuccessResult(basicDataResult);

    await attachRequiredProcedureDocuments(procedureId);

    await openingDecisionTestingRepository.markSigned(procedureId, {
        decisionNumber,
        decisionDate,
    });

    const publicationResult = await createProcedurePublicationAction({
        procedureId,
    });
    expectSuccessResult(publicationResult);
    const { procedurePublicationId } = publicationResult.value;
    const link = await procedurePublicationTestingRepository.findLinkById(
        procedurePublicationId,
    );

    if (!link) {
        throw new Error("Expected the publication link to exist.");
    }

    return {
        procedureId,
        procedurePublicationId,
        publicationFormId: link.publicationFormId,
        publisherEmail: concedent.invitationEmail,
        concedentId: concedent.concedentId,
        organizationId: concedent.organizationId,
    };
}

// Fills the notice completely and saves it, so validation has nothing left to
// report.
export async function fillPublicationForm(
    procedureId: string,
    procedurePublicationId: string,
): Promise<void> {
    const view = await getProcedurePublicationView(
        procedureId,
        procedurePublicationId,
    );
    expectSuccessResult(view);
    const model = view.value.publication?.model;

    if (!model) {
        throw new Error("Expected the publication form to be rendered.");
    }

    const saveResult = await saveProcedurePublicationDraftAction({
        procedurePublicationId,
        answers: completeAnswers(
            model.schema,
            model.answers,
            answersForFormLevelRules(),
        ),
    });
    expectSuccessResult(saveResult);
}

export async function createValidatedPublication({
    jointConcedentOrganizationIds = [],
}: {
    readonly jointConcedentOrganizationIds?: readonly string[];
} = {}): Promise<BelowThresholdPublication> {
    const publication = await createBelowThresholdPublication({
        jointConcedentOrganizationIds,
    });
    await fillPublicationForm(
        publication.procedureId,
        publication.procedurePublicationId,
    );

    const validationResult = await validateProcedurePublicationDraftAction({
        procedurePublicationId: publication.procedurePublicationId,
    });
    expectSuccessResult(validationResult);
    expect(validationResult.value.passed).toBe(true);

    return publication;
}

// Hands the scheduled attempt to the provider exactly as the domain-event
// worker does.
export async function processScheduledSubmission(
    publicationFormId: string,
): Promise<void> {
    const submittedEvent = capturedDomainEvents.find(
        (event) =>
            event.type === PublicationFormSubmittedEvent.type &&
            event.payload.publicationFormId === publicationFormId,
    );

    if (!submittedEvent) {
        throw new Error("Expected a publication-form-submitted event.");
    }

    await PublicationFormSubmittedSubmitToTed.handle(
        PublicationFormSubmittedEvent.create({
            publicationFormId,
            submissionId: String(submittedEvent.payload.submissionId),
        }),
    );
}

// The Държавен вестник issue an officer reports for a parked notice. Its date is
// in the past, since the notice has already appeared by the time anyone can
// report the issue that carried it.
export const stateGazetteIssue = {
    number: "бр. 62 от 2026 г.",
    date: new Date("2026-07-28T00:00:00.000Z"),
} as const;

// Step one of publishing a below-threshold procedure: the publish submits the
// notice and the worker hands the attempt to the provider, which parks it at
// Submitted rather than publishing it. This is the state — procedure awaiting a
// publisher, notice submitted — that an officer's confirmation or withdrawal is
// the only way out of.
export async function createPublicationAwaitingConfirmation({
    jointConcedentOrganizationIds = [],
}: {
    readonly jointConcedentOrganizationIds?: readonly string[];
} = {}): Promise<BelowThresholdPublication> {
    const publication = await createValidatedPublication({
        jointConcedentOrganizationIds,
    });
    const publishResult = await publishProcedureAction({
        procedureId: publication.procedureId,
    });
    expectSuccessResult(publishResult);
    await processScheduledSubmission(publication.publicationFormId);

    return publication;
}

// Step two: the officer reports the issue that carried the notice, which is what
// publishes it. The link's mirrored status is written by a queued handler, so the
// one the worker would run is run here too.
export async function confirmStateGazettePublication({
    procedurePublicationId,
    publicationFormId,
}: Pick<
    BelowThresholdPublication,
    "procedurePublicationId" | "publicationFormId"
>): Promise<void> {
    const confirmResult = await confirmProcedureGazettePublicationAction({
        procedurePublicationId,
        stateGazetteIssueNumber: stateGazetteIssue.number,
        stateGazetteIssueDate: stateGazetteIssue.date,
    });
    expectSuccessResult(confirmResult);

    await PublicationFormStatusChangedSyncProcedurePublication.handle(
        capturedStatusChangedEvent(
            publicationFormId,
            PublicationFormStatus.Published,
        ),
    );
}

// Drives a below-threshold notice all the way to published and its procedure to
// open for submissions, which is the state an amendment can be started from.
export async function openPublishedProcedure(): Promise<BelowThresholdPublication> {
    const publication = await createPublicationAwaitingConfirmation();
    await confirmStateGazettePublication(publication);
    await PublicationFormPublishedOpenProcedureSubmission.handle(
        capturedStatusChangedEvent(
            publication.publicationFormId,
            PublicationFormStatus.Published,
        ),
    );

    return publication;
}

export function capturedStatusChangedEvent(
    publicationFormId: string,
    status: PublicationFormStatus,
): PublicationFormStatusChangedEvent {
    const event = capturedDomainEvents.find(
        (candidate) =>
            candidate.type === PublicationFormStatusChangedEvent.type &&
            candidate.payload.publicationFormId === publicationFormId &&
            candidate.payload.status === status,
    );

    if (!event) {
        throw new Error(`Expected a ${status} status-changed event.`);
    }

    return event as unknown as PublicationFormStatusChangedEvent;
}
