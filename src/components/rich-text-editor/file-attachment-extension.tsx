import { IconPaperclip } from "@tabler/icons-react";
import { mergeAttributes, Node, type NodeViewProps } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { downloadFileFromUrl } from "@/building-blocks/document-client";

export type FileAttachmentAttributes = {
    readonly documentId: string;
    readonly fileName: string;
    readonly contentType: string;
    readonly size: number;
};

export type FileAttachmentOptions = {
    // Resolves the download href for an attached document. Each consumer
    // owns the route that actually serves its documents, so this extension
    // stays free of any module-specific concept.
    readonly resolveDownloadHref: (documentId: string) => string;
};

declare module "@tiptap/core" {
    interface Commands<ReturnType> {
        fileAttachment: {
            insertFileAttachment: (
                attributes: FileAttachmentAttributes,
            ) => ReturnType;
            downloadFileAttachment: () => ReturnType;
        };
    }
}

export const FileAttachment = Node.create<FileAttachmentOptions>({
    name: "fileAttachment",
    group: "block",
    atom: true,
    selectable: true,

    addOptions() {
        return {
            resolveDownloadHref: (documentId) => `/documents/${documentId}`,
        };
    },

    addAttributes() {
        return {
            documentId: {
                default: null,
                parseHTML: (element) => element.dataset.documentId ?? null,
                renderHTML: (attributes) => ({
                    "data-document-id": attributes.documentId,
                }),
            },
            fileName: {
                default: null,
                parseHTML: (element) => element.dataset.fileName ?? null,
                renderHTML: (attributes) => ({
                    "data-file-name": attributes.fileName,
                }),
            },
            contentType: {
                default: null,
                parseHTML: (element) => element.dataset.contentType ?? null,
                renderHTML: (attributes) => ({
                    "data-content-type": attributes.contentType,
                }),
            },
            size: {
                default: null,
                parseHTML: (element) => {
                    const value = element.dataset.size;
                    return value ? Number(value) : null;
                },
                renderHTML: (attributes) => ({
                    "data-size": attributes.size,
                }),
            },
        };
    },

    parseHTML() {
        return [{ tag: "nkr-file-attachment" }];
    },

    renderHTML({ HTMLAttributes }) {
        return ["nkr-file-attachment", mergeAttributes(HTMLAttributes)];
    },

    addNodeView() {
        return ReactNodeViewRenderer(FileAttachmentView);
    },

    addCommands() {
        return {
            insertFileAttachment:
                (attributes) =>
                ({ commands }) =>
                    commands.insertContent({
                        type: this.name,
                        attrs: attributes,
                    }),
            downloadFileAttachment:
                () =>
                ({ editor }) => {
                    const { documentId } = editor.getAttributes(this.name);
                    if (
                        typeof documentId !== "string" ||
                        documentId.length === 0
                    ) {
                        return false;
                    }
                    void downloadFileFromUrl(
                        this.options.resolveDownloadHref(documentId),
                    );
                    return true;
                },
        };
    },
});

function FileAttachmentView({
    editor,
    getPos,
    node,
    extension,
}: NodeViewProps) {
    const t = useTranslator();
    const { documentId, fileName } = node.attrs as FileAttachmentAttributes;
    const { resolveDownloadHref } = extension.options as FileAttachmentOptions;

    return (
        <NodeViewWrapper
            className="not-prose inline-flex"
            contentEditable={false}
        >
            {/* draggable={false} suppresses the browser's native link-drag
                gesture; the node itself is not draggable, so without this
                the anchor would still start an unusable drag-the-URL gesture.
                In the editable editor a plain click only preventDefault()s so
                it does nothing but select the node (which surfaces the bubble
                menu's Download button — see rich-text-editor-toolbar.tsx). In
                a read-only renderer (public content pages, news articles)
                there is no bubble menu, so a plain click there saves the file
                via `downloadFileFromUrl` instead of letting the browser
                follow the href directly: the href resolves through a
                same-origin route that 302-redirects to a cross-origin
                presigned URL, and browsers commit to that as a real
                top-level navigation on the current tab before they know it'll
                end in a download — triggering the unsaved-changes
                beforeunload prompt despite `target="_blank"`. Modified clicks
                (new tab, save-as, etc.) still fall through to the native
                anchor behavior in both modes. */}
            <a
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-sm text-slate-700 no-underline hover:bg-slate-100"
                download={fileName}
                draggable={false}
                href={resolveDownloadHref(documentId)}
                onClick={(event) => {
                    if (
                        event.defaultPrevented ||
                        event.button !== 0 ||
                        event.metaKey ||
                        event.ctrlKey ||
                        event.shiftKey ||
                        event.altKey
                    ) {
                        return;
                    }
                    event.preventDefault();
                    if (editor.isEditable) {
                        const position = getPos();
                        if (typeof position === "number") {
                            editor
                                .chain()
                                .focus()
                                .setNodeSelection(position)
                                .run();
                        }
                    } else {
                        void downloadFileFromUrl(event.currentTarget.href);
                    }
                }}
                rel="noopener noreferrer"
                target="_blank"
                title={
                    editor.isEditable
                        ? undefined
                        : t(str.richTextEditor.fileAttachment.download)
                }
            >
                <IconPaperclip className="size-4 shrink-0" />
                {fileName}
            </a>
        </NodeViewWrapper>
    );
}
