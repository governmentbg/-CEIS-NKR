import "server-only";

import { keywords } from "../../../domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "../../../domain/result";
import {
    type PublicationFormCorrigendumSeedData,
    type PublicationFormInitialAnswers,
    PublicationFormStatus,
} from "../../domain";
import { publicationFormReadOnlyRepository } from "../../infrastructure/publication-form-read-only-repository";
import { getProviderForFormKey } from "../providers/provider-registry";
import { createForm } from "./create-form";

export interface CreateCorrigendumFormInput {
    readonly previousPublicationFormId: string;
    readonly corrigendum: PublicationFormCorrigendumSeedData;
}

export interface PreparedCorrigendumForm {
    readonly formKey: string;
    readonly initialAnswers: PublicationFormInitialAnswers;
    readonly correctedNoticeVersionIdentifier: string;
}

// Reads the previous publication's answers so every field carries forward —
// author-entered values and any earlier corrigendum's changes included — then
// overlays the provider's Change section (which marks the form a corrigendum and
// references the notice being changed). Writes nothing: the caller runs this
// before it opens the transaction its writes belong in.
export async function prepareCorrigendumForm(
    input: CreateCorrigendumFormInput,
): Promise<Result<PreparedCorrigendumForm>> {
    const previous = await publicationFormReadOnlyRepository.findById(
        input.previousPublicationFormId,
    );

    if (!previous) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: keywords.publicationForms.errors.notFound,
            resource: "publicationForm",
        });
    }

    if (previous.status !== PublicationFormStatus.Published) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                keywords.publicationForms.errors.corrigendumSourceNotPublished,
        });
    }

    const provider = getProviderForFormKey(previous.formKey);
    const changeValues =
        provider?.buildCorrigendumChangeAnswers?.(
            previous.formKey,
            input.corrigendum,
        ) ?? {};

    return success({
        formKey: previous.formKey,
        initialAnswers: {
            values: { ...previous.answers.values, ...changeValues },
            repeatableInstances: previous.answers.repeatableInstances,
        },
        correctedNoticeVersionIdentifier:
            input.corrigendum.changedNoticeVersionIdentifier,
    });
}

// The first change notice of a migrated record whose legacy notice never
// became a form here: there are no answers to carry forward, so it starts from
// the answers a new form of its key is seeded with — the app-owned constants
// and identifiers the editor locks, which a corrigendum otherwise inherits from
// the notice it corrects — plus the provider's Change section referring to the
// legacy notice. The caller syncs the concedent and binds the record onto it.
export function prepareCorrigendumFormWithoutPredecessor(input: {
    readonly formKey: string;
    readonly corrigendum: PublicationFormCorrigendumSeedData;
}): PreparedCorrigendumForm {
    const provider = getProviderForFormKey(input.formKey);
    const seeded = provider?.buildInitialAnswers?.(input.formKey, {}) ?? {
        values: {},
        repeatableInstances: {},
    };
    const changeValues =
        provider?.buildCorrigendumChangeAnswers?.(
            input.formKey,
            input.corrigendum,
        ) ?? {};

    return {
        formKey: input.formKey,
        initialAnswers: {
            values: { ...seeded.values, ...changeValues },
            repeatableInstances: seeded.repeatableInstances,
        },
        correctedNoticeVersionIdentifier:
            input.corrigendum.changedNoticeVersionIdentifier,
    };
}

// Persists a corrigendum form prepared by prepareCorrigendumForm. The caller
// refreshes whatever must reflect current state (the concedent profile, the
// amendment's edited business fields) on top.
export async function createCorrigendumForm(
    prepared: PreparedCorrigendumForm,
): Promise<Result<{ formId: string; formKey: string }>> {
    const created = await createForm(
        {
            formKey: prepared.formKey,
            initialAnswers: prepared.initialAnswers,
        },
        {
            correctedNoticeVersionIdentifier:
                prepared.correctedNoticeVersionIdentifier,
        },
    );

    if (!created.isSuccess) {
        return created;
    }

    return success({
        formId: created.value.formId,
        formKey: prepared.formKey,
    });
}
