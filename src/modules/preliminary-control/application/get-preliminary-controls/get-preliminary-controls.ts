import "server-only";

import type { PaginatedResult } from "@/building-blocks/domain/pagination";
import type {
    PreliminaryControlListItem,
    PreliminaryControlListQuery,
} from "../../infrastructure/models";
import { preliminaryControlReadOnlyRepository } from "../../infrastructure/preliminary-control-read-only-repository";

export async function getPreliminaryControls(
    query: PreliminaryControlListQuery,
): Promise<PaginatedResult<PreliminaryControlListItem>> {
    return preliminaryControlReadOnlyRepository.findAll(query);
}
