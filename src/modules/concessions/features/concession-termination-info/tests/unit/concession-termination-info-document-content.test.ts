import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import {
    buildConcessionTerminationInfoDocumentViewModel,
    buildRegistrationLines,
    buildZpbObjectSentence,
    type ConcessionTerminationInfoConcessionSummary,
    getLegalBasisText,
    joinBulgarianList,
    missingValue,
} from "../../documents/concession-termination-info-document-content";
import { ConcessionTerminationBreachingParty } from "../../domain/concession-termination-breaching-party";
import { ConcessionTerminationLegalBasis } from "../../domain/concession-termination-legal-basis";
import {
    buildZpbDataInput,
    buildZuchkDataInput,
} from "./concession-termination-info-fixtures";

const summary: ConcessionTerminationInfoConcessionSummary = {
    concessionName: "Концесия за добив",
    contractSignedOn: new Date("2020-03-10T00:00:00.000Z"),
    contractStartsOn: null,
    concessionaireName: "Добив ЕООД",
    registrationLines: ["ЕИК 205123456"],
    municipalities: ["Бургас"],
    districts: ["Бургас"],
};

describe("joinBulgarianList", () => {
    describe("success", () => {
        it.each([
            [["А"], "А"],
            [["А", "Б"], "А и Б"],
            [["А", "Б", "В"], "А, Б и В"],
        ])("joins %j as %s", (items, expected) => {
            // Act
            const result = joinBulgarianList(items);

            // Assert
            expect(result).toBe(expected);
        });
    });
});

describe("buildRegistrationLines", () => {
    describe("success", () => {
        it("lists one line per member of a consortium", () => {
            // Arrange
            const groupMembers = [
                { name: "Първо ООД", registrationData: "ЕИК 111" },
                { name: "Второ АД", registrationData: "ЕИК 222" },
            ];

            // Act
            const result = buildRegistrationLines({
                isGroup: true,
                registrationData: "ЕИК 999",
                groupMembers,
            });

            // Assert
            expect(result).toEqual([
                "Първо ООД – ЕИК 111",
                "Второ АД – ЕИК 222",
            ]);
        });

        it("returns the single concessionaire's registration as entered", () => {
            // Arrange
            const registrationData = "ЕИК 205123456";

            // Act
            const result = buildRegistrationLines({
                isGroup: false,
                registrationData,
                groupMembers: [],
            });

            // Assert
            expect(result).toEqual([registrationData]);
        });
    });
});

describe("buildZpbObjectSentence", () => {
    describe("success", () => {
        it("uses the singular for one section, municipality and district", () => {
            // Act
            const result = buildZpbObjectSentence({
                depositName: "Черни връх",
                depositSections: "Север",
                resourceType: "пясък",
                municipalities: ["Бургас"],
                districts: ["Бургас"],
            });

            // Assert
            expect(result).toBe(
                "находище Черни връх, участък Север, за добив на пясък, находящо се на територията на община Бургас, област Бургас.",
            );
        });

        it("uses the plural and joins the last two with «и»", () => {
            // Act
            const result = buildZpbObjectSentence({
                depositName: "Черни връх",
                depositSections: "Север, Юг",
                resourceType: "пясък",
                municipalities: ["Бургас", "Созопол", "Поморие"],
                districts: ["Бургас", "Ямбол"],
            });

            // Assert
            expect(result).toBe(
                "находище Черни връх, участъци Север, Юг, за добив на пясък, находящо се на територията на общини Бургас, Созопол и Поморие, области Бургас и Ямбол.",
            );
        });

        it("omits the section clause and prints «—» for missing values", () => {
            // Act
            const result = buildZpbObjectSentence({
                depositName: null,
                depositSections: null,
                resourceType: null,
                municipalities: [],
                districts: [],
            });

            // Assert
            expect(result).toBe(
                `находище ${missingValue}, за добив на ${missingValue}, находящо се на територията на община ${missingValue}, област ${missingValue}.`,
            );
        });
    });
});

describe("getLegalBasisText", () => {
    describe("success", () => {
        it("prints only the chosen ЗПБ ground with its conditional text", () => {
            // Arrange
            const otherBasis = "Решение на Министерския съвет";

            // Act
            const result = getLegalBasisText({
                law: ConcessionLaw.Zpb,
                ...buildZpbDataInput({
                    legalBasis: ConcessionTerminationLegalBasis.Other,
                    otherBasis,
                }),
                breachingParty: null,
                otherLegalBasis: null,
            });

            // Assert
            expect(result).toBe(`Друго основание: ${otherBasis}`);
        });

        it("keys the same ground by law", () => {
            // Act
            const zpbResult = getLegalBasisText({
                law: ConcessionLaw.Zpb,
                ...buildZpbDataInput(),
                breachingParty: null,
                otherLegalBasis: null,
            });
            const zuchkResult = getLegalBasisText({
                law: ConcessionLaw.Zuchk,
                ...buildZpbDataInput(),
                breachingParty: null,
                otherLegalBasis: null,
            });

            // Assert
            expect(zpbResult).toBe(
                "Чл. 67, ал. 2, т. 1 от ЗПБ – изтичане на срока на концесията.",
            );
            expect(zuchkResult).toBe(
                "Чл. 8ш, ал. 1 от ЗУЧК – изтичане на срока на концесията.",
            );
        });

        it("names the breaching party of a ЗУЧК contract breach", () => {
            // Act
            const result = getLegalBasisText({
                law: ConcessionLaw.Zuchk,
                ...buildZpbDataInput(),
                ...buildZuchkDataInput({
                    breachingParty: ConcessionTerminationBreachingParty.Grantor,
                }),
            });

            // Assert
            expect(result).toBe(
                "Чл. 8ш, ал. 7 от ЗУЧК – неизпълнение на задължение по концесионния договор от страна на концедента.",
            );
        });
    });
});

describe("buildConcessionTerminationInfoDocumentViewModel", () => {
    describe("success", () => {
        it("formats the dates, the act, the protocol and the upper-cased signature title", () => {
            // Arrange
            const data = {
                law: ConcessionLaw.Zpb,
                ...buildZpbDataInput(),
                breachingParty: null,
                otherLegalBasis: null,
            };

            // Act
            const result = buildConcessionTerminationInfoDocumentViewModel({
                data,
                concession: summary,
                concedentName: "Министър на енергетиката",
            });

            // Assert
            expect(result.contractSignedOn).toBe("10.03.2020");
            expect(result.contractStartsOn).toBe(missingValue);
            expect(result.concessionaire).toBe(
                "Добив ЕООД; ЕИК (друга приложима информация за регистрация): ЕИК 205123456",
            );
            expect(result.terminationDate).toBe("01.05.2026");
            expect(result.act).toBe("Заповед № РД-16-120 от дата: 20.04.2026");
            expect(result.handoverProtocol).toBe("№ 12 от дата: 12.05.2026");
            expect(result.signatureTitle).toBe("МИНИСТЪР НА ЕНЕРГЕТИКАТА:");
            expect(result.signatoryName).toBe(data.signatoryName);
        });

        it("omits the other information when it is empty", () => {
            // Arrange
            const data = {
                law: ConcessionLaw.Zuchk,
                ...buildZpbDataInput(),
                ...buildZuchkDataInput({ additionalInformation: "  " }),
            };

            // Act
            const result = buildConcessionTerminationInfoDocumentViewModel({
                data,
                concession: summary,
                concedentName: "Кмет на община Бургас",
            });

            // Assert
            expect(result.additionalInformation).toBeNull();
        });
    });
});
