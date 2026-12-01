import type {
    ConcedentOrganizationSeedData,
    PublicationFormAnswerKey,
    PublicationFormInitialAnswers,
    PublicationFormSeed,
} from "../../../../domain";
import {
    buildCan32ConcedentOrganizationValues,
    buildCan32InitialAnswers,
} from "./can-32.seed";
import {
    collectLaidOutNodeIds,
    filterInitialAnswersToLaidOutNodes,
    filterValuesToLaidOutNodes,
} from "./subtype-laid-out-answers";

// Subtype 35 seeds what the award notice seeds — the three organisations, the
// buyer and review references and the result section's technical wiring, all
// on rows at the same paths — narrowed to the nodes its own layout declares.
// Subtype 35's field set is subtype 32's minus the GPA coverage statement
// (BT-115-Lot), which the award notice leaves to the author, so the filter is a
// guard against the two layouts drifting apart rather than a change
// (docs/adr/0032-zk-light-regime-social-services-notices.md).
const laidOutNodeIds = collectLaidOutNodeIds("35");

export function buildCanSocial35ConcedentOrganizationValues(
    organization: ConcedentOrganizationSeedData,
): Record<PublicationFormAnswerKey, string> {
    return filterValuesToLaidOutNodes(
        buildCan32ConcedentOrganizationValues(organization),
        laidOutNodeIds,
    );
}

export function buildCanSocial35InitialAnswers(
    seed: PublicationFormSeed,
): PublicationFormInitialAnswers {
    return filterInitialAnswersToLaidOutNodes(
        buildCan32InitialAnswers(seed),
        laidOutNodeIds,
    );
}

// Every answer the seed prefills is the app's, as on the award notice.
export function buildCanSocial35ReadOnlyNodeKeys(): readonly PublicationFormAnswerKey[] {
    const seededKeys = [
        ...Object.keys(
            buildCanSocial35ConcedentOrganizationValues({ name: "" }),
        ),
        ...Object.keys(buildCanSocial35InitialAnswers({}).values),
    ] as PublicationFormAnswerKey[];

    return [...new Set(seededKeys)];
}
