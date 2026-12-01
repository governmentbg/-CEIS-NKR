import { redirect } from "next/navigation";
import {
    buildPageMetadata,
    getTranslator,
    str,
} from "@/building-blocks/application/localization";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import PublicPageLayout from "@/components/page/public-page-layout";
import { Button } from "@/components/ui/button";
import { getCurrentWorkspacePath, signOut } from "@/modules/core";

export const dynamic = "force-dynamic";

export function generateMetadata() {
    return buildPageMetadata(str.core.noOrganization.title);
}

export default async function NoOrganizationPage() {
    const [t, currentUser] = await Promise.all([
        getTranslator(),
        authorizationService.getCurrentUserContext(),
    ]);

    if (!currentUser) {
        redirect("/login");
    }

    if (
        currentUser.activeOrganizationId &&
        currentUser.activeOrganizationType
    ) {
        redirect(await getCurrentWorkspacePath());
    }

    return (
        <PublicPageLayout
            titleKeyword={str.core.noOrganization.title}
            breadcrumbs={[
                { href: "/", label: str.core.start },
                { label: str.core.noOrganization.title },
            ]}
        >
            <section className="w-full max-w-2xl mx-auto">
                <p className="mt-5 max-w-xl text-sm font-semibold leading-6">
                    {t(str.core.noOrganization.description)}
                </p>
                <form action={signOut} className="mt-9">
                    <Button color="orange" emphasis="primary" type="submit">
                        {t(str.core.noOrganization.logout)}
                    </Button>
                </form>
            </section>
        </PublicPageLayout>
    );
}
