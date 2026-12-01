import "server-only";

import { legacyMigrationRepository } from "../../infrastructure/legacy-notice-pdf-repository";

export function findLegacyMigrationActorId(): Promise<string> {
    return legacyMigrationRepository.findActorId();
}
