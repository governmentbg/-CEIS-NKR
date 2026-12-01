import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { isConcessionPubliclyVisible } from "@/modules/concessions/contract";
import { isProcedurePubliclyVisible } from "@/modules/procedures/contract";
import type { ConcessionChangesFilter } from "../../domain/new-concessions-filter";
import type { ProcedureChangesFilter } from "../../domain/new-procedures-filter";
import { SubscriptionFilterType } from "../../domain/subscription-filter-type";
import {
    hashSubscriptionConfirmationCode,
    subscriptionConfirmationCodeMatches,
} from "../../infrastructure/subscription-confirmation-code-hash";
import { subscriptionConfirmationRepository } from "../../infrastructure/subscription-confirmation-repository";
import { subscribeEmailToFilter } from "../subscribe-email-to-filter/subscribe-email-to-filter";

export interface ConfirmSubscriptionInput {
    readonly email: string;
    readonly code: string;
}

export async function confirmSubscription(
    input: ConfirmSubscriptionInput,
): Promise<Result> {
    const email = input.email.trim().toLowerCase();

    const confirmation =
        await subscriptionConfirmationRepository.findByEmail(email);
    if (!confirmation || confirmation.isBlocked) {
        return invalidConfirmationCodeFailure();
    }

    if (confirmation.isExpired()) {
        await executeInTransaction(() =>
            subscriptionConfirmationRepository.deleteById(confirmation.id),
        );
        return invalidConfirmationCodeFailure();
    }

    const candidateHash = hashSubscriptionConfirmationCode(email, input.code);
    if (
        !subscriptionConfirmationCodeMatches(
            confirmation.codeHash,
            candidateHash,
        )
    ) {
        confirmation.recordFailedAttempt();
        await executeInTransaction(() =>
            subscriptionConfirmationRepository.save(confirmation),
        );
        return invalidConfirmationCodeFailure();
    }

    if (confirmation.type === SubscriptionFilterType.ProcedureChanges) {
        const { procedureId } = confirmation.filter as ProcedureChangesFilter;
        const isVisible = await isProcedurePubliclyVisible(procedureId);
        if (!isVisible) {
            await executeInTransaction(() =>
                subscriptionConfirmationRepository.deleteById(confirmation.id),
            );
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.procedures.errors.notFound,
            });
        }
    }

    if (confirmation.type === SubscriptionFilterType.ConcessionChanges) {
        const { concessionId } = confirmation.filter as ConcessionChangesFilter;
        const isVisible = await isConcessionPubliclyVisible(concessionId);
        if (!isVisible) {
            await executeInTransaction(() =>
                subscriptionConfirmationRepository.deleteById(confirmation.id),
            );
            return failure({
                kind: failureKind.notFound,
                messageKeyword: str.concessions.errors.notFound,
            });
        }
    }

    return subscribeEmailToFilter(
        {
            email: confirmation.email,
            locale: confirmation.locale,
            type: confirmation.type,
            filter: confirmation.filter,
            canonicalFilterKey: confirmation.canonicalFilterKey,
        },
        () => subscriptionConfirmationRepository.deleteById(confirmation.id),
    );
}

function invalidConfirmationCodeFailure(): Result {
    return failure({
        kind: failureKind.validation,
        messageKeyword: str.subscriptions.errors.invalidConfirmationCode,
        issues: [
            {
                path: ["code"],
                messageKeyword:
                    str.subscriptions.errors.invalidConfirmationCode,
            },
        ],
    });
}
