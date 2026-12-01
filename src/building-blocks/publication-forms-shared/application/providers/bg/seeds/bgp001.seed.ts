import type {
    PublicationFormAnswerKey,
    PublicationFormAnswerValue,
    PublicationFormCorrigendumSeedData,
    PublicationFormInitialAnswers,
    PublicationFormSeed,
} from "../../../../domain";
import { answerKey } from "../../../../domain";
import {
    buildAdditionalInformationOfficeAddressValues,
    buildConcedentBlockOrganizationValues,
    reviewBodyConstants,
} from "./shared/concedent-block.seed";

// bgp001's appeal section adds the generic чл. 197 deadline sentence to the
// shared review body; the repeat procedure notice states its own deadlines.
const reviewInformationConstants: Record<string, string> = {
    ...reviewBodyConstants,
    "reviewInformation.appealDeadline":
        "10-дневен срок, считано от публикуването в Националния концесионен регистър на обявлението за откриване на процедурата.",
};

export const buildBgp001ConcedentOrganizationValues =
    buildConcedentBlockOrganizationValues;

export function buildBgp001InitialAnswers(
    seed: PublicationFormSeed,
): PublicationFormInitialAnswers {
    const values: Record<PublicationFormAnswerKey, PublicationFormAnswerValue> =
        {};

    for (const [nodeId, constant] of Object.entries(
        reviewInformationConstants,
    )) {
        values[answerKey(nodeId)] = constant;
    }

    if (seed.concedentOrganization) {
        const seeded: Record<PublicationFormAnswerKey, string> = {
            ...buildBgp001ConcedentOrganizationValues(
                seed.concedentOrganization,
            ),
            ...buildAdditionalInformationOfficeAddressValues(
                seed.concedentOrganization,
            ),
        };
        for (const [nodeKey, value] of Object.entries(seeded)) {
            if (value !== "") {
                values[nodeKey as PublicationFormAnswerKey] = value;
            }
        }
    }

    return { values, repeatableInstances: {} };
}

// The change block of a BGP001 corrigendum: the reference to the publication
// being corrected, and nothing else. It is the registry's own construct,
// mirrored on the eForms Change section, and its node is hidden — so a
// corrigendum is told apart from the notice it corrects by its kind and by this
// reference, not by anything the printed notice shows. The corrigendum's
// ordinal and the corrected publication's date are known from the link row and
// are deliberately not duplicated here. See
// docs/adr/0011-bulgarian-procedure-corrigendum.md.
export function buildBgp001CorrigendumChangeAnswers(
    corrigendum: PublicationFormCorrigendumSeedData,
): Record<PublicationFormAnswerKey, string> {
    return {
        [answerKey("change.correctedNoticeVersionIdentifier")]:
            corrigendum.changedNoticeVersionIdentifier,
    };
}

// The answers the app owns for the life of the draft, and therefore the ones the
// editor locks: what the concedent profile keeps refreshed, and the statutory
// review body. Listed from those two sources rather than from every key the
// initial seed writes, so the merely prefilled fields — the
// additional-information office's address — stay editable.
export function buildBgp001ReadOnlyNodeKeys(): readonly PublicationFormAnswerKey[] {
    const managedKeys = [
        ...Object.keys(buildBgp001ConcedentOrganizationValues({ name: "" })),
        ...Object.keys(reviewInformationConstants).map((nodeId) =>
            answerKey(nodeId),
        ),
    ] as PublicationFormAnswerKey[];

    return [...new Set(managedKeys)];
}
