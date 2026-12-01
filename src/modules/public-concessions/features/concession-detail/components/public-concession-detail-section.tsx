export function PublicConcessionDetailSection({
    id,
    title,
    children,
}: {
    readonly id: string;
    readonly title: string;
    readonly children: React.ReactNode;
}) {
    return (
        <section className="grid gap-4" id={id}>
            <h2 className="font-semibold text-blue-900 text-xl">{title}</h2>
            {children}
        </section>
    );
}
