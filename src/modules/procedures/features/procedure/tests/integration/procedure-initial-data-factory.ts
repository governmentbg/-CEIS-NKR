import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";

import { createProcedurePublicationAction } from "../../../procedure-publication";
import { createProcedureAction } from "../../application/create-procedure/create-procedure.action";
import { updateDraftBasicDataAction } from "../../application/update-draft-basic-data/update-draft-basic-data.action";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import type { ProcedureStatus } from "../../domain/procedure-status";
import { ServicesSubType } from "../../domain/services-sub-type";
import { procedureTestingRepository } from "./procedure-testing-repository";

// Builds procedure test data the same way production does: through the real
// create Server Action, signed in as a concedent employee who is both an
// administrator (to fill the contact details creating a procedure requires)
// and an officer. Direct database writes are intentionally avoided so tests
// exercise the same wiring as the app.

export type ConcedentOfficerContext = {
    readonly organizationId: string;
    readonly userId: string;
};

export async function createConcedentOfficer(options: {
    readonly organizationName: string;
    readonly concedentName: string;
    readonly concedentType?: ConcedentType;
}): Promise<ConcedentOfficerContext> {
    const concedent = await createConcedent({
        organizationName: options.organizationName,
        concedentName: options.concedentName,
        concedentType: options.concedentType,
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);

    return {
        organizationId: concedent.organizationId,
        userId: concedent.employeeUserId,
    };
}

export async function createProcedureForOfficer(options: {
    readonly concessionName: string;
    readonly isAboveEuropeanThreshold?: boolean;
    readonly jointConcedentOrganizationIds?: readonly string[];
}): Promise<{ readonly procedureId: string }> {
    const result = await createProcedureAction({
        concessionName: options.concessionName,
        isAboveEuropeanThreshold: options.isAboveEuropeanThreshold ?? false,
        jointConcedentOrganizationIds: [
            ...(options.jointConcedentOrganizationIds ?? []),
        ],
    });
    expectSuccessResult(result);

    return { procedureId: result.value.procedureId };
}

/**
 * Answers a services subject with no Приложение № 3 services, which routes an
 * above-threshold procedure to the standard-regime concession notice. Above the
 * threshold the subject decides the notice's form, so creating the notice is
 * refused until it is answered (docs/adr/0032-zk-light-regime-social-services-notices.md).
 * Run while the procedure is still a draft.
 */
export async function answerStandardRegimeSubject(
    procedureId: string,
): Promise<void> {
    const procedure = await procedureTestingRepository.findById(procedureId);
    if (!procedure) {
        throw new Error(`Expected procedure ${procedureId} to exist.`);
    }

    expectSuccessResult(
        await updateDraftBasicDataAction({
            procedureId,
            concessionName: procedure.concessionName,
            concessionSubjectType: ConcessionSubjectType.Services,
            servicesSubTypes: [ServicesSubType.Business],
        }),
    );
}

/**
 * A registry file whose only procedure has ended. Ending a procedure through the
 * Server Actions needs a whole decision flow (covered by the terminate and
 * complete specs), so the published and ended states are stamped directly.
 */
export async function createEndedProcedureInBatchForOfficer(options: {
    readonly concessionName: string;
    readonly endedStatus:
        | typeof ProcedureStatus.Completed
        | typeof ProcedureStatus.Terminated;
}): Promise<{ readonly procedureId: string; readonly batchId: string }> {
    const { procedureId } = await createProcedureForOfficer(options);
    const { batchId } =
        await procedureTestingRepository.markOpenForSubmission(procedureId);
    await procedureTestingRepository.setStatusAndSubmissionDeadline(
        procedureId,
        options.endedStatus,
        null,
    );

    return { procedureId, batchId };
}

/**
 * A procedure as the public register sees one: open for submission, carrying a
 * registry number, with a published concession notice. Reaching this state
 * through the Server Actions needs the whole TED hand-over (covered by the
 * publish specs), so the published outcome is stamped directly — that lets a
 * spec choose the publication dates it asserts on.
 */
export async function createPublishedProcedureForOfficer(options: {
    readonly concessionName: string;
    readonly publicationNumber: string;
    readonly publishedAt: Date;
    readonly isAboveEuropeanThreshold?: boolean;
    readonly jointConcedentOrganizationIds?: readonly string[];
}): Promise<{ readonly procedureId: string }> {
    const { procedureId } = await createProcedureForOfficer(options);
    if (options.isAboveEuropeanThreshold) {
        await answerStandardRegimeSubject(procedureId);
    }

    const publicationResult = await createProcedurePublicationAction({
        procedureId,
    });
    expectSuccessResult(publicationResult);

    await procedureTestingRepository.markPublicationPublished(
        publicationResult.value.procedurePublicationId,
        options.publishedAt,
    );
    await procedureTestingRepository.markOpenForSubmission(
        procedureId,
        options.publicationNumber,
    );

    return { procedureId };
}

/**
 * An open procedure the legacy data migration loaded and the concedent has not
 * enriched yet. Only the migration writes such a row, so the open and migrated
 * state is stamped directly.
 */
export async function createMigratedOpenProcedureForOfficer(options: {
    readonly concessionName: string;
    readonly status:
        | typeof ProcedureStatus.Open
        | typeof ProcedureStatus.Suspended;
    readonly submissionDeadline: Date | null;
}): Promise<{ readonly procedureId: string }> {
    const { procedureId } = await createProcedureForOfficer(options);
    await procedureTestingRepository.markOpenForSubmission(procedureId);
    await procedureTestingRepository.setStatusAndSubmissionDeadline(
        procedureId,
        options.status,
        options.submissionDeadline,
    );
    await procedureTestingRepository.stampMigrated(procedureId);

    return { procedureId };
}
