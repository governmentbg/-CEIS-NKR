import { beforeEach, describe, expect, it, vi } from "vitest";

const { findUniqueMock, getDatabaseClientMock, updateMock } = vi.hoisted(
    () => ({
        findUniqueMock: vi.fn(),
        getDatabaseClientMock: vi.fn(),
        updateMock: vi.fn(),
    }),
);

vi.mock("../../../infrastructure/database", () => ({
    getDatabaseClient: getDatabaseClientMock,
}));

import { Prisma } from "@/generated/prisma/client";
import { PublicationForm } from "../../domain/publication-form";
import { PublicationFormKind } from "../../domain/publication-form-kind";
import { PublicationFormStatus } from "../../domain/publication-form-status";
import { publicationFormRepository } from "../../infrastructure/publication-form-repository";

const formKey = "bg:bgp001";
const providerVersion = "v1";
const publicationFormId = "01970000-0000-7000-8000-000000000001";
const loadedAt = new Date("2026-10-14T08:00:00.000Z");
const savedAt = new Date("2026-10-14T08:05:00.000Z");

function formWith(
    overrides: { status?: PublicationFormStatus; updatedAt?: Date } = {},
): PublicationForm {
    return new PublicationForm({
        id: publicationFormId,
        formKey,
        kind: PublicationFormKind.BgNational,
        providerVersion,
        status: overrides.status ?? PublicationFormStatus.Draft,
        answers: {
            formKey,
            providerVersion,
            values: {},
            repeatableInstances: {},
        },
        exportedDocumentId: null,
        correctedNoticeVersionIdentifier: null,
        isMigrated: false,
        updatedAt: overrides.updatedAt,
    });
}

function rowOf(form: PublicationForm, updatedAt: Date) {
    return {
        id: form.id,
        formKey: form.formKey,
        kind: form.kind,
        providerVersion: form.providerVersion,
        status: form.status,
        answers: form.answers,
        exportedDocumentId: form.exportedDocumentId,
        correctedNoticeVersionIdentifier: form.correctedNoticeVersionIdentifier,
        isMigrated: form.isMigrated,
        createdAt: loadedAt,
        updatedAt,
    };
}

function staleVersionError(): Prisma.PrismaClientKnownRequestError {
    return new Prisma.PrismaClientKnownRequestError(
        "Record to update not found.",
        { code: "P2025", clientVersion: "test" },
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    getDatabaseClientMock.mockReturnValue({
        publicationForm: { findUnique: findUniqueMock, update: updateMock },
    });
});

describe("publicationFormRepository", () => {
    describe("updateIfUnchanged", () => {
        describe("success", () => {
            it("writes the form only while its loaded version is current and returns the saved form", async () => {
                // Arrange
                const form = formWith({
                    status: PublicationFormStatus.ReadyToSubmit,
                    updatedAt: loadedAt,
                });
                updateMock.mockResolvedValue(rowOf(form, savedAt) as never);

                // Act
                const saved =
                    await publicationFormRepository.updateIfUnchanged(form);

                // Assert
                expect(updateMock).toHaveBeenCalledWith({
                    data: {
                        status: PublicationFormStatus.ReadyToSubmit,
                        providerVersion,
                        answers: form.answers,
                        exportedDocumentId: null,
                    },
                    where: { id: publicationFormId, updatedAt: loadedAt },
                });
                expect(saved?.id).toBe(publicationFormId);
                expect(saved?.updatedAt).toEqual(savedAt);
            });

            it("returns null when the form changed since it was loaded", async () => {
                // Arrange
                const form = formWith({ updatedAt: loadedAt });
                updateMock.mockRejectedValue(staleVersionError());

                // Act
                const saved =
                    await publicationFormRepository.updateIfUnchanged(form);

                // Assert
                expect(saved).toBeNull();
            });
        });

        describe("failure", () => {
            it("rejects a form that was not loaded from the database", async () => {
                // Arrange
                const form = formWith();

                // Act
                const responsePromise =
                    publicationFormRepository.updateIfUnchanged(form);

                // Assert
                await expect(responsePromise).rejects.toThrow(
                    "An optimistic publication form update requires an entity loaded from the database.",
                );
                expect(updateMock).not.toHaveBeenCalled();
            });

            it("rethrows a database error that is not a stale version", async () => {
                // Arrange
                const form = formWith({ updatedAt: loadedAt });
                const databaseError = new Error("connection lost");
                updateMock.mockRejectedValue(databaseError);

                // Act
                const responsePromise =
                    publicationFormRepository.updateIfUnchanged(form);

                // Assert
                await expect(responsePromise).rejects.toBe(databaseError);
            });
        });
    });

    describe("findById", () => {
        describe("success", () => {
            it("returns the form stored under the id", async () => {
                // Arrange
                const form = formWith({ updatedAt: loadedAt });
                findUniqueMock.mockResolvedValue(
                    rowOf(form, loadedAt) as never,
                );

                // Act
                const found =
                    await publicationFormRepository.findById(publicationFormId);

                // Assert
                expect(findUniqueMock).toHaveBeenCalledWith({
                    where: { id: publicationFormId },
                });
                expect(found?.id).toBe(publicationFormId);
                expect(found?.formKey).toBe(formKey);
            });

            it("returns null when no form is stored under the id", async () => {
                // Arrange
                findUniqueMock.mockResolvedValue(null);

                // Act
                const found =
                    await publicationFormRepository.findById(publicationFormId);

                // Assert
                expect(found).toBeNull();
            });
        });
    });
});
