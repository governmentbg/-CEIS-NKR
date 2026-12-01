"use client";

import { IconChevronDown, IconPlus, IconTrash } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    materializedInstanceCount,
    type PublicationFormSchema,
    type PublicationFormSection,
    withPointNumber,
} from "@/building-blocks/publication-forms-shared/domain";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { Button } from "@/components/ui/button";
import {
    Collapsible,
    CollapsiblePanel,
    CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { usePublicationFormState } from "./publication-form-context";
import { PublicationFormNodeField } from "./publication-form-node";
import {
    isSectionVisible,
    sectionHasVisibleContent,
} from "./use-form-visibility";

interface PublicationFormSectionViewProps {
    readonly schema: PublicationFormSchema;
    readonly section: PublicationFormSection;
    readonly instancePath: string;
    readonly pageRootSectionIds: ReadonlySet<string>;
    readonly isRenderRoot: boolean;
    readonly hideTitle?: boolean;
}

export function PublicationFormSectionView({
    schema,
    section,
    instancePath,
    pageRootSectionIds,
    isRenderRoot,
    hideTitle = false,
}: PublicationFormSectionViewProps) {
    const t = useTranslator();
    const { answers, presetValues } = usePublicationFormState();

    if (!isRenderRoot && pageRootSectionIds.has(section.id)) {
        return null;
    }

    if (!isSectionVisible(section, answers, instancePath, presetValues)) {
        return null;
    }

    if (
        !sectionHasVisibleContent(
            schema,
            section,
            answers,
            instancePath,
            presetValues,
            pageRootSectionIds,
        )
    ) {
        return null;
    }

    if (section.repeatable) {
        return (
            <RepeatableSection
                schema={schema}
                section={section}
                instancePath={instancePath}
                pageRootSectionIds={pageRootSectionIds}
                hideTitle={hideTitle}
            />
        );
    }

    const children = (
        <SectionChildren
            schema={schema}
            section={section}
            instancePath={instancePath}
            pageRootSectionIds={pageRootSectionIds}
        />
    );

    if (hideTitle) {
        return <section className="flex flex-col gap-4">{children}</section>;
    }

    return (
        <Collapsible
            className="flex flex-col gap-4"
            defaultOpen
            render={<section />}
        >
            <SectionHeader
                title={withPointNumber(
                    t(section.label as Keyword),
                    section.pointNumber,
                )}
            />
            <CollapsiblePanel className="flex flex-col gap-4">
                {children}
            </CollapsiblePanel>
        </Collapsible>
    );
}

function SectionHeader({
    title,
    actions,
}: {
    readonly title: string;
    readonly actions?: React.ReactNode;
}) {
    return (
        <div className="flex items-center gap-3 justify-between flex-wrap">
            <h3 className="font-semibold text-blue-900 text-lg">
                <CollapsibleTrigger className="group flex items-center gap-2 cursor-pointer rounded-lg text-left">
                    {title}
                    <IconChevronDown
                        aria-hidden="true"
                        className="size-5 shrink-0 transition-transform group-data-panel-open:rotate-180"
                    />
                </CollapsibleTrigger>
            </h3>
            {actions}
        </div>
    );
}

interface SectionChildrenProps {
    readonly schema: PublicationFormSchema;
    readonly section: PublicationFormSection;
    readonly instancePath: string;
    readonly pageRootSectionIds: ReadonlySet<string>;
}

function SectionChildren({
    schema,
    section,
    instancePath,
    pageRootSectionIds,
}: SectionChildrenProps) {
    return (
        <div className="flex flex-col gap-4">
            {section.children.map((child) => {
                if (child.kind === "node") {
                    const node = schema.nodes[child.nodeId];

                    if (!node) {
                        return null;
                    }

                    return (
                        <PublicationFormNodeField
                            key={`${child.nodeId}#${instancePath}`}
                            node={node}
                            instancePath={instancePath}
                        />
                    );
                }

                return (
                    <PublicationFormSectionView
                        key={`${child.section.id}#${instancePath}`}
                        schema={schema}
                        section={child.section}
                        instancePath={instancePath}
                        pageRootSectionIds={pageRootSectionIds}
                        isRenderRoot={false}
                    />
                );
            })}
        </div>
    );
}

const formControlSelector = [
    'input:not([type="hidden"]):not([disabled])',
    "textarea:not([disabled])",
    "select:not([disabled])",
    '[role="combobox"]:not([aria-disabled="true"])',
].join(", ");

function RepeatableSection({
    schema,
    section,
    instancePath,
    pageRootSectionIds,
    hideTitle = false,
}: SectionChildrenProps & { readonly hideTitle?: boolean }) {
    const t = useTranslator();
    const { disabled, getInstanceCount, setInstanceCount, removeInstance } =
        usePublicationFormState();
    const locked = section.readOnly === true;
    const structuralCount = section.structuralInstances ?? 0;
    const count = materializedInstanceCount(
        section,
        getInstanceCount(section.id, instancePath),
    );
    const canAddInstance =
        !locked &&
        (section.maxInstances == null || count < section.maxInstances);
    const [pendingRemovalIndex, setPendingRemovalIndex] = useState<
        number | null
    >(null);
    const [open, setOpen] = useState(true);
    const [addedIndex, setAddedIndex] = useState<number | null>(null);
    const addedInstanceRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (addedIndex === null) {
            return;
        }

        const addedInstance = addedInstanceRef.current;

        if (addedInstance) {
            addedInstance.scrollIntoView({
                behavior: "smooth",
                block: "start",
            });
            // Focusing scrolls the field itself into view, which would cut the
            // smooth scroll to the row's start short.
            addedInstance
                .querySelector<HTMLElement>(formControlSelector)
                ?.focus({ preventScroll: true });
        }

        setAddedIndex(null);
    }, [addedIndex]);

    if (locked && count === 0) {
        return null;
    }

    function addInstance(): void {
        setOpen(true);
        setAddedIndex(count);
        setInstanceCount(section, instancePath, count + 1);
    }

    const addButton = canAddInstance && (
        <Button
            type="button"
            emphasis="secondary"
            size="sm"
            disabled={disabled}
            onClick={addInstance}
        >
            <IconPlus />
            {t(str.publicationForms.repeatable.add)}
        </Button>
    );

    const instances = Array.from({ length: count }, (_, index) => {
        const childInstancePath = `${instancePath}.${index}`;

        return (
            <div
                key={childInstancePath}
                ref={index === addedIndex ? addedInstanceRef : undefined}
                // The offset clears the sticky header when the row is scrolled
                // to its start.
                className="flex flex-col gap-4 rounded-lg border border-border p-4 scroll-mt-24"
            >
                <SectionChildren
                    schema={schema}
                    section={section}
                    instancePath={childInstancePath}
                    pageRootSectionIds={pageRootSectionIds}
                />
                {!locked && count > 1 && index >= structuralCount && (
                    <div className="flex justify-end">
                        <Button
                            type="button"
                            color="red"
                            emphasis="tertiary"
                            size="sm"
                            disabled={disabled}
                            onClick={() => setPendingRemovalIndex(index)}
                        >
                            <IconTrash />
                            {t(str.publicationForms.repeatable.remove)}
                        </Button>
                    </div>
                )}
            </div>
        );
    });

    const removalDialog = (
        <NkrConfirmationDialog
            open={pendingRemovalIndex !== null}
            onOpenChangeAction={(open) => {
                if (!open) {
                    setPendingRemovalIndex(null);
                }
            }}
            title={str.publicationForms.repeatable.removeConfirmTitle}
            keywords={[str.publicationForms.repeatable.removeConfirmBody]}
            confirm={{
                labelKeyword: str.publicationForms.repeatable.remove,
                color: "red",
                disabled,
                onClick: () => {
                    if (pendingRemovalIndex !== null) {
                        removeInstance(
                            section,
                            instancePath,
                            pendingRemovalIndex,
                        );
                    }

                    setPendingRemovalIndex(null);
                },
            }}
        />
    );

    if (hideTitle) {
        return (
            <section className="flex flex-col gap-4">
                {instances}
                {addButton && <div>{addButton}</div>}
                {removalDialog}
            </section>
        );
    }

    return (
        <Collapsible
            className="flex flex-col gap-4"
            onOpenChange={setOpen}
            open={open}
            render={<section />}
        >
            <SectionHeader
                actions={addButton}
                title={withPointNumber(
                    t(section.label as Keyword),
                    section.pointNumber,
                )}
            />
            <CollapsiblePanel className="flex flex-col gap-4">
                {instances}
            </CollapsiblePanel>
            {removalDialog}
        </Collapsible>
    );
}
