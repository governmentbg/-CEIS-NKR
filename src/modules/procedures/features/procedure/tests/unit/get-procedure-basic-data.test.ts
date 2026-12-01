import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import * as subjectLock from "../../../procedure-publication/application/is-procedure-subject-locked";
import { getProcedureBasicData } from "../../application/get-procedure-basic-data/get-procedure-basic-data";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concedentOrganizationId = "019ee082-0000-7000-a92b-00af505a2bb6";
const jointConcedents = [
    {
        organizationId: "019ee082-9000-7000-a92b-09af505a2bb6",
        concedentName: "Кмет на община Бургас",
    },
    {
        organizationId: "019ee082-8000-7000-a92b-08af505a2bb6",
        concedentName: "Министър на туризма",
    },
];

let requirePermissionsMock: MockInstance<
    typeof authorizationService.requirePermissions
>;
let findBasicDataByIdMock: MockInstance<
    typeof procedureReadOnlyRepository.findBasicDataById
>;
let isSubjectLockedMock: MockInstance<
    typeof subjectLock.isProcedureSubjectLockedByOpeningNotice
>;

function buildBasicData(overrides: Record<string, unknown> = {}) {
    return {
        id: procedureId,
        status: ProcedureStatus.Draft,
        concedentOrganizationId,
        concessionName: "Плажна концесия",
        concedentName: "Кмет на община Варна",
        jointConcedents: [],
        ...overrides,
    };
}

beforeEach(() => {
    requirePermissionsMock = vi
        .spyOn(authorizationService, "requirePermissions")
        .mockResolvedValue(undefined);
    findBasicDataByIdMock = vi.spyOn(
        procedureReadOnlyRepository,
        "findBasicDataById",
    );
    isSubjectLockedMock = vi
        .spyOn(subjectLock, "isProcedureSubjectLockedByOpeningNotice")
        .mockResolvedValue(false);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("getProcedureBasicData", () => {
    describe("success", () => {
        it("returns the basic data with the procedure's own concedent and joint concedent names", async () => {
            // Arrange
            findBasicDataByIdMock.mockResolvedValue(
                buildBasicData({ jointConcedents }) as never,
            );

            // Act
            const basicData = await getProcedureBasicData(procedureId);

            // Assert
            expect(basicData?.concedentName).toBe("Кмет на община Варна");
            expect(basicData?.jointConcedents).toEqual(jointConcedents);
            expect(basicData?.concessionName).toBe("Плажна концесия");
            expect(requirePermissionsMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    organizationId: concedentOrganizationId,
                }),
            );
        });

        it("returns no joint concedents for a procedure without joint concedents", async () => {
            // Arrange
            findBasicDataByIdMock.mockResolvedValue(buildBasicData() as never);

            // Act
            const basicData = await getProcedureBasicData(procedureId);

            // Assert
            expect(basicData?.jointConcedents).toEqual([]);
        });

        it("reports the subject locked while an opening notice locks it", async () => {
            // Arrange
            const row = buildBasicData();
            findBasicDataByIdMock.mockResolvedValue(row as never);
            isSubjectLockedMock.mockResolvedValue(true);

            // Act
            const basicData = await getProcedureBasicData(procedureId);

            // Assert
            expect(isSubjectLockedMock).toHaveBeenCalledWith(row);
            expect(basicData?.isSubjectLocked).toBe(true);
        });

        it("reports the subject free while no opening notice locks it", async () => {
            // Arrange
            findBasicDataByIdMock.mockResolvedValue(buildBasicData() as never);

            // Act
            const basicData = await getProcedureBasicData(procedureId);

            // Assert
            expect(basicData?.isSubjectLocked).toBe(false);
        });

        it("returns null for a deleted procedure without checking permissions", async () => {
            // Arrange
            findBasicDataByIdMock.mockResolvedValue(
                buildBasicData({ status: ProcedureStatus.Deleted }) as never,
            );

            // Act
            const basicData = await getProcedureBasicData(procedureId);

            // Assert
            expect(basicData).toBeNull();
            expect(requirePermissionsMock).not.toHaveBeenCalled();
        });

        it("returns null when the procedure does not exist", async () => {
            // Arrange
            findBasicDataByIdMock.mockResolvedValue(null);

            // Act
            const basicData = await getProcedureBasicData(procedureId);

            // Assert
            expect(basicData).toBeNull();
        });
    });
});
