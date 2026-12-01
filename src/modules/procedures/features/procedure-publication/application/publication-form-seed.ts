import "server-only";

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
