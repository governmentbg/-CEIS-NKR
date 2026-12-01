import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import * as localization from "@/building-blocks/application/localization";
import { str } from "@/building-blocks/application/localization";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import * as core from "@/modules/core/contract";
import { getJointConcedentPickerOptions } from "../../application/get-joint-concedent-picker-options/get-joint-concedent-picker-options";

const concedentOrganizationId = "019ee082-0000-7000-a92b-00af505a2bb6";
const municipalOrganizationId = "019ee082-9000-7000-a92b-09af505a2bb6";
const stateOrganizationId = "019ee082-8000-7000-a92b-08af505a2bb6";

const translateMock = vi.fn();

let getActiveConcedentOrganizationsForJointSelectionMock: MockInstance<
    typeof core.getActiveConcedentOrganizationsForJointSelection
>;

beforeEach(() => {
    translateMock.mockImplementation((keyword: string) => `t:${keyword}`);
    vi.spyOn(localization, "getTranslator").mockResolvedValue(translateMock);
    getActiveConcedentOrganizationsForJointSelectionMock = vi.spyOn(
        core,
        "getActiveConcedentOrganizationsForJointSelection",
    );
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("getJointConcedentPickerOptions", () => {
    describe("success", () => {
        it("offers each eligible joint concedent labelled with its name and translated concedent type", async () => {
            // Arrange
            getActiveConcedentOrganizationsForJointSelectionMock.mockResolvedValue(
                [
                    {
                        organizationId: municipalOrganizationId,
                        concedentName: "Община Бургас",
                        concedentType: ConcedentType.Municipal,
                    },
                    {
                        organizationId: stateOrganizationId,
                        concedentName: "Министерство на икономиката",
                        concedentType: ConcedentType.State,
                    },
                ] as never,
            );

            // Act
            const options = await getJointConcedentPickerOptions(
                concedentOrganizationId,
            );

            // Assert
            expect(
                getActiveConcedentOrganizationsForJointSelectionMock,
            ).toHaveBeenCalledWith({
                excludeOrganizationId: concedentOrganizationId,
            });
            expect(options).toEqual([
                {
                    value: municipalOrganizationId,
                    label: `Община Бургас (t:${str.core.concedents.types.municipal})`,
                },
                {
                    value: stateOrganizationId,
                    label: `Министерство на икономиката (t:${str.core.concedents.types.state})`,
                },
            ]);
        });
    });
});
