import "server-only";

import {
    getTranslator,
    type Keyword,
    str,
} from "@/building-blocks/application/localization";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { getActiveConcedentOrganizationsForJointSelection } from "@/modules/core/contract";

export type JointConcedentPickerOption = {
    readonly value: string;
    readonly label: string;
};

const concedentTypeKeywords: Record<ConcedentType, Keyword> = {
    [ConcedentType.State]: str.core.concedents.types.state,
    [ConcedentType.Municipal]: str.core.concedents.types.municipal,
};

// The create dialog's joint-concedent picker, prepared on the server: the
// eligible concedents come from the core contract, and each is labelled with
// its own name and what kind of authority it is, so the author can tell a state
// concedent from a municipal one at the point of choosing. Translated here
// because `ConcedentType` reaches this module through the server-only core
// contract and cannot cross into the client component.
export async function getJointConcedentPickerOptions(
    concedentOrganizationId: string,
): Promise<JointConcedentPickerOption[]> {
    const [options, t] = await Promise.all([
        getActiveConcedentOrganizationsForJointSelection({
            excludeOrganizationId: concedentOrganizationId,
        }),
        getTranslator(),
    ]);

    return options.map((option) => ({
        value: option.organizationId,
        label: `${option.concedentName} (${t(concedentTypeKeywords[option.concedentType])})`,
    }));
}
