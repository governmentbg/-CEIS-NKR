import "server-only";

import { type Result, success } from "../../../domain/result";
import { executeInTransaction } from "../../../infrastructure/database";
import { queuedDomainEventDispatcher } from "../../../infrastructure/domain-events";
import type {
    ConcedentOrganizationSeedData,
    PublicationFormAnswerKey,
    PublicationFormAnswerValue,
} from "../../domain";
import { PublicationFormStatus } from "../../domain/publication-form-status";
import { publicationFormRepository } from "../../infrastructure/publication-form-repository";
import { getProviderForFormKey } from "../providers/provider-registry";

// Only drafts follow later concedent-profile edits; a form that reached
// ready-to-submit keeps the answers it was validated with.
export async function syncConcedentOrganization(
    publicationFormId: string,
    organization: ConcedentOrganizationSeedData,
): Promise<Result> {
    const form = await publicationFormRepository.findById(publicationFormId);

    if (form?.status !== PublicationFormStatus.Draft) {
        return success();
    }

    const provider = getProviderForFormKey(form.formKey);
    const managedValues = provider?.buildConcedentOrganizationValues?.(
        form.formKey,
        organization,
    );

    if (!managedValues || Object.keys(managedValues).length === 0) {
        return success();
    }

    const values: Record<PublicationFormAnswerKey, PublicationFormAnswerValue> =
        { ...form.answers.values };
    for (const [nodeKey, value] of Object.entries(managedValues) as [
        PublicationFormAnswerKey,
        string,
    ][]) {
        if (value === "") {
            delete values[nodeKey];
        } else {
            values[nodeKey] = value;
        }
    }

    const updateResult = form.updateAnswers({ ...form.answers, values });

    if (!updateResult.isSuccess) {
        return updateResult;
    }

    // The form may have advanced past Draft between the read and this write;
    // a stale write must not overwrite the newer answers or status, so it is
    // dropped — the next concedent-profile sync re-runs from fresh state.
    await executeInTransaction(async () => {
        const persisted =
            await publicationFormRepository.updateIfUnchanged(form);

        if (!persisted) {
            return;
        }

        await queuedDomainEventDispatcher.dispatchMany(
            updateResult.value.domainEvents,
        );
    });

    return success();
}
