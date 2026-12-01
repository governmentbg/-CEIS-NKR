import "server-only";

import type {
    PublicationFormAnswers,
    PublicationFormBindingResolver,
} from "../../domain";
import { isPublicationFormEditable } from "../../domain/publication-form-status";
import type { PublicationFormView } from "../../infrastructure/publication-form-read-only-repository";
import { publicationFormReadOnlyRepository } from "../../infrastructure/publication-form-read-only-repository";
import { publicationFormSubmissionReadOnlyRepository } from "../../infrastructure/publication-form-submission-read-only-repository";
import {
    computeBoundValues,
    getActiveFormBindings,
    mergeBoundValues,
} from "../bindings/form-bindings";

export interface PublishedPublicationFormAnswers {
    readonly answers: PublicationFormAnswers;
    readonly providerVersion: string;
}

// A form still being authored reads as the notice it currently is, so its bound
// values are resolved live — the same merge the validate and submit paths run.
// The stored answers lag behind the owning module's records.
export async function resolveLiveFormAnswers(
    form: PublicationFormView,
    resolver: PublicationFormBindingResolver | undefined,
): Promise<PublicationFormAnswers> {
    if (!resolver || !isPublicationFormEditable(form.status)) {
        return form.answers;
    }

    const boundValues = await computeBoundValues(
        form.answers,
        getActiveFormBindings(form.formKey, resolver).bindings,
        resolver,
    );

    return mergeBoundValues(form.answers, boundValues);
}

export async function resolveCurrentFormAnswers(
    publicationFormId: string,
    resolver: PublicationFormBindingResolver | undefined,
): Promise<PublicationFormAnswers | null> {
    const form =
        await publicationFormReadOnlyRepository.findById(publicationFormId);

    return form ? resolveLiveFormAnswers(form, resolver) : null;
}

export async function getPublishedFormAnswers(
    publicationFormId: string,
): Promise<PublishedPublicationFormAnswers | null> {
    const artifact =
        await publicationFormSubmissionReadOnlyRepository.findPublishedNoticeArtifact(
            publicationFormId,
        );

    if (!artifact) {
        return null;
    }

    return {
        answers: artifact.submittedAnswers,
        providerVersion: artifact.providerVersion,
    };
}

// A migrated form was never submitted to this registry, so its imported answers
// stand in for a submitted snapshot: they are never edited after the migration,
// and they are what a corrigendum of the form is seeded from.
export async function getCorrectionBaselineFormAnswers(
    publicationFormId: string,
): Promise<PublicationFormAnswers | null> {
    const [published, form] = await Promise.all([
        getPublishedFormAnswers(publicationFormId),
        publicationFormReadOnlyRepository.findById(publicationFormId),
    ]);

    if (published) {
        return published.answers;
    }

    return form?.isMigrated ? form.answers : null;
}
