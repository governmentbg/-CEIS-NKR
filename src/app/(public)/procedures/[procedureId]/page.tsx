import { notFound } from "next/navigation";

import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { uuIdSchema } from "@/building-blocks/application/validation";
import PublicPageLayout from "@/components/page/public-page-layout";
import { PublicProcedureDetail } from "@/modules/public-procedures";
import {
    confirmSubscriptionAction,
    SubscribeButton,
    subscribeToProcedureChangesAction,
} from "@/modules/subscriptions";

export function generateMetadata() {
    return buildPageMetadata(str.procedures.publicDetail.title);
}

export default async function PublicProcedurePage({
    params,
}: Readonly<{ params: Promise<{ procedureId: string }> }>) {
    const { procedureId } = await params;

    // Any `/procedures/<anything>` that is not one of the register's static
    // routes lands here. Rejecting a non-uuid up front keeps it a 404 rather
    // than a database error on a malformed uuid.
    const procedureIdResult = uuIdSchema.safeParse(procedureId);

    if (!procedureIdResult.success) {
        notFound();
    }

    return (
        <PublicPageLayout
            breadcrumbs={[
                { href: "/", label: str.core.start },
                { href: "/procedures", label: str.core.nav.procedures },
                { label: str.procedures.publicDetail.title },
            ]}
            titleKeyword={str.procedures.publicDetail.title}
        >
            <PublicProcedureDetail
                actions={
                    <SubscribeButton
                        confirmAction={confirmSubscriptionAction}
                        extraInput={{ procedureId: procedureIdResult.data }}
                        promptKeyword={
                            str.subscriptions.procedureChanges.prompt
                        }
                        subscribeAction={subscribeToProcedureChangesAction}
                        titleKeyword={str.subscriptions.procedureChanges.title}
                    />
                }
                procedureId={procedureIdResult.data}
            />
        </PublicPageLayout>
    );
}
