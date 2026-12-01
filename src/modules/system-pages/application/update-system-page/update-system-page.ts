import "server-only";

import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { SystemPage } from "../../domain/system-page";
import { systemPageRepository } from "../../infrastructure/system-page-repository";
import type { UpdateSystemPageInput } from "./update-system-page.validation";

export async function updateSystemPageUseCase(
    input: UpdateSystemPageInput,
): Promise<Result> {
    const systemPageResult = await buildSystemPage(input);

    if (!systemPageResult.isSuccess) {
        return systemPageResult;
    }

    const systemPage = systemPageResult.value;

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.systemPage,
        operationType: applicationLogOperationType.updateSystemPage,
    });

    await executeInTransaction(async () => {
        await systemPageRepository.save(systemPage);
        await writeLog({ systemPageType: systemPage.type });
    });

    return success();
}

// A system page has no seeded row: the first save is what creates it, so an
// absent row is a normal create rather than a not-found failure.
async function buildSystemPage(
    input: UpdateSystemPageInput,
): Promise<Result<SystemPage>> {
    const existingSystemPage = await systemPageRepository.findByType(
        input.type,
    );

    if (!existingSystemPage) {
        return SystemPage.create({
            type: input.type,
            htmlContent: input.htmlContent,
        });
    }

    const updateResult = existingSystemPage.updateHtmlContent(
        input.htmlContent,
    );

    if (!updateResult.isSuccess) {
        return updateResult;
    }

    return success(existingSystemPage);
}
