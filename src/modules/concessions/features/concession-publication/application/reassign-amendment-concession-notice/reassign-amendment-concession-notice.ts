import "server-only";

import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { concessionPublicationRepository } from "../../infrastructure/concession-publication-repository";

// Re-points every amendment notice an amendment owns onto its original as part
// of apply-back: a move, not a copy, so the published notices (with their form
// data and stamped identity) join the original's permanent history. An
// amendment of a concession under Приложение № 4 above the threshold may own
// two — its Формуляр corrigendum and a TED notice — and leaving one behind
// would trip the amendment row's FK when it is deleted
// (docs/adr/0023-zk-annex4-exception-concessions.md). Kind and
// correctsPublicationId are left intact — the notices they follow already
// belong to the original. Joins the caller's transaction when there is one and
// opens its own otherwise, so the lookup and the move are never split; it
// reports whether a notice was moved, so a redelivered apply-back is a no-op.
export async function reassignAmendmentConcessionNotice(input: {
    readonly amendmentId: string;
    readonly targetConcessionId: string;
}): Promise<{ moved: boolean }> {
    return executeInTransaction(async () => {
        const notices =
            await concessionPublicationRepository.findAmendmentNoticesByConcessionId(
                input.amendmentId,
            );

        for (const notice of notices) {
            await concessionPublicationRepository.reassign(
                notice.id,
                input.targetConcessionId,
            );
        }

        return { moved: notices.length > 0 };
    });
}
