import { z } from "zod";
import { str } from "@/building-blocks/application/localization";
import { uuIdSchema } from "@/building-blocks/application/validation";

export const invalidSetBanStatusKeyword =
    str.core.systemUsers.errors.userNotFound;

export const setBanStatusSchema = z.object({
    userId: uuIdSchema,
    isBanned: z.boolean(),
});

export type SetBanStatusInput = z.infer<typeof setBanStatusSchema>;
