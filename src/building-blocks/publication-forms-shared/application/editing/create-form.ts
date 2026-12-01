import "server-only";

import { keywords } from "../../../domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "../../../domain/result";
import { executeInTransaction } from "../../../infrastructure/database";
import type {
    PublicationFormAnswers,
    PublicationFormInitialAnswers,
    PublicationFormSeed,
} from "../../domain";
import { PublicationForm } from "../../domain/publication-form";
import { publicationFormRepository } from "../../infrastructure/publication-form-repository";
import { getProviderForFormKey } from "../providers/provider-registry";
import type { PublicationFormProvider } from "../providers/publication-form-provider";

export interface CreateFormInput {
    readonly formKey: string;
    readonly providerVersion?: string;
    readonly seed?: PublicationFormSeed;
    // The answers of the published notice this form follows, for a notice that
    // restates its predecessor's account of the same subject. The provider keeps
    // what the new form lays out and the seed's answers are laid over them, so
    // an app-owned answer is never the previous notice's — and what is carried
    // stays the author's to change.
    readonly previousNoticeAnswers?: PublicationFormAnswers;
    // Explicit starting answers (e.g. a corrigendum seeded from the previous
    // publication). When set, they replace the provider's fresh defaults; the
    // caller then refreshes whatever must reflect current state.
    readonly initialAnswers?: PublicationFormInitialAnswers;
}

// The version identifier of the publication a corrigendum corrects, persisted on
// the row so every save can re-derive the change answers from it instead of
// trusting the ones posted back. Kept off the public CreateFormInput — which
// every caller of this building block can reach — so only the corrigendum path
// can set it, on a form whose published source it has already validated.
interface CreateFormCorrigendumSource {
    readonly correctedNoticeVersionIdentifier: string;
}

export async function createForm(
    input: CreateFormInput,
    corrigendumSource?: CreateFormCorrigendumSource,
): Promise<Result<{ formId: string }>> {
    const provider = getProviderForFormKey(input.formKey);

    if (!provider) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: keywords.publicationForms.errors.unknownForm,
        });
    }

    const catalogEntry = (await provider.listForms()).find(
        (entry) => entry.formKey === input.formKey,
    );

    if (!catalogEntry) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: keywords.publicationForms.errors.unknownForm,
        });
    }

    const providerVersion =
        input.providerVersion ?? catalogEntry.providerVersion;

    // A new form can only be minted at the version the provider currently
    // advertises: compiling and serializing need that version's vendored SDK
    // assets, so an unadvertised version would fail on first use.
    if (providerVersion !== catalogEntry.providerVersion) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: keywords.publicationForms.errors.invalid,
        });
    }

    const initialAnswers =
        input.initialAnswers ??
        buildStartingAnswers(provider, input, providerVersion);

    const answers: PublicationFormAnswers = {
        formKey: input.formKey,
        providerVersion,
        values: initialAnswers?.values ?? {},
        repeatableInstances: initialAnswers?.repeatableInstances ?? {},
    };

    const formResult = PublicationForm.create({
        formKey: input.formKey,
        kind: provider.kind,
        providerVersion,
        answers,
        correctedNoticeVersionIdentifier:
            corrigendumSource?.correctedNoticeVersionIdentifier,
    });

    if (!formResult.isSuccess) {
        return formResult;
    }

    await executeInTransaction(async () => {
        await publicationFormRepository.create(formResult.value);
    });

    return success({ formId: formResult.value.id });
}

function buildStartingAnswers(
    provider: PublicationFormProvider,
    input: CreateFormInput,
    providerVersion: string,
): PublicationFormInitialAnswers | undefined {
    const seeded =
        input.seed && provider.buildInitialAnswers
            ? provider.buildInitialAnswers(input.formKey, input.seed)
            : undefined;
    const carriedOver =
        input.previousNoticeAnswers && provider.buildCarriedOverAnswers
            ? provider.buildCarriedOverAnswers(
                  input.formKey,
                  providerVersion,
                  input.previousNoticeAnswers,
              )
            : undefined;

    if (!carriedOver) {
        return seeded;
    }

    return seeded ? layerInitialAnswers(carriedOver, seeded) : carriedOver;
}

// The overlay's answers win; row counts are floored rather than replaced, since
// the seed states how many leading rows the app owns while the previous notice
// may carry rows the author appended after them.
function layerInitialAnswers(
    base: PublicationFormInitialAnswers,
    overlay: PublicationFormInitialAnswers,
): PublicationFormInitialAnswers {
    const repeatableInstances = { ...base.repeatableInstances };
    for (const [key, count] of Object.entries(overlay.repeatableInstances)) {
        repeatableInstances[key] = Math.max(
            repeatableInstances[key] ?? 0,
            count,
        );
    }

    return {
        values: { ...base.values, ...overlay.values },
        repeatableInstances,
    };
}
