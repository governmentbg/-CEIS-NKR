import { describe, expect, it } from "vitest";

import {
    answerKey,
    type PublicationFormAnswers,
} from "@/building-blocks/publication-forms-shared";
import { repeatableInstanceKey } from "@/building-blocks/publication-forms-shared/domain";
import {
    resolveZuchkPreviousPublicationValues,
    toZuchkConcessionIdentificationSeedData,
    toZuchkPreviousPublicationSourceValues,
    type ZuchkPreviousPublicationValues,
} from "../../application/zuchk-previous-publication-values";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";

interface CodeList {
    readonly sectionId: string;
    readonly nodeId: string;
    readonly codes: readonly string[];
}

const blankValues: ZuchkPreviousPublicationValues = {
    contractValueEur: "",
    contractDurationMonths: "",
    mainCpvCode: "",
    additionalCpvCodes: [],
    worksVolume: "",
    investmentProgramAmountEur: "",
    minimumConcessionRemunerationEur: "",
    concessionPaymentsEur: "",
    awardDecisionNumber: "",
    awardDecisionDate: "",
    subjectShortDescription: "",
    euFundedProject: "",
    euProjectInformation: "",
};

const previousPublicationValues: ZuchkPreviousPublicationValues = {
    contractValueEur: "1100000",
    contractDurationMonths: "120",
    mainCpvCode: "98351000",
    additionalCpvCodes: ["92610000"],
    worksVolume: "240 кв. м",
    investmentProgramAmountEur: "300000",
    minimumConcessionRemunerationEur: "41000",
    concessionPaymentsEur: "10000",
    awardDecisionNumber: "РД-01-01",
    awardDecisionDate: "2025-12-01",
    subjectShortDescription: "Описание",
    euFundedProject: "yes",
    euProjectInformation: "ОП „Развитие на регионите“",
};

function buildPublication(
    formKey: string,
    values: Record<string, string>,
    codeLists: readonly CodeList[] = [],
): { readonly formKey: string; readonly answers: PublicationFormAnswers } {
    const answerValues: PublicationFormAnswers["values"] = Object.fromEntries(
        Object.entries(values).map(([nodeId, value]) => [
            answerKey(nodeId),
            value,
        ]),
    );
    const repeatableInstances: Record<string, number> = {};
    for (const { sectionId, nodeId, codes } of codeLists) {
        repeatableInstances[repeatableInstanceKey(sectionId, "0")] =
            codes.length;
        codes.forEach((code, index) => {
            answerValues[answerKey(nodeId, `0.${index}`)] = code;
        });
    }

    return {
        formKey,
        answers: {
            formKey,
            providerVersion: "v1",
            values: answerValues,
            repeatableInstances,
        },
    };
}

function buildAwardNotice(values: Record<string, string>) {
    return buildPublication(
        ConcessionPublicationFormKey.BgZuchkAwardNotice,
        values,
    );
}

function buildAmendmentNotice(
    values: Record<string, string>,
    codeLists: readonly CodeList[] = [],
) {
    return buildPublication(
        ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
        values,
        codeLists,
    );
}

function identificationAdditionalCpvCodes(codes: readonly string[]): CodeList {
    return {
        sectionId: "concessionSubject.additionalCpvCodes",
        nodeId: "concessionSubject.additionalCpvCodes.code",
        codes,
    };
}

function newWorksAdditionalCpvCodes(codes: readonly string[]): CodeList {
    return {
        sectionId: "change.works.additionalCpvCodes.new",
        nodeId: "change.works.additionalCpvCodes.new.code",
        codes,
    };
}

const awardedValueEur = "1100000";
const awardDurationMonths = "120";
const awardMinimumRemunerationEur = "41000";
const awardDecisionNumber = "РД-01-01";
const awardDecisionDate = "2025-12-01";
const awardSubjectShortDescription =
    "Управление, експлоатация и поддържане на морски плаж „Офицерски“";
const awardNotice = buildAwardNotice({
    "concessionValueInfo.awardedValueEurExclVat": awardedValueEur,
    "concessionDuration.baseDurationMonths": awardDurationMonths,
    "concessionRemuneration.minimumAnnualAmountEurExclVat":
        awardMinimumRemunerationEur,
    "awardDecision.number": awardDecisionNumber,
    "awardDecision.date": awardDecisionDate,
    "concessionSubject.shortDescription": awardSubjectShortDescription,
});

