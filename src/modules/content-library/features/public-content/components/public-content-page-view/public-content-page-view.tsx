import { notFound } from "next/navigation";
import { str } from "@/building-blocks/application/localization";
import { NkrMessage } from "@/components/common/nkr-message";
import PublicPageLayout from "@/components/page/public-page-layout";
import { isPageBackedPublicContentItemType } from "../../domain/public-content-item-type";
import { contentPageRepository } from "../../infrastructure/content-page-repository";
import { publicContentReadOnlyRepository } from "../../infrastructure/public-content-read-only-repository";
import { informationBreadcrumbs } from "../information-breadcrumb";

import { PublicContentPageBody } from "./public-content-page-body";

export async function PublicContentPageView({
    publicContentItemId,
    isPublicView,
}: {
    readonly publicContentItemId: string;
    readonly isPublicView?: boolean;
}) {
    const item =
        await publicContentReadOnlyRepository.findById(publicContentItemId);

    if (
        !item ||
        !isPageBackedPublicContentItemType(item.type) ||
        !item.pageId ||
        (isPublicView && !item.isPublic)
    ) {
        notFound();
    }

    const breadcrumbs = isPublicView
        ? [...informationBreadcrumbs, { text: item.name }]
        : undefined;

    const contentPage = await contentPageRepository.findById(item.pageId);

    if (!contentPage) {
        notFound();
    }

    return (
        <PublicPageLayout title={item.name} breadcrumbs={breadcrumbs}>
            <div className="grid gap-6">
                {!item.isPublic && (
                    <NkrMessage
                        description={
                            str.contentLibrary.publicContent
                                .previewNotPublicWarning
                        }
                        variant="info"
                    />
                )}
                <PublicContentPageBody content={contentPage.htmlContent} />
            </div>
        </PublicPageLayout>
    );
}
