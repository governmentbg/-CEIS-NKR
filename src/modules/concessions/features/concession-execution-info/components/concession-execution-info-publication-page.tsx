import { notFound } from "next/navigation";

import { formatDate } from "@/building-blocks/application/format";
import {
    getTranslator,
    type Keyword,
    str,
} from "@/building-blocks/application/localization";
import {
    type PublicationFormSchema,
    type PublicationFormSection,
    PublicationFormStatus,
    selectVisibleRootSections,
    withPointNumber,
} from "@/building-blocks/publication-forms-shared/domain";
import { NkrMessage } from "@/components/common/nkr-message";
import { Badge } from "@/components/ui/badge";
import { ConcessionPageShell } from "../../concession";
import { concessionExecutionInfoStatusKeyword } from "../application/concession-execution-info-status-keyword";
import { getConcessionExecutionInfoView } from "../application/get-concession-execution-info-view/get-concession-execution-info-view";
import { AutoValidateExecutionInfo } from "./auto-validate-execution-info";
import { ConcessionExecutionInfoExportButton } from "./concession-execution-info-export-button";
import { PublishConcessionExecutionInfoButton } from "./publish-concession-execution-info-button";

const executionInfoCopy = str.concessions.executionInfo;

// Which root section every node sits under, so a failing validation issue can
// point at the page that fixes it.
function collectRootSectionIdsByNodeId(
    schema: PublicationFormSchema,
): Record<string, string> {
    const index: Record<string, string> = {};

    for (const root of schema.sections) {
        collectNodeIds(root, root.id, index);
    }

    return index;
}

function collectNodeIds(
    section: PublicationFormSection,
    rootSectionId: string,
    into: Record<string, string>,
): void {
    for (const child of section.children) {
        if (child.kind === "node") {
            into[child.nodeId] = rootSectionId;
        } else {
            collectNodeIds(child.section, rootSectionId, into);
        }
    }
}

// The report's publishing step, mirroring the concession's: the status, the
// validation report with a link per failing section, «Валидирай», «Публикувай»
// unlocked at the checkpoint, the PDF, and after publication the date and the
// stored document.
export async function ConcessionExecutionInfoPublicationPage({
    concessionId,
    executionInfoId,
    organizationId,
}: {
    readonly concessionId: string;
    readonly executionInfoId: string;
    readonly organizationId: string;
}) {
    const [result, t] = await Promise.all([
        getConcessionExecutionInfoView(concessionId, executionInfoId),
        getTranslator(),
    ]);

    if (
        !result.isSuccess ||
        result.value.concedentOrganizationId !== organizationId ||
        !result.value.executionInfo
    ) {
        notFound();
    }

    const { executionInfo } = result.value;
    const basePath = `/concedent/${organizationId}/concessions/${concessionId}/execution-info/${executionInfoId}`;
    const isPublished =
        executionInfo.status === PublicationFormStatus.Published;
    const sections = selectVisibleRootSections(
        executionInfo.model.schema,
        executionInfo.model.answers,
    ).map((section) => ({
        sectionId: section.id,
        href: `${basePath}/${section.id}`,
        label: withPointNumber(
            t(section.label as Keyword),
            section.pointNumber,
        ),
    }));

    return (
        <ConcessionPageShell
            titleText={`${t(executionInfoCopy.formTitle, {
                year: String(executionInfo.reportingYear),
            })} — ${t(executionInfoCopy.publication.title)}`}
        >
            <div className="flex flex-col gap-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <span className="text-muted-foreground text-sm">
                            {t(str.publicationForms.statusLabel)}
                        </span>
                        <Badge
                            variant={
                                executionInfo.status ===
                                PublicationFormStatus.PublicationFailed
                                    ? "destructive"
                                    : "secondary"
                            }
                        >
                            {t(
                                concessionExecutionInfoStatusKeyword(
                                    executionInfo.status,
                                ),
                            )}
                        </Badge>
                    </div>
                    <ConcessionExecutionInfoExportButton
                        executionInfoId={executionInfoId}
                    />
                </div>
                {isPublished ? (
                    <NkrMessage
                        titleText={t(executionInfoCopy.publication.published, {
                            date: executionInfo.publishedAt
                                ? formatDate(executionInfo.publishedAt)
                                : "",
                        })}
                        variant="success"
                    />
                ) : (
                    <>
                        <AutoValidateExecutionInfo
                            executionInfoId={executionInfoId}
                            sectionIdByNodeId={collectRootSectionIdsByNodeId(
                                executionInfo.model.schema,
                            )}
                            sections={sections}
                            status={executionInfo.status}
                        />
                        <PublishConcessionExecutionInfoButton
                            canPublish={
                                executionInfo.status ===
                                PublicationFormStatus.ReadyToSubmit
                            }
                            executionInfoId={executionInfoId}
                        />
                    </>
                )}
            </div>
        </ConcessionPageShell>
    );
}
