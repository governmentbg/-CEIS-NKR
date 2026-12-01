import { notFound } from "next/navigation";

import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { uuIdSchema } from "@/building-blocks/application/validation";
import PublicPageLayout from "@/components/page/public-page-layout";
import { PublicConcessionDetail } from "@/modules/public-concessions";
import {
    confirmSubscriptionAction,
    SubscribeButton,
    subscribeToConcessionChangesAction,
} from "@/modules/subscriptions";

export function generateMetadata() {
    return buildPageMetadata(str.concessions.publicDetail.title);
}

export default async function PublicConcessionPage({
    params,
}: Readonly<{ params: Promise<{ concessionId: string }> }>) {
    const { concessionId } = await params;

    // Any `/concessions/<anything>` that is not one of the register's static
    // routes lands here. Rejecting a non-uuid up front keeps it a 404 rather
    // than a database error on a malformed uuid.
    const concessionIdResult = uuIdSchema.safeParse(concessionId);

    if (!concessionIdResult.success) {
        notFound();
    }

    return (
        <PublicPageLayout
            breadcrumbs={[
                { href: "/", label: str.core.start },
                { href: "/concessions", label: str.core.nav.concessions },
                { label: str.concessions.publicDetail.title },
            ]}
            titleKeyword={str.concessions.publicDetail.title}
        >
            <PublicConcessionDetail
                actions={
                    <SubscribeButton
                        confirmAction={confirmSubscriptionAction}
                        extraInput={{ concessionId: concessionIdResult.data }}
                        promptKeyword={
                            str.subscriptions.concessionChanges.prompt
                        }
                        subscribeAction={subscribeToConcessionChangesAction}
                        titleKeyword={str.subscriptions.concessionChanges.title}
                    />
                }
                concessionId={concessionIdResult.data}
            />
        </PublicPageLayout>
    );
}
