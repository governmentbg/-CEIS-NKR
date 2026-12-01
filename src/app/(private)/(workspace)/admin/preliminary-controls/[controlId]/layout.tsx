import {
    PreliminaryControlPageLayout,
    preliminaryControlAuthorizationService,
} from "@/modules/preliminary-control";

export default async function AdminPreliminaryControlLayout({
    children,
    params,
}: Readonly<{
    children: React.ReactNode;
    params: Promise<{ controlId: string }>;
}>) {
    await preliminaryControlAuthorizationService.requirePreliminaryControlManageAll();

    const { controlId } = await params;

    return (
        <PreliminaryControlPageLayout controlId={controlId}>
            {children}
        </PreliminaryControlPageLayout>
    );
}
