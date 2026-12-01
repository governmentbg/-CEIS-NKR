import { type Keyword, str } from "@/building-blocks/application/localization";
import {
    type EauthSignInErrorCode,
    eauthSignInErrorCodes,
} from "@/building-blocks/infrastructure/authentication";

const eauthSignInErrorKeywords: Record<EauthSignInErrorCode, Keyword> = {
    [eauthSignInErrorCodes.authenticationCancelled]:
        str.core.auth.eauthAuthenticationCancelled,
    [eauthSignInErrorCodes.emailAlreadyUsed]:
        str.core.auth.eauthEmailAlreadyUsed,
    [eauthSignInErrorCodes.emailMissing]: str.core.auth.eauthEmailMissing,
    [eauthSignInErrorCodes.identifierNotSupported]:
        str.core.auth.eauthIdentifierNotSupported,
    [eauthSignInErrorCodes.organizationAccessRequired]:
        str.core.auth.eauthOrganizationAccessRequired,
    [eauthSignInErrorCodes.responseRejected]: str.core.auth.eauthSignInFailed,
};

export function getEauthSignInErrorKeyword(
    value: string | string[] | undefined,
): Keyword | null {
    const errorCode = Array.isArray(value) ? value[0] : value;

    if (!errorCode || !Object.hasOwn(eauthSignInErrorKeywords, errorCode)) {
        return null;
    }

    return eauthSignInErrorKeywords[errorCode as EauthSignInErrorCode];
}
