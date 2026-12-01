import { describe, expect, it } from "vitest";

import {
    ConcessionNoticeRegime,
    isValidConcessionNoticeRegime,
    listConcessionNoticeRegimes,
} from "../../concession-notice-regime";

// The string values both modules' subject enums spell identically; the rule
// compares these and imports neither module.
const servicesSubjectType = "SERVICES";
const constructionSubjectType = "CONSTRUCTION";
const legacyUseSubjectType = "LEGACY_USE_ZK_2018";
const socialAnnex3SubType = "social_annex3";
const construction723SubType = "construction_7_2_3";
const businessSubType = "business";

describe("listConcessionNoticeRegimes", () => {
    describe("success", () => {
        it("returns only the light regime for services made of Приложение № 3 services alone", () => {
            // Arrange
            const subject = {
                concessionSubjectType: servicesSubjectType,
                servicesSubTypes: [socialAnnex3SubType],
            };

            // Act
            const regimes = listConcessionNoticeRegimes(subject);

            // Assert
            expect(regimes).toEqual([ConcessionNoticeRegime.Light]);
        });

        it("returns the light regime first, then the standard one, for Приложение № 3 services with чл. 7, ал. 2, т. 3 services", () => {
            // Arrange
            const subject = {
                concessionSubjectType: servicesSubjectType,
                servicesSubTypes: [socialAnnex3SubType, construction723SubType],
            };

            // Act
            const regimes = listConcessionNoticeRegimes(subject);

            // Assert
            expect(regimes).toEqual([
                ConcessionNoticeRegime.Light,
                ConcessionNoticeRegime.Standard,
            ]);
        });

        it("returns the light regime first, then the standard one, for Приложение № 3 services with business services", () => {
            // Arrange
            const subject = {
                concessionSubjectType: servicesSubjectType,
                servicesSubTypes: [businessSubType, socialAnnex3SubType],
            };

            // Act
            const regimes = listConcessionNoticeRegimes(subject);

            // Assert
            expect(regimes).toEqual([
                ConcessionNoticeRegime.Light,
                ConcessionNoticeRegime.Standard,
            ]);
        });

        it("returns the light regime first, then the standard one, for Приложение № 3 services with both other sub-types", () => {
            // Arrange
            const subject = {
                concessionSubjectType: servicesSubjectType,
                servicesSubTypes: [
                    construction723SubType,
                    socialAnnex3SubType,
                    businessSubType,
                ],
            };

            // Act
            const regimes = listConcessionNoticeRegimes(subject);

            // Assert
            expect(regimes).toEqual([
                ConcessionNoticeRegime.Light,
                ConcessionNoticeRegime.Standard,
            ]);
        });

        it("returns only the standard regime for services without Приложение № 3 services", () => {
            // Arrange
            const subject = {
                concessionSubjectType: servicesSubjectType,
                servicesSubTypes: [construction723SubType, businessSubType],
            };

            // Act
            const regimes = listConcessionNoticeRegimes(subject);

            // Assert
            expect(regimes).toEqual([ConcessionNoticeRegime.Standard]);
        });

        it("returns only the standard regime for construction, Приложение № 3 ancillary services included", () => {
            // Arrange
            const subject = {
                concessionSubjectType: constructionSubjectType,
                servicesSubTypes: [socialAnnex3SubType],
            };

            // Act
            const regimes = listConcessionNoticeRegimes(subject);

            // Assert
            expect(regimes).toEqual([ConcessionNoticeRegime.Standard]);
        });

        it("returns only the standard regime for a subject not yet stated", () => {
            // Arrange
            const subject = {
                concessionSubjectType: null,
                servicesSubTypes: [],
            };

            // Act
            const regimes = listConcessionNoticeRegimes(subject);

            // Assert
            expect(regimes).toEqual([ConcessionNoticeRegime.Standard]);
        });

        it("returns only the standard regime for a legacy subject", () => {
            // Arrange
            const subject = {
                concessionSubjectType: legacyUseSubjectType,
                servicesSubTypes: [],
            };

            // Act
            const regimes = listConcessionNoticeRegimes(subject);

            // Assert
            expect(regimes).toEqual([ConcessionNoticeRegime.Standard]);
        });
    });
});

describe("isValidConcessionNoticeRegime", () => {
    describe("success", () => {
        it("returns true for a known regime", () => {
            // Arrange
            const value = ConcessionNoticeRegime.Light;

            // Act
            const isValid = isValidConcessionNoticeRegime(value);

            // Assert
            expect(isValid).toBe(true);
        });

        it("returns false for an unknown regime", () => {
            // Arrange
            const value = "MIXED";

            // Act
            const isValid = isValidConcessionNoticeRegime(value);

            // Assert
            expect(isValid).toBe(false);
        });
    });
});
