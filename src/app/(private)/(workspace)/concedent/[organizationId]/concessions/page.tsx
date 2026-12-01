import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { toSingleValueSearchParams } from "@/building-blocks/domain/pagination";
import {
    authorizationPermissions,
    authorizationService,
} from "@/building-blocks/infrastructure/authorization";
import PrivatePageLayout from "@/components/page/private-page-layout";
import {
    ConcessionsTable,
    CreateConcessionDialog,
} from "@/modules/concessions";
import {
    ConcedentProfileRequiredMessage,
    getConcedentOrganizationNameAndType,
    getConcedentProfileGate,
} from "@/modules/core";

const manageConcessionsPermission = {
    concessions: [authorizationPermissions.concessions.manage],
} as const;

const viewConcedentsPermission = {
    concedents: [authorizationPermissions.concedents.view],
} as const;

export function generateMetadata() {
    return buildPageMetadata(str.concessions.myConcessions.title);
}

export default async function ConcedentConcessionsPage({
    params,
    searchParams,
}: Readonly<{
    params: Promise<{ organizationId: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
    const [{ organizationId }, resolvedSearchParams] = await Promise.all([
        params,
        searchParams,
    ]);

    await authorizationService.requirePermissions({
        organizationId,
        permissions: manageConcessionsPermission,
    });

    const [profileGate, canViewConcedentProfile, concedent] = await Promise.all(
        [
            getConcedentProfileGate(organizationId),
            authorizationService.hasPermissions({
                organizationId,
                permissions: viewConcedentsPermission,
            }),
            getConcedentOrganizationNameAndType(organizationId),
        ],
    );

    return (
        <PrivatePageLayout
            titleKeyword={str.concessions.myConcessions.title}
            action={
                <CreateConcessionDialog
                    canViewConcedentProfile={canViewConcedentProfile}
                    concedentType={concedent?.concedentType ?? null}
                    organizationId={organizationId}
                    isConcedentProfileValid={profileGate.isProfileValid}
                />
            }
        >
            {!profileGate.isProfileValid && (
                <ConcedentProfileRequiredMessage
                    canEditProfile={profileGate.canEditProfile}
                    organizationId={organizationId}
                    showTitle={true}
                />
            )}
            <ConcessionsTable
                organizationId={organizationId}
                searchParams={toSingleValueSearchParams(resolvedSearchParams)}
            />
        </PrivatePageLayout>
    );
}
