import "server-only";

import { publicationFormService } from "@/building-blocks/publication-forms-shared";
import type { Concession } from "../../../concession/domain/concession";
import {
    ConcessionPublication,
    type ConcessionPublicationFormKeySet,
    type ConcessionPublicationGroundDependentFormKeySets,
    type ConcessionPublicationRegimeDependentFormKeySets,
} from "../../domain/concession-publication";
import type { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import type { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import {
    type ResolveFormKeyChoices,
    toResolveFormKeyInput,
} from "../concession-publication-form-key-input";

export type ConcessionPublicationFormAvailability =
    // Every form of the required set is advertised, so the whole set can be
    // minted.
    | {
          readonly kind: "available";
          readonly formKeys: ConcessionPublicationFormKeySet;
      }
    // The routing requires a form the providers do not advertise yet, named by
    // `formKey` (the first such one); the set cannot be minted by halves.
    | {
          readonly kind: "notImplemented";
          readonly formKey: ConcessionPublicationFormKey;
          readonly formKeys: ConcessionPublicationFormKeySet;
      }
    // The routing has a question for the operator before it has a form: a ЗК
    // amendment above the European threshold is announced in the Official
    // Journal or nationally depending on the legal ground of the change, and the
    // register cannot observe that ground. A first-class state rather than an
    // inferred one, so the UI reads "the operator must choose" instead of
    // deducing it from a failed resolution.
    | {
          readonly kind: "requiresGroundChoice";
          readonly candidateFormKeys: ConcessionPublicationGroundDependentFormKeySets;
      }
    // The other question: a ЗК award notice above the European threshold for a
    // concession whose Приложение № 3 services share the subject with other
    // services is announced under the light or the standard regime depending on
    // a comparison of estimated values the register does not hold
    // (docs/adr/0032-zk-light-regime-social-services-notices.md).
    | {
          readonly kind: "requiresRegimeChoice";
          readonly candidateFormKeys: ConcessionPublicationRegimeDependentFormKeySets;
      }
    // The routing inputs themselves do not resolve. `concession_law_origin_check`
    // makes this unreachable for a persisted concession, so it carries the
    // domain's own message rather than a remediation affordance.
    | { readonly kind: "unresolved"; readonly messageKeyword: string };

// Whether the forms of the given kind can be minted for this concession, asked
// of the form catalogue rather than of a list kept here: the providers advertise
// the forms they can actually compile, so the day a Bulgarian notice gets a
// definition its concessions gain the create affordance with no change to this
// module. A set is available only when every form in it is.
export async function resolveConcessionPublicationForm(
    concession: Concession,
    kind: ConcessionPublicationKind,
    choices: ResolveFormKeyChoices = {},
): Promise<ConcessionPublicationFormAvailability> {
    const routingInput = toResolveFormKeyInput(concession, kind, choices);
    const groundCandidates =
        ConcessionPublication.listCandidateFormKeys(routingInput);

    if (groundCandidates) {
        return {
            kind: "requiresGroundChoice",
            candidateFormKeys: groundCandidates,
        };
    }

    const regimeCandidates =
        ConcessionPublication.listCandidateRegimeFormKeys(routingInput);

    if (regimeCandidates) {
        return {
            kind: "requiresRegimeChoice",
            candidateFormKeys: regimeCandidates,
        };
    }

    const formKeysResult =
        ConcessionPublication.resolveConcessionPublicationFormKeys(
            routingInput,
        );

    if (!formKeysResult.isSuccess) {
        return {
            kind: "unresolved",
            messageKeyword: formKeysResult.error.messageKeyword,
        };
    }

    const formKeys = formKeysResult.value;
    const catalogue = await publicationFormService.listForms();
    const advertisedFormKeys = new Set(catalogue.map((entry) => entry.formKey));
    const unadvertisedFormKey = formKeys.find(
        (formKey) => !advertisedFormKeys.has(formKey),
    );

    return unadvertisedFormKey === undefined
        ? { kind: "available", formKeys }
        : { kind: "notImplemented", formKey: unadvertisedFormKey, formKeys };
}
