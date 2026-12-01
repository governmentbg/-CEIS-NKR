import { describe, expect, it } from "vitest";

import type { PublicationFormAnswers } from "@/building-blocks/publication-forms-shared";
import { buildConcessionTerminationInfoSummary } from "../../application/concession-termination-info-summary";

const concessionName = "Концесия за морски плаж „Офицерски“";
const zuchkAwardNoticeFormKey = "bg:zuchk-concession-award-notice";
const amendmentNoticeFormKey = "bg:concession-amendment-notice";
const zpbFormularFormKey = "bg:zpb-open-concession-lot";

function buildPublication(
    formKey: string,
    values: PublicationFormAnswers["values"],
    repeatableInstances: PublicationFormAnswers["repeatableInstances"] = {},
): { readonly formKey: string; readonly answers: PublicationFormAnswers } {
    return {
        formKey,
        answers: {
            formKey,
            providerVersion: "v1",
            values,
            repeatableInstances,
        },
    };
}

const awardedConcessionaireName = "Морски плаж ЕООД";
const awardedRegistrationData = "ЕИК 123456789";
const zuchkAwardNotice = buildPublication(zuchkAwardNoticeFormKey, {
    "concessionContractInfo.signingDate#0": "2026-03-10",
    "concessionContractInfo.entryIntoForceDate#0": "2026-04-01",
    "concessionaireInfo.name#0": awardedConcessionaireName,
    "concessionaireInfo.registrationData#0": awardedRegistrationData,
    "concessionaireInfo.participationForm#0": "standalone",
});

describe("buildConcessionTerminationInfoSummary", () => {
    describe("success", () => {
        it("reads the contract dates and the concessionaire off a ЗУЧК award notice", () => {
            // Act
            const summary = buildConcessionTerminationInfoSummary(
                concessionName,
                [zuchkAwardNotice],
            );

            // Assert
            expect(summary).toEqual({
                concessionName,
                contractSignedOn: new Date("2026-03-10T00:00:00.000Z"),
                contractStartsOn: new Date("2026-04-01T00:00:00.000Z"),
                concessionaireName: awardedConcessionaireName,
                registrationLines: [awardedRegistrationData],
                municipalities: [],
                districts: [],
            });
        });

        it("takes the concessionaire a newer amendment notice changed over the award notice's, keeping the award notice's dates", () => {
            // Arrange
            const newConcessionaireName = "Плажове Черно море АД";
            const newRegistrationData = "ЕИК 987654321";
            const amendmentNotice = buildPublication(amendmentNoticeFormKey, {
                "changes.concessionaire#0": "yes",
                "change.concessionaire.newName#0": newConcessionaireName,
                "change.concessionaire.newRegistrationData#0":
                    newRegistrationData,
            });

            // Act
            const summary = buildConcessionTerminationInfoSummary(
                concessionName,
                [amendmentNotice, zuchkAwardNotice],
            );

            // Assert
            expect(summary).toEqual({
                concessionName,
                contractSignedOn: new Date("2026-03-10T00:00:00.000Z"),
                contractStartsOn: new Date("2026-04-01T00:00:00.000Z"),
                concessionaireName: newConcessionaireName,
                registrationLines: [newRegistrationData],
                municipalities: [],
                districts: [],
            });
        });

        it("keeps the award notice's concessionaire behind an amendment notice that did not change it", () => {
            // Arrange
            const amendmentNotice = buildPublication(amendmentNoticeFormKey, {
                "changes.concessionaire#0": "no",
                "change.concessionaire.newName#0": "Остатъчно име",
            });

            // Act
            const summary = buildConcessionTerminationInfoSummary(
                concessionName,
                [amendmentNotice, zuchkAwardNotice],
            );

            // Assert
            expect(summary.concessionaireName).toBe(awardedConcessionaireName);
            expect(summary.registrationLines).toEqual([
                awardedRegistrationData,
            ]);
        });

        it("lists a consortium's registration one line per member", () => {
            // Arrange
            const consortiumName = "Обединение „Черноморец“";
            const members = [
                { name: "Морски плаж ЕООД", registrationData: "ЕИК 123456789" },
                { name: "Крайбрежие АД", registrationData: "ЕИК 987654321" },
            ];
            const awardNotice = buildPublication(
                zuchkAwardNoticeFormKey,
                {
                    "concessionaireInfo.name#0": consortiumName,
                    "concessionaireInfo.participationForm#0": "consortium",
                    "concessionaireInfo.consortiumMembers.name#0.0":
                        members[0].name,
                    "concessionaireInfo.consortiumMembers.registrationData#0.0":
                        members[0].registrationData,
                    "concessionaireInfo.consortiumMembers.name#0.1":
                        members[1].name,
                    "concessionaireInfo.consortiumMembers.registrationData#0.1":
                        members[1].registrationData,
                },
                { "concessionaireInfo.consortiumMembers#0": 2 },
            );

            // Act
            const summary = buildConcessionTerminationInfoSummary(
                concessionName,
                [awardNotice],
            );

            // Assert
            expect(summary.concessionaireName).toBe(consortiumName);
            expect(summary.registrationLines).toEqual([
                `${members[0].name} – ${members[0].registrationData}`,
                `${members[1].name} – ${members[1].registrationData}`,
            ]);
        });

        it("lists a ЗПБ Формуляр's deposit municipalities and districts by name, once each, in row order", () => {
            // Arrange
            const formular = buildPublication(
                zpbFormularFormKey,
                {
                    "concessionContractInfo.signingDate#0": "2026-05-15",
                    "concessionaireInfo.name#0": "Геоложки проучвания АД",
                    "concessionaireInfo.registrationData#0": "ЕИК 111222333",
                    "deposit.locations.municipality#0.0": "SFO55",
                    "deposit.locations.district#0.0": "SFO",
                    "deposit.locations.municipality#0.1": "SFO47",
                    "deposit.locations.district#0.1": "SFO",
                    "deposit.locations.municipality#0.2": "SFO55",
                    "deposit.locations.district#0.2": "SFO",
                    "deposit.locations.municipality#0.3": "SOF46",
                    "deposit.locations.district#0.3": "SOF",
                },
                { "deposit.locations#0": 4 },
            );

            // Act
            const summary = buildConcessionTerminationInfoSummary(
                concessionName,
                [formular],
            );

            // Assert
            expect(summary).toEqual({
                concessionName,
                contractSignedOn: new Date("2026-05-15T00:00:00.000Z"),
                contractStartsOn: null,
                concessionaireName: "Геоложки проучвания АД",
                registrationLines: ["ЕИК 111222333"],
                municipalities: ["Пирдоп", "Златица", "Столична"],
                districts: ["София", "София (столица)"],
            });
        });

        it("prints the names a Формуляр published while its locations were bound text holds as they are", () => {
            // Arrange
            const formular = buildPublication(
                zpbFormularFormKey,
                {
                    "deposit.locations.municipality#0.0": "Пирдоп",
                    "deposit.locations.district#0.0": "София",
                },
                { "deposit.locations#0": 1 },
            );

            // Act
            const summary = buildConcessionTerminationInfoSummary(
                concessionName,
                [formular],
            );

            // Assert
            expect(summary.municipalities).toEqual(["Пирдоп"]);
            expect(summary.districts).toEqual(["София"]);
        });

        it("answers only the concession name when nothing has been published", () => {
            // Act
            const summary = buildConcessionTerminationInfoSummary(
                concessionName,
                [],
            );

            // Assert
            expect(summary).toEqual({
                concessionName,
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
