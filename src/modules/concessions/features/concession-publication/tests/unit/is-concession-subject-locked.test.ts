import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { createUuid } from "@/building-blocks/domain/ids";
import { isConcessionSubjectLockedByAwardNotice } from "../../application/is-concession-subject-locked";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationStatus } from "../../domain/concession-publication-status";
import { concessionPublicationReadOnlyRepository } from "../../infrastructure/concession-publication-read-only-repository";
import { buildConcession } from "./concession-publication-fixtures";

const awardNoticeRow = {
    id: createUuid(),
    formKey: ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
    status: ConcessionPublicationStatus.Draft,
    stateGazetteIssueNumber: null,
    stateGazetteIssueDeferredAt: null,
};

let findAwardNoticeSpy: MockInstance<
    typeof concessionPublicationReadOnlyRepository.findAwardNoticeByConcessionId
>;

beforeEach(() => {
    findAwardNoticeSpy = vi
        .spyOn(
            concessionPublicationReadOnlyRepository,
            "findAwardNoticeByConcessionId",
        )
        .mockResolvedValue(null);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("isConcessionSubjectLockedByAwardNotice", () => {
    describe("success", () => {
        // A procedure-born concession cannot change the subject it was handed
        // at all, so the lock has nothing to add and asks nothing of the
        // repository.
        it("returns false for a procedure-born concession above the threshold without a query", async () => {
            // Arrange
            const concession = buildConcession({
                origin: ConcessionOrigin.Procedure,
                procedureId: createUuid(),
                isAboveEuropeanThreshold: true,
            });

            // Act
            const isLocked =
                await isConcessionSubjectLockedByAwardNotice(concession);

            // Assert
            expect(isLocked).toBe(false);
            expect(findAwardNoticeSpy).not.toHaveBeenCalled();
        });

        // Below the threshold the set is the Формуляр alone whatever the
        // subject, so a subject change cannot strand a notice.
        it("returns false for a concession under Приложение № 4 below the threshold without a query", async () => {
            // Arrange
            const concession = buildConcession({
                origin: ConcessionOrigin.Annex4Exception,
                isAboveEuropeanThreshold: false,
            });

            // Act
            const isLocked =
                await isConcessionSubjectLockedByAwardNotice(concession);

            // Assert
            expect(isLocked).toBe(false);
            expect(findAwardNoticeSpy).not.toHaveBeenCalled();
        });

        it("returns false for a concession under Приложение № 4 whose threshold is unresolved", async () => {
            // Arrange
            const concession = buildConcession({
                origin: ConcessionOrigin.Annex4Exception,
                isAboveEuropeanThreshold: null,
            });

            // Act
            const isLocked =
                await isConcessionSubjectLockedByAwardNotice(concession);

            // Assert
            expect(isLocked).toBe(false);
            expect(findAwardNoticeSpy).not.toHaveBeenCalled();
        });

        it("returns true for a concession under Приложение № 4 above the threshold with an award notice", async () => {
            // Arrange
            const concession = buildConcession({
                origin: ConcessionOrigin.Annex4Exception,
                isAboveEuropeanThreshold: true,
            });
            findAwardNoticeSpy.mockResolvedValue(awardNoticeRow);

            // Act
            const isLocked =
                await isConcessionSubjectLockedByAwardNotice(concession);

            // Assert
            expect(isLocked).toBe(true);
            expect(findAwardNoticeSpy).toHaveBeenCalledWith(concession.id);
        });

        it("returns false for a concession under Приложение № 4 above the threshold without an award notice", async () => {
            // Arrange
            const concession = buildConcession({
                origin: ConcessionOrigin.Annex4Exception,
                isAboveEuropeanThreshold: true,
            });

            // Act
            const isLocked =
                await isConcessionSubjectLockedByAwardNotice(concession);

            // Assert
            expect(isLocked).toBe(false);
            expect(findAwardNoticeSpy).toHaveBeenCalledWith(concession.id);
        });

        it("returns true for an amendment of a concession under Приложение № 4 above the threshold without a query", async () => {
            // Arrange
            const amendment = buildConcession({
                origin: ConcessionOrigin.Annex4Exception,
                isAboveEuropeanThreshold: true,
                amendmentOfConcessionId: createUuid(),
            });

            // Act
            const isLocked =
                await isConcessionSubjectLockedByAwardNotice(amendment);

            // Assert
            expect(amendment.isAmendment).toBe(true);
            expect(isLocked).toBe(true);
            expect(findAwardNoticeSpy).not.toHaveBeenCalled();
        });

        it("returns false for an amendment of a concession under Приложение № 4 below the threshold without a query", async () => {
            // Arrange
            const amendment = buildConcession({
                origin: ConcessionOrigin.Annex4Exception,
                isAboveEuropeanThreshold: false,
                amendmentOfConcessionId: createUuid(),
            });

            // Act
            const isLocked =
                await isConcessionSubjectLockedByAwardNotice(amendment);

            // Assert
            expect(amendment.isAmendment).toBe(true);
            expect(isLocked).toBe(false);
            expect(findAwardNoticeSpy).not.toHaveBeenCalled();
        });
    });
});
