import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { ConcessionExecutionInfo } from "../../domain/concession-execution-info";
import { concessionExecutionInfoFormKey } from "../../domain/concession-execution-info-form-key";
import { ConcessionExecutionInfoStatus } from "../../domain/concession-execution-info-status";

const concessionId = createUuid();
const publicationFormId = createUuid();
const reportingYear = 2025;

function createReport(): ConcessionExecutionInfo {
    const result = ConcessionExecutionInfo.create({
        concessionId,
        publicationFormId,
        formKey: concessionExecutionInfoFormKey,
        reportingYear,
    });
    expectSuccessResult(result);

    return result.value;
}

describe("ConcessionExecutionInfo.create", () => {
    describe("success", () => {
        it("starts a draft report for the given year with no publication date", () => {
            // Arrange / Act
            const report = createReport();

            // Assert
            expect(report.concessionId).toBe(concessionId);
            expect(report.publicationFormId).toBe(publicationFormId);
            expect(report.formKey).toBe(concessionExecutionInfoFormKey);
            expect(report.reportingYear).toBe(reportingYear);
            expect(report.status).toBe(ConcessionExecutionInfoStatus.Draft);
            expect(report.publishedAt).toBeNull();
            expect(report.isPublished).toBe(false);
        });
    });

    describe("failure", () => {
        it("refuses a form key that is not the execution information form", () => {
            // Arrange
            const formKey = "bg:zk-concession-award-notice";

            // Act
            const result = ConcessionExecutionInfo.create({
                concessionId,
                publicationFormId,
                formKey,
                reportingYear,
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["formKey"]] });
        });

        it("refuses a publication form id that is not a uuid", () => {
            // Arrange
            const malformedPublicationFormId = "not-a-uuid";

            // Act
            const result = ConcessionExecutionInfo.create({
                concessionId,
                publicationFormId: malformedPublicationFormId,
                formKey: concessionExecutionInfoFormKey,
                reportingYear,
            });

            // Assert
            expectFailureResult(result, {
                issuePaths: [["publicationFormId"]],
            });
        });

        it("refuses a fractional reporting year", () => {
            // Arrange
            const fractionalYear = 2025.5;

            // Act
            const result = ConcessionExecutionInfo.create({
                concessionId,
                publicationFormId,
                formKey: concessionExecutionInfoFormKey,
                reportingYear: fractionalYear,
            });

            // Assert
            expectFailureResult(result, { issuePaths: [["reportingYear"]] });
        });
    });
});

describe("ConcessionExecutionInfo.syncStatus", () => {
    describe("success", () => {
        it("stamps the publication date when the report reaches Published", () => {
            // Arrange
            const report = createReport();
            const publishedAt = new Date("2026-03-01T10:00:00.000Z");

            // Act
            report.syncStatus(
                ConcessionExecutionInfoStatus.Published,
                publishedAt,
            );

            // Assert
            expect(report.status).toBe(ConcessionExecutionInfoStatus.Published);
            expect(report.publishedAt).toEqual(publishedAt);
            expect(report.isPublished).toBe(true);
        });

        it("keeps the first publication date when the publication is redelivered", () => {
            // Arrange
            const report = createReport();
            const firstPublishedAt = new Date("2026-03-01T10:00:00.000Z");
            const redeliveredAt = new Date("2026-03-02T10:00:00.000Z");
            report.syncStatus(
                ConcessionExecutionInfoStatus.Published,
                firstPublishedAt,
            );

            // Act
            report.syncStatus(
                ConcessionExecutionInfoStatus.Published,
                redeliveredAt,
            );

            // Assert
            expect(report.publishedAt).toEqual(firstPublishedAt);
        });

        it("leaves the publication date empty for a status short of Published", () => {
            // Arrange
            const report = createReport();

            // Act
            report.syncStatus(ConcessionExecutionInfoStatus.ReadyToSubmit);

            // Assert
            expect(report.status).toBe(
                ConcessionExecutionInfoStatus.ReadyToSubmit,
            );
            expect(report.publishedAt).toBeNull();
        });
    });
});
