import "server-only";

import { parseDecimalInput } from "@/building-blocks/application/format";
import {
    BgPublicationFormKey,
    type PublicationFormAnswers,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import {
    answerKey,
    materializedInstanceCount,
    repeatableInstanceKey,
} from "@/building-blocks/publication-forms-shared/domain";
// Imported by file path rather than the owning feature's barrel: it already
// depends on the procedure feature, so routing this back-edge through its index
// would make the feature dependency graph cyclic.
import { procedurePublicationReadOnlyRepository } from "../../../procedure-publication/infrastructure/procedure-publication-read-only-repository";

export interface ProcedureConcessionSeedService {
    readonly name: string;
    readonly cpvCode: string;
    readonly priceEur: number;
}

const servicesSectionId = "mainServicesEstimatedPrices";
const rootInstancePath = "0";

// The services are stated only in the national opening notice (bgp001, т. 2.6),
// never on the procedure itself. Above the threshold the procedure opens on an
// eForms notice, and a repeat on its own notice, and neither asks for them, so
// both hand over none. The latest published version is read so a corrigendum's
// changes to the services are the ones handed over. A migrated notice was never
// submitted here, so its imported answers stand in for the submitted ones.
export async function findOpeningNoticeServices(
    procedureId: string,
): Promise<ProcedureConcessionSeedService[]> {
    const publication =
        await procedurePublicationReadOnlyRepository.findLatestPublishedPublication(
            procedureId,
        );

    if (publication?.formKey !== BgPublicationFormKey.ProcedureOpeningNotice) {
        return [];
    }

    const answers = await publicationFormService.getCorrectionBaselineAnswers(
        publication.publicationFormId,
    );

    return answers ? toServices(answers) : [];
}

function toServices(
    answers: PublicationFormAnswers,
): ProcedureConcessionSeedService[] {
    const storedCount =
        answers.repeatableInstances[
            repeatableInstanceKey(servicesSectionId, rootInstancePath)
        ] ?? 0;

    return Array.from(
        { length: materializedInstanceCount({}, storedCount) },
        (_, index) => `${rootInstancePath}.${index}`,
    ).flatMap((instancePath) => {
        const readText = (field: string): string => {
            const value =
                answers.values[
                    answerKey(`${servicesSectionId}.${field}`, instancePath)
                ];

            return typeof value === "string" ? value : "";
        };
        const priceEur = parseDecimalInput(
            readText("estimatedPriceEurExclVat"),
        );

        // The notice cannot be published without a parseable price, so a row
        // without one is not a stated service and there is nothing to carry over.
        return priceEur === null
            ? []
            : [
                  {
                      name: readText("serviceName"),
                      cpvCode: readText("cpvCode"),
                      priceEur,
                  },
              ];
    });
}
