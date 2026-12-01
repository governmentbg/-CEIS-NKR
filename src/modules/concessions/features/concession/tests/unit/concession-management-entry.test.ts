import { describe, expect, it } from "vitest";

import { resolveConcessionManagementEntry } from "../../domain/concession-management-entry";
import { ConcessionStatus } from "../../domain/concession-status";

const allStatuses = Object.values(ConcessionStatus);

describe("resolveConcessionManagementEntry", () => {
    describe("success", () => {
        it.each([ConcessionStatus.Draft, ConcessionStatus.PendingPublication])(
            "returns publication for an original in %s",
            (status) => {
                // Act
                const result = resolveConcessionManagementEntry({
                    status,
                    isAmendment: false,
                });

                // Assert
                expect(result).toBe("publication");
            },
        );

        it.each([ConcessionStatus.Open, ConcessionStatus.Terminated])(
            "returns management for an original in %s",
            (status) => {
                // Act
                const result = resolveConcessionManagementEntry({
                    status,
                    isAmendment: false,
                });

                // Assert
                expect(result).toBe("management");
            },
        );

        it.each(allStatuses)(
            "returns publication for an amendment in %s",
            (status) => {
                // Act
                const result = resolveConcessionManagementEntry({
                    status,
                    isAmendment: true,
                });

                // Assert
                expect(result).toBe("publication");
            },
        );
    });
});
