import {
    buildPageMetadata,
    getTranslator,
    str,
} from "@/building-blocks/application/localization";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { toSingleValueSearchParams } from "@/building-blocks/domain/pagination";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import PrivatePageLayout from "@/components/page/private-page-layout";
import { ConcedentsTable, CreateConcedentDialog } from "@/modules/core";

const manageConcedentsPermission = {
    concedents: [authorizationPermissions.concedents.manageAll],
} as const;

export function generateMetadata() {
    return buildPageMetadata(str.core.workspaces.adminConcedentsTitle);
}

export default async function AdminConcedentsPage({
    searchParams,
}: Readonly<{
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
    await authorizationService.requirePermissions({
        permissions: manageConcedentsPermission,
    });

    const [t, resolvedSearchParams] = await Promise.all([
        getTranslator(),
        searchParams,
    ]);

    const createConcedent = (
        <CreateConcedentDialog
            concedentTypes={[
                {
                    value: ConcedentType.State,
                    label: t(str.core.concedents.types.state),
                },
                {
                    value: ConcedentType.Municipal,
                    label: t(str.core.concedents.types.municipal),
                },
            ]}
        />
    );

    return (
        <PrivatePageLayout
            titleKeyword={str.core.workspaces.adminConcedentsTitle}
            action={createConcedent}
        >
            <ConcedentsTable
                searchParams={toSingleValueSearchParams(resolvedSearchParams)}
            />
        </PrivatePageLayout>
    );
}
