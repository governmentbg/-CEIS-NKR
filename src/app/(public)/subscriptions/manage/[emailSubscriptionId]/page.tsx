import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { featureFlags } from "@/building-blocks/application/feature-flags";
import { str } from "@/building-blocks/application/localization";
import { uuIdSchema } from "@/building-blocks/application/validation";
import PublicPageLayout from "@/components/page/public-page-layout";
import {
    type EmailSubscriptionManagementRow,
    getEmailSubscriptionForManagement,
    ManageSubscriptionsView,
} from "@/modules/subscriptions";

export const dynamic = "force-dynamic";

// emailSubscriptionId is a capability token: possession of the unguessable
// id is the only access control for this page and its mutations, by design.
// It is generated as a UUIDv7 (crypto-random beyond its timestamp bits) and
// sent only in the subscriber's own digest email. Keeping the page out of
// search indexes avoids it surfacing in results or site crawls.
export const metadata: Metadata = {
    robots: { index: false, follow: false },
};

export default async function ManageSubscriptionsPage({
    params,
}: {
    params: Promise<{ emailSubscriptionId: string }>;
}) {
    const { emailSubscriptionId } = await params;
    const subscription = await getSubscription(emailSubscriptionId);

    if (!subscription) {
        notFound();
    }

    return (
        <PublicPageLayout
            breadcrumbs={[
                { href: "/", label: str.core.start },
                { label: str.subscriptions.manage.title },
            ]}
            titleKeyword={str.subscriptions.manage.title}
        >
            <ManageSubscriptionsView
                canChangeLanguage={featureFlags.canChangeLanguage}
                subscription={subscription}
            />
        </PublicPageLayout>
    );
}

async function getSubscription(
    emailSubscriptionId: string,
): Promise<EmailSubscriptionManagementRow | null> {
    if (!uuIdSchema.safeParse(emailSubscriptionId).success) {
        return null;
    }

    return getEmailSubscriptionForManagement(emailSubscriptionId);
}