describe("resolveZuchkPreviousPublicationValues", () => {
    describe("success", () => {
        // The award notice has no classification, works volume, investment
        // programme, concession payments or EU funding to state.
        it("reads the award notice's value, duration, remuneration, decision and description when it is the only publication", () => {
            // Act
            const values = resolveZuchkPreviousPublicationValues([awardNotice]);

            // Assert
            expect(values).toEqual({
                ...blankValues,
                contractValueEur: awardedValueEur,
                contractDurationMonths: awardDurationMonths,
                minimumConcessionRemunerationEur: awardMinimumRemunerationEur,
                awardDecisionNumber,
                awardDecisionDate,
                subjectShortDescription: awardSubjectShortDescription,
            });
        });

        it("reads every section an amendment notice marked as changed from its new value, and its identification under its own keys", () => {
            // Arrange
            const contractValueEur = "1800000";
            const contractDurationMonths = "180";
            const worksVolume = "Изграждане на подход към плажа, 480 кв. м";
            const investmentProgramAmountEur = "300000";
            const minimumConcessionRemunerationEur = "55000";
            const concessionPaymentsEur = "10000";
            const decisionNumber = "РД-02-15";
            const decisionDate = "2026-03-20";
            const subjectShortDescription =
                "Управление на морски плаж „Офицерски“ с обновен обхват";
            const mainCpvCode = "98351000";
            const additionalCpvCodes = ["92610000", "55900000"];
            const euProjectInformation = "ОП „Развитие на регионите“";
            const amendmentNotice = buildAmendmentNotice(
                {
                    "changes.concessionValue": "yes",
                    "change.concessionValue.new": contractValueEur,
                    "changes.concessionDuration": "yes",
                    "change.concessionDuration.new": contractDurationMonths,
                    "changes.works": "yes",
                    "change.works.volumeChanged": "true",
                    "change.works.volume.new": worksVolume,
                    "changes.investmentProgram": "yes",
                    "change.investmentProgram.new": investmentProgramAmountEur,
                    "changes.minimumRemuneration": "yes",
                    "change.minimumRemuneration.new":
                        minimumConcessionRemunerationEur,
                    "changes.concessionPayments": "yes",
                    "change.concessionPayments.new": concessionPaymentsEur,
                    "awardDecision.number": decisionNumber,
                    "awardDecision.date": decisionDate,
                    "concessionSubject.shortDescription":
                        subjectShortDescription,
                    "concessionSubject.mainCpvCode": mainCpvCode,
                    euFundedProject: "yes",
                    "euFundedProject.info": euProjectInformation,
                },
                [identificationAdditionalCpvCodes(additionalCpvCodes)],
            );

            // Act
            const values = resolveZuchkPreviousPublicationValues([
                amendmentNotice,
                awardNotice,
            ]);

            // Assert
            expect(values).toEqual({
                contractValueEur,
                contractDurationMonths,
                mainCpvCode,
                additionalCpvCodes,
                worksVolume,
                investmentProgramAmountEur,
                minimumConcessionRemunerationEur,
                concessionPaymentsEur,
                awardDecisionNumber: decisionNumber,
                awardDecisionDate: decisionDate,
                subjectShortDescription,
                euFundedProject: "yes",
                euProjectInformation,
            });
        });

        it("falls back to the award notice for a value the newer amendment notice did not mark as changed", () => {
            // Arrange
            const amendmentNotice = buildAmendmentNotice({
                "changes.concessionValue": "no",
                "change.concessionValue.new": "9999999",
                "changes.concessionDuration": "no",
            });

            // Act
            const values = resolveZuchkPreviousPublicationValues([
                amendmentNotice,
                awardNotice,
            ]);

            // Assert
            expect(values.contractValueEur).toBe(awardedValueEur);
            expect(values.contractDurationMonths).toBe(awardDurationMonths);
        });

        it("takes the newest notice that states a value over an older one", () => {
            // Arrange
            const latestValueEur = "2400000";
            const latestAmendmentNotice = buildAmendmentNotice({
                "changes.concessionValue": "yes",
                "change.concessionValue.new": latestValueEur,
            });
            const earlierAmendmentNotice = buildAmendmentNotice({
                "changes.concessionValue": "yes",
                "change.concessionValue.new": "1800000",
            });

            // Act
            const values = resolveZuchkPreviousPublicationValues([
                latestAmendmentNotice,
                earlierAmendmentNotice,
                awardNotice,
            ]);

            // Assert
            expect(values.contractValueEur).toBe(latestValueEur);
        });

        // A migrated concession's award notice is published without usable
        // answers (ADR migration-0001), so the author enters every «било».
        it("answers every value blank for a migrated award notice published without answers", () => {
            // Arrange
            const migratedAwardNotice = buildAwardNotice({});

            // Act
            const values = resolveZuchkPreviousPublicationValues([
                migratedAwardNotice,
            ]);

            // Assert
            expect(values).toEqual(blankValues);
        });

        it("answers every value blank when there is no publication", () => {
            // Act
            const values = resolveZuchkPreviousPublicationValues([]);

            // Assert
            expect(values).toEqual(blankValues);
        });

        it("skips a publication of a form it has no node map for", () => {
            // Arrange
            const unrelatedPublication = buildPublication(
                ConcessionPublicationFormKey.BgZkAwardNotice,
                { "concessionValueInfo.awardedValueEurExclVat": "1" },
            );

            // Act
            const values = resolveZuchkPreviousPublicationValues([
                unrelatedPublication,
                awardNotice,
            ]);

            // Assert
            expect(values.contractValueEur).toBe(awardedValueEur);
        });

        it("reads the classification from a works change that changed the type, additional codes included", () => {
            // Arrange
            const newMainCpvCode = "45233000";
            const newAdditionalCpvCodes = ["45233120"];
            const amendmentNotice = buildAmendmentNotice(
                {
                    "changes.works": "yes",
                    "change.works.typeChanged": "true",
                    "change.works.mainCpvCode.new": newMainCpvCode,
                    "concessionSubject.mainCpvCode": "98351000",
                },
                [
                    newWorksAdditionalCpvCodes(newAdditionalCpvCodes),
                    identificationAdditionalCpvCodes(["92610000"]),
                ],
            );

            // Act
            const values = resolveZuchkPreviousPublicationValues([
                amendmentNotice,
            ]);

            // Assert
            expect(values.mainCpvCode).toBe(newMainCpvCode);
            expect(values.additionalCpvCodes).toEqual(newAdditionalCpvCodes);
        });

        it("reads the classification from the identification when the works change left the type unchanged", () => {
            // Arrange
            const identifiedMainCpvCode = "98351000";
            const identifiedAdditionalCpvCodes = ["92610000"];
            const amendmentNotice = buildAmendmentNotice(
                {
                    "changes.works": "yes",
                    "change.works.volumeChanged": "true",
                    "change.works.mainCpvCode.new": "45233000",
                    "concessionSubject.mainCpvCode": identifiedMainCpvCode,
                },
                [
                    newWorksAdditionalCpvCodes(["45233120"]),
                    identificationAdditionalCpvCodes(
                        identifiedAdditionalCpvCodes,
                    ),
                ],
            );

            // Act
            const values = resolveZuchkPreviousPublicationValues([
                amendmentNotice,
            ]);

            // Assert
            expect(values.mainCpvCode).toBe(identifiedMainCpvCode);
            expect(values.additionalCpvCodes).toEqual(
                identifiedAdditionalCpvCodes,
            );
        });

        it("reads the works volume only from a works change that changed the volume", () => {
            // Arrange
            const statedWorksVolume = "Изграждане на подход, 240 кв. м";
            const typeOnlyWorksChange = buildAmendmentNotice({
                "changes.works": "yes",
                "change.works.typeChanged": "true",
                "change.works.volume.new": "Неизменен обем",
            });
            const volumeWorksChange = buildAmendmentNotice({
                "changes.works": "yes",
                "change.works.volumeChanged": "true",
                "change.works.volume.new": statedWorksVolume,
            });

            // Act
            const values = resolveZuchkPreviousPublicationValues([
                typeOnlyWorksChange,
                volumeWorksChange,
            ]);

            // Assert
            expect(values.worksVolume).toBe(statedWorksVolume);
        });

        it("states the EU project information blank when the EU funding answer is no, without reading an older notice", () => {
            // Arrange
            const notFundedNotice = buildAmendmentNotice({
                euFundedProject: "no",
                "euFundedProject.info": "Остатъчен текст",
            });
            const fundedNotice = buildAmendmentNotice({
                euFundedProject: "yes",
                "euFundedProject.info": "ОП „Развитие на регионите“",
            });

            // Act
            const values = resolveZuchkPreviousPublicationValues([
                notFundedNotice,
                fundedNotice,
            ]);

            // Assert
            expect(values.euFundedProject).toBe("no");
            expect(values.euProjectInformation).toBe("");
        });
    });
});

