import { PublicSiteShell } from "@/components";

export default function PreviewLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return <PublicSiteShell>{children}</PublicSiteShell>;
}
