import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createProcedureAction } from "../../../procedure/application/create-procedure/create-procedure.action";
import { createProcedureAmendmentAction } from "../../../procedure/application/create-procedure-amendment/create-procedure-amendment.action";
import { answerStandardRegimeSubject } from "../../../procedure/tests/integration/procedure-initial-data-factory";
import { procedureTestingRepository } from "../../../procedure/tests/integration/procedure-testing-repository";
import {
    createProcedureCorrigendumAction,
    createProcedurePublicationAction,
} from "../../../procedure-publication";
import { generateAmendmentDecisionDocumentAction } from "../../application/generate-amendment-decision-document/generate-amendment-decision-document.action";
import { updateAmendmentDecisionDataAction } from "../../application/update-amendment-decision-data/update-amendment-decision-data.action";
import type { UpdateAmendmentDecisionDataFormInput } from "../../application/update-amendment-decision-data/update-amendment-decision-data.validation";
import { AmendmentDecisionLegalBasis } from "../../domain/amendment-decision-legal-basis";
import { amendmentDecisionTestingRepository } from "./amendment-decision-testing-repository";

// Builds an amendment decision the way production does: a concedent officer
// creates a procedure, the procedure reaches OPEN (set directly -
// the real path is the full TED publication flow), and the amendment copy is
// created through the real Server Action, which seeds the DRAFT decision.

export type AmendmentDecisionFixture = {
    readonly organizationId: string;
    readonly employeeUserId: string;
    readonly originalProcedureId: string;
    readonly amendmentProcedureId: string;
    readonly amendmentDecisionId: string;
    readonly concessionName: string;
    readonly procedureOfficialId: string;
};

export async function createDraftAmendmentDecision(options: {
    readonly namePrefix: string;
    readonly concedentType?: ConcedentType;
    /** Set to false to build the state a decision cannot be generated from. */
    readonly withOriginalPublication?: boolean;
    /**
     * Below the threshold a decision version renders the amendment's own
     * corrigendum, so one is created unless this is false.
     */
    readonly withCorrigendum?: boolean;
    readonly isAboveEuropeanThreshold?: boolean;
}): Promise<AmendmentDecisionFixture> {
    const concedent = await createConcedent({
        organizationName: uniqueName(`${options.namePrefix} Organization`),
        concedentName: uniqueName(`${options.namePrefix} Concedent`),
        concedentType: options.concedentType,
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);

    const concessionName = uniqueName(`${options.namePrefix} Concession`);
    const createResult = await createProcedureAction({
        concessionName,
        isAboveEuropeanThreshold: options.isAboveEuropeanThreshold ?? false,
        jointConcedentOrganizationIds: [],
    });
    expectSuccessResult(createResult);
    const originalProcedureId = createResult.value.procedureId;
    if (options.isAboveEuropeanThreshold) {
        await answerStandardRegimeSubject(originalProcedureId);
    }

    // An amended procedure is one that reached the register, so it owns a
    // publication — which is also what its amendment's decision versions are
    // generated against below the European threshold. The notice is created
    // while the procedure is still a draft, as in production.
    if (options.withOriginalPublication ?? true) {
        const publicationResult = await createProcedurePublicationAction({
            procedureId: originalProcedureId,
        });
        expectSuccessResult(publicationResult);
    }

    const procedureOfficialId = uniqueName("PROC").replace(" ", "-");
    await procedureTestingRepository.markOpenForSubmission(
        originalProcedureId,
        procedureOfficialId,
    );

    const amendmentResult = await createProcedureAmendmentAction({
        procedureId: originalProcedureId,
    });
    expectSuccessResult(amendmentResult);
    const amendmentProcedureId = amendmentResult.value.amendmentId;

    if (
        (options.withOriginalPublication ?? true) &&
        (options.withCorrigendum ?? true) &&
        !options.isAboveEuropeanThreshold
    ) {
        await amendmentDecisionTestingRepository.markProcedurePublicationPublished(
            originalProcedureId,
        );
        const corrigendumResult = await createProcedureCorrigendumAction({
            procedureId: amendmentProcedureId,
        });
        expectSuccessResult(corrigendumResult);
    }

    const amendmentDecision =
        await amendmentDecisionTestingRepository.findByProcedureId(
            amendmentProcedureId,
        );
    if (!amendmentDecision) {
        throw new Error("Expected an amendment decision to be created.");
    }

    return {
        organizationId: concedent.organizationId,
        employeeUserId: concedent.employeeUserId,
        originalProcedureId,
        amendmentProcedureId,
        amendmentDecisionId: amendmentDecision.id,
        concessionName,
        procedureOfficialId,
    };
}

export const validFactualCircumstances =
    "В обявлението за откриване е допусната техническа грешка в срока за получаване на оферти.";
export const validSignatoryName = "Иван Петров";

export function buildUpdateAmendmentDecisionDataInput(
    amendmentDecisionId: string,
    overrides: Partial<UpdateAmendmentDecisionDataFormInput> = {},
): UpdateAmendmentDecisionDataFormInput {
    return {
        amendmentDecisionId,
        legalBasisCorrection: [AmendmentDecisionLegalBasis.Art79_4_5],
        additionalLegalBasis: null,
        factualCircumstances: validFactualCircumstances,
        hasDocumentationChanges: false,
        documentationChanges: [],
        additionalDispositiveItems: [],
        signatoryName: validSignatoryName,
        ...overrides,
    };
}

export async function reachReadyForDownload(
    amendmentDecisionId: string,
    overrides: Partial<UpdateAmendmentDecisionDataFormInput> = {},
): Promise<void> {
    const result = await updateAmendmentDecisionDataAction(
        buildUpdateAmendmentDecisionDataInput(amendmentDecisionId, overrides),
    );
    expectSuccessResult(result);
}

export async function reachReadyForSign(
    amendmentDecisionId: string,
    overrides: Partial<UpdateAmendmentDecisionDataFormInput> = {},
): Promise<void> {
    await reachReadyForDownload(amendmentDecisionId, overrides);

    const generateResult = await generateAmendmentDecisionDocumentAction({
        amendmentDecisionId,
    });
    expectSuccessResult(generateResult);
}
