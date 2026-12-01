import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import type { ProcedureBatchPreliminaryControl } from "../domain/procedure-batch-preliminary-control";
import type { ProcedureBatchPreliminaryControlDocument } from "../domain/procedure-batch-preliminary-control-document";
import type { ProcedureBatchPreliminaryControlDocumentType } from "../domain/procedure-batch-preliminary-control-document-type";
import { procedureBatchPreliminaryControlDocumentRepository } from "../infrastructure/procedure-batch-preliminary-control-document-repository";
import { procedureBatchPreliminaryControlRepository } from "../infrastructure/procedure-batch-preliminary-control-repository";

type LoadActiveVersionInput = {
    readonly controlId: string;
    readonly type: ProcedureBatchPreliminaryControlDocumentType;
    readonly versionId: string;
    readonly versionUpdatedAt: Date;
};

type LoadedActiveVersion = {
    readonly control: ProcedureBatchPreliminaryControl;
    readonly active: ProcedureBatchPreliminaryControlDocument;
};

// Resolves the active version the editor was loaded with. When the token no
// longer matches, another administrator saved or generated in between, and
// overwriting their text in a versioned legal document is the worse failure,
// so the caller is refused instead of last-write-wins.
export async function loadActiveVersion(
    input: LoadActiveVersionInput,
    { lockControl }: { readonly lockControl: boolean },
): Promise<Result<LoadedActiveVersion>> {
    const control = lockControl
        ? await procedureBatchPreliminaryControlRepository.findByIdForUpdate(
              input.controlId,
          )
        : await procedureBatchPreliminaryControlRepository.findById(
              input.controlId,
          );
    const active = control
        ? await procedureBatchPreliminaryControlDocumentRepository.findActive(
              control.id,
              input.type,
          )
        : null;
    if (!control || !active) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.preliminaryControl.errors.notFound,
        });
    }

    if (
        !active.isSameVersionAs({
            versionId: input.versionId,
            updatedAt: input.versionUpdatedAt,
        })
    ) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.preliminaryControl.errors.documentChanged,
        });
    }

    return success({ control, active });
}
