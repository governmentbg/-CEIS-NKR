import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { toSingleValueSearchParams } from "@/building-blocks/domain/pagination";
import PrivatePageLayout from "@/components/page/private-page-layout";
import {
    CreatePreliminaryControlDialog,
    PreliminaryControlsTable,
    preliminaryControlAuthorizationService,
} from "@/modules/preliminary-control";

export function generateMetadata() {
    return buildPageMetadata(str.preliminaryControl.list.title);
}

export default async function AdminPreliminaryControlsPage({
    searchParams,
}: Readonly<{
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
    await preliminaryControlAuthorizationService.requirePreliminaryControlManageAll();

    const resolvedSearchParams = await searchParams;

    return (
        <PrivatePageLayout
            action={<CreatePreliminaryControlDialog />}
            titleKeyword={str.preliminaryControl.list.title}
        >
            <PreliminaryControlsTable
                searchParams={toSingleValueSearchParams(resolvedSearchParams)}
            />
        </PrivatePageLayout>
    );
}
