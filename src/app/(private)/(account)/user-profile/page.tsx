import { featureFlags } from "@/building-blocks/application/feature-flags";
import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import {
    createDocumentAction,
    createPresignedUploadUrlAction,
} from "@/building-blocks/document";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import PageContent from "@/components/page/page-content";
import PageHeader from "@/components/page/page-header";
import {
    getCurrentWorkspacePath,
    UserProfileForm,
    type UserProfileFormModel,
    updateCurrentUserProfileAction,
    updateCurrentUserProfileImageAction,
} from "@/modules/core";

export function generateMetadata() {
    return buildPageMetadata(str.core.userProfile.title);
}

export default async function UserProfilePage() {
    const [currentUser, workspacePath] = await Promise.all([
        authorizationService.getRequiredCurrentUserContext(),
        getCurrentWorkspacePath(),
    ]);
    const profile: UserProfileFormModel = {
        culture: currentUser.culture,
        email: currentUser.email,
        firstName: currentUser.firstName,
        id: currentUser.id,
        imageUrl: currentUser.imageUrl,
        lastName: currentUser.lastName,
        middleName: currentUser.middleName ?? null,
        phone: currentUser.phone ?? null,
        workPosition: currentUser.workPosition ?? null,
    };

    return (
        <section className="grid gap-8">
            <PageHeader
                titleKeyword={str.core.userProfile.title}
                breadcrumbs={[
                    { href: workspacePath, label: str.core.start },
                    { label: str.core.userProfile.title },
                ]}
            />
            <PageContent>
                <UserProfileForm
                    action={updateCurrentUserProfileAction}
                    canChangeLanguage={featureFlags.canChangeLanguage}
                    createDocumentAction={createDocumentAction}
                    createPresignedUploadUrlAction={
                        createPresignedUploadUrlAction
                    }
                    profile={profile}
                    updateImageAction={updateCurrentUserProfileImageAction}
                />
            </PageContent>
        </section>
    );
}
