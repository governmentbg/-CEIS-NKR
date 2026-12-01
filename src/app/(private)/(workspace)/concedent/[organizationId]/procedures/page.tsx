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
    ConcedentProfileRequiredMessage,
    getConcedentProfileGate,
} from "@/modules/core";
import {
    CreateProcedureDialog,
    getJointConcedentPickerOptions,
    ProceduresTable,
} from "@/modules/procedures";

const manageProceduresPermission = {
    procedures: [authorizationPermissions.procedures.manage],
} as const;

const viewConcedentsPermission = {
    concedents: [authorizationPermissions.concedents.view],
} as const;

export function generateMetadata() {
    return buildPageMetadata(str.procedures.myProcedures.title);
}

export default async function ConcedentProceduresPage({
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
        permissions: manageProceduresPermission,
    });

    const [profileGate, canViewConcedentProfile, jointConcedentOptions] =
        await Promise.all([
            getConcedentProfileGate(organizationId),
            authorizationService.hasPermissions({
                organizationId,
                permissions: viewConcedentsPermission,
            }),
            getJointConcedentPickerOptions(organizationId),
        ]);

    return (
        <PrivatePageLayout
            titleKeyword={str.procedures.myProcedures.title}
            action={
                <CreateProcedureDialog
                    canViewConcedentProfile={canViewConcedentProfile}
                    organizationId={organizationId}
                    isConcedentProfileValid={profileGate.isProfileValid}
                    jointConcedentOptions={jointConcedentOptions}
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
            <ProceduresTable
                organizationId={organizationId}
                searchParams={toSingleValueSearchParams(resolvedSearchParams)}
            />
        </PrivatePageLayout>
    );
}
