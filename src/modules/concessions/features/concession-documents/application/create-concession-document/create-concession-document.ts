import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import type { Concession } from "../../../concession";
import { ConcessionDocument } from "../../domain/concession-document";
import {
    type ConcessionDocumentType,
    getConcessionDocumentTypeConfig,
    isAmendmentConcessionDocumentType,
} from "../../domain/concession-document-type";
import { concessionDocumentRepository } from "../../infrastructure/concession-document-repository";
import {
    ensureConcessionDocumentsEditable,
    ensureConcessionDocumentsEditableUnderLock,
} from "../ensure-concession-documents-editable/ensure-concession-documents-editable";

export interface CreateConcessionDocumentUseCaseInput {
    readonly concession: Concession;
    readonly documentId: string;
    readonly type: ConcessionDocumentType;
    readonly description: string;
}

export interface CreateConcessionDocumentResult {
    readonly concessionDocumentId: string;
}

export async function createConcessionDocument(
    input: CreateConcessionDocumentUseCaseInput,
): Promise<Result<CreateConcessionDocumentResult>> {
    const editableResult = await ensureConcessionDocumentsEditable(
        input.concession,
        input.type,
    );
    if (!editableResult.isSuccess) {
        return editableResult;
    }

    const config = getConcessionDocumentTypeConfig(
        input.concession.law,
        input.type,
    );

    // Checked here rather than only in the entity factory so the rule also
    // covers the replace path below: an inapplicable (law, type) pair must be
    // impossible to persist, not merely absent from the upload dialog.
    if (!config.isApplicable) {
        return failure({
            kind: failureKind.validation,
            messageKeyword:
                str.concessions.errors.documentTypeNotApplicableForLaw,
            issues: [
                {
                    path: ["type"],
                    messageKeyword:
                        str.concessions.errors.documentTypeNotApplicableForLaw,
                },
            ],
        });
    }

    if (!config.isMultiple) {
        // A single-instance amendment act is single per amendment, not per
        // concession: the copy a repeat amendment inherits is a previous
        // amendment's act, so the current amendment's upload must become a
        // sibling rather than revise the copy — which apply-back would sync
        // over the previous amendment's record on the original.
        const existing =
            await concessionDocumentRepository.findActiveByConcessionAndType(
                input.concession.id,
                input.type,
                {
                    excludeCopiedFromOriginal:
                        input.concession.isAmendment &&
                        isAmendmentConcessionDocumentType(input.type),
                },
            );

        if (existing) {
            return replaceSingleTypeDocument(existing, input);
        }
    }

    const documentResult = ConcessionDocument.create({
        concessionId: input.concession.id,
        law: input.concession.law,
        type: input.type,
        description: input.description,
        documentId: input.documentId,
    });
    if (!documentResult.isSuccess) {
        return documentResult;
    }

    return saveUnderLock(documentResult.value, input);
}

// A single-instance type — the contract above all — keeps one document row per
// concession and is revised through entries, so a second upload supersedes the
// current version instead of creating a sibling.
async function replaceSingleTypeDocument(
    concessionDocument: ConcessionDocument,
    input: CreateConcessionDocumentUseCaseInput,
): Promise<Result<CreateConcessionDocumentResult>> {
    const descriptionResult = concessionDocument.updateDescription(
        input.description,
    );
    if (!descriptionResult.isSuccess) {
        return descriptionResult;
    }

    const versionResult = concessionDocument.addVersion(input.documentId);
    if (!versionResult.isSuccess) {
        return versionResult;
    }

    return saveUnderLock(concessionDocument, input);
}

function saveUnderLock(
    concessionDocument: ConcessionDocument,
    input: CreateConcessionDocumentUseCaseInput,
): Promise<Result<CreateConcessionDocumentResult>> {
    return executeInTransactionForResult(async () => {
        const editableResult = await ensureConcessionDocumentsEditableUnderLock(
            input.concession.id,
            input.type,
        );
        if (!editableResult.isSuccess) {
            return editableResult;
        }

        await concessionDocumentRepository.save(concessionDocument);

        return success({ concessionDocumentId: concessionDocument.id });
    });
}
