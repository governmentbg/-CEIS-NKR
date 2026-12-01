import "server-only";

import { str } from "@/building-blocks/application/localization";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import {
    executeInTransaction,
    isUniqueConstraintViolation,
} from "@/building-blocks/infrastructure/database";
import { getEmailService } from "@/building-blocks/infrastructure/emails";
import {
    generateSubscriptionConfirmationCode,
    SubscriptionConfirmation,
} from "../../domain/subscription-confirmation";
import type { SubscriptionFilterType } from "../../domain/subscription-filter-type";
import { emailSubscriptionRepository } from "../../infrastructure/email-subscription-repository";
import { hashSubscriptionConfirmationCode } from "../../infrastructure/subscription-confirmation-code-hash";
import { subscriptionConfirmationReadOnlyRepository } from "../../infrastructure/subscription-confirmation-read-only-repository";
import { subscriptionConfirmationRepository } from "../../infrastructure/subscription-confirmation-repository";
import { createSubscriptionConfirmationEmail } from "../emails/subscription-confirmation-email";

const ipRateLimitWindowMilliseconds = 60 * 60 * 1000;
const maxConfirmationCodeSendsPerIp = 20;

export interface RequestSubscriptionConfirmationInput {
    readonly email: string;
    readonly locale: CultureType;
    readonly type: SubscriptionFilterType;
    readonly filter: unknown;
    readonly canonicalFilterKey: string;
    readonly ipAddress: string | null;
}

export interface RequestSubscriptionConfirmationResult {
    readonly alreadyConfirmed: boolean;
}

export async function requestSubscriptionConfirmation(
    input: RequestSubscriptionConfirmationInput,
): Promise<Result<RequestSubscriptionConfirmationResult>> {
    if (input.ipAddress) {
        const since = new Date(Date.now() - ipRateLimitWindowMilliseconds);
        const recentSends =
            await subscriptionConfirmationReadOnlyRepository.countRecentByIpAddress(
                input.ipAddress,
                since,
            );

        if (recentSends >= maxConfirmationCodeSendsPerIp) {
            return failure({
                kind: failureKind.state,
                messageKeyword: str.subscriptions.errors.rateLimited,
            });
        }
    }

    const existingSubscription = await emailSubscriptionRepository.findByEmail(
        input.email,
    );
    const alreadyConfirmed =
        existingSubscription?.filters.some(
            (filter) =>
                filter.type === input.type &&
                filter.canonicalFilterKey === input.canonicalFilterKey,
        ) ?? false;

    if (alreadyConfirmed) {
        return success({ alreadyConfirmed: true });
    }

    const code = generateSubscriptionConfirmationCode();
    const codeHash = hashSubscriptionConfirmationCode(input.email, code);

    let shouldSendEmail: boolean;
    try {
        shouldSendEmail = await attemptStageConfirmation(input, codeHash);
    } catch (error) {
        // Two concurrent first-time requests for the same address can both
        // read no confirmation before either transaction commits; a retry
        // finds the row the other request just created and continues as a
        // regenerate instead of erroring.
        if (!isUniqueConstraintViolation(error)) {
            throw error;
        }

        shouldSendEmail = await attemptStageConfirmation(input, codeHash);
    }

    if (shouldSendEmail) {
        const email = await createSubscriptionConfirmationEmail({
            to: input.email,
            locale: input.locale,
            code,
        });

        try {
            await getEmailService().sendEmail(email);
        } catch (error) {
            await markSendFailed(input.email, codeHash);
            throw error;
        }
    }

    return success({ alreadyConfirmed: false });
}

async function attemptStageConfirmation(
    input: RequestSubscriptionConfirmationInput,
    codeHash: string,
): Promise<boolean> {
    const existingConfirmation =
        await subscriptionConfirmationRepository.findByEmail(input.email);

    // A resend of the exact same staged filter reuses the outstanding code
    // (suppressing the email, to avoid spamming a repeat click) — but only
    // when that code is known to have actually reached the mailbox. Every
    // other case — no confirmation yet, the cooldown lapsed, the filter
    // changed, or the last delivery attempt failed — issues a fresh code, so
    // no previously-sent code stays valid for a filter it was never issued
    // for, and a transient send failure isn't mistaken for a delivered one.
    const isIdenticalResendWithinCooldown =
        existingConfirmation !== null &&
        !existingConfirmation.lastSendFailed &&
        existingConfirmation.isWithinResendCooldown() &&
        existingConfirmation.type === input.type &&
        existingConfirmation.canonicalFilterKey === input.canonicalFilterKey;

    let shouldSendEmail = true;

    await executeInTransaction(async () => {
        if (!existingConfirmation) {
            const confirmation = SubscriptionConfirmation.issue({
                email: input.email,
                locale: input.locale,
                type: input.type,
                filter: input.filter,
                canonicalFilterKey: input.canonicalFilterKey,
                codeHash,
                ipAddress: input.ipAddress,
            });
            await subscriptionConfirmationRepository.save(confirmation);
        } else if (isIdenticalResendWithinCooldown) {
            existingConfirmation.refreshStagedFilter({
                locale: input.locale,
                type: input.type,
                filter: input.filter,
                canonicalFilterKey: input.canonicalFilterKey,
            });
            await subscriptionConfirmationRepository.save(existingConfirmation);
            shouldSendEmail = false;
        } else {
            existingConfirmation.regenerate({
                locale: input.locale,
                type: input.type,
                filter: input.filter,
                canonicalFilterKey: input.canonicalFilterKey,
                codeHash,
                ipAddress: input.ipAddress,
            });
            await subscriptionConfirmationRepository.save(existingConfirmation);
        }
    });

    return shouldSendEmail;
}

// Bound to the specific code that failed to send, not just "whatever is
// currently staged for this email": a concurrent request may have already
// regenerated and successfully delivered a newer code by the time this runs,
// and that one must not be flagged as failed.
async function markSendFailed(email: string, codeHash: string): Promise<void> {
    const confirmation =
        await subscriptionConfirmationRepository.findByEmail(email);
    if (confirmation?.codeHash !== codeHash) {
        return;
    }

    await executeInTransaction(async () => {
        confirmation.markSendFailed();
        await subscriptionConfirmationRepository.save(confirmation);
    });
}
