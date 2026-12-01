import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { prisma } from "@/building-blocks/infrastructure/database";
import { answerKey } from "@/building-blocks/publication-forms-shared";
import { repeatableInstanceKey } from "@/building-blocks/publication-forms-shared/domain";
import { isoDate } from "@/tests/integration/publication-form-answers";

import { attachPublishedConcessionPublication } from "../../../../tests/integration/concession-initial-data-factory";
import { type Concession, getConcession } from "../../../concession";
import {
    ConcessionPublicationFormKey,
    ConcessionPublicationKind,
} from "../../../concession-publication";
import { getConcessionTerminationInfoView } from "../../application/get-concession-termination-info-view/get-concession-termination-info-view";
import {
    attachPublishedZpbForm,
    createOpenConcessionForTerminationInfo,
} from "./concession-termination-info-initial-data-factory";

const contractSignedOn = new Date("2026-03-10T00:00:00.000Z");
const contractStartsOn = new Date("2026-04-01T00:00:00.000Z");
const concessionaireName = "Добив Черни връх ЕООД";
const concessionaireRegistrationData = "ЕИК 205123456";

// What a special-law register may still hold in its hidden columns from before
// the concession's data moved into its publication forms; none of it may reach
// the termination information
// (docs/adr/0037-special-law-concession-basic-data-reduction.md).
const staleColumns = {
    contractSignedOn: new Date("2020-01-15T00:00:00.000Z"),
    contractStartsOn: new Date("2020-02-01T00:00:00.000Z"),
    concessionaireName: "Остарял концесионер ЕООД",
    concessionaireRegistrationData: "ЕИК 999999999",
} as const;

async function leaveStaleColumns(concessionId: string): Promise<void> {
    await prisma.concession.update({
        where: { id: concessionId },
        data: staleColumns,
    });
}

async function loadConcession(concessionId: string): Promise<Concession> {
    const concession = await getConcession(concessionId);
    if (!concession) {
        throw new Error(`Expected concession ${concessionId} to exist.`);
    }

    return concession;
}

describe("getConcessionTerminationInfoView", () => {
    describe("success", () => {
        it("reads the ЗПБ summary off the published Формуляр rather than the concession's columns", async () => {
            // Arrange
            const { concessionId } =
                await createOpenConcessionForTerminationInfo(ConcessionLaw.Zpb);
            await leaveStaleColumns(concessionId);
            const sofiaDistrictId = "SFO";
            await attachPublishedZpbForm({
                concessionId,
                values: {
                    [answerKey("concessionContractInfo.signingDate")]:
                        isoDate(contractSignedOn),
                    [answerKey("concessionContractInfo.entryIntoForceDate")]:
                        isoDate(contractStartsOn),
                    [answerKey("concessionaireInfo.name")]: concessionaireName,
                    [answerKey("concessionaireInfo.registrationData")]:
                        concessionaireRegistrationData,
                    [answerKey("deposit.locations.municipality", "0.0")]:
                        "SFO43",
                    [answerKey("deposit.locations.district", "0.0")]:
                        sofiaDistrictId,
                    [answerKey("deposit.locations.municipality", "0.1")]:
                        "SFO09",
                    [answerKey("deposit.locations.district", "0.1")]:
                        sofiaDistrictId,
                },
                repeatableInstances: {
                    [repeatableInstanceKey("deposit.locations", "0")]: 2,
                },
            });
            const concession = await loadConcession(concessionId);

            // Act
            const view = await getConcessionTerminationInfoView(concession);

            // Assert
            expect(view.concessionSummary).toEqual({
                concessionName: concession.concessionName,
                contractSignedOn,
                contractStartsOn,
                concessionaireName,
                registrationLines: [concessionaireRegistrationData],
                municipalities: ["Своге", "Годеч"],
                districts: ["София"],
            });
        });

        it("reads the ЗУЧК concessionaire off a later amendment notice that changed it, and the dates off the award notice", async () => {
            // Arrange
            const { concessionId } =
                await createOpenConcessionForTerminationInfo(
                    ConcessionLaw.Zuchk,
                );
            await leaveStaleColumns(concessionId);
            const changedConcessionaireName = "Нов морски плаж ЕООД";
            const changedRegistrationData = "ЕИК 205654321";
            const { concessionPublicationId: awardNoticeId } =
                await attachPublishedConcessionPublication({
                    concessionId,
                    formKey: ConcessionPublicationFormKey.BgZuchkAwardNotice,
                    law: ConcessionLaw.Zuchk,
                    values: {
                        [answerKey("concessionContractInfo.signingDate")]:
                            isoDate(contractSignedOn),
                        [answerKey(
                            "concessionContractInfo.entryIntoForceDate",
                        )]: isoDate(contractStartsOn),
                        [answerKey("concessionaireInfo.name")]:
                            concessionaireName,
                        [answerKey("concessionaireInfo.registrationData")]:
                            concessionaireRegistrationData,
                    },
                    publishedAt: new Date("2026-04-02T08:00:00.000Z"),
                });
            await attachPublishedConcessionPublication({
                concessionId,
                formKey:
                    ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
                law: ConcessionLaw.Zuchk,
                kind: ConcessionPublicationKind.AmendmentNotice,
                correctsPublicationId: awardNoticeId,
                values: {
                    [answerKey("changes.concessionaire")]: "yes",
                    [answerKey("change.concessionaire.newName")]:
                        changedConcessionaireName,
                    [answerKey("change.concessionaire.newRegistrationData")]:
                        changedRegistrationData,
                },
                publishedAt: new Date("2026-06-15T08:00:00.000Z"),
            });
            const concession = await loadConcession(concessionId);

            // Act
            const view = await getConcessionTerminationInfoView(concession);

            // Assert
            expect(view.concessionSummary).toEqual({
                concessionName: concession.concessionName,
                contractSignedOn,
                contractStartsOn,
                concessionaireName: changedConcessionaireName,
                registrationLines: [changedRegistrationData],
                municipalities: [],
                districts: [],
            });
        });

        it("leaves the summary blank when no published notice states it, whatever the columns still hold", async () => {
            // Arrange
            const { concessionId } =
                await createOpenConcessionForTerminationInfo(ConcessionLaw.Zpb);
            await leaveStaleColumns(concessionId);
            const concession = await loadConcession(concessionId);

            // Act
            const view = await getConcessionTerminationInfoView(concession);

            // Assert
            expect(view.concessionSummary).toEqual({
                concessionName: concession.concessionName,
                contractSignedOn: null,
                contractStartsOn: null,
                concessionaireName: null,
                registrationLines: [],
                municipalities: [],
                districts: [],
            });
        });
    });
});
