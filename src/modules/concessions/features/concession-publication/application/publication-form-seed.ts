import "server-only";

import { ConcessionModificationGround } from "@/building-blocks/domain/concession-modification-ground";
import type {
    ConcedentOrganizationSeedData,
    PublicationFormSeed,
} from "@/building-blocks/publication-forms-shared";
import type { ConcedentPublicationProfile } from "@/modules/core/contract";

export function toConcedentOrganizationSeedData(
    profile: ConcedentPublicationProfile,
): ConcedentOrganizationSeedData {
    return {
        name: profile.organizationName,
        cityName: profile.settlementName ?? undefined,
        nutsCode: profile.nutsCode ?? undefined,
        postCode: profile.postCode ?? undefined,
        streetAddress: profile.streetAddress ?? undefined,
        email: profile.email ?? undefined,
        websiteUrl: profile.websiteUrl ?? undefined,
        phoneNumber: profile.phoneNumber ?? undefined,
        faxNumber: profile.faxNumber ?? undefined,
        touchPoint: {
            serviceName: profile.serviceContact.serviceName ?? undefined,
            settlementId: profile.serviceContact.settlementId ?? undefined,
            nutsCode: profile.serviceContact.nutsCode ?? undefined,
            postCode: profile.serviceContact.postCode ?? undefined,
            streetAddress: profile.serviceContact.streetAddress ?? undefined,
            email: profile.serviceContact.email ?? undefined,
            websiteUrl: profile.serviceContact.websiteUrl ?? undefined,
            phoneNumber: profile.serviceContact.phoneNumber ?? undefined,
            faxNumber: profile.serviceContact.faxNumber ?? undefined,
        },
    };
}

// The concedent identity a new notice starts from. Reproduced rather than shared
// with the procedure's copy: the two live in different modules and a module must
// not reach into another's internals, while the mapping's own inputs — a core
// contract DTO and a shared seed type — keep it out of building-blocks.
export function toPublicationFormSeed(
    profile: ConcedentPublicationProfile | null,
): PublicationFormSeed {
    if (!profile) {
        return {};
    }

    return {
        concedentOrganization: toConcedentOrganizationSeedData(profile),
    };
}

// BT-200-Contract's vocabulary for the recorded ground: the eForms
// `modification-justification` codelist, whose six codes are the six semantics
// the ground enum was modelled on. Exhaustive over the enum, so a new ground
// cannot ship without answering what its TED notice states — even though today
// only the two Official Journal grounds ever reach a TED form.
const modificationJustificationCodes: Record<
    ConcessionModificationGround,
    string
> = {
    [ConcessionModificationGround.AdditionalWorksServices]: "add-wss",
    [ConcessionModificationGround.UnforeseenCircumstances]: "mod-cir",
    [ConcessionModificationGround.ReviewClause]: "mod-rev",
    [ConcessionModificationGround.NonSubstantial]: "mod-nons",
    [ConcessionModificationGround.DeMinimis]: "mod-minv",
    [ConcessionModificationGround.ConcessionaireReplacement]: "mod-repl",
};

export function toModificationJustificationCode(
    ground: ConcessionModificationGround,
): string {
    return modificationJustificationCodes[ground];
}
