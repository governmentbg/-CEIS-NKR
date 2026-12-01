import "server-only";

import type {
    PublicationFormAnswerKey,
    PublicationFormAnswers,
    PublicationFormAnswerValue,
    PublicationFormInitialAnswers,
    PublicationFormSchema,
    PublicationFormSection,
} from "../../../domain";
import { parseAnswerKey } from "../../../domain";

// The sections a notice carries about itself rather than about its subject: the
// corrigendum Change block and the contract-modification block. A notice that
// follows another restates its predecessor's account of the concession, never
// its predecessor's own change — a carried BT-758 would make the new notice a
// corrigendum, and a carried modification would announce the previous amendment
// again.
const noticeOwnSectionIds: ReadonlySet<string> = new Set([
    "GR-Change",
    "GR-Modification",
]);

interface CarriedIds {
    readonly nodeIds: Set<string>;
    readonly sectionIds: Set<string>;
}

// The previous notice's answers for every node the target subtype lays out, and
// the row counts of every repeatable it lays out, minus the answers the app owns
// — those are seeded afresh from the register, so a stale value from the
// previous notice must not survive underneath a blank the current profile
// leaves. Nodes under hidden sections are dropped with their sections: the
// author never reaches them and serialization excludes them.
export function buildCarriedOverAnswers(
    previous: PublicationFormAnswers,
    schema: PublicationFormSchema,
    appOwnedKeys: readonly PublicationFormAnswerKey[],
): PublicationFormInitialAnswers {
    const carried = collectCarriedIds(schema);
    const excludedKeys = new Set<string>(appOwnedKeys);

    const values: Record<PublicationFormAnswerKey, PublicationFormAnswerValue> =
        {};
    for (const [key, value] of Object.entries(previous.values) as [
        PublicationFormAnswerKey,
        PublicationFormAnswerValue,
    ][]) {
        if (
            !excludedKeys.has(key) &&
            carried.nodeIds.has(parseAnswerKey(key).nodeId)
        ) {
            values[key] = value;
        }
    }

    const repeatableInstances: Record<string, number> = {};
    for (const [key, count] of Object.entries(previous.repeatableInstances)) {
        if (carried.sectionIds.has(repeatableSectionId(key))) {
            repeatableInstances[key] = count;
        }
    }

    return { values, repeatableInstances };
}

function collectCarriedIds(schema: PublicationFormSchema): CarriedIds {
    const carried: CarriedIds = { nodeIds: new Set(), sectionIds: new Set() };

    const walk = (section: PublicationFormSection): void => {
        if (section.hidden || noticeOwnSectionIds.has(section.id)) {
            return;
        }

        if (section.repeatable) {
            carried.sectionIds.add(section.id);
        }

        for (const child of section.children) {
            if (child.kind === "node") {
                carried.nodeIds.add(child.nodeId);
            } else {
                walk(child.section);
            }
        }
    };

    for (const section of schema.sections) {
        walk(section);
    }

    return carried;
}

// A repeatable instance key is `${sectionId}#${parentInstancePath}`, the shape
// `repeatableInstanceKey` writes.
function repeatableSectionId(key: string): string {
    return key.slice(0, key.indexOf("#"));
}
