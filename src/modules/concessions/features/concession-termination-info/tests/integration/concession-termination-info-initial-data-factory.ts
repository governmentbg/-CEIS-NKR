import { documentService } from "@/building-blocks/document";
import {
    ConcessionLaw,
    type SpecialConcessionLaw,
} from "@/building-blocks/domain/concession-law";
import type { PublicationFormAnswerValue } from "@/building-blocks/publication-forms-shared";
import { expectSuccessResult } from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import {
    attachPublishedConcessionPublication,
    completeSpecialLawConcessionData,
    createConcessionOfficer,
    createSpecialLawConcession,
    forceOpenConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { ConcessionPublicationFormKey } from "../../../concession-publication/domain/concession-publication-form-key";
import { attachConcessionTerminationInfoSignedDocumentAction } from "../../application/attach-concession-termination-info-signed-document/attach-concession-termination-info-signed-document.action";
import { createConcessionTerminationInfoAction } from "../../application/create-concession-termination-info/create-concession-termination-info.action";
import { generateConcessionTerminationInfoDocumentAction } from "../../application/generate-concession-termination-info-document/generate-concession-termination-info-document.action";
import { publishConcessionTerminationInfoAction } from "../../application/publish-concession-termination-info/publish-concession-termination-info.action";
import { updateConcessionTerminationInfoDataAction } from "../../application/update-concession-termination-info-data/update-concession-termination-info-data.action";
import type {
    UpdateZpbTerminationInfoDataFormInput,
    UpdateZuchkTerminationInfoDataFormInput,
} from "../../application/update-concession-termination-info-data/update-concession-termination-info-data.validation";
import { ConcessionTerminationBreachingParty } from "../../domain/concession-termination-breaching-party";
import { ConcessionTerminationLegalBasis } from "../../domain/concession-termination-legal-basis";

// An officer and an open concession under the given law. A special-law
// register holds no contract data: Sections I and II read it off the
// concession's published notices, which a test attaches itself.
export async function createOpenConcessionForTerminationInfo(
    law: SpecialConcessionLaw = ConcessionLaw.Zpb,
): Promise<{
    readonly organizationId: string;
    readonly concessionId: string;
    readonly concedentName: string;
}> {
    const concedentName = uniqueName("Termination Info Concedent");
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("Termination Info Organization"),
        concedentName,
    });
    const { concessionId } = await createSpecialLawConcession({
        concedentOrganizationId: organizationId,
        law,
        concessionName: uniqueName("Концесия с информация за прекратяване"),
    });
    await completeSpecialLawConcessionData({ concessionId });
    await forceOpenConcession({ concessionId });

    return { organizationId, concessionId, concedentName };
}

// The concession's published ЗПБ Формуляр, with a real form behind it holding
// the given answers, which the termination information reads Sections I and
// II and prefills Section I.2 from.
export async function attachPublishedZpbForm(options: {
    readonly concessionId: string;
    readonly values: Readonly<Record<string, PublicationFormAnswerValue>>;
    readonly repeatableInstances?: Readonly<Record<string, number>>;
}): Promise<void> {
    await attachPublishedConcessionPublication({
        ...options,
        formKey: ConcessionPublicationFormKey.BgZpbOpenConcessionLot,
        law: ConcessionLaw.Zpb,
    });
}

export function buildZpbFormInput(
    terminationInfoId: string,
    overrides: Partial<UpdateZpbTerminationInfoDataFormInput> = {},
): UpdateZpbTerminationInfoDataFormInput {
    return {
        terminationInfoId,
        depositName: "Находище „Черни връх“",
        depositSections: "Север",
        resourceType: "строителни материали",
        terminationDate: new Date("2026-08-01T00:00:00.000Z"),
        legalBasis: ConcessionTerminationLegalBasis.MutualAgreement,
        otherContractualBasis: null,
        additionalInformation: null,
        signatoryName: "Иван Петров",
        actName: "Заповед",
        actNumber: "РД-16-120",
        actDate: new Date("2026-07-20T00:00:00.000Z"),
        stateEnterpriseOtherCondition: null,
        otherBasis: null,
        objectAcceptanceDate: new Date("2026-08-10T00:00:00.000Z"),
        handoverProtocolNumber: "12",
        handoverProtocolDate: new Date("2026-08-12T00:00:00.000Z"),
        ...overrides,
    };
}

export function buildZuchkFormInput(
    terminationInfoId: string,
    overrides: Partial<UpdateZuchkTerminationInfoDataFormInput> = {},
): UpdateZuchkTerminationInfoDataFormInput {
    return {
        terminationInfoId,
        terminationDate: new Date("2026-08-01T00:00:00.000Z"),
        legalBasis: ConcessionTerminationLegalBasis.ContractBreach,
        otherContractualBasis: null,
        additionalInformation: null,
        signatoryName: "Мария Иванова",
        breachingParty: ConcessionTerminationBreachingParty.Concessionaire,
        otherLegalBasis: null,
        ...overrides,
    };
}

export async function createTerminationInfo(
    concessionId: string,
): Promise<string> {
    const result = await createConcessionTerminationInfoAction({
        concessionId,
    });
    expectSuccessResult(result);

    return result.value.terminationInfoId;
}

// A ЗПБ record saved and generated once, so a signed file can be attached.
export async function createReadyForSignTerminationInfo(): Promise<{
    readonly concessionId: string;
    readonly organizationId: string;
    readonly terminationInfoId: string;
}> {
    const { concessionId, organizationId } =
        await createOpenConcessionForTerminationInfo();
    const terminationInfoId = await createTerminationInfo(concessionId);

    expectSuccessResult(
        await updateConcessionTerminationInfoDataAction(
            buildZpbFormInput(terminationInfoId),
        ),
    );
    expectSuccessResult(
        await generateConcessionTerminationInfoDocumentAction({
            terminationInfoId,
        }),
    );

    return { concessionId, organizationId, terminationInfoId };
}

export async function uploadSignedDocument(options: {
    readonly scopeId: string | null;
    readonly contentType?: string;
    readonly sizeBytes?: number;
}): Promise<string> {
    const body =
        options.sizeBytes == null
            ? Buffer.from("signed termination information")
            : Buffer.alloc(options.sizeBytes);
    const result = await documentService.createGeneratedDocument({
        body,
        name: "signed-termination-information.pdf",
        contentType: options.contentType ?? "application/pdf",
        scopeId: options.scopeId,
    });
    expectSuccessResult(result);

    return result.value.documentId;
}

// A published record on a concession the public register shows: the published
// ЗПБ Формуляр is the award notice its visibility is rooted at.
export async function createPublishedTerminationInfo(): Promise<{
    readonly concessionId: string;
    readonly terminationInfoId: string;
    readonly signedDocumentId: string;
}> {
    const { concessionId, terminationInfoId } =
        await createReadyForSignTerminationInfo();
    await attachPublishedZpbForm({ concessionId, values: {} });
    const signedDocumentId = await uploadSignedDocument({
        scopeId: terminationInfoId,
    });
    expectSuccessResult(
        await attachConcessionTerminationInfoSignedDocumentAction({
            terminationInfoId,
            signedDocumentId,
        }),
    );
    expectSuccessResult(
        await publishConcessionTerminationInfoAction({ terminationInfoId }),
    );

    return { concessionId, terminationInfoId, signedDocumentId };
}
