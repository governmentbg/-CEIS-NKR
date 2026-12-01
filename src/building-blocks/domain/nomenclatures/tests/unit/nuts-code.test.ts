import { describe, expect, it } from "vitest";

import { districts } from "../../district";
import { nutsCodes } from "../../nuts-code";

describe("nutsCodes", () => {
    describe("success", () => {
        it("contains all levels in a single set with unique ids", () => {
            // Act
            const ids = new Set(nutsCodes.all.map((nutsCode) => nutsCode.id));
            const level0 = nutsCodes.all.filter(
                (nutsCode) => nutsCode.id.length === 2,
            );
            const level1 = nutsCodes.all.filter(
                (nutsCode) => nutsCode.id.length === 3,
            );
            const level2 = nutsCodes.all.filter(
                (nutsCode) => nutsCode.id.length === 4,
            );
            const level3 = nutsCodes.all.filter(
                (nutsCode) => nutsCode.id.length === 5,
            );

            // Assert
            expect(nutsCodes.all).toHaveLength(37);
            expect(ids.size).toBe(nutsCodes.all.length);
            expect(level0).toHaveLength(1);
            expect(level1).toHaveLength(2);
            expect(level2).toHaveLength(6);
            expect(level3).toHaveLength(28);
        });

        it("covers every district with a matching level 3 nuts code", () => {
            // Act
            const level3Names = new Set(
                nutsCodes.all
                    .filter((nutsCode) => nutsCode.id.length === 5)
                    .map((nutsCode) => nutsCode.nameEn),
            );

            // Assert
            expect(level3Names.size).toBe(districts.all.length);
            for (const district of districts.all) {
                expect(level3Names.has(district.nameEn)).toBe(true);
            }
        });

        it("strips the wrapping quotes from level 1 names", () => {
            // Act
            const level1Names = nutsCodes.all
                .filter((nutsCode) => nutsCode.id.length === 3)
                .flatMap((nutsCode) => [nutsCode.name, nutsCode.nameEn]);

            // Assert
            for (const name of level1Names) {
                expect(name).not.toContain('"');
                expect(name).not.toMatch(/^(район|region)\s/);
            }
        });

        it("returns the nuts code matching a known id", () => {
            // Act
            const nutsCode = nutsCodes.getById("BG3");

            // Assert
            expect(nutsCode?.id).toBe("BG3");
        });

        it("returns undefined for an unknown id", () => {
            // Assert
            expect(nutsCodes.getById("BG999")).toBeUndefined();
        });

        it("recognizes a known id and rejects an unknown one", () => {
            // Assert
            expect(nutsCodes.has("BG3")).toBe(true);
            expect(nutsCodes.has("BG999")).toBe(false);
        });

        it("classifies only five-character codes as level 3", () => {
            // Assert
            expect(nutsCodes.isLevel3("BG341")).toBe(true);
            expect(nutsCodes.isLevel3("BG34")).toBe(false);
            expect(nutsCodes.isLevel3("BG3")).toBe(false);
            expect(nutsCodes.isLevel3("BG")).toBe(false);
        });

        it("roots the tree at the country and derives the parent by dropping the last digit", () => {
            // Assert
            expect(nutsCodes.roots.map((nutsCode) => nutsCode.id)).toEqual([
                "BG",
            ]);
            expect(nutsCodes.getParentId("BG311")).toBe("BG31");
            expect(nutsCodes.getParentId("BG31")).toBe("BG3");
            expect(nutsCodes.getParentId("BG3")).toBe("BG");
            expect(nutsCodes.getParentId("BG")).toBeNull();
        });

        it("lists only direct children in nomenclature order", () => {
            // Arrange
            const parentId = "BG3";
            const leafId = "BG311";

            // Act
            const childIds = nutsCodes
                .getChildren(parentId)
                .map((nutsCode) => nutsCode.id);

            // Assert
            expect(childIds).toEqual(["BG31", "BG32", "BG33", "BG34"]);
            expect(nutsCodes.hasChildren(parentId)).toBe(true);
            expect(nutsCodes.hasChildren(leafId)).toBe(false);
            expect(nutsCodes.getChildren(leafId)).toHaveLength(0);
        });

        it("returns the ancestor chain from the country down to the parent", () => {
            // Assert
            expect(nutsCodes.getAncestorIds("BG311")).toEqual([
                "BG",
                "BG3",
                "BG31",
            ]);
            expect(nutsCodes.getAncestorIds("BG")).toEqual([]);
            expect(nutsCodes.getAncestorIds("BG999")).toEqual([]);
        });

        it("matches a code prefix regardless of letter case", () => {
            // Arrange
            const prefix = "bg31";

            // Act
            const ids = nutsCodes.search(prefix).map((nutsCode) => nutsCode.id);

            // Assert
            expect(ids).toEqual([
                "BG31",
                "BG311",
                "BG312",
                "BG313",
                "BG314",
                "BG315",
            ]);
        });

        it("matches a name case-insensitively in either language", () => {
            // Arrange
            const vidinId = "BG311";

            // Act
            const bulgarianIds = nutsCodes
                .search("ВИДИН")
                .map((nutsCode) => nutsCode.id);
            const englishIds = nutsCodes
                .search("vidin")
                .map((nutsCode) => nutsCode.id);

            // Assert
            expect(bulgarianIds).toEqual([vidinId]);
            expect(englishIds).toEqual([vidinId]);
        });

        it("returns the whole nomenclature for a blank query", () => {
            // Assert
            expect(nutsCodes.search("   ")).toBe(nutsCodes.all);
        });
    });
});
