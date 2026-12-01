import Link from "next/link";

import { getTranslator, str } from "@/building-blocks/application/localization";
import { RegistrySignature } from "./registry-signature";

export async function InstitutionalFooter({
    variant = "page",
}: {
    variant?: "compact" | "page";
}) {
    const t = await getTranslator();
    const assistance = t(str.core.institutionalFooter.assistance);
    const copyright = t(str.core.institutionalFooter.copyright);
    const feedback = t(str.core.institutionalFooter.feedback);
    const privacyPolicy = t(str.core.institutionalFooter.privacyPolicy);

    const systemPageLinks = (
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            <Link className="hover:text-[#2b5279]" href="/privacy">
                {privacyPolicy}
            </Link>
            <Link className="hover:text-[#2b5279]" href="/accessibility">
                {assistance}
            </Link>
            <Link className="hover:text-[#2b5279]" href="/feedback">
                {feedback}
            </Link>
        </div>
    );

    if (variant === "compact") {
        return (
            <footer className="text-xs leading-4 text-slate-500">
                <div className="mb-2 h-px w-36 bg-slate-400" />
                <p>{copyright}</p>
                {systemPageLinks}
            </footer>
        );
    }

    return (
        <footer className="pt-10 pb-5 flex flex-wrap justify-center gap-8">
            <RegistrySignature />
            <div className="text-xs leading-4 text-slate-500">
                <p>{copyright}</p>
                {systemPageLinks}
            </div>
        </footer>
    );
}
