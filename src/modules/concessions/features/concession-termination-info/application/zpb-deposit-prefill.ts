import "server-only";

import {
    answerKey,
    getFormSchema,
    type PublicationFormAnswers,
} from "@/building-blocks/publication-forms-shared";
import {
    ConcessionPublicationFormKey,
    getPublishedConcessionFormAnswersHistory,
} from "../../concession-publication";

export interface ZpbDepositPrefill {
    readonly depositName: string | null;
    readonly depositSections: string | null;
    readonly resourceType: string | null;
}

const emptyPrefill: ZpbDepositPrefill = {
    depositName: null,
    depositSections: null,
    resourceType: null,
};

const resourceGroupNodeId = "subsurfaceResourceGroup";

function readText(
    answers: PublicationFormAnswers,
    nodeId: string,
    instancePath?: string,
): string | null {
    const value = answers.values[answerKey(nodeId, instancePath)];
    const text = typeof value === "string" ? value.trim() : "";

    return text === "" ? null : text;
}

export function extractZpbDepositPrefill(
    answers: PublicationFormAnswers,
    resourceGroupLabels: ReadonlyMap<string, string>,
): ZpbDepositPrefill {
    const sectionCount =
        readText(answers, "deposit.hasSection") === "yes"
            ? (answers.repeatableInstances["deposit.sections#0"] ?? 0)
            : 0;
    const sections = Array.from({ length: sectionCount }, (_, index) =>
        readText(answers, "deposit.sections.description", `0.${index}`),
    ).filter((section) => section !== null);

    const resourceGroup = readText(answers, resourceGroupNodeId);

    return {
        depositName: readText(answers, "deposit.description"),
        depositSections: sections.length === 0 ? null : sections.join(", "),
        resourceType:
            readText(answers, "subsurfaceResourceType") ??
            resourceGroupLabels.get(resourceGroup ?? "") ??
            null,
    };
}

// A migrated concession has no published Формуляр, so it starts with nothing
// to prefill and the official fills the three values in by hand.
export async function loadZpbDepositPrefill(
    concessionId: string,
): Promise<ZpbDepositPrefill> {
    const [latest] = await getPublishedConcessionFormAnswersHistory(
        concessionId,
        [ConcessionPublicationFormKey.BgZpbOpenConcessionLot],
    );

    if (!latest) {
        return emptyPrefill;
    }

    const { answers } = latest;

    const schema = await getFormSchema(
        answers.formKey,
        answers.providerVersion,
    );
    const resourceGroupLabels = new Map(
        (schema.nodes[resourceGroupNodeId]?.options ?? []).map((option) => [
            option.value,
            option.label.bg,
        ]),
    );

    return extractZpbDepositPrefill(answers, resourceGroupLabels);
}
