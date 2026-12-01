import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { PublicConcessionLaw } from "../../../concession-register";
import {
    publicationKindKeywords,
    publicConcessionDocumentTypeKeywords,
    publicConcessionLawKeywords,
} from "../../components/public-concession-detail-labels";
import {
    PublicConcessionDocumentType,
    PublicConcessionPublicationKind,
} from "../../domain/public-concession-detail-query";

describe("public concession detail labels", () => {
    describe("success", () => {
        it("maps each public concession law to its localized keyword", () => {
            // Arrange
            const expectedKeywords = {
                [PublicConcessionLaw.Zk]: str.concessions.law.zk,
                [PublicConcessionLaw.Zuchk]: str.concessions.law.zuchk,
                [PublicConcessionLaw.Zpb]: str.concessions.law.zpb,
                [PublicConcessionLaw.Zv]: str.concessions.law.zv,
            };

            // Act
            const keywords = publicConcessionLawKeywords;

            // Assert
            expect(keywords).toEqual(expectedKeywords);
        });

        it("maps each publication kind to its localized keyword", () => {
            // Arrange
            const expectedKeywords = {
                [PublicConcessionPublicationKind.AwardNotice]:
                    str.concessions.publicDetail.publications.awardNotice,
                [PublicConcessionPublicationKind.AmendmentNotice]:
                    str.concessions.publicDetail.publications.amendmentNotice,
            };

            // Act
            const keywords = publicationKindKeywords;

            // Assert
            expect(keywords).toEqual(expectedKeywords);
        });

        it("maps every public document type to a localized keyword", () => {
            // Arrange
            const documentTypes = Object.values(PublicConcessionDocumentType);

            // Act
            const keywords = publicConcessionDocumentTypeKeywords;

            // Assert
            expect(Object.keys(keywords).sort()).toEqual(
                [...documentTypes].sort(),
            );
            expect(keywords[PublicConcessionDocumentType.TerminationAct]).toBe(
                str.concessions.documentType.terminationAct,
            );
        });
    });
});
