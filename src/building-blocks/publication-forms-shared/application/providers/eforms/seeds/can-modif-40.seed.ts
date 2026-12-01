import type {
    PublicationFormAnswerKey,
    PublicationFormAnswerValue,
    PublicationFormInitialAnswers,
    PublicationFormSeed,
} from "../../../../domain";
import { answerKey, repeatableInstanceKey } from "../../../../domain";
import {
    canModif40InstancePath,
    canModif40StructuralInstanceCounts,
} from "../subtypes/can-modif-40.rows";
import {
    buildCan32ConcedentOrganizationValues,
    buildCan32InitialAnswers,
} from "./can-32.seed";

const {
    buyer: buyerInstancePath,
    contractModification: contractModificationInstancePath,
} = canModif40InstancePath;

// The buyer facts subtype 32 seeds and subtype 40 does not lay out: a
// modification notice names the buyer but does not restate its legal type or the
// activity it exercises.
const seededNodeIdsNotLaidOutBySubtype40 = [
    "BT-11-Procedure-Buyer",
    "BT-740-Procedure-Buyer",
] as const;

const contractModificationInstanceCount =
    canModif40StructuralInstanceCounts["GR-ContractModification"];

// The notice this modification notice changes, as TED identifies a notice
// version: the previous publication's notice identifier plus its version
// number. Seeded once at creation rather than bound from a source, because it is
// a fact about this notice and not about the concession — a concession
// accumulates one amendment notice per applied amendment, each citing its own
// predecessor, and a per-concession binding would re-resolve every one of them
// to whichever notice is the latest today.
const changedNoticeIdentifierKey = answerKey(
    "BT-1501(n)-Contract",
    contractModificationInstancePath,
);

// The modification's legal ground, seeded from the publication row that recorded
// it at creation — the same decision that routed the notice here — rather than
// asked of the author, who could otherwise state a ground the register's routing
// did not (docs/adr/0013-concession-amendment-publication-forms.md).
const modificationJustificationKey = answerKey(
    "BT-200-Contract",
    contractModificationInstancePath,
);

export function buildCanModif40InitialAnswers(
    seed: PublicationFormSeed,
): PublicationFormInitialAnswers {
    const shared = buildCan32InitialAnswers(seed);
    const values: Record<PublicationFormAnswerKey, PublicationFormAnswerValue> =
        { ...shared.values };

    for (const nodeId of seededNodeIdsNotLaidOutBySubtype40) {
        delete values[answerKey(nodeId, buyerInstancePath)];
    }

    // Left alone when the seed carries none: a save re-asserts the app's own
    // answers from an empty seed, so writing a blank here would clear the
    // reference — or the ground — the create stored.
    if (seed.previousNoticeVersionIdentifier) {
        values[changedNoticeIdentifierKey] =
            seed.previousNoticeVersionIdentifier;
    }

    if (seed.modificationJustificationCode) {
        values[modificationJustificationKey] =
            seed.modificationJustificationCode;
    }

    return {
        values,
        repeatableInstances: {
            ...shared.repeatableInstances,
            [repeatableInstanceKey("GR-ContractModification", "0")]:
                contractModificationInstanceCount,
        },
    };
}

// Every answer this seed prefills is owned by the app, as on the award notice,
// plus the reference to the notice being changed and the modification's ground —
// both stored rather than resolved, so they are named here instead of appearing
// in the seeded set an empty seed produces.
export function buildCanModif40ReadOnlyNodeKeys(): readonly PublicationFormAnswerKey[] {
    const seededKeys = [
        ...Object.keys(buildCan32ConcedentOrganizationValues({ name: "" })),
        ...Object.keys(buildCanModif40InitialAnswers({}).values),
        changedNoticeIdentifierKey,
        modificationJustificationKey,
    ] as PublicationFormAnswerKey[];

    return [...new Set(seededKeys)];
}
