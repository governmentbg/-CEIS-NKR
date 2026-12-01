import {
    createDocumentAction,
    createPresignedUploadUrlAction,
} from "@/building-blocks/document";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createProcedureAction } from "../../../procedure/application/create-procedure/create-procedure.action";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import { addProcedureComplaintDecisionAction } from "../../application/add-procedure-complaint-decision/add-procedure-complaint-decision.action";
import type { AddProcedureComplaintDecisionFormInput } from "../../application/add-procedure-complaint-decision/add-procedure-complaint-decision.validation";
import { createProcedureComplaintAction } from "../../application/create-procedure-complaint/create-procedure-complaint.action";
import { fillProcedureComplaintAction } from "../../application/fill-procedure-complaint/fill-procedure-complaint.action";
import type { FillProcedureComplaintFormInput } from "../../application/fill-procedure-complaint/fill-procedure-complaint.validation";
import { publishProcedureComplaintAction } from "../../application/publish-procedure-complaint/publish-procedure-complaint.action";
import { ComplainantType } from "../../domain/complainant-type";
import { ComplaintReviewBody } from "../../domain/complaint-review-body";
import { ComplaintSubject } from "../../domain/complaint-subject";
import { ProcedureComplaintDecisionType } from "../../domain/procedure-complaint-decision-type";

// Builds complaint test data the way production does: a concedent officer creates
// a procedure, the procedure reaches a published status (set directly - the real
// path is the full TED publication flow), and the complaint is registered through
// the real Server Action.

export type ProcedureComplaintFixture = {
    readonly organizationId: string;
    readonly employeeUserId: string;
    readonly procedureId: string;
    readonly procedureComplaintId: string;
    readonly concessionName: string;
};

export async function createDraftProcedureComplaint(options: {
    readonly namePrefix: string;
    readonly procedureStatus?: ProcedureStatus;
}): Promise<ProcedureComplaintFixture> {
    const { organizationId, employeeUserId, procedureId, concessionName } =
        await createPublishedProcedure(options);

    const createResult = await createProcedureComplaintAction({ procedureId });
    expectSuccessResult(createResult);

    return {
        organizationId,
        employeeUserId,
        procedureId,
        procedureComplaintId: createResult.value.procedureComplaintId,
        concessionName,
    };
}

