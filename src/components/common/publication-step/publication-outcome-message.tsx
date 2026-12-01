import type { Keyword } from "@/building-blocks/application/localization";
import { NkrMessage } from "@/components/common/nkr-message";

export interface PublicationOutcomeCopy {
    readonly awaitingTitle: Keyword;
    readonly awaitingTedDescription: Keyword;
    readonly awaitingRegistryDescription: Keyword;
    readonly publishedTitle: Keyword;
    readonly publishedTedDescription: Keyword;
    readonly publishedRegistryDescription: Keyword;
}

// Shown once the publication has left the operator's hands: the step no longer
// offers a checklist, only what happened to the form that was handed over. The
// copy is always the caller's, so no module inherits another's wording.
export function PublicationOutcomeMessage({
    copy,
    isPublishedByTed,
    isAwaitingPublisher,
}: {
    readonly copy: PublicationOutcomeCopy;
    readonly isPublishedByTed: boolean;
    readonly isAwaitingPublisher: boolean;
}) {
    return (
        <NkrMessage
            description={publicationOutcomeDescription(
                copy,
                isAwaitingPublisher,
                isPublishedByTed,
            )}
            title={
                isAwaitingPublisher ? copy.awaitingTitle : copy.publishedTitle
            }
            variant={isAwaitingPublisher ? "info" : "success"}
        />
    );
}

// Only notices bound for TED name TED as the publisher; the ones published with
// a Bulgarian form inside the registry itself must not.
function publicationOutcomeDescription(
    copy: PublicationOutcomeCopy,
    isAwaitingPublisher: boolean,
    isPublishedByTed: boolean,
): Keyword {
    if (isAwaitingPublisher) {
        return isPublishedByTed
            ? copy.awaitingTedDescription
            : copy.awaitingRegistryDescription;
    }

    return isPublishedByTed
        ? copy.publishedTedDescription
        : copy.publishedRegistryDescription;
}
