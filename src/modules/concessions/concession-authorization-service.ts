import "server-only";

import { notFound } from "next/navigation";

import { type Result, success } from "@/building-blocks/domain/result";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { getConcession } from "./features/concession/application/get-concession/get-concession";
import type { Concession } from "./features/concession/domain/concession";
import type { ConcessionDocument } from "./features/concession-documents/domain/concession-document";
import { concessionDocumentRepository } from "./features/concession-documents/infrastructure/concession-document-repository";
import type { ConcessionExecutionInfo } from "./features/concession-execution-info/domain/concession-execution-info";
import { concessionExecutionInfoRepository } from "./features/concession-execution-info/infrastructure/concession-execution-info-repository";
import type { ConcessionPublication } from "./features/concession-publication/domain/concession-publication";
import { concessionPublicationRepository } from "./features/concession-publication/infrastructure/concession-publication-repository";
import type { ConcessionTerminationInfo } from "./features/concession-termination-info/domain/concession-termination-info";
import { concessionTerminationInfoRepository } from "./features/concession-termination-info/infrastructure/concession-termination-info-repository";

const manageConcessions = {
    concessions: [authorizationPermissions.concessions.manage],
} as const;

async function canCreateConcession(
    concedentOrganizationId: string,
): Promise<void> {
    await authorizationService.requirePermissions({
        permissions: manageConcessions,
        organizationId: concedentOrganizationId,
    });
}

// A caller holding the entity spends no read; a caller holding only an id
// resolves it.
async function canManageConcession(concession: Concession): Promise<void>;
async function canManageConcession(concessionId: string): Promise<void>;
async function canManageConcession(
    concessionOrId: Concession | string,
): Promise<void> {
    const organizationId =
        typeof concessionOrId === "string"
            ? (await getConcession(concessionOrId))?.concedentOrganizationId
            : concessionOrId.concedentOrganizationId;

    if (!organizationId) {
        notFound();
    }

    await authorizationService.requirePermissions({
        permissions: manageConcessions,
        organizationId,
    });
}

type CanManageConcessionDocumentResult = {
    concessionDocument: ConcessionDocument;
    concession: Concession;
};

// A concession document carries no organization of its own, so the only correct
// answer is the one its concession gives. Both entities are returned so the
// caller reuses what deciding already read: that closes the window in which an
// action authorizes against one row and then re-reads and mutates another.
async function canManageConcessionDocument(
    concessionDocumentId: string,
): Promise<Result<CanManageConcessionDocumentResult>> {
    const concessionDocument =
        await concessionDocumentRepository.findById(concessionDocumentId);
    if (!concessionDocument) {
        notFound();
    }

    const concession = await getConcession(concessionDocument.concessionId);
    if (!concession) {
        notFound();
    }

    await canManageConcession(concession);

    return success({ concessionDocument, concession });
}

type CanManageConcessionPublicationResult = {
    concessionPublication: ConcessionPublication;
    concession: Concession;
};

// Returns both entities for the same reason as the document check: a
// publication action needs the link and its concession regardless, so handing
// them back removes a second read instead of adding a return value nobody wants.
async function canManageConcessionPublication(
    concessionPublicationId: string,
): Promise<Result<CanManageConcessionPublicationResult>> {
    const concessionPublication =
        await concessionPublicationRepository.findById(concessionPublicationId);
    if (!concessionPublication) {
        notFound();
    }

    const concession = await getConcession(concessionPublication.concessionId);
    if (!concession) {
        notFound();
    }

    await canManageConcession(concession);

    return success({ concessionPublication, concession });
}

type CanManageConcessionExecutionInfoResult = {
    executionInfo: ConcessionExecutionInfo;
    concession: Concession;
};

interface CanManageConcessionExecutionInfoOptions {
    readonly executionInfoId: string;
    // The concession the caller's URL nests the report under. A report of
    // another concession is then not found rather than authorized through the
    // concession it really belongs to: the URL addresses nothing, and the
    // answer must not reveal that the report exists elsewhere.
    readonly concessionId?: string;
}

// Mirrors the publication check: a report carries no organization of its own,
// so the answer is its concession's, and both rows are handed back so an
// action authorizes against the same rows it then mutates.
async function canManageConcessionExecutionInfo({
    executionInfoId,
    concessionId,
}: CanManageConcessionExecutionInfoOptions): Promise<
    Result<CanManageConcessionExecutionInfoResult>
> {
    const executionInfo =
        await concessionExecutionInfoRepository.findById(executionInfoId);
    if (
        !executionInfo ||
        (concessionId !== undefined &&
            executionInfo.concessionId !== concessionId)
    ) {
        notFound();
    }

    const concession = await getConcession(executionInfo.concessionId);
    if (!concession) {
        notFound();
    }

    await canManageConcession(concession);

    return success({ executionInfo, concession });
}

type CanManageConcessionTerminationInfoResult = {
    terminationInfo: ConcessionTerminationInfo;
    concession: Concession;
};

interface CanManageConcessionTerminationInfoOptions {
    readonly terminationInfoId: string;
    readonly concessionId?: string;
}

// Mirrors the execution information check: the record carries no organization
// of its own, so the answer is its concession's, and a record addressed under
// another concession's URL is not found rather than authorized.
async function canManageConcessionTerminationInfo({
    terminationInfoId,
    concessionId,
}: CanManageConcessionTerminationInfoOptions): Promise<
    Result<CanManageConcessionTerminationInfoResult>
> {
    const terminationInfo =
        await concessionTerminationInfoRepository.findById(terminationInfoId);
    if (
        !terminationInfo ||
        (concessionId !== undefined &&
            terminationInfo.concessionId !== concessionId)
    ) {
        notFound();
    }

    const concession = await getConcession(terminationInfo.concessionId);
    if (!concession) {
        notFound();
    }

    await canManageConcession(concession);

    return success({ terminationInfo, concession });
}

export const concessionAuthorizationService = {
    canCreateConcession,
    canManageConcession,
    canManageConcessionDocument,
    canManageConcessionPublication,
    canManageConcessionExecutionInfo,
    canManageConcessionTerminationInfo,
};
