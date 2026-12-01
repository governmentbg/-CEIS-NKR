import Link from "next/link";

import { getTranslator, str } from "@/building-blocks/application/localization";
import PageContent from "@/components/page/page-content";
import { PageTitle } from "@/components/page/page-title";
import { PublicRegisterLandingSearch } from "@/components/public-register/public-register-landing-search";
import { LatestNewsSection } from "@/modules/news";
import { PublicConcessionSearchPanel } from "@/modules/public-concessions";
import { PublicProcedureSearchPanel } from "@/modules/public-procedures";

// No `generateMetadata`: the root layout's title template appends the product
// name, so naming this page after the product would render it twice. The
// layout's `default` already titles the home page correctly.

export default async function Home() {
    const t = await getTranslator();

    return (
        <>
            <PageContent>
                <div className="flex justify-between gap-3 flex-col md:flex-row">
                    <div className="w-full max-w-144.5">
                        <PageTitle
                            titleKeyword={str.core.productName}
                            className="text-blue-500"
                        />
                        <div className="mt-10 flex flex-col gap-4 text-base font-semibold leading-5">
                            <p>{t(str.core.landing.introPurpose)}</p>
                            <p>{t(str.core.landing.introCapabilities)}</p>
                        </div>
                        <Link
                            href="/about"
                            className="mt-10 inline-block font-bold text-blue-500 underline underline-offset-2"
                        >
                            {t(str.core.landing.readMore)}
                        </Link>
                    </div>
                    {/* The two panels come from read-model modules that may not
                        import one another, so they meet here rather than inside
                        the tab shell. */}
                    <PublicRegisterLandingSearch
                        proceduresPanel={<PublicProcedureSearchPanel />}
                        concessionsPanel={<PublicConcessionSearchPanel />}
                    />
                </div>
            </PageContent>
            <LatestNewsSection />
        </>
    );
}
