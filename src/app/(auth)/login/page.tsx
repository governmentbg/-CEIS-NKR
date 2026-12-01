import Link from "next/link";
import { redirect } from "next/navigation";

import {
    buildPageMetadata,
    getTranslator,
    str,
} from "@/building-blocks/application/localization";
import { uuIdSchema } from "@/building-blocks/application/validation";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import {
    InstitutionalFooter,
    LanguageSwitcher,
    RegistrySignature,
} from "@/components";
import { NkrMessage } from "@/components/common/nkr-message";
import {
    ExternalSamlSignIn,
    eauthSignInPath,
    getEauthSignInErrorKeyword,
    getInvitationIdFromReturnUrl,
    isDevelopmentAuthMode,
    isEauthConfigured,
    isInvitationReturnUrl,
    LoginForm,
    LoginImageCarousel,
    loginWithEmailAndPassword,
    organizationReadOnlyRepository,
    resolveLoginReturnUrl,
} from "@/modules/core";

export const dynamic = "force-dynamic";

export function generateMetadata() {
    return buildPageMetadata(str.core.auth.loginPageTitle);
}

export default async function LoginPage({
    searchParams,
}: {
    searchParams: Promise<{
        eauthError?: string | string[];
        returnUrl?: string | string[];
    }>;
}) {
    const { eauthError, returnUrl: returnUrlParameter } = await searchParams;
    let returnUrl = resolveLoginReturnUrl(
        Array.isArray(returnUrlParameter)
            ? returnUrlParameter[0]
            : returnUrlParameter,
    );

    if (returnUrl === "/") {
        returnUrl = "/redirect";
    }

    const isDevelopmentMode = isDevelopmentAuthMode();
    const eauthSignInHref = isEauthConfigured()
        ? `${eauthSignInPath}?returnUrl=${encodeURIComponent(returnUrl)}`
        : null;
    const eauthErrorKeyword = getEauthSignInErrorKeyword(eauthError);
    const showRegisterLink =
        isDevelopmentMode && isInvitationReturnUrl(returnUrl);
    const [t, currentUser, invitationEmail] = await Promise.all([
        getTranslator(),
        authorizationService.getCurrentUserContext(),
        getInvitationEmail(getInvitationIdFromReturnUrl(returnUrl)),
    ]);

    if (currentUser) {
        redirect(returnUrl);
    }

    return (
        <main className="grid h-dvh items-start overflow-y-auto md:grid-cols-2">
            <section className="flex min-h-full w-full min-w-0 flex-col pt-8 px-4 pb-12">
                <div className="max-w-xl ml-auto w-full flex-1 flex flex-col">
                    <div className="max-w-120 flex flex-1 flex-col gap-4">
                        <div className="flex justify-end">
                            <LanguageSwitcher />
                        </div>
                        <div className="flex flex-1 flex-col justify-center py-8 sm:py-12 md:py-0">
                            <div className="w-full">
                                <h1 className="max-w-[20rem] text-[48px] leading-12.5 font-extrabold sm:leading-16 text-blue-500 sm:text-[56px]">
                                    {t(str.core.productName)}
                                </h1>
                                <p className="mt-5 text-base font-extrabold text-blue-300 sm:text-[28px]">
                                    {t(str.core.auth.officialSignInSubtitle)}
                                </p>
                                <div className="mt-24 sm:mt-28">
                                    {isDevelopmentMode ? (
                                        <LoginForm
                                            action={loginWithEmailAndPassword}
                                            returnUrl={returnUrl}
                                            prefilledEmail={invitationEmail}
                                        />
                                    ) : (
                                        <div className="flex w-full flex-col gap-4">
                                            {eauthErrorKeyword ? (
                                                <NkrMessage
                                                    variant="error"
                                                    title={str.core.error}
                                                    description={
                                                        eauthErrorKeyword
                                                    }
                                                />
                                            ) : null}
                                            <ExternalSamlSignIn
                                                disabledMessage={t(
                                                    str.core.auth
                                                        .externalEauthNotConfigured,
                                                )}
                                                href={eauthSignInHref}
                                                label={t(
                                                    str.core.auth
                                                        .signInWithQualifiedElectronicSignature,
                                                )}
                                            />
                                        </div>
                                    )}
                                    {showRegisterLink ? (
                                        <Link
                                            href={`/register?returnUrl=${encodeURIComponent(returnUrl)}`}
                                            className="mt-4 inline-block text-sm font-semibold text-blue-500 underline"
                                        >
                                            {t(
                                                str.core.auth
                                                    .registerLinkPrompt,
                                            )}
                                        </Link>
                                    ) : null}
                                </div>
                            </div>
                        </div>
                        <div className="space-y-12">
                            <RegistrySignature />
                            <InstitutionalFooter variant="compact" />
                        </div>
                    </div>
                </div>
            </section>
            <section className="relative hidden h-dvh overflow-hidden md:sticky md:top-0 md:block">
                <LoginImageCarousel />
            </section>
        </main>
    );
}

async function getInvitationEmail(invitationId: string | null) {
    if (!invitationId || !uuIdSchema.safeParse(invitationId).success) {
        return undefined;
    }

    const invitation =
        await organizationReadOnlyRepository.findInvitationEmailDetailsById(
            invitationId,
        );

    return invitation?.email;
}
