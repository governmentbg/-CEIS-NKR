import { type Result, success } from "@/building-blocks/domain/result";
import type { ProcedureBatchPreliminaryControlDocument } from "../domain/procedure-batch-preliminary-control-document";
import { procedureBatchPreliminaryControlDocumentRepository } from "../infrastructure/procedure-batch-preliminary-control-document-repository";

export type AppliedDocumentContent = {
    readonly active: ProcedureBatchPreliminaryControlDocument;
    readonly archived: ProcedureBatchPreliminaryControlDocument | null;
    readonly changed: boolean;
};

// The Save rule, shared with Generate: unchanged content is a no-op, a draft is
// overwritten in place, and a version that already has its PDF is frozen, so it
// is archived and the content becomes the next version.
export function applyDocumentContent(
    active: ProcedureBatchPreliminaryControlDocument,
    htmlContent: string,
): Result<AppliedDocumentContent> {
    if (active.hasHtmlContent(htmlContent)) {
        return success({ active, archived: null, changed: false });
    }

    if (!active.isFrozen) {
        const updateResult = active.updateHtmlContent(htmlContent);
        if (!updateResult.isSuccess) {
            return updateResult;
        }

        return success({ active, archived: null, changed: true });
    }

    const nextVersionResult = active.createNextVersion(htmlContent);
    if (!nextVersionResult.isSuccess) {
        return nextVersionResult;
    }

    const archiveResult = active.archive();
    if (!archiveResult.isSuccess) {
        return archiveResult;
    }

    return success({
        active: nextVersionResult.value,
        archived: active,
        changed: true,
    });
}

// The archived row is written before the next version is inserted, so the
// partial unique index never sees two ACTIVE rows of one type.
export async function persistAppliedDocumentContent(
    applied: AppliedDocumentContent,
): Promise<void> {
    if (applied.archived) {
        await procedureBatchPreliminaryControlDocumentRepository.update(
            applied.archived,
        );
        await procedureBatchPreliminaryControlDocumentRepository.create(
            applied.active,
        );
        return;
    }

    if (applied.changed) {
        await procedureBatchPreliminaryControlDocumentRepository.update(
            applied.active,
        );
    }
}
