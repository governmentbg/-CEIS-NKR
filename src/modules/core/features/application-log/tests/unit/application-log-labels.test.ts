import { describe, expect, it } from "vitest";

import {
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    applicationLogOperationTypesByModule,
} from "@/building-blocks/application-log";

import {
    type ApplicationLogFilterOption,
    type ApplicationLogFilterOptionGroup,
    buildOperationOptions,
    buildSearchScopeOptions,
    formatApplicationLogContext,
} from "../../application/application-log-labels";

const t: Translator = (keyword) => keyword;

function isGroup(
    option: ApplicationLogFilterOption | ApplicationLogFilterOptionGroup,
): option is ApplicationLogFilterOptionGroup {
    return "options" in option;
}

function isFlatOption(
    option: ApplicationLogFilterOption | ApplicationLogFilterOptionGroup,
): option is ApplicationLogFilterOption {
    return !isGroup(option);
}

describe("buildOperationOptions", () => {
    describe("success", () => {
        it("returns a flat action list for the chosen module", () => {
            // Arrange
            const moduleType = applicationLogModuleType.news;

            // Act
            const options = buildOperationOptions(moduleType, t);

            // Assert
            expect(options.some(isGroup)).toBe(false);
            expect(
                options
                    .filter(isFlatOption)
                    .map((option) => option.value)
                    .sort(),
            ).toEqual(
                [...applicationLogOperationTypesByModule[moduleType]].sort(),
            );
        });

        it("groups every action under its module when no module is chosen", () => {
            // Arrange
            const moduleTypes = Object.values(applicationLogModuleType);

            // Act
            const options = buildOperationOptions(undefined, t);

            // Assert
            const groups = options.filter(isGroup);
            expect(groups).toHaveLength(options.length);
            expect(groups.map((group) => group.id).sort()).toEqual(
                [...moduleTypes].sort(),
            );
            for (const moduleType of moduleTypes) {
                const group = groups.find(
                    (candidate) => candidate.id === moduleType,
                );

                expect(
                    group?.options.map((option) => option.value).sort(),
                ).toEqual(
                    [
                        ...applicationLogOperationTypesByModule[moduleType],
                    ].sort(),
                );
            }
        });

        it("keeps every action selectable when no module is chosen", () => {
            // Arrange
            const allOperationTypes = Object.values(
                applicationLogOperationType,
            );

            // Act
            const options = buildOperationOptions(undefined, t);

            // Assert
            const groupedOperationTypes = options
                .filter(isGroup)
                .flatMap((group) =>
                    group.options.map((option) => option.value),
                );
            expect(groupedOperationTypes.sort()).toEqual(
                [...allOperationTypes].sort(),
            );
        });
    });
});

describe("formatApplicationLogContext", () => {
    describe("success", () => {
        it("renders no context as an empty string", () => {
            // Act
            const text = formatApplicationLogContext(null);

            // Assert
            expect(text).toBe("");
        });

        it("renders each key with its value and leaves an absent value empty", () => {
            // Arrange
            const context = {
                concessionId: "019ee082-1de6-7000-a92b-01af505a2bb6",
                amendmentId: null,
                reportingYear: 2026,
            };

            // Act
            const text = formatApplicationLogContext(context);

            // Assert
            expect(text).toBe(
                "concessionId: 019ee082-1de6-7000-a92b-01af505a2bb6; amendmentId: ; reportingYear: 2026",
            );
        });

        it("renders a nested object value as JSON", () => {
            // Arrange
            const context = { placesOfPerformance: [{ municipality: "SOF" }] };

            // Act
            const text = formatApplicationLogContext(context);

            // Assert
            expect(text).toBe('placesOfPerformance: [{"municipality":"SOF"}]');
        });
    });
});

describe("buildSearchScopeOptions", () => {
    describe("success", () => {
        it("returns one option per search scope labelled with its translated keyword", () => {
            // Arrange
            const scopeKeywords = str.core.applicationLog.scopes;

            // Act
            const options = buildSearchScopeOptions(t);

            // Assert
            expect(options).toEqual([
                { value: "user", label: scopeKeywords.user },
                { value: "context", label: scopeKeywords.context },
                { value: "ipAddress", label: scopeKeywords.ipAddress },
            ]);
        });
    });
});
