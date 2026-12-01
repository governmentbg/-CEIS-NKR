import type { Keyword } from "@/building-blocks/application/localization";
import PrivatePageLayout from "@/components/page/private-page-layout";

// Right-column chrome for every concession step page: the per-page title above
// the step content. Breadcrumbs are deliberately not forwarded — the shared
// breadcrumb and the law/status/threshold badges live in the workspace layout's
// full-width header bar, spanning menu and content.
export function ConcessionPageShell({
    title,
    titleText,
    action,
    children,
}: {
    readonly title?: Keyword;
    /**
     * Already-composed title, for a page whose heading is not a keyword on its
     * own — a publication-form section prefixed with its specification point.
     * Takes precedence over `title`.
     */
    readonly titleText?: string;
    readonly action?: React.ReactNode;
    readonly children: React.ReactNode;
}) {
    return (
        <PrivatePageLayout
            alignStart
            action={action}
            title={titleText}
            titleKeyword={title}
        >
            {children}
        </PrivatePageLayout>
    );
}
