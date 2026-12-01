import { PublicSiteShell } from "@/components";

export default function PublicLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return <PublicSiteShell>{children}</PublicSiteShell>;
}
