import type {
    PublicationFormAnswerKey,
    PublicationFormAnswerValue,
    PublicationFormInitialAnswers,
} from "../../../../domain";
import { parseAnswerKey } from "../../../../domain";
import { currentEformsSdkVersion } from "../sdk/current-sdk-version";
import {
    type EformsContentNode,
    loadNoticeType,
} from "../sdk/load-notice-type";

// The eForms serialization model is the union over every vendored subtype, so an
// answer the app writes for a node its own subtype does not lay out would still
// be emitted into the XML, and TED rejects a notice for carrying a field its
// notice type forbids. A subtype that derives its seed from a sibling's —
// subtype 14 from 19's, subtype 35 from 32's — therefore narrows what it writes
// to the nodes its own layout declares.
export function collectLaidOutNodeIds(noticeId: string): ReadonlySet<string> {
    const noticeType = loadNoticeType(currentEformsSdkVersion, noticeId);

    if (!noticeType) {
        throw new Error(
            `eForms notice type ${noticeId} for SDK ${currentEformsSdkVersion} is not vendored.`,
        );
    }

    const nodeIds = new Set<string>();
    const walk = (node: EformsContentNode): void => {
        if (node.contentType === "field") {
            nodeIds.add(node.id);
        }
        for (const child of node.content ?? []) {
            walk(child);
        }
    };

    for (const node of noticeType.content) {
        walk(node);
    }

    return nodeIds;
}

export function filterValuesToLaidOutNodes<
    TValue extends PublicationFormAnswerValue,
>(
    values: Readonly<Record<PublicationFormAnswerKey, TValue>>,
    laidOutNodeIds: ReadonlySet<string>,
): Record<PublicationFormAnswerKey, TValue> {
    const filtered: Record<PublicationFormAnswerKey, TValue> = {};

    for (const [key, value] of Object.entries(values) as [
        PublicationFormAnswerKey,
        TValue,
    ][]) {
        if (laidOutNodeIds.has(parseAnswerKey(key).nodeId)) {
            filtered[key] = value;
        }
    }

    return filtered;
}

export function filterInitialAnswersToLaidOutNodes(
    initialAnswers: PublicationFormInitialAnswers,
    laidOutNodeIds: ReadonlySet<string>,
): PublicationFormInitialAnswers {
    return {
        values: filterValuesToLaidOutNodes(
            initialAnswers.values,
            laidOutNodeIds,
        ),
        repeatableInstances: initialAnswers.repeatableInstances,
    };
}
