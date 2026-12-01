import { beforeEach, describe, expect, it, vi } from "vitest";

import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { keywords } from "../../../domain/domain-keywords";
import { failureKind, success } from "../../../domain/result";
import { buildVisualModel } from "../../application/editing/build-visual-model";
import { getFormPreview } from "../../application/editing/get-form-preview";
import { getProviderForFormKey } from "../../application/providers/provider-registry";
import type { PublicationFormVisualModel } from "../../domain/publication-form-visual-model";

vi.mock("../../application/providers/provider-registry", () => ({
    getProviderForFormKey: vi.fn(),
}));
vi.mock("../../application/editing/build-visual-model", () => ({
    buildVisualModel: vi.fn(),
}));

const getProviderForFormKeyMock = vi.mocked(getProviderForFormKey);
const buildVisualModelMock = vi.mocked(buildVisualModel);

const formKey = "ted:cn-19";
const version = "1.14.0";

beforeEach(() => {
    getProviderForFormKeyMock.mockReset();
    buildVisualModelMock.mockReset();
});

describe("getFormPreview", () => {
    describe("failure", () => {
        it("rejects a form key that no provider serves", async () => {
            // Arrange
            getProviderForFormKeyMock.mockReturnValue(null);

            // Act
            const result = await getFormPreview(formKey, version);

            // Assert
            expectFailureResult(result, { kind: failureKind.validation });
            expect(result.error.messageKeyword).toBe(
                keywords.publicationForms.errors.unknownForm,
            );
            expect(buildVisualModelMock).not.toHaveBeenCalled();
        });
    });

    describe("success", () => {
        it("builds the visual model from empty answers at the requested version", async () => {
            // Arrange
            const resolver = { resolve: vi.fn() };
            const model = {
                readOnlyNodeKeys: [],
            } as unknown as PublicationFormVisualModel;
            getProviderForFormKeyMock.mockReturnValue({} as never);
            buildVisualModelMock.mockResolvedValue(success(model));

            // Act
            const result = await getFormPreview(formKey, version, resolver);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toBe(model);
            expect(buildVisualModelMock).toHaveBeenCalledWith(
                formKey,
                version,
                {
                    formKey,
                    providerVersion: version,
                    values: {},
                    repeatableInstances: {},
                },
                resolver,
            );
        });
    });
});
