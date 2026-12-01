import "server-only";

import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import { areConcedentContactDetailsValid } from "../are-concedent-contact-details-valid/are-concedent-contact-details-valid";

export type ConcedentProfileGate = {
    readonly isProfileValid: boolean;
    readonly canEditProfile: boolean;
};

const requiredPermission = {
    concedents: [authorizationPermissions.concedents.view],
} as const;

const editProfilePermission = {
    concedents: [authorizationPermissions.concedents.manage],
} as const;

export async function getConcedentProfileGate(
    organizationId: string,
): Promise<ConcedentProfileGate> {
    await authorizationService.requirePermissions({
        organizationId,
        permissions: requiredPermission,
    });

    const [isProfileValid, canEditProfile] = await Promise.all([
        areConcedentContactDetailsValid(organizationId),
        authorizationService.hasPermissions({
            organizationId,
            permissions: editProfilePermission,
        }),
    ]);

    return { isProfileValid, canEditProfile };
}
