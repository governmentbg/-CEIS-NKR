import "server-only";

import { publicationFormRepository } from "../../infrastructure/publication-form-repository";

export function lockForm(publicationFormId: string): Promise<void> {
    return publicationFormRepository.lockById(publicationFormId);
}
