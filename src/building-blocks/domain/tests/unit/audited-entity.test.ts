import { describe, expect, it } from "vitest";

import { AuditedEntityBase, type IAuditedEntity } from "../../audited-entity";

class TestAuditedEntity extends AuditedEntityBase {
    public static create(auditFields: IAuditedEntity): TestAuditedEntity {
        return new TestAuditedEntity(auditFields);
    }
}

const createdAt = new Date("2026-03-04T10:15:00.000Z");
const updatedAt = new Date("2026-05-06T11:30:00.000Z");
const createdByUserId = "11111111-1111-7111-8111-111111111111";
const updatedByUserId = "22222222-2222-7222-8222-222222222222";

describe("AuditedEntityBase", () => {
    describe("success", () => {
        it("exposes the audit fields it was constructed with", () => {
            // Arrange
            const entity = TestAuditedEntity.create({
                createdAt,
                createdByUserId,
                updatedAt,
                updatedByUserId,
            });

            // Act
            const result = {
                createdAt: entity.createdAt,
                createdByUserId: entity.createdByUserId,
                updatedAt: entity.updatedAt,
                updatedByUserId: entity.updatedByUserId,
            };

            // Assert
            expect(result).toEqual({
                createdAt,
                createdByUserId,
                updatedAt,
                updatedByUserId,
            });
        });

        it("returns a fresh copy of the dates so callers cannot mutate the entity", () => {
            // Arrange
            const entity = TestAuditedEntity.create({ createdAt, updatedAt });

            // Act
            const firstCreatedAt = entity.createdAt;
            const firstUpdatedAt = entity.updatedAt;
            firstCreatedAt?.setFullYear(1999);
            firstUpdatedAt?.setFullYear(1999);

            // Assert
            expect(entity.createdAt).toEqual(createdAt);
            expect(entity.updatedAt).toEqual(updatedAt);
        });

        it("keeps the entity's dates when the caller later mutates the date it passed in", () => {
            // Arrange
            const passedCreatedAt = new Date(createdAt);
            const entity = TestAuditedEntity.create({
                createdAt: passedCreatedAt,
            });

            // Act
            passedCreatedAt.setFullYear(1999);

            // Assert
            expect(entity.createdAt).toEqual(createdAt);
        });

        it("returns null user ids when the audit user ids are null", () => {
            // Arrange
            const entity = TestAuditedEntity.create({
                createdByUserId: null,
                updatedByUserId: null,
            });

            // Act
            const result = {
                createdByUserId: entity.createdByUserId,
                updatedByUserId: entity.updatedByUserId,
            };

            // Assert
            expect(result).toEqual({
                createdByUserId: null,
                updatedByUserId: null,
            });
        });

        it("returns undefined dates and user ids when none were supplied", () => {
            // Arrange
            const entity = TestAuditedEntity.create({});

            // Act
            const result = {
                createdAt: entity.createdAt,
                createdByUserId: entity.createdByUserId,
                updatedAt: entity.updatedAt,
                updatedByUserId: entity.updatedByUserId,
            };

            // Assert
            expect(result).toEqual({
                createdAt: undefined,
                createdByUserId: undefined,
                updatedAt: undefined,
                updatedByUserId: undefined,
            });
        });
    });
});
