import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { toSingleValueSearchParams } from "@/building-blocks/domain/pagination";
import PublicPageLayout from "@/components/page/public-page-layout";
import {
    type PublicConcessionFilterCriteria,
    PublicConcessionsRegister,
    parsePublicConcessionFilters,
} from "@/modules/public-concessions";
import {
    confirmSubscriptionAction,
    SubscribeButton,
    type SubscribeToNewConcessionsFormInput,
    subscribeToNewConcessionsAction,
} from "@/modules/subscriptions";

// Date-range fields are deliberately dropped: a saved subscription notifies on
// concessions newly published each day, so a frozen date range from the moment
// of subscribing would make no sense combined with that rolling window.
function toNewConcessionsFilterInput(
    criteria: PublicConcessionFilterCriteria,
): SubscribeToNewConcessionsFormInput["filters"] {
    return {
        concessionName: criteria.concessionName,
        concedentName: criteria.concedentName,
        concessionaireName: criteria.concessionaireName,
        concessionKinds: criteria.concessionKinds
            ? [...criteria.concessionKinds]
            : undefined,
        subjectTypes: criteria.subjectTypes
            ? [...criteria.subjectTypes]
            : undefined,
        districtIds: criteria.districtIds
            ? [...criteria.districtIds]
            : undefined,
        municipalityIds: criteria.municipalityIds
            ? [...criteria.municipalityIds]
            : undefined,
        settlementIds: criteria.settlementIds
            ? [...criteria.settlementIds]
            : undefined,
        isAboveEuropeanThreshold: criteria.isAboveEuropeanThreshold,
        hasRelatedProcedure: criteria.hasRelatedProcedure,
    };
}

export function generateMetadata() {
    return buildPageMetadata(str.core.nav.concessions);
}

export default async function ConcessionsPage({
    searchParams,
}: Readonly<{
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
    const resolvedSearchParams = await searchParams;
    const singleValueSearchParams =
        toSingleValueSearchParams(resolvedSearchParams);
    const filters = toNewConcessionsFilterInput(
        parsePublicConcessionFilters(singleValueSearchParams),
    );

    return (
        <PublicPageLayout
            titleKeyword={str.core.nav.concessions}
            breadcrumbs={[
                { href: "/", label: str.core.start },
                { label: str.core.nav.concessions },
            ]}
        >
            <PublicConcessionsRegister
                actions={
                    <SubscribeButton
                        confirmAction={confirmSubscriptionAction}
                        extraInput={{ filters }}
                        promptKeyword={str.subscriptions.newConcessions.prompt}
                        subscribeAction={subscribeToNewConcessionsAction}
                        titleKeyword={str.subscriptions.newConcessions.title}
                    />
                }
                searchParams={singleValueSearchParams}
            />
        </PublicPageLayout>
    );
}
