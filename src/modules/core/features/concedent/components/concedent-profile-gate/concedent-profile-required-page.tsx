import { str } from "@/building-blocks/application/localization";
import PageContent from "@/components/page/page-content";
import PrivatePageLayout from "@/components/page/private-page-layout";
import { ConcedentProfileRequiredMessage } from "./concedent-profile-required-message";

export function ConcedentProfileRequiredPage({
    canEditProfile,
    organizationId,
}: {
    readonly canEditProfile: boolean;
    readonly organizationId: string;
}) {
    return (
        <PageContent>
            <PrivatePageLayout
                titleKeyword={str.core.concedents.profileGate.title}
            >
                <ConcedentProfileRequiredMessage
                    canEditProfile={canEditProfile}
                    organizationId={organizationId}
                    showTitle={false}
                />
            </PrivatePageLayout>
        </PageContent>
    );
}
