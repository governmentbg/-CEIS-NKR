"use client";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";

function DecisionSigningSection({
    downloadButton,
    children,
}: {
    readonly downloadButton?: React.ReactNode;
    readonly children: React.ReactNode;
}) {
    const t = useTranslator();

    return (
        <section className="grid gap-4 border-b border-slate-200 pb-6 last:border-b-0">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="font-bold">
                    {t(str.procedures.decision.signing.sectionTitle)}
                </h2>
                {downloadButton}
            </div>
            {children}
        </section>
    );
}

export { DecisionSigningSection };
