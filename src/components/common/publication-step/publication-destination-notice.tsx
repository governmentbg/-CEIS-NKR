import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-client";
import { NkrMessage } from "@/components/common/nkr-message";

export type PublicationDestination = "ted" | "registry";

interface PublicationDestinationCopy {
    readonly tedDestinationDescription: Keyword;
    readonly registryDestinationDescription: Keyword;
}

const destinationTitles: Record<PublicationDestination, Keyword> = {
    ted: str.publicationStep.tedDestinationTitle,
    registry: str.publicationStep.registryDestinationTitle,
};

export function publicationDestinationDescription(
    copy: PublicationDestinationCopy,
    destination: PublicationDestination,
): Keyword {
    const descriptions: Record<PublicationDestination, Keyword> = {
        ted: copy.tedDestinationDescription,
        registry: copy.registryDestinationDescription,
    };

    return descriptions[destination];
}

export function PublicationDestinationNotice({
    copy,
    destination,
}: {
    readonly copy: PublicationDestinationCopy;
    readonly destination: PublicationDestination;
}) {
    return (
        <NkrMessage
            description={publicationDestinationDescription(copy, destination)}
            title={destinationTitles[destination]}
            variant="warning"
        />
    );
}
