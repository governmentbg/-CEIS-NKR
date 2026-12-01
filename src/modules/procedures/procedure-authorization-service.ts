import "server-only";

import { notFound } from "next/navigation";

import { type Result, success } from "@/building-blocks/domain/result";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import type { AmendmentDecision } from "./features/amendment-decision/domain/amendment-decision";
import type { ConcessionaireSelectionDecision } from "./features/concessionaire-selection-decision/domain/concessionaire-selection-decision";
import { concessionaireSelectionDecisionRepository } from "./features/concessionaire-selection-decision/infrastructure/concessionaire-selection-decision-repository";
import type { OpeningDecision } from "./features/opening-decision/domain/opening-decision";
import { getProcedure } from "./features/procedure/application/get-procedure/get-procedure";
import type { Procedure } from "./features/procedure/domain/procedure";
import type { ProcedureBatch } from "./features/procedure/domain/procedure-batch";
import { procedureBatchRepository } from "./features/procedure/infrastructure/procedure-batch-repository";
import type { ProcedureComplaint } from "./features/procedure-complaint/domain/procedure-complaint";
import { procedureComplaintRepository } from "./features/procedure-complaint/infrastructure/procedure-complaint-repository";
import type { ProcedureDocument } from "./features/procedure-documents/domain/procedure-document";
import { procedureDocumentRepository } from "./features/procedure-documents/infrastructure/procedure-document-repository";
import { getProcedurePublicationProcedureId } from "./features/procedure-publication/application/get-procedure-publication-procedure-id/get-procedure-publication-procedure-id";
import type { ProcedurePublication } from "./features/procedure-publication/domain/procedure-publication";
import type { TerminationDecision } from "./features/termination-decision/domain/termination-decision";

const manageProcedures = {
    procedures: [authorizationPermissions.procedures.manage],
} as const;

async function canManageProcedure(procedure: Procedure): Promise<void>;
async function canManageProcedure(procedureId: string): Promise<void>;
async function canManageProcedure(
    procedureOrId: Procedure | string,
): Promise<void> {
    const organizationId =
        typeof procedureOrId === "string"
            ? (await getProcedure(procedureOrId))?.concedentOrganizationId
            : procedureOrId.concedentOrganizationId;

    if (!organizationId) {
        notFound();
    }

    await authorizationService.requirePermissions({
        permissions: manageProcedures,
        organizationId,
    });
}

// Whoever manages the procedures of a concedent manages their registry files:
// no permission of its own, and the batch carries its concedent so this is a
// one-row lookup rather than "find some procedure of this batch". Returns the
// batch so the action can revalidate the workspaces under that concedent.
async function canManageProcedureBatch(
    batchId: string,
): Promise<ProcedureBatch> {
    const batch = await procedureBatchRepository.findById(batchId);

    if (!batch) {
        notFound();
    }

    await authorizationService.requirePermissions({
        permissions: manageProcedures,
        organizationId: batch.concedentOrganizationId,
    });

    return batch;
}

async function canManageProcedurePublication(
    procedurePublication: ProcedurePublication,
): Promise<void>;
async function canManageProcedurePublication(
    procedurePublicationId: string,
): Promise<void>;
async function canManageProcedurePublication(
    procedurePublicationOrId: ProcedurePublication | string,
): Promise<void> {
    const procedureId =
        typeof procedurePublicationOrId === "string"
            ? await getProcedurePublicationProcedureId(procedurePublicationOrId)
            : procedurePublicationOrId.procedureId;

    if (!procedureId) {
        notFound();
    }

    await canManageProcedure(procedureId);
}

type CanManageProcedureDocumentResult = {
    procedureDocument: ProcedureDocument;
    procedure: Procedure;
};

async function canManageProcedureDocument(
    procedureDocumentId: string,
): Promise<Result<CanManageProcedureDocumentResult>> {
    const procedureDocument =
        await procedureDocumentRepository.findById(procedureDocumentId);
    if (!procedureDocument) {
        notFound();
    }

    const procedure = await getProcedure(procedureDocument.procedureId);
    if (!procedure) {
        notFound();
    }

    await canManageProcedure(procedure);

    return success({ procedureDocument, procedure });
}

async function canManageOpeningDecision(
    openingDecision: OpeningDecision,
): Promise<void> {
    const procedure = await getProcedure(openingDecision.procedureId);

    if (!procedure) {
        notFound();
    }

    await authorizationService.requirePermissions({
        permissions: manageProcedures,
        organizationId: procedure.concedentOrganizationId,
    });
}

async function canManageAmendmentDecision(
    amendmentDecision: AmendmentDecision,
): Promise<void> {
    const procedure = await getProcedure(amendmentDecision.procedureId);

    if (!procedure) {
        notFound();
    }

    await authorizationService.requirePermissions({
        permissions: manageProcedures,
        organizationId: procedure.concedentOrganizationId,
    });
}

async function canManageConcessionaireSelectionDecision(
    concessionaireSelectionDecision: ConcessionaireSelectionDecision,
): Promise<void> {
    const procedure = await getProcedure(
        concessionaireSelectionDecision.procedureId,
    );

    if (!procedure) {
        notFound();
    }

    await authorizationService.requirePermissions({
        permissions: manageProcedures,
        organizationId: procedure.concedentOrganizationId,
    });
}

// The decision id addresses the row; the procedure id in the route only says
// where the caller believes they are. Authorizing against the route's procedure
// would let whoever manages it have a decision of a procedure they cannot manage
// read on their behalf, so the decision is resolved first and the permission is
// checked on the organization that owns it.
async function canManageProcedureConcessionaireSelectionDecision({
    concessionaireSelectionDecisionId,
    procedureId,
}: {
    readonly concessionaireSelectionDecisionId: string;
    readonly procedureId: string;
}): Promise<void> {
    const concessionaireSelectionDecision =
        await concessionaireSelectionDecisionRepository.findById(
            concessionaireSelectionDecisionId,
        );

    if (concessionaireSelectionDecision?.procedureId !== procedureId) {
        notFound();
    }

    await canManageConcessionaireSelectionDecision(
        concessionaireSelectionDecision,
    );
}

async function canManageTerminationDecision(
    terminationDecision: TerminationDecision,
): Promise<void> {
    const procedure = await getProcedure(terminationDecision.procedureId);

    if (!procedure) {
        notFound();
    }

    await authorizationService.requirePermissions({
        permissions: manageProcedures,
        organizationId: procedure.concedentOrganizationId,
    });
}

type CanManageComplaintResult = {
    procedureComplaint: ProcedureComplaint;
    procedure: Procedure;
};

// Returns both entities so a complaint action authorizes and loads in one step
// and cannot check permissions on one complaint while mutating another.
async function canManageComplaint(
    procedureComplaintId: string,
): Promise<Result<CanManageComplaintResult>> {
    const procedureComplaint =
        await procedureComplaintRepository.findById(procedureComplaintId);
    if (!procedureComplaint) {
        notFound();
    }

    const procedure = await getProcedure(procedureComplaint.procedureId);
    if (!procedure) {
        notFound();
    }

    await canManageProcedure(procedure);

    return success({ procedureComplaint, procedure });
}

export const procedureAuthorizationService = {
    canManageProcedure,
    canManageProcedureBatch,
    canManageProcedurePublication,
    canManageProcedureDocument,
    canManageOpeningDecision,
    canManageAmendmentDecision,
    canManageConcessionaireSelectionDecision,
    canManageProcedureConcessionaireSelectionDecision,
    canManageTerminationDecision,
    canManageComplaint,
};
