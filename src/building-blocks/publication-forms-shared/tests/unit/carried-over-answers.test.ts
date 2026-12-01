import { describe, expect, it } from "vitest";

import { eformsProvider } from "../../application/providers/eforms/eforms-provider";
import { buildCanModif40ReadOnlyNodeKeys } from "../../application/providers/eforms/seeds/can-modif-40.seed";
import { BgPublicationFormKey } from "../../domain/bg-form-keys";
import type {
    PublicationFormAnswerKey,
    PublicationFormAnswers,
} from "../../domain/publication-form-answers";
import {
    answerKey,
    repeatableInstanceKey,
} from "../../domain/publication-form-answers";
import type { PublicationFormInitialAnswers } from "../../domain/publication-form-seed";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";
import { goldenSdkVersion } from "./fixtures/golden-answers";

const amendmentNoticeFormKey = TedPublicationFormKey.ConcessionAmendmentNotice;
const awardNoticeFormKey = TedPublicationFormKey.ConcessionAwardNotice;

// The rows the carried answers sit in: the local legal bases under the
// procedure, the buyer's service provider under the contracting authority, the
// app-owned modification row, and the organisation an author appended after the
// three the app seeds.
const legalBasisInstancePath = "0.0";
const serviceProviderInstancePath = "0.0.0";
const contractModificationInstancePath = "0.0";
const appendedOrganizationInstancePath = "0.3";

// What an author enters on the award notice and the amendment notice lays out
// again: the legal basis, the procedure's internal identifier, the buyer's
// service provider and a fourth organisation.
const authorEnteredValues: Record<PublicationFormAnswerKey, string> = {
    [answerKey("BT-01-notice")]: "32014L0023",
    [answerKey("BT-01(c)-Procedure", legalBasisInstancePath)]: "Celix EU",
    [answerKey("BT-01(d)-Procedure", legalBasisInstancePath)]:
        "описание на правното основание",
    [answerKey("BT-01(f)-Procedure", legalBasisInstancePath)]: "чл. 138 ЗК",
    [answerKey("BT-22-Procedure")]: "PC23-445",
    [answerKey("OPT-300-Procedure-SProvider", serviceProviderInstancePath)]:
        "ORG-0003",
    [answerKey("OPT-030-Procedure-SProvider", serviceProviderInstancePath)]:
        "serv-prov",
    [answerKey(
        "BT-500-Organization-Company",
        appendedOrganizationInstancePath,
    )]: "Доставчик ЕООД",
    [answerKey(
        "OPT-200-Organization-Company",
        appendedOrganizationInstancePath,
    )]: "ORG-0004",
};

const authorEnteredRepeatableInstances: Record<string, number> = {
    [repeatableInstanceKey("GR-Procedure-LocalLegalBasisWithID", "0")]: 1,
    [repeatableInstanceKey("GR-Procedure-LocalLegalBasisNoID", "0")]: 1,
    [repeatableInstanceKey("GR-Procedure-SProvider", "0.0")]: 1,
    [repeatableInstanceKey("GR-Organisations", "0")]: 4,
};

function previousNotice(
    formKey: string,
    values: Record<PublicationFormAnswerKey, string>,
    repeatableInstances: Record<string, number> = {},
): PublicationFormAnswers {
    return {
        formKey,
        providerVersion: goldenSdkVersion,
        values,
        repeatableInstances,
    };
}

function carryOver(
    previous: PublicationFormAnswers,
): PublicationFormInitialAnswers {
    const build = eformsProvider.buildCarriedOverAnswers;
    if (!build) {
        throw new Error("Expected the eForms provider to carry answers over.");
    }

    return build(amendmentNoticeFormKey, goldenSdkVersion, previous);
}

