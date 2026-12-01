import { describe, expect, it } from "vitest";

import { expectSuccessResult } from "@/tests/default-assertions";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";

import { publicationFormService } from "../../application/publication-form-service";
import type { PublicationForm } from "../../domain/publication-form";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";
import { publicationFormRepository } from "../../infrastructure/publication-form-repository";

async function createLoadedDraftForm(): Promise<PublicationForm> {
    await signInAsSeededSystemAdministrator();
    const createResult = await publicationFormService.createForm({
        formKey: TedPublicationFormKey.ConcessionNotice,
    });
    expectSuccessResult(createResult);

    const form = await publicationFormRepository.findById(
        createResult.value.formId,
    );

    if (!form) {
        throw new Error("Expected the created publication form.");
    }

    return form;
}

describe("publicationFormRepository.updateIfUnchanged", () => {
    describe("success", () => {
        it("persists the write for a form unchanged since it was read", async () => {
            // Arrange
            const form = await createLoadedDraftForm();

            // Act
            const persisted =
                await publicationFormRepository.updateIfUnchanged(form);

            // Assert
            expect(persisted).not.toBeNull();
            expect(persisted?.id).toBe(form.id);
        });

        it("returns null without writing for a form modified since it was read", async () => {
            // Arrange
            const staleCopy = await createLoadedDraftForm();
            const concurrentCopy = await publicationFormRepository.findById(
                staleCopy.id,
            );

            if (!concurrentCopy) {
                throw new Error("Expected the created publication form.");
            }

            await publicationFormRepository.update(concurrentCopy);

            // Act
            const persisted =
                await publicationFormRepository.updateIfUnchanged(staleCopy);

            // Assert
            expect(persisted).toBeNull();
        });
    });
});
