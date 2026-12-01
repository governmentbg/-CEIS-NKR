import { Header, InstitutionalFooter } from "@/components";

export default async function AccountLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <div className="flex flex-1 flex-col">
            <Header navLinks={[]} navLinksRightAligned={true} />
            <main className="flex w-full flex-1 flex-col">{children}</main>
            <InstitutionalFooter />
        </div>
    );
}
