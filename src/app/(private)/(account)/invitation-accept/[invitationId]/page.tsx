import Link from "next/link";
import {
    buildPageMetadata,
    getTranslator,
    type Keyword,
    str,
} from "@/building-blocks/application/localization";
import { NkrMessage } from "@/components/common/nkr-message";
import PublicPageLayout from "@/components/page/public-page-layout";
import { Button } from "@/components/ui/button";
import { acceptOrganizationInvitationAction } from "@/modules/core";

export const dynamic = "force-dynamic";

// Neutral: the page renders a success or an error heading depending on what
// the acceptance returns, and metadata is generated before that is known. The
// acceptance action must not run here — it would attempt the acceptance twice.
export function generateMetadata() {
    return buildPageMetadata(str.core.invitations.publicTitle);
}

export default async function InvitationAcceptPage({
    params,
}: {
    params: Promise<{ invitationId: string }>;
}) {
    const { invitationId } = await params;
    const [t, result] = await Promise.all([
        getTranslator(),
        acceptOrganizationInvitationAction(invitationId),
    ]);
    const workspacePath = result.isSuccess ? result.value.workspacePath : "/";

    return (
        <PublicPageLayout
            titleKeyword={str.core.invitations.successTitle}
            breadcrumbs={[
                { href: "/", label: str.core.start },
                { label: str.core.invitations.successTitle },
            ]}
        >
            <section className="w-full max-w-2xl mx-auto">
                {result.isSuccess ? (
                    <>
                        <p className="mt-3 text-3xl font-extrabold leading-tight text-blue-500 sm:text-4xl">
                            {t(str.core.invitations.successTitle)}
                        </p>
                        <p className="mt-5 max-w-xl text-sm font-semibold leading-6">
                            {t(str.core.invitations.successBody)}
                        </p>
                        <div className="mt-9">
                            <Button
                                color="orange"
                                emphasis="primary"
                                nativeButton={false}
                                render={<Link href={workspacePath} />}
                            >
                                {t(str.core.invitations.continue)}
                            </Button>
                        </div>
                    </>
                ) : (
                    <>
                        <p className="mt-3 text-3xl font-extrabold leading-tight text-blue-500 sm:text-4xl">
                            {t(str.core.invitations.errorTitle)}
                        </p>
                        <NkrMessage
                            className="mt-5 max-w-lg"
                            variant="error"
                            title={str.core.error}
                            description={result.error.messageKeyword as Keyword}
                        />
                    </>
                )}
            </section>
        </PublicPageLayout>
    );
}
