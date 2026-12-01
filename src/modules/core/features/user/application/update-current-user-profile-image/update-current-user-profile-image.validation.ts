import { z } from "zod";
import { str } from "@/building-blocks/application/localization";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const invalidUserProfileImageKeyword =
    str.core.userProfile.updateImageFailed;

export const updateCurrentUserProfileImageSchema = z.object({
    documentId: uuIdSchema,
});

export type UpdateCurrentUserProfileImageInput = z.input<
    typeof updateCurrentUserProfileImageSchema
>;
