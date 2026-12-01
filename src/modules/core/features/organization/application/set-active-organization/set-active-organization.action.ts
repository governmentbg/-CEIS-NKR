"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { str } from "@/building-blocks/application/localization";
import {
    uuIdSchema,
    validateInput,
} from "@/building-blocks/application/validation";
import type { Result } from "@/building-blocks/domain/result";
import { organizationService } from "@/building-blocks/infrastructure/authorization";
import { getCurrentWorkspacePath } from "../../routing/organization-workspace-routing";

const setActiveOrganizationSchema = z.object({
    organizationId: uuIdSchema,
});

export async function setActiveOrganizationAction(
    _previousResult: Result,
    formData: FormData,
): Promise<Result> {
    const validationResult = validateInput({
        schema: setActiveOrganizationSchema,
        input: {
            organizationId: formData.get("organizationId"),
        },
        messageKeyword: str.core.workspaces.organizationSwitcher.switchFailed,
    });

    if (!validationResult.isSuccess) {
        return validationResult;
    }

    const result = await organizationService.setActiveOrganization({
        organizationId: validationResult.value.organizationId,
    });

    if (!result.isSuccess) {
        return result;
    }

    redirect(await getCurrentWorkspacePath());
}
