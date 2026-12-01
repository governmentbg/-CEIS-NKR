import { describe, expect, it } from "vitest";

import { cpvCodes } from "../../cpv";

describe("cpvCodes", () => {
    describe("success", () => {
        it("lists every division as a root with a unique eight-digit id", () => {
            // Act
            const ids = new Set(cpvCodes.all.map((cpv) => cpv.id));

            // Assert
            expect(ids.size).toBe(cpvCodes.all.length);
            expect(cpvCodes.roots).toHaveLength(45);
            for (const root of cpvCodes.roots) {
                expect(root.id).toMatch(/^\d{2}000000$/);
                expect(cpvCodes.getParentId(root.id)).toBeNull();
            }
        });

        it("derives the parent by zeroing the last significant digit", () => {
            // Assert
            expect(cpvCodes.getParentId("33141110")).toBe("33141100");
            expect(cpvCodes.getParentId("33141100")).toBe("33141000");
            expect(cpvCodes.getParentId("33100000")).toBe("33000000");
        });

        it("attaches a code without a listed parent to its nearest existing ancestor", () => {
            // Arrange
            const orphanId = "30192121";
            const missingParentId = "30192120";
            const nearestAncestorId = "30192100";

            // Act
            const siblingIds = cpvCodes
                .getChildren(nearestAncestorId)
                .map((cpv) => cpv.id);

            // Assert
            expect(cpvCodes.has(missingParentId)).toBe(false);
            expect(cpvCodes.getParentId(orphanId)).toBe(nearestAncestorId);
            expect(siblingIds).toContain(orphanId);
        });

        it("lists only direct children in nomenclature order", () => {
            // Arrange
            const parentId = "33141000";

            // Act
            const childIds = cpvCodes
                .getChildren(parentId)
                .map((cpv) => cpv.id);

            // Assert
            expect(childIds).toHaveLength(9);
            expect(childIds[0]).toBe("33141100");
            expect(childIds).not.toContain("33141110");
            expect(cpvCodes.hasChildren(parentId)).toBe(true);
        });

        it("returns no children for a leaf code", () => {
            // Arrange
            const leafId = "33141111";

            // Assert
            expect(cpvCodes.getChildren(leafId)).toHaveLength(0);
            expect(cpvCodes.hasChildren(leafId)).toBe(false);
        });

        it("returns the ancestor chain from the division down to the parent", () => {
            // Assert
            expect(cpvCodes.getAncestorIds("33141110")).toEqual([
                "33000000",
                "33100000",
                "33140000",
                "33141000",
                "33141100",
            ]);
            expect(cpvCodes.getAncestorIds("33000000")).toEqual([]);
        });

        it("reaches a root through the ancestor chain of every code", () => {
            // Assert
            for (const cpv of cpvCodes.all) {
                const topId = cpvCodes.getAncestorIds(cpv.id)[0] ?? cpv.id;
                expect(cpvCodes.getParentId(topId)).toBeNull();
            }
        });

        it("returns no parent and no ancestors for an unknown id", () => {
            // Arrange
            const unknownId = "99999999";

            // Assert
            expect(cpvCodes.getParentId(unknownId)).toBeNull();
            expect(cpvCodes.getAncestorIds(unknownId)).toEqual([]);
            expect(cpvCodes.getChildren(unknownId)).toHaveLength(0);
        });

        it("matches a code prefix", () => {
            // Arrange
            const prefix = "3314";

            // Act
            const results = cpvCodes.search(prefix);

            // Assert
            expect(results.length).toBeGreaterThan(0);
            for (const cpv of results) {
                expect(cpv.id.startsWith(prefix)).toBe(true);
            }
        });

        it("matches a description case-insensitively in either language", () => {
            // Arrange
            const gauzeId = "33141114";

            // Act
            const bulgarianIds = cpvCodes.search("МАРЛЯ").map((cpv) => cpv.id);
            const englishIds = cpvCodes
                .search("medical GAUZE")
                .map((cpv) => cpv.id);

            // Assert
            expect(bulgarianIds).toContain(gauzeId);
            expect(englishIds).toContain(gauzeId);
        });

        it("requires every whitespace-separated term to match", () => {
            // Arrange
            const query = "медицинска марля";

            // Act
            const results = cpvCodes.search(query);

            // Assert
            expect(results.map((cpv) => cpv.id)).toContain("33141114");
            for (const cpv of results) {
                const name = cpv.name.toLocaleLowerCase();
                expect(name).toContain("медицинска");
                expect(name).toContain("марля");
            }
        });

        it("returns the whole nomenclature for a blank query", () => {
            // Assert
            expect(cpvCodes.search("   ")).toBe(cpvCodes.all);
        });

        it("returns no results for a term matching nothing", () => {
            // Assert
            expect(cpvCodes.search("zzzzqqqq")).toHaveLength(0);
        });
    });
});
