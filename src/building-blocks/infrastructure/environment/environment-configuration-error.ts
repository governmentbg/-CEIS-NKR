import "server-only";

import type { EnvironmentVariableName } from "./environment-variable-names";

export class EnvironmentConfigurationError extends Error {
    constructor(
        readonly variableName: EnvironmentVariableName,
        message = `${variableName} must be configured.`,
    ) {
        super(message);
        this.name = "EnvironmentConfigurationError";
    }
}
