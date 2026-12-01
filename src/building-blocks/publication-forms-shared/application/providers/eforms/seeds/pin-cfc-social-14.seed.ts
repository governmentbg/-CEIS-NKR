import type {
    ConcedentOrganizationSeedData,
    PublicationFormAnswerKey,
    PublicationFormInitialAnswers,
    PublicationFormSeed,
} from "../../../../domain";
import {
    buildCn19ConcedentOrganizationValues,
    buildCn19InitialAnswers,
} from "./cn-19.seed";
import {
    collectLaidOutNodeIds,
    filterInitialAnswersToLaidOutNodes,
    filterValuesToLaidOutNodes,
} from "./subtype-laid-out-answers";

// Subtype 14 seeds what the concession notice seeds — the concedent
// organisation, the fixed review body and the buyer and review references, all
// on rows at the same paths — narrowed to the nodes its own layout declares.
// Nothing the subtype-19 seed writes is missing from subtype 14 today, so the
// filter is a guard against the two layouts drifting apart rather than a
// change (docs/adr/0032-zk-light-regime-social-services-notices.md).
const laidOutNodeIds = collectLaidOutNodeIds("14");

export function buildPinCfcSocial14ConcedentOrganizationValues(
    organization: ConcedentOrganizationSeedData,
): Record<PublicationFormAnswerKey, string> {
    return filterValuesToLaidOutNodes(
        buildCn19ConcedentOrganizationValues(organization),
        laidOutNodeIds,
    );
}

export function buildPinCfcSocial14InitialAnswers(
    seed: PublicationFormSeed,
): PublicationFormInitialAnswers {
    return filterInitialAnswersToLaidOutNodes(
        buildCn19InitialAnswers(seed),
        laidOutNodeIds,
    );
}

// Every answer the seed prefills is the app's, as on the concession notice.
export function buildPinCfcSocial14ReadOnlyNodeKeys(): readonly PublicationFormAnswerKey[] {
    const seededKeys = [
        ...Object.keys(
            buildPinCfcSocial14ConcedentOrganizationValues({ name: "" }),
        ),
        ...Object.keys(buildPinCfcSocial14InitialAnswers({}).values),
    ] as PublicationFormAnswerKey[];

    return [...new Set(seededKeys)];
}
