import Link from "next/link";
import {
    buildPageMetadata,
    getTranslator,
    str,
} from "@/building-blocks/application/localization";
import { uuIdSchema } from "@/building-blocks/application/validation";
import PublicPageLayout from "@/components/page/public-page-layout";
import { Button } from "@/components/ui/button";
import { organizationReadOnlyRepository } from "@/modules/core";

export const dynamic = "force-dynamic";

export function generateMetadata() {
    return buildPageMetadata(str.core.invitations.publicTitle);
}

export default async function InvitationPage({
    params,
}: {
    params: Promise<{ invitationId: string }>;
}) {
    const { invitationId } = await params;
    const [t, invitationDetails] = await Promise.all([
        getTranslator(),
        getInvitation(invitationId),
    ]);

    return (
        <PublicPageLayout
            titleKeyword={str.core.invitations.publicTitle}
            breadcrumbs={[
                { href: "/", label: str.core.start },
                { label: str.core.invitations.publicTitle },
            ]}
        >
            <section className="w-full max-w-2xl mx-auto">
                {invitationDetails ? (
                    <>
                        <p className="max-w-xl font-semibold leading-6 text-blue-500">
                            {t(str.core.invitations.intro)}
                        </p>
                        <dl className="mt-8 grid gap-5 border-t border-slate-200 pt-7 sm:grid-cols-2">
                            <div>
                                <dt className="text-sm font-extrabold">
                                    {t(str.core.invitations.organizationLabel)}
                                </dt>
                                <dd className="mt-1 text-sm font-semibold">
                                    {invitationDetails.organizationName}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-sm font-extrabold">
                                    {t(str.core.invitations.emailLabel)}
                                </dt>
                                <dd className="mt-1 break-all text-sm font-semibold ">
                                    {invitationDetails.invitation.email}
                                </dd>
                            </div>
                        </dl>
                        <div className="mt-9">
                            {invitationDetails.invitation.canBeAccepted() ? (
                                <Button
                                    color="orange"
                                    emphasis="primary"
                                    nativeButton={false}
                                    render={
                                        <Link
                                            href={`/invitation-accept/${encodeURIComponent(invitationDetails.invitation.id)}`}
                                        />
                                    }
                                >
                                    {t(str.core.invitations.accept)}
                                </Button>
                            ) : (
                                <p className="border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
                                    {t(str.core.invitations.alreadyUnavailable)}
                                </p>
                            )}
                        </div>
                    </>
                ) : (
                    <>
                        <p className="mt-3 text-[2rem] font-extrabold leading-tight sm:text-[2.45rem] text-blue-500">
                            {t(str.core.invitations.unavailableTitle)}
                        </p>
                        <p className="mt-5 max-w-xl text-sm font-semibold leading-6">
                            {t(str.core.invitations.unavailableBody)}
                        </p>
                    </>
                )}
            </section>
        </PublicPageLayout>
    );
}

async function getInvitation(invitationId: string) {
    if (!uuIdSchema.safeParse(invitationId).success) {
        return null;
    }

    return await organizationReadOnlyRepository.findInvitationById(
        invitationId,
    );
}
