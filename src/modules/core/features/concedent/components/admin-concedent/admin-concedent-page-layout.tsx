import { type Keyword, str } from "@/building-blocks/application/localization";
import PrivatePageLayout from "@/components/page/private-page-layout";
import { AdminConcedentTabs } from "./admin-concedent-tabs";

// The shell every non-profile concedent tab renders: which concedent it belongs
// to, a breadcrumb back to the concedents list, and the tab strip. The profile
// tab keeps its own shell because its edit action lives in the page header.
export function AdminConcedentPageLayout({
    concedentId,
    concedentName,
    titleKeyword,
    children,
}: {
    readonly concedentId: string;
    readonly concedentName: string;
    readonly titleKeyword: Keyword;
    readonly children: React.ReactNode;
}) {
    return (
        <PrivatePageLayout
            breadcrumbs={[
                {
                    label: str.core.workspaces.navigation.concedents,
                    href: "/admin/concedents",
                },
                { text: concedentName },
            ]}
            titleKeyword={titleKeyword}
        >
            <AdminConcedentTabs concedentId={concedentId} />
            {children}
        </PrivatePageLayout>
    );
}
