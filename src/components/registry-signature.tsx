import Image from "next/image";
import { getTranslator, str } from "@/building-blocks/application/localization";

export async function RegistrySignature() {
    const t = await getTranslator();
    const agencyEmail = t(str.core.institutionalFooter.agencyEmail);

    return (
        <div className="flex items-start gap-3 ">
            <Image
                src="/ms-emblem.png"
                alt=""
                width={67}
                height={76}
                className="mt-1 h-12 w-auto shrink-0"
            />
            <div className="min-w-0 leading-none">
                <p className="text-[10px] leading-3 text-slate-500">
                    {t(str.core.institutionalFooter.ministry)}
                </p>
                <p className="mt-0.5 text-[10px] leading-3 text-slate-500">
                    {t(str.core.institutionalFooter.agency)}
                </p>
                <p className="mt-0.5 text-[10px] leading-3 text-slate-500">
                    <a
                        href={`mailto:${agencyEmail}`}
                        className="hover:text-[#16486f] hover:underline"
                    >
                        {agencyEmail}
                    </a>
                </p>
                <p className="mt-1 text-[13px] font-extrabold leading-4 tracking-wide text-[#16486f]">
                    {t(str.core.institutionalFooter.registrySystem)}
                </p>
                <p className="text-[10px] font-semibold leading-3 text-slate-500">
                    {t(str.core.institutionalFooter.centralInformationSystem)}
                </p>
            </div>
        </div>
    );
}
