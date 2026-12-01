import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import { publicationNumberSequenceRepository } from "@/building-blocks/infrastructure/publication-numbering";
import { getConcedentOrganizationNameAndType } from "@/modules/core/contract";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";

// The single, registry-wide counter every concession Lot ID draws its sequence
// number from. Persisted as the counter row key, so it must stay stable.
const concessionLotSequenceName = "concession";

// The concession comes into force once its award notice is published. Called
// from the publication event handler, so it must tolerate redelivery twice
// over: an already-open concession returns without touching anything, and a
// concession that somehow re-enters here with its Lot ID already minted
// allocates no second sequence value. A burnt sequence value is a permanent gap
// in a nationally numbered register, so the allocation is guarded rather than
// left to Concession.open()'s own first-stamp-wins rule.
//
// Both guards read the concession under its row lock inside the transaction
// that allocates and stamps, so two simultaneous deliveries cannot both find it
// unopened and unnumbered: the second waits for the first to commit and then
// sees the Lot ID it minted.
//
// For result, not the plain transaction variant: a failure Result is an
// ordinary return value that would commit the allocation the failing call
// already made. The rollback is what keeps a refused open — a stale event
// finding the concession back in Draft, an unmapped grantor type — from
// spending a sequence value no concession ever carries.
export async function openConcession(
    concessionId: string,
    publishedAt: Date,
): Promise<Result> {
    return executeInTransactionForResult(async () => {
        const concession =
            await concessionRepository.findByIdForUpdate(concessionId);

        if (!concession) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.concessions.errors.notFound,
            });
        }

        if (concession.status === ConcessionStatus.Open) {
            return success();
        }

        const concedent = await getConcedentOrganizationNameAndType(
            concession.concedentOrganizationId,
        );

        if (!concedent) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.concessions.errors.notFound,
            });
        }

        const sequence =
            concession.publicationNumber === null
                ? await publicationNumberSequenceRepository.nextValue(
                      concessionLotSequenceName,
                  )
                : null;

        const openResult = concession.open({
            concedentType: concedent.concedentType,
            sequence,
            publishedAt,
        });

        if (!openResult.isSuccess) {
            return openResult;
        }

        await concessionRepository.update(concession);

        return success();
    });
}
