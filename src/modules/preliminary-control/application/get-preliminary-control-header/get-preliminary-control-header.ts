import "server-only";

import { cache } from "react";
import { uuIdSchema } from "@/building-blocks/application/validation";
import type { PreliminaryControlHeader } from "../../infrastructure/models";
import { preliminaryControlReadOnlyRepository } from "../../infrastructure/preliminary-control-read-only-repository";

export const getPreliminaryControlHeader = cache(
    async (controlId: string): Promise<PreliminaryControlHeader | null> => {
        if (!uuIdSchema.safeParse(controlId).success) {
            return null;
        }

        return preliminaryControlReadOnlyRepository.findHeaderById(controlId);
    },
);