describe("eformsProvider.buildCarriedOverAnswers for the ted:can-modif-40 amendment notice", () => {
    describe("success", () => {
        it("carries the award notice's author-entered answers and their row counts", () => {
            // Arrange
            const previous = previousNotice(
                awardNoticeFormKey,
                authorEnteredValues,
                authorEnteredRepeatableInstances,
            );

            // Act
            const carried = carryOver(previous);

            // Assert
            expect(carried.values).toEqual(authorEnteredValues);
            expect(carried.repeatableInstances).toEqual(
                authorEnteredRepeatableInstances,
            );
        });

        it("carries the same answers from a previous amendment notice", () => {
            // Arrange
            const previous = previousNotice(
                amendmentNoticeFormKey,
                authorEnteredValues,
                authorEnteredRepeatableInstances,
            );

            // Act
            const carried = carryOver(previous);

            // Assert
            expect(carried.values).toEqual(authorEnteredValues);
            expect(carried.repeatableInstances).toEqual(
                authorEnteredRepeatableInstances,
            );
        });

        // The estimated value, the procedure type, the preceding notice and the
        // winner-selection status have no place on a modification notice, and
        // the shared serialization model would still emit them.
        it("drops the award notice's answers for nodes subtype 40 does not lay out", () => {
            // Arrange
            const previous = previousNotice(
                awardNoticeFormKey,
                {
                    [answerKey("BT-27-Procedure")]: "1000000",
                    [answerKey("BT-105-Procedure")]: "oth-single",
                    [answerKey("OPP-090-Procedure", "0.0")]: "00123456-2026",
                    [answerKey("BT-142-LotResult", "0.0")]: "selec-w",
                },
                { [repeatableInstanceKey("GR-Previous-Notice", "0")]: 1 },
            );

            // Act
            const carried = carryOver(previous);

            // Assert
            expect(carried.values).toEqual({});
            expect(carried.repeatableInstances).toEqual({});
        });

        // A carried BT-758 would make the new notice a corrigendum, and a carried
        // modification block would announce the previous amendment again.
        it("leaves the previous amendment notice's own modification and change sections behind", () => {
            // Arrange
            const previous = previousNotice(
                amendmentNoticeFormKey,
                {
                    [answerKey(
                        "BT-1501(n)-Contract",
                        contractModificationInstancePath,
                    )]: "8e2a1e8c-6d2f-4a6f-9d0d-2f4b7a1c9e10-01",
                    [answerKey(
                        "BT-200-Contract",
                        contractModificationInstancePath,
                    )]: "add-wss",
                    [answerKey(
                        "BT-201-Contract",
                        contractModificationInstancePath,
                    )]: "Обосновка на изменението",
                    [answerKey(
                        "BT-202-Contract",
                        contractModificationInstancePath,
                    )]: "Описание на изменението",
                    [answerKey("BT-1501(p)-Contract", "0.0.0")]: "LOT-0001",
                    [answerKey("BT-758-notice")]:
                        "8e2a1e8c-6d2f-4a6f-9d0d-2f4b7a1c9e10-01",
                    [answerKey("BT-140-notice")]: "cor-buy",
                },
                {
                    [repeatableInstanceKey("GR-ContractModification", "0")]: 1,
                    [repeatableInstanceKey(
                        "GR-ModificationSectionsIdentifers",
                        "0.0",
                    )]: 1,
                    [repeatableInstanceKey("GR-ChangeSections", "0")]: 1,
                },
            );

            // Act
            const carried = carryOver(previous);

            // Assert
            expect(carried.values).toEqual({});
            expect(carried.repeatableInstances).toEqual({});
        });

        it("drops answers under the sections this registry hides", () => {
            // Arrange
            const previous = previousNotice(
                awardNoticeFormKey,
                {
                    [answerKey("BT-21-LotsGroup", "0.0")]: "Група позиции",
                    [answerKey("BT-196(BT-161)-NoticeResult")]:
                        "Обосновка за неоповестяване",
                },
                { [repeatableInstanceKey("GR-LotsGroup", "0")]: 1 },
            );

            // Act
            const carried = carryOver(previous);

            // Assert
            expect(carried.values).toEqual({});
            expect(carried.repeatableInstances).toEqual({});
        });

        // The concedent block and the buyer reference are seeded from the
        // register at creation; a stale value must not survive underneath a
        // blank the current profile leaves.
        it("leaves the app's own answers to the seed", () => {
            // Arrange
            const previous = previousNotice(awardNoticeFormKey, {
                [answerKey("BT-500-Organization-Company", "0.0")]:
                    "Старо име на концедента",
                [answerKey("BT-739-Organization-Company", "0.0")]:
                    "+359 2 000 0000",
                [answerKey("OPT-300-Procedure-Buyer", "0.0")]: "ORG-0001",
            });

            // Act
            const carried = carryOver(previous);

            // Assert
            expect(carried.values).toEqual({});
        });

        it("carries no answer the amendment notice locks", () => {
            // Arrange
            const previous = previousNotice(
                awardNoticeFormKey,
                authorEnteredValues,
                authorEnteredRepeatableInstances,
            );
            const lockedKeys = new Set<string>(
                buildCanModif40ReadOnlyNodeKeys(),
            );

            // Act
            const carried = carryOver(previous);

            // Assert
            expect(Object.keys(carried.values).length).toBeGreaterThan(0);
            for (const key of Object.keys(carried.values)) {
                expect(lockedKeys.has(key)).toBe(false);
            }
        });

        // Bulgarian answer keys name definition nodes, not eForms ones, so
        // nothing in them can be an answer of this notice.
        it("carries nothing from a Bulgarian notice", () => {
            // Arrange
            const previous = previousNotice(
                BgPublicationFormKey.ZkConcessionAwardNotice,
                authorEnteredValues,
                authorEnteredRepeatableInstances,
            );

            // Act
            const carried = carryOver(previous);

            // Assert
            expect(carried.values).toEqual({});
            expect(carried.repeatableInstances).toEqual({});
        });
    });
});