export async function createPublishedProcedure(options: {
    readonly namePrefix: string;
    readonly procedureStatus?: ProcedureStatus;
}): Promise<{
    readonly organizationId: string;
    readonly employeeUserId: string;
    readonly procedureId: string;
    readonly concessionName: string;
}> {
    // Organization and concedent names are capped at ConcedentNameMaxLength, so
    // the prefix is abbreviated here rather than spelled out.
    const concedent = await createConcedent({
        organizationName: uniqueName(`${options.namePrefix} Org`),
        concedentName: uniqueName(`${options.namePrefix} Conc`),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);

    const concessionName = uniqueName(`${options.namePrefix} Concession`);
    const createResult = await createProcedureAction({
        concessionName,
        isAboveEuropeanThreshold: false,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(createResult);
    const procedureId = createResult.value.procedureId;

    const procedureStatus = options.procedureStatus ?? ProcedureStatus.Open;
    if (procedureStatus === ProcedureStatus.Open) {
        await procedureTestingRepository.markOpenForSubmission(
            procedureId,
            uniqueName("PROC").replace(" ", "-"),
        );
    } else {
        await procedureTestingRepository.setStatusAndSubmissionDeadline(
            procedureId,
            procedureStatus,
            null,
        );
    }

    return {
        organizationId: concedent.organizationId,
        employeeUserId: concedent.employeeUserId,
        procedureId,
        concessionName,
    };
}

// Signs the session in as an officer of an unrelated concedent, standing in for
// a caller who holds procedures.manage in their own organization but none over
// this procedure. The names carry no caller prefix: uniqueName() already makes
// them unique, and the concedent name cap leaves no room for one.
export async function signInAsOtherConcedentOfficer(): Promise<{
    readonly organizationId: string;
}> {
    const concedent = await createConcedent({
        organizationName: uniqueName("Other Org"),
        concedentName: uniqueName("Other Conc"),
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });

    return { organizationId: concedent.organizationId };
}

const validPdfSha256Hash = `${"B".repeat(43)}=`;

export async function createComplaintPdfDocument(
    scopeId: string,
): Promise<{ readonly documentId: string; readonly documentName: string }> {
    const documentName = `${uniqueName("complaint").replace(" ", "-")}.pdf`;
    const presigned = await createPresignedUploadUrlAction({
        name: documentName,
        contentType: "application/pdf",
        isPrivate: true,
        size: 2048,
        sha256Hash: validPdfSha256Hash,
        scopeId,
    });
    expectSuccessResult(presigned);

    const { document, uploadValidation } = presigned.value;
    const createResult = await createDocumentAction({
        bucket: document.bucket,
        cloudName: document.cloudName,
        contentType: document.contentType,
        id: document.id,
        name: document.name,
        scopeId: document.scopeId,
        sha256Hash: document.sha256Hash,
        size: document.size,
        uploadValidation,
    });
    expectSuccessResult(createResult);

    return { documentId: document.id, documentName };
}

export const validComplainantName = "Иван Петров Георгиев";

export function buildFillProcedureComplaintInput(
    procedureComplaintId: string,
    complaintDocumentId: string,
    overrides: Partial<FillProcedureComplaintFormInput> = {},
): FillProcedureComplaintFormInput {
    const today = new Date();
    const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);

    return {
        procedureComplaintId,
        complainantType: ComplainantType.NaturalPerson,
        complainantName: validComplainantName,
        complainantRepresentative: null,
        isParticipant: true,
        complaintRegNumber: uniqueName("ВХ"),
        complaintSubmitDate: yesterday,
        complaintReceiptDate: today,
        reviewBody: ComplaintReviewBody.Cpc,
        complaintSubject: [ComplaintSubject.OpeningDecision],
        complaintDocumentId,
        additionalDocumentIds: [],
        ...overrides,
    };
}

// A complaint filled through the real action, the state publishing requires.
export async function createFilledProcedureComplaint(options: {
    readonly namePrefix: string;
    readonly procedureStatus?: ProcedureStatus;
}): Promise<
    ProcedureComplaintFixture & { readonly complaintDocumentId: string }
> {
    const fixture = await createDraftProcedureComplaint(options);
    const { documentId } = await createComplaintPdfDocument(
        fixture.procedureComplaintId,
    );

    const fillResult = await fillProcedureComplaintAction(
        buildFillProcedureComplaintInput(
            fixture.procedureComplaintId,
            documentId,
        ),
    );
    expectSuccessResult(fillResult);

    return { ...fixture, complaintDocumentId: documentId };
}

// A complaint published through the real action, the state decisions require.
export async function createPublishedProcedureComplaint(options: {
    readonly namePrefix: string;
    readonly procedureStatus?: ProcedureStatus;
}): Promise<
    ProcedureComplaintFixture & { readonly complaintDocumentId: string }
> {
    const fixture = await createFilledProcedureComplaint(options);

    const publishResult = await publishProcedureComplaintAction(
        buildFillProcedureComplaintInput(
            fixture.procedureComplaintId,
            fixture.complaintDocumentId,
        ),
    );
    expectSuccessResult(publishResult);

    return fixture;
}

// A further complaint on a procedure the signed-in officer already manages,
// registered and filled through the real actions.
export async function fillAnotherComplaintOnProcedure(options: {
    readonly procedureId: string;
}): Promise<{
    readonly procedureComplaintId: string;
    readonly complaintDocumentId: string;
}> {
    const createResult = await createProcedureComplaintAction({
        procedureId: options.procedureId,
    });
    expectSuccessResult(createResult);
    const { procedureComplaintId } = createResult.value;
    const { documentId } =
        await createComplaintPdfDocument(procedureComplaintId);
    expectSuccessResult(
        await fillProcedureComplaintAction(
            buildFillProcedureComplaintInput(procedureComplaintId, documentId),
        ),
    );

    return { procedureComplaintId, complaintDocumentId: documentId };
}

// A further complaint on a procedure the signed-in officer already manages,
// registered, filled and published through the real actions.
export async function publishAnotherComplaintOnProcedure(options: {
    readonly procedureId: string;
}): Promise<{
    readonly procedureComplaintId: string;
    readonly complaintDocumentId: string;
}> {
    const filled = await fillAnotherComplaintOnProcedure(options);
    expectSuccessResult(
        await publishProcedureComplaintAction(
            buildFillProcedureComplaintInput(
                filled.procedureComplaintId,
                filled.complaintDocumentId,
            ),
        ),
    );

    return filled;
}

export const validComplaintDecisionNumber = "КЗК-77/2026";

export function buildAddProcedureComplaintDecisionInput(
    procedureComplaintId: string,
    documentId: string,
    overrides: Partial<AddProcedureComplaintDecisionFormInput> = {},
): AddProcedureComplaintDecisionFormInput {
    return {
        procedureComplaintId,
        type: ProcedureComplaintDecisionType.Decision,
        reviewBody: ComplaintReviewBody.Cpc,
        decisionNumber: validComplaintDecisionNumber,
        decisionDate: new Date(),
        documentId,
        ...overrides,
    };
}

// A published complaint carrying one decision (or ruling) added through the
// real action, with its PDF uploaded under the complaint's scope.
export async function createProcedureComplaintWithDecision(options: {
    readonly namePrefix: string;
    readonly procedureStatus?: ProcedureStatus;
    readonly type?: ProcedureComplaintDecisionType;
}): Promise<
    ProcedureComplaintFixture & {
        readonly complaintDocumentId: string;
        readonly decisionId: string;
        readonly decisionDocumentId: string;
    }
> {
    const fixture = await createPublishedProcedureComplaint(options);
    const decisionDocument = await createComplaintPdfDocument(
        fixture.procedureComplaintId,
    );
    const addResult = await addProcedureComplaintDecisionAction(
        buildAddProcedureComplaintDecisionInput(
            fixture.procedureComplaintId,
            decisionDocument.documentId,
            { type: options.type ?? ProcedureComplaintDecisionType.Decision },
        ),
    );
    expectSuccessResult(addResult);

    return {
        ...fixture,
        decisionId: addResult.value.decisionId,
        decisionDocumentId: decisionDocument.documentId,
    };
}
