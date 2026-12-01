"use client";

import {
    IconChevronDown,
    IconChevronRight,
    IconFolderOpen,
} from "@tabler/icons-react";
import { useState } from "react";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { FileTypeIcon } from "@/components/common/file-type-icon";
import { cn } from "@/components/lib/utils";
import { VisibilityBadge } from "../../../../components";
import type {
    FolderTreeFileItem,
    FolderTreeNode,
} from "../../../file-management";

export interface FolderFileSelection {
    readonly targetType: "folder" | "file";
    readonly targetId: string;
}

interface FolderFileTreePickerProps {
    readonly folders: readonly FolderTreeNode[];
    readonly selected: FolderFileSelection | null;
    readonly initialSelected?: FolderFileSelection | null;
    readonly onSelectAction: (selection: FolderFileSelection) => void;
}

export function FolderFileTreePicker({
    folders,
    selected,
    initialSelected,
    onSelectAction,
}: FolderFileTreePickerProps) {
    const t = useTranslator();
    const [expandedFolderIds, setExpandedFolderIds] = useState<
        ReadonlySet<string>
    >(
        () =>
            new Set(
                initialSelected
                    ? (findAncestorFolderIds(
                          folders,
                          initialSelected.targetType,
                          initialSelected.targetId,
                      ) ?? [])
                    : [],
            ),
    );

    function toggleExpanded(folderId: string) {
        setExpandedFolderIds((current) => {
            const next = new Set(current);
            if (next.has(folderId)) {
                next.delete(folderId);
            } else {
                next.add(folderId);
            }
            return next;
        });
    }

    return (
        <div className="grid max-h-96 gap-0.5 overflow-y-auto rounded-md border p-2">
            {folders.length === 0 ? (
                <p className="p-2 text-sm text-muted-foreground">
                    {t(str.contentLibrary.createInternalLink.empty)}
                </p>
            ) : (
                folders.map((folder) => (
                    <FolderNode
                        key={folder.id}
                        node={folder}
                        depth={0}
                        expandedFolderIds={expandedFolderIds}
                        onToggleExpandedAction={toggleExpanded}
                        selected={selected}
                        onSelectAction={onSelectAction}
                    />
                ))
            )}
        </div>
    );
}

function FolderNode({
    node,
    depth,
    expandedFolderIds,
    onToggleExpandedAction,
    selected,
    onSelectAction,
}: {
    readonly node: FolderTreeNode;
    readonly depth: number;
    readonly expandedFolderIds: ReadonlySet<string>;
    readonly onToggleExpandedAction: (folderId: string) => void;
    readonly selected: FolderFileSelection | null;
    readonly onSelectAction: (selection: FolderFileSelection) => void;
}) {
    const t = useTranslator();
    const isExpanded = expandedFolderIds.has(node.id);
    const isSelected =
        selected?.targetType === "folder" && selected.targetId === node.id;
    const hasContent = node.children.length > 0 || node.files.length > 0;

    return (
        <div>
            <div
                className={cn(
                    "flex items-center gap-1 rounded-md px-1 py-1.5 hover:bg-blacks-50",
                    isSelected && "bg-orange-50 font-semibold",
                )}
                style={{ paddingLeft: `${depth * 1.25 + 0.25}rem` }}
            >
                <button
                    type="button"
                    className="flex size-5 shrink-0 items-center justify-center text-muted-foreground disabled:opacity-0"
                    disabled={!hasContent}
                    onClick={() => onToggleExpandedAction(node.id)}
                    aria-label={t(
                        isExpanded
                            ? str.contentLibrary.createInternalLink
                                  .collapseFolder
                            : str.contentLibrary.createInternalLink
                                  .expandFolder,
                    )}
                >
                    {hasContent &&
                        (isExpanded ? (
                            <IconChevronDown className="size-4" />
                        ) : (
                            <IconChevronRight className="size-4" />
                        ))}
                </button>
                <button
                    type="button"
                    className="flex flex-1 items-center gap-2 text-left text-sm disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={!node.isPublic}
                    onClick={() =>
                        onSelectAction({
                            targetType: "folder",
                            targetId: node.id,
                        })
                    }
                >
                    <IconFolderOpen className="size-4 shrink-0 text-amber-500" />
                    <span className="flex-1 font-semibold">{node.name}</span>
                    <VisibilityBadge isFolder isPublic={node.isPublic} />
                </button>
            </div>
            {isExpanded && (
                <div>
                    {node.children.map((child) => (
                        <FolderNode
                            key={child.id}
                            node={child}
                            depth={depth + 1}
                            expandedFolderIds={expandedFolderIds}
                            onToggleExpandedAction={onToggleExpandedAction}
                            selected={selected}
                            onSelectAction={onSelectAction}
                        />
                    ))}
                    {node.files.map((file) => (
                        <FileNode
                            key={file.id}
                            file={file}
                            depth={depth + 1}
                            isSelected={
                                selected?.targetType === "file" &&
                                selected.targetId === file.id
                            }
                            onSelectAction={onSelectAction}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

function FileNode({
    file,
    depth,
    isSelected,
    onSelectAction,
}: {
    readonly file: FolderTreeFileItem;
    readonly depth: number;
    readonly isSelected: boolean;
    readonly onSelectAction: (selection: FolderFileSelection) => void;
}) {
    return (
        <button
            type="button"
            className={cn(
                "flex w-full items-center gap-2 rounded-md py-1.5 text-left text-sm hover:bg-blacks-50 disabled:cursor-not-allowed disabled:opacity-50",
                isSelected && "bg-orange-100 font-semibold",
            )}
            style={{ paddingLeft: `${depth * 1.25 + 1.75}rem` }}
            disabled={!file.isPublic}
            onClick={() =>
                onSelectAction({ targetType: "file", targetId: file.id })
            }
        >
            <FileTypeIcon fileName={file.name} />
            <span className="flex-1">{file.name}</span>
            <VisibilityBadge isFolder={false} isPublic={file.isPublic} />
        </button>
    );
}

function findAncestorFolderIds(
    nodes: readonly FolderTreeNode[],
    targetType: "folder" | "file",
    targetId: string,
    trail: readonly string[] = [],
): readonly string[] | null {
    for (const node of nodes) {
        if (targetType === "folder" && node.id === targetId) {
            return trail;
        }
        if (
            targetType === "file" &&
            node.files.some((file) => file.id === targetId)
        ) {
            return [...trail, node.id];
        }
        const found = findAncestorFolderIds(
            node.children,
            targetType,
            targetId,
            [...trail, node.id],
        );
        if (found) {
            return found;
        }
    }
    return null;
}
