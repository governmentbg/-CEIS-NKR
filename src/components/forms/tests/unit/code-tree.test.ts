import { describe, expect, it } from "vitest";

import { cpvCodes, nutsCodes } from "@/building-blocks/domain/nomenclatures";
import {
    buildCodeSearchRows,
    buildCodeTreeRows,
    formatCodeLabel,
} from "../../code-tree";

describe("buildCodeTreeRows", () => {
    describe("success", () => {
        it("lists only the roots when nothing is expanded", () => {
            // Act
            const cpvRows = buildCodeTreeRows(cpvCodes, new Set());
            const nutsRows = buildCodeTreeRows(nutsCodes, new Set());

            // Assert
            expect(cpvRows).toHaveLength(cpvCodes.roots.length);
            expect(nutsRows.map((row) => row.entry.id)).toEqual(["BG"]);
            for (const row of [...cpvRows, ...nutsRows]) {
                expect(row.depth).toBe(0);
                expect(row.expanded).toBe(false);
                expect(row.hasChildren).toBe(true);
                expect(row.isMatch).toBe(true);
            }
        });

        it("inserts the children of an expanded division right after it, one level deeper", () => {
            // Arrange
            const expandedId = "33000000";
            const children = cpvCodes.getChildren(expandedId);

            // Act
            const rows = buildCodeTreeRows(cpvCodes, new Set([expandedId]));
            const index = rows.findIndex((row) => row.entry.id === expandedId);
            const childRows = rows.slice(
                index + 1,
                index + 1 + children.length,
            );

            // Assert
            expect(rows).toHaveLength(cpvCodes.roots.length + children.length);
            expect(rows[index]?.expanded).toBe(true);
            expect(childRows.map((row) => row.entry.id)).toEqual(
                children.map((cpv) => cpv.id),
            );
            for (const row of childRows) {
                expect(row.depth).toBe(1);
            }
        });

        it("walks an expanded NUTS branch down to its level-3 regions", () => {
            // Arrange
            const expandedIds = new Set(["BG", "BG3", "BG31"]);

            // Act
            const rows = buildCodeTreeRows(nutsCodes, expandedIds);

            // Assert
            expect(rows.map((row) => row.entry.id)).toEqual([
                "BG",
                "BG3",
                "BG31",
                "BG311",
                "BG312",
                "BG313",
                "BG314",
                "BG315",
                "BG32",
                "BG33",
                "BG34",
                "BG4",
            ]);
            expect(rows.map((row) => row.depth)).toEqual([
                0, 1, 2, 3, 3, 3, 3, 3, 2, 2, 2, 1,
            ]);
            expect(rows.map((row) => row.isLeaf)).toEqual([
                false,
                false,
                false,
                true,
                true,
                true,
                true,
                true,
                false,
                false,
                false,
                false,
            ]);
        });

        it("keeps a branch hidden while an ancestor is collapsed", () => {
            // Arrange
            const hiddenId = "33100000";

            // Act
            const rows = buildCodeTreeRows(cpvCodes, new Set([hiddenId]));

            // Assert
            expect(rows.some((row) => row.entry.id === hiddenId)).toBe(false);
        });
    });
});

describe("buildCodeSearchRows", () => {
    describe("success", () => {
        it("shows a match under its expanded ancestors in tree order", () => {
            // Arrange
            const matchId = "33141110";

            // Act
            const rows = buildCodeSearchRows(cpvCodes, matchId);

            // Assert
            expect(rows.map((row) => row.entry.id)).toEqual([
                "33000000",
                "33100000",
                "33140000",
                "33141000",
                "33141100",
                matchId,
            ]);
            expect(rows.map((row) => row.depth)).toEqual([0, 1, 2, 3, 4, 5]);
            expect(rows.map((row) => row.isMatch)).toEqual([
                false,
                false,
                false,
                false,
                false,
                true,
            ]);
        });

        it("expands a matched code whose descendants also match", () => {
            // Arrange
            const prefix = "3314111";

            // Act
            const rows = buildCodeSearchRows(cpvCodes, prefix);
            const parentRow = rows.find((row) => row.entry.id === "33141110");
            const matchedIds = rows
                .filter((row) => row.isMatch)
                .map((row) => row.entry.id);

            // Assert
            expect(parentRow?.isMatch).toBe(true);
            expect(parentRow?.hasChildren).toBe(true);
            expect(parentRow?.expanded).toBe(true);
            expect(matchedIds).toHaveLength(10);
            for (const id of matchedIds) {
                expect(id.startsWith(prefix)).toBe(true);
            }
        });

        it("matches a NUTS code prefix regardless of letter case", () => {
            // Arrange
            const query = "bg31";

            // Act
            const rows = buildCodeSearchRows(nutsCodes, query);

            // Assert
            expect(rows.map((row) => row.entry.id)).toEqual([
                "BG",
                "BG3",
                "BG31",
                "BG311",
                "BG312",
                "BG313",
                "BG314",
                "BG315",
            ]);
            expect(rows.map((row) => row.isMatch)).toEqual([
                false,
                false,
                true,
                true,
                true,
                true,
                true,
                true,
            ]);
            expect(rows.map((row) => row.isLeaf)).toEqual([
                false,
                false,
                false,
                true,
                true,
                true,
                true,
                true,
            ]);
        });

        it("finds a NUTS region by its name", () => {
            // Arrange
            const regionId = "BG311";
            const region = nutsCodes.getById(regionId);

            // Act
            const rows = buildCodeSearchRows(nutsCodes, region?.name ?? "");

            // Assert
            expect(rows.map((row) => row.entry.id)).toEqual([
                "BG",
                "BG3",
                "BG31",
                regionId,
            ]);
            expect(rows.map((row) => row.isMatch)).toEqual([
                false,
                false,
                false,
                true,
            ]);
        });

        it("returns no rows when nothing matches", () => {
            // Assert
            expect(buildCodeSearchRows(cpvCodes, "zzzzqqqq")).toEqual([]);
            expect(buildCodeSearchRows(nutsCodes, "zzzzqqqq")).toEqual([]);
        });
    });
});

describe("formatCodeLabel", () => {
    describe("success", () => {
        it("joins the code and the name in the requested language", () => {
            // Arrange
            const cpvId = "33141114";
            const cpv = cpvCodes.getById(cpvId);
            const nutsId = "BG311";
            const nutsCode = nutsCodes.getById(nutsId);

            // Assert
            expect(formatCodeLabel(cpvCodes, cpvId, "bg")).toBe(
                `${cpvId} — ${cpv?.name}`,
            );
            expect(formatCodeLabel(cpvCodes, cpvId, "en")).toBe(
                `${cpvId} — ${cpv?.nameEn}`,
            );
            expect(formatCodeLabel(nutsCodes, nutsId, "bg")).toBe(
                `${nutsId} — ${nutsCode?.name}`,
            );
            expect(formatCodeLabel(nutsCodes, nutsId, "en")).toBe(
                `${nutsId} — ${nutsCode?.nameEn}`,
            );
        });

        it("falls back to the bare code for an unknown id", () => {
            // Arrange
            const unknownCpvId = "99999999";
            const unknownNutsId = "BG999";

            // Assert
            expect(formatCodeLabel(cpvCodes, unknownCpvId, "bg")).toBe(
                unknownCpvId,
            );
            expect(formatCodeLabel(nutsCodes, unknownNutsId, "bg")).toBe(
                unknownNutsId,
            );
        });
    });
});