describe("toZuchkPreviousPublicationSourceValues", () => {
    describe("success", () => {
        it("answers each «било» value under the amendment notice source it binds", () => {
            // Arrange
            const values = previousPublicationValues;

            // Act
            const sourceValues = toZuchkPreviousPublicationSourceValues(values);

            // Assert
            expect(sourceValues).toEqual({
                "original.contractValueEur": values.contractValueEur,
                "original.contractDurationMonths":
                    values.contractDurationMonths,
                "original.mainCpvCode": values.mainCpvCode,
                "original.additionalCpvCodes": values.additionalCpvCodes,
                "original.worksVolume": values.worksVolume,
                "original.investmentProgramAmountEur":
                    values.investmentProgramAmountEur,
                "original.minimumConcessionRemunerationEur":
                    values.minimumConcessionRemunerationEur,
                "original.concessionPaymentsEur": values.concessionPaymentsEur,
            });
        });

        it("seeds the amendment notice's identification of the concession from the previous values", () => {
            // Arrange
            const values = previousPublicationValues;

            // Act
            const seed = toZuchkConcessionIdentificationSeedData(values);

            // Assert
            expect(seed).toEqual({
                awardDecisionNumber: values.awardDecisionNumber,
                awardDecisionDate: values.awardDecisionDate,
                subjectShortDescription: values.subjectShortDescription,
                mainCpvCode: values.mainCpvCode,
                additionalCpvCodes: values.additionalCpvCodes,
                euFundedProject: values.euFundedProject,
                euProjectInformation: values.euProjectInformation,
            });
        });
    });
});
