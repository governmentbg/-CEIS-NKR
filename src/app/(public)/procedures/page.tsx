import {
    buildPageMetadata,
    str,
} from "@/building-blocks/application/localization";
import { toSingleValueSearchParams } from "@/building-blocks/domain/pagination";
import PublicPageLayout from "@/components/page/public-page-layout";
import {
    type PublicProcedureFilterCriteria,
    PublicProceduresRegister,
    parsePublicProcedureFilters,
} from "@/modules/public-procedures";
import {
    confirmSubscriptionAction,
    SubscribeButton,
    type SubscribeToNewProceduresFormInput,
    subscribeToNewProceduresAction,
} from "@/modules/subscriptions";

// Date-range fields are deliberately dropped: a saved subscription notifies on
// procedures newly published each day, so a frozen date range from the moment
// of subscribing would make no sense combined with that rolling window.
function toNewProceduresFilterInput(
    criteria: PublicProcedureFilterCriteria,
): SubscribeToNewProceduresFormInput["filters"] {
    return {
        concessionName: criteria.concessionName,
        concedentName: criteria.concedentName,
        concessionKinds: criteria.concessionKinds
            ? [...criteria.concessionKinds]
            : undefined,
        procedureTypes: criteria.procedureTypes
            ? [...criteria.procedureTypes]
            : undefined,
        subjectTypes: criteria.subjectTypes
            ? [...criteria.subjectTypes]
            : undefined,
        isAboveEuropeanThreshold: criteria.isAboveEuropeanThreshold,
    };
}

export function generateMetadata() {
    return buildPageMetadata(str.core.nav.procedures);
}

export default async function ProceduresPage({
    searchParams,
}: Readonly<{
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
    const resolvedSearchParams = await searchParams;
    const singleValueSearchParams =
        toSingleValueSearchParams(resolvedSearchParams);
    const filters = toNewProceduresFilterInput(
        parsePublicProcedureFilters(singleValueSearchParams),
    );

    return (
        <PublicPageLayout
            titleKeyword={str.core.nav.procedures}
            breadcrumbs={[
                { href: "/", label: str.core.start },
                { label: str.core.nav.procedures },
            ]}
        >
            <PublicProceduresRegister
                actions={
                    <SubscribeButton
                        confirmAction={confirmSubscriptionAction}
                        extraInput={{ filters }}
                        promptKeyword={str.subscriptions.newProcedures.prompt}
                        subscribeAction={subscribeToNewProceduresAction}
                        titleKeyword={str.subscriptions.newProcedures.title}
                    />
                }
                searchParams={singleValueSearchParams}
            />
        </PublicPageLayout>
    );
}
