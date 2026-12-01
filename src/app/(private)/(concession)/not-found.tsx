import { Header, InstitutionalFooter, NotFoundContent } from "@/components";

export default function ConcessionNotFound() {
    return (
        <div className="flex flex-1 flex-col">
            <Header navLinks={[]} navLinksRightAligned={true} />
            <main className="flex w-full flex-1 flex-col items-center justify-center gap-4 p-6">
                <NotFoundContent />
            </main>
            <InstitutionalFooter />
        </div>
    );
}
