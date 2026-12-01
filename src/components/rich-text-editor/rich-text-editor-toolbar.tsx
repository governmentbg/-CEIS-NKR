"use client";

import {
    IconAlignCenter,
    IconAlignJustified,
    IconAlignLeft,
    IconAlignRight,
    IconArrowBackUp,
    IconArrowForwardUp,
    IconBlockquote,
    IconBold,
    IconBucketDroplet,
    IconChevronDown,
    IconClearFormatting,
    IconCode,
    IconColumnInsertLeft,
    IconColumnInsertRight,
    IconColumnRemove,
    IconDownload,
    IconHighlight,
    IconIndentDecrease,
    IconIndentIncrease,
    IconItalic,
    IconLink,
    IconList,
    IconListNumbers,
    IconMinus,
    IconPlus,
    IconRestore,
    IconRowInsertBottom,
    IconRowInsertTop,
    IconRowRemove,
    IconStrikethrough,
    IconTable,
    IconTableColumn,
    IconTableRow,
    IconTrash,
    IconUnderline,
} from "@tabler/icons-react";
import {
    columnIsHeader,
    isInTable,
    rowIsHeader,
    selectedRect,
} from "@tiptap/pm/tables";
import type { Editor } from "@tiptap/react";
import { useEditorState } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { useRef, useState } from "react";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { cn, tw } from "@/components/lib/utils";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogBody,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
    InputGroupText,
} from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import type { RichTextEditorFeature } from "./rich-text-editor-extensions";

const fontFamilies = [
    "Arial",
    "Georgia",
    "Times New Roman",
    "Courier New",
    "Verdana",
] as const;

const fontSizes = ["12px", "14px", "16px", "18px", "24px", "32px"] as const;

const maxTableRows = 50;
const maxTableColumns = 20;

const imageWidthStep = 10;
const imageMinWidth = 40;

export const toolbarButtonClassName = tw`border-transparent! bg-transparent text-slate-600 hover:border-transparent hover:bg-slate-100 hover:text-slate-900 active:bg-slate-200 [&_svg:not([class*='size-'])]:size-5`;
export const toolbarButtonActiveClassName = tw`bg-blue-50 text-blue-700 hover:bg-blue-100 hover:text-blue-800`;
const toolbarSelectTriggerClassName = tw`h-9 border-transparent bg-transparent text-slate-600 not-data-placeholder:bg-transparent not-data-placeholder:text-slate-900 hover:border-transparent hover:bg-slate-100 hover:text-slate-900`;
const toolbarSplitButtonSegmentClassName = tw`border-transparent! bg-transparent text-slate-600 group-hover:bg-slate-100 group-hover:text-slate-900 active:bg-slate-200 [&_svg:not([class*='size-'])]:size-5`;
const toolbarSplitButtonSegmentActiveClassName = tw`bg-blue-50 text-blue-700 group-hover:bg-blue-100 group-hover:text-blue-800`;
// Hides the native number-input spin buttons: their background comes from
// the browser's own widget rendering, which no `background-color` can
// override.
const numberInputSpinnerlessClassName = tw`[-moz-appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`;
// `h-full` (not a fixed height) so this exactly fills the InputGroup's own
// content box instead of overflowing it by the group's border width, which
// would otherwise paint over that border along the input's edge. The spin
// buttons are also redundant here with the dedicated -/+ buttons next to
// this input.
const imageWidthInputClassName = tw`h-full px-1 text-center ${numberInputSpinnerlessClassName}`;

export function RichTextEditorToolbar({
    editor,
    extraActions,
    disabledFeatures = [],
}: {
    readonly editor: Editor | null;
    readonly disabledFeatures?: ReadonlyArray<RichTextEditorFeature>;
    // Rendered after the base toolbar's own actions, behind a divider, so a
    // consumer (e.g. content-library) can append its own buttons/popovers
    // (image upload, file attachments, embeds, ...) without this toolbar
    // needing to know about them. Receives the live editor instance since
    // those actions call `editor.chain()...` themselves.
    readonly extraActions?: (editor: Editor) => React.ReactNode;
}) {
    const t = useTranslator();

    // `editor` is a stable reference that mutates in place, so passing it as a prop
    // doesn't trigger re-renders on its own. Selecting transactionNumber (bumped on
    // every transaction) forces one anyway — equivalent to `shouldRerenderOnTransaction:
    // true` — since the isActive()/getAttributes() calls used throughout this toolbar
    // aren't otherwise reactive. A selector narrowed to specific derived values would
    // avoid some re-renders, but this toolbar reads ~20 different marks/nodes/attributes,
    // so a narrow selector risks silently going stale if one is missed. Revisit only if
    // this is ever a measured bottleneck.
    useEditorState({
        editor,
        selector: ({ transactionNumber }) => transactionNumber,
    });

    if (!editor) {
        return null;
    }

    return (
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 p-2">
            <ToolbarButton
                disabled={!editor.can().undo()}
                icon={<IconArrowBackUp />}
                label={t(str.richTextEditor.toolbar.undo)}
                onClick={() => editor.chain().focus().undo().run()}
            />
            <ToolbarButton
                disabled={!editor.can().redo()}
                icon={<IconArrowForwardUp />}
                label={t(str.richTextEditor.toolbar.redo)}
                onClick={() => editor.chain().focus().redo().run()}
            />

            <ToolbarDivider />

            <ToolbarButton
                active={editor.isActive("bold")}
                icon={<IconBold />}
                label={t(str.richTextEditor.toolbar.bold)}
                onClick={() => editor.chain().focus().toggleBold().run()}
            />
            <ToolbarButton
                active={editor.isActive("italic")}
                icon={<IconItalic />}
                label={t(str.richTextEditor.toolbar.italic)}
                onClick={() => editor.chain().focus().toggleItalic().run()}
            />
            <ToolbarButton
                active={editor.isActive("underline")}
                icon={<IconUnderline />}
                label={t(str.richTextEditor.toolbar.underline)}
                onClick={() => editor.chain().focus().toggleUnderline().run()}
            />
            <ToolbarButton
                active={editor.isActive("strike")}
                icon={<IconStrikethrough />}
                label={t(str.richTextEditor.toolbar.strike)}
                onClick={() => editor.chain().focus().toggleStrike().run()}
            />

            <ToolbarDivider />

            <HeadingSelect editor={editor} />
            {!disabledFeatures.includes("fontFamily") && (
                <FontFamilySelect editor={editor} />
            )}
            <FontSizeSelect editor={editor} />

            <ToolbarDivider />

            <ToolbarButton
                active={editor.isActive("bulletList")}
                icon={<IconList />}
                label={t(str.richTextEditor.toolbar.bulletList)}
                onClick={() => editor.chain().focus().toggleBulletList().run()}
            />
            <ToolbarButton
                active={editor.isActive("orderedList")}
                icon={<IconListNumbers />}
                label={t(str.richTextEditor.toolbar.orderedList)}
                onClick={() => editor.chain().focus().toggleOrderedList().run()}
            />
            <ToolbarButton
                icon={<IconIndentIncrease />}
                label={t(str.richTextEditor.toolbar.indent)}
                onClick={() =>
                    editor.chain().focus().sinkListItem("listItem").run()
                }
            />
            <ToolbarButton
                icon={<IconIndentDecrease />}
                label={t(str.richTextEditor.toolbar.outdent)}
                onClick={() =>
                    editor.chain().focus().liftListItem("listItem").run()
                }
            />

            <ToolbarDivider />

            <TextAlignButtons editor={editor} />

            <ToolbarDivider />

            <TextColorButton editor={editor} />
            <HighlightSplitButton editor={editor} />
            <ToolbarButton
                icon={<IconClearFormatting />}
                label={t(str.richTextEditor.toolbar.clearFormatting)}
                onClick={() =>
                    editor.chain().focus().unsetAllMarks().clearNodes().run()
                }
            />

            <ToolbarDivider />

            <ToolbarButton
                active={editor.isActive("blockquote")}
                icon={<IconBlockquote />}
                label={t(str.richTextEditor.toolbar.blockquote)}
                onClick={() => editor.chain().focus().toggleBlockquote().run()}
            />
            {!disabledFeatures.includes("codeBlock") && (
                <ToolbarButton
                    active={editor.isActive("codeBlock")}
                    icon={<IconCode />}
                    label={t(str.richTextEditor.toolbar.codeBlock)}
                    onClick={() =>
                        editor.chain().focus().toggleCodeBlock().run()
                    }
                />
            )}
            <ToolbarButton
                icon={<IconMinus />}
                label={t(str.richTextEditor.toolbar.horizontalRule)}
                onClick={() => editor.chain().focus().setHorizontalRule().run()}
            />
            <LinkPopover editor={editor} />

            <ToolbarDivider />

            <TableInsertDialog editor={editor} />

            {extraActions && <>{extraActions(editor)}</>}
        </div>
    );
}

function shouldShowTableBubbleMenu({ editor }: { readonly editor: Editor }) {
    return editor.isActive("table");
}

export function TableBubbleMenu({
    editor,
}: {
    readonly editor: Editor | null;
}) {
    // Same rationale as RichTextEditorToolbar (see the comment there): re-renders
    // on every transaction, kept deliberately blunt instead of narrowed to specific
    // derived values, so the isHeaderRowActive()/isHeaderColumnActive() checks and
    // editor.isActive("table") below stay in sync with the editor's state.
    useEditorState({
        editor,
        selector: ({ transactionNumber }) => transactionNumber,
    });

    if (!editor) {
        return null;
    }

    return (
        <BubbleMenu
            className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-white p-1 shadow-md"
            editor={editor}
            shouldShow={shouldShowTableBubbleMenu}
        >
            <TableEditingButtons editor={editor} />
        </BubbleMenu>
    );
}

function shouldShowImageBubbleMenu({ editor }: { readonly editor: Editor }) {
    return editor.isActive("image");
}

export function ImageBubbleMenu({
    editor,
}: {
    readonly editor: Editor | null;
}) {
    // Same rationale as RichTextEditorToolbar/TableBubbleMenu (see the
    // comment on RichTextEditorToolbar): re-renders on every transaction,
    // including selection-only ones, so the width shown for the selected
    // image stays in sync.
    useEditorState({
        editor,
        selector: ({ transactionNumber }) => transactionNumber,
    });

    if (!editor) {
        return null;
    }

    return (
        <BubbleMenu
            className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-white p-1 shadow-md"
            editor={editor}
            shouldShow={shouldShowImageBubbleMenu}
        >
            <ImageWidthControls
                editor={editor}
                key={editor.state.selection.from}
            />
        </BubbleMenu>
    );
}

function shouldShowFileAttachmentBubbleMenu({
    editor,
}: {
    readonly editor: Editor;
}) {
    return editor.isActive("fileAttachment");
}

export function FileAttachmentBubbleMenu({
    editor,
}: {
    readonly editor: Editor | null;
}) {
    // Same rationale as RichTextEditorToolbar/TableBubbleMenu/ImageBubbleMenu
    // (see the comment on RichTextEditorToolbar): re-renders on every
    // transaction so shouldShow/isActive stay in sync with selection changes.
    useEditorState({
        editor,
        selector: ({ transactionNumber }) => transactionNumber,
    });

    if (!editor) {
        return null;
    }

    return (
        <BubbleMenu
            className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-white p-1 shadow-md"
            editor={editor}
            shouldShow={shouldShowFileAttachmentBubbleMenu}
        >
            <FileAttachmentControls editor={editor} />
        </BubbleMenu>
    );
}

function FileAttachmentControls({ editor }: { readonly editor: Editor }) {
    const t = useTranslator();

    return (
        <>
            <ToolbarButton
                icon={<IconDownload />}
                label={t(str.richTextEditor.fileAttachment.download)}
                onClick={() =>
                    editor.chain().focus().downloadFileAttachment().run()
                }
            />
            <ToolbarDivider />
            <ToolbarButton
                icon={<IconTrash />}
                label={t(str.richTextEditor.fileAttachment.delete)}
                onClick={() => editor.chain().focus().deleteSelection().run()}
            />
        </>
    );
}

// Reads the image's actual rendered width rather than its stored `width`
// attribute: `.nkr-rich-text-editor img { max-width: 100% }` can clamp the
// visible size below whatever is stored (e.g. a freshly-uploaded photo
// wider than the editor column), and stepping from the unclamped stored
// value would decrement/increment a number with no visible effect until it
// crosses the clamp. `offsetWidth` always reflects what's actually on screen.
function readImageWidth(editor: Editor): number | null {
    const dom = editor.view.nodeDOM(editor.state.selection.from);
    return dom instanceof HTMLImageElement && dom.offsetWidth > 0
        ? dom.offsetWidth
        : null;
}

function ImageWidthControls({ editor }: { readonly editor: Editor }) {
    const t = useTranslator();
    const [draftWidth, setDraftWidth] = useState(() =>
        String(readImageWidth(editor) ?? ""),
    );

    const commitWidth = (nextWidth: number) => {
        const clamped = Math.max(imageMinWidth, Math.round(nextWidth));
        editor
            .chain()
            .focus()
            .updateAttributes("image", { width: clamped })
            .run();
        // Re-read the rendered width rather than trusting `clamped`: if it's
        // still above the editor column's width, `max-width: 100%` clamps
        // the actual size below what was just requested.
        setDraftWidth(String(readImageWidth(editor) ?? clamped));
    };

    const stepFrom = () => {
        const parsed = Number(draftWidth);
        return Number.isFinite(parsed) && parsed > 0
            ? parsed
            : (readImageWidth(editor) ?? imageMinWidth);
    };

    return (
        <>
            <ToolbarButton
                icon={<IconMinus />}
                label={t(str.richTextEditor.image.widthDecrease)}
                onClick={() => commitWidth(stepFrom() - imageWidthStep)}
            />
            <InputGroup className="h-9 w-24 has-[[data-slot=input-group-control]:not(:placeholder-shown)]:bg-blue-50">
                <InputGroupInput
                    aria-label={t(str.richTextEditor.image.widthLabel)}
                    className={imageWidthInputClassName}
                    min={imageMinWidth}
                    onBlur={(event) => {
                        const parsed = Number(event.target.value);
                        if (Number.isFinite(parsed) && parsed > 0) {
                            commitWidth(parsed);
                        } else {
                            setDraftWidth(String(readImageWidth(editor) ?? ""));
                        }
                    }}
                    onChange={(event) => setDraftWidth(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === "Enter") {
                            event.currentTarget.blur();
                        }
                    }}
                    type="number"
                    value={draftWidth}
                />
                <InputGroupAddon align="inline-end">
                    <InputGroupText>
                        {t(str.richTextEditor.image.widthUnit)}
                    </InputGroupText>
                </InputGroupAddon>
            </InputGroup>
            <ToolbarButton
                icon={<IconPlus />}
                label={t(str.richTextEditor.image.widthIncrease)}
                onClick={() => commitWidth(stepFrom() + imageWidthStep)}
            />
            <ToolbarButton
                icon={<IconRestore />}
                label={t(str.richTextEditor.image.widthReset)}
                onClick={() => {
                    editor
                        .chain()
                        .focus()
                        .updateAttributes("image", { width: null })
                        .run();
                    setDraftWidth(String(readImageWidth(editor) ?? ""));
                }}
            />
            <ToolbarDivider />
            <ToolbarButton
                icon={<IconTrash />}
                label={t(str.richTextEditor.image.delete)}
                onClick={() => editor.chain().focus().deleteSelection().run()}
            />
        </>
    );
}

export function ToolbarButton({
    icon,
    label,
    onClick,
    active = false,
    disabled = false,
}: {
    readonly icon: React.ReactNode;
    readonly label: string;
    readonly onClick: () => void;
    readonly active?: boolean;
    readonly disabled?: boolean;
}) {
    return (
        <Button
            aria-label={label}
            aria-pressed={active}
            className={cn(
                toolbarButtonClassName,
                active && toolbarButtonActiveClassName,
            )}
            disabled={disabled}
            emphasis="tertiary"
            onClick={onClick}
            size="icon-sm"
            title={label}
            type="button"
        >
            {icon}
        </Button>
    );
}

export function ToolbarDivider() {
    return <div className="mx-1 h-6 w-px bg-slate-200" aria-hidden="true" />;
}

function getHeadingValue(editor: Editor): "2" | "3" | "paragraph" {
    if (editor.isActive("heading", { level: 2 })) {
        return "2";
    }

    return editor.isActive("heading", { level: 3 }) ? "3" : "paragraph";
}

function HeadingSelect({ editor }: { readonly editor: Editor }) {
    const t = useTranslator();
    const value = getHeadingValue(editor);
    const items = {
        paragraph: t(str.richTextEditor.toolbar.paragraph),
        "2": t(str.richTextEditor.toolbar.heading2),
        "3": t(str.richTextEditor.toolbar.heading3),
    };

    return (
        <Select
            items={items}
            onValueChange={(next) => {
                if (next === "paragraph") {
                    editor.chain().focus().setParagraph().run();
                } else {
                    editor
                        .chain()
                        .focus()
                        .toggleHeading({ level: next === "2" ? 2 : 3 })
                        .run();
                }
            }}
            value={value}
        >
            <SelectTrigger
                className={cn(toolbarSelectTriggerClassName, "w-32")}
                size="sm"
            >
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="paragraph">
                    {t(str.richTextEditor.toolbar.paragraph)}
                </SelectItem>
                <SelectItem value="2">
                    {t(str.richTextEditor.toolbar.heading2)}
                </SelectItem>
                <SelectItem value="3">
                    {t(str.richTextEditor.toolbar.heading3)}
                </SelectItem>
            </SelectContent>
        </Select>
    );
}

function FontFamilySelect({ editor }: { readonly editor: Editor }) {
    const t = useTranslator();
    const current = editor.getAttributes("textStyle").fontFamily ?? "default";
    const items: Record<string, string> = {
        default: t(str.richTextEditor.toolbar.fontFamily),
    };
    for (const fontFamily of fontFamilies) {
        items[fontFamily] = fontFamily;
    }

    return (
        <Select
            items={items}
            onValueChange={(next) => {
                if (next === "default") {
                    editor.chain().focus().unsetFontFamily().run();
                } else {
                    editor.chain().focus().setFontFamily(next).run();
                }
            }}
            value={current}
        >
            <SelectTrigger
                className={cn(toolbarSelectTriggerClassName, "w-36")}
                size="sm"
            >
                <SelectValue
                    placeholder={t(
                        str.richTextEditor.toolbar.fontFamilyPlaceholder,
                    )}
                />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="default">
                    {t(str.richTextEditor.toolbar.fontFamily)}
                </SelectItem>
                {fontFamilies.map((fontFamily) => (
                    <SelectItem key={fontFamily} value={fontFamily}>
                        {fontFamily}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

function FontSizeSelect({ editor }: { readonly editor: Editor }) {
    const t = useTranslator();
    const current = editor.getAttributes("textStyle").fontSize ?? "default";
    const items: Record<string, string> = {
        default: t(str.richTextEditor.toolbar.fontSize),
    };
    for (const fontSize of fontSizes) {
        items[fontSize] = fontSize;
    }

    return (
        <Select
            items={items}
            onValueChange={(next) => {
                if (next === "default") {
                    editor.chain().focus().unsetFontSize().run();
                } else {
                    editor.chain().focus().setFontSize(next).run();
                }
            }}
            value={current}
        >
            <SelectTrigger
                className={cn(toolbarSelectTriggerClassName, "w-24")}
                size="sm"
            >
                <SelectValue
                    placeholder={t(
                        str.richTextEditor.toolbar.fontSizePlaceholder,
                    )}
                />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="default">
                    {t(str.richTextEditor.toolbar.fontSize)}
                </SelectItem>
                {fontSizes.map((fontSize) => (
                    <SelectItem key={fontSize} value={fontSize}>
                        {fontSize}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

function TextAlignButtons({ editor }: { readonly editor: Editor }) {
    const t = useTranslator();
    const alignments = [
        {
            value: "left",
            icon: <IconAlignLeft />,
            label: t(str.richTextEditor.toolbar.textAlignLeft),
        },
        {
            value: "center",
            icon: <IconAlignCenter />,
            label: t(str.richTextEditor.toolbar.textAlignCenter),
        },
        {
            value: "right",
            icon: <IconAlignRight />,
            label: t(str.richTextEditor.toolbar.textAlignRight),
        },
        {
            value: "justify",
            icon: <IconAlignJustified />,
            label: t(str.richTextEditor.toolbar.textAlignJustify),
        },
    ] as const;

    return (
        <>
            {alignments.map((alignment) => (
                <ToolbarButton
                    active={editor.isActive({ textAlign: alignment.value })}
                    icon={alignment.icon}
                    key={alignment.value}
                    label={alignment.label}
                    onClick={() =>
                        editor
                            .chain()
                            .focus()
                            .setTextAlign(alignment.value)
                            .run()
                    }
                />
            ))}
        </>
    );
}

function TextColorButton({ editor }: { readonly editor: Editor }) {
    const t = useTranslator();
    const currentColor = editor.getAttributes("textStyle").color ?? "#000000";
    const label = t(str.richTextEditor.toolbar.textColor);
    const inputRef = useRef<HTMLInputElement>(null);

    return (
        <div className="relative">
            <Button
                aria-label={label}
                className={toolbarButtonClassName}
                emphasis="tertiary"
                onClick={() => inputRef.current?.click()}
                size="icon-sm"
                title={label}
                type="button"
            >
                <span
                    aria-hidden="true"
                    className="text-2xl"
                    style={{ color: currentColor }}
                >
                    A
                </span>
            </Button>
            <input
                aria-hidden="true"
                className="absolute inset-0 -z-10 opacity-0"
                onChange={(event) =>
                    editor.chain().focus().setColor(event.target.value).run()
                }
                ref={inputRef}
                tabIndex={-1}
                type="color"
                value={currentColor}
            />
        </div>
    );
}

function HighlightSplitButton({ editor }: { readonly editor: Editor }) {
    const t = useTranslator();
    const currentColor = editor.getAttributes("highlight").color ?? "#ffff00";
    const label = t(str.richTextEditor.toolbar.highlight);
    const colorLabel = t(str.richTextEditor.toolbar.highlightColor);
    const isActive = editor.isActive("highlight");
    const colorInputRef = useRef<HTMLInputElement>(null);

    return (
        <div className="group flex items-center">
            <Button
                aria-label={label}
                aria-pressed={isActive}
                className={cn(
                    toolbarSplitButtonSegmentClassName,
                    "rounded-r-none",
                    isActive && toolbarSplitButtonSegmentActiveClassName,
                )}
                emphasis="tertiary"
                onClick={() =>
                    editor
                        .chain()
                        .focus()
                        .toggleHighlight({ color: currentColor })
                        .run()
                }
                size="icon-sm"
                title={label}
                type="button"
            >
                <IconHighlight />
            </Button>
            <div className="relative">
                <Button
                    aria-label={colorLabel}
                    className={cn(
                        toolbarSplitButtonSegmentClassName,
                        "h-9 w-4 rounded-l-none px-0",
                        isActive && toolbarSplitButtonSegmentActiveClassName,
                    )}
                    emphasis="tertiary"
                    onClick={() => colorInputRef.current?.click()}
                    title={colorLabel}
                    type="button"
                >
                    <IconChevronDown className="size-3" />
                </Button>
                <input
                    aria-hidden="true"
                    className="absolute inset-0 -z-10 opacity-0"
                    onChange={(event) =>
                        editor
                            .chain()
                            .focus()
                            .setHighlight({ color: event.target.value })
                            .run()
                    }
                    ref={colorInputRef}
                    tabIndex={-1}
                    type="color"
                    value={currentColor}
                />
            </div>
        </div>
    );
}

function LinkPopover({ editor }: { readonly editor: Editor }) {
    const t = useTranslator();
    const [open, setOpen] = useState(false);
    const [url, setUrl] = useState(editor.getAttributes("link").href ?? "");

    const label = t(str.richTextEditor.toolbar.link);

    return (
        <Popover
            open={open}
            onOpenChange={(nextOpen) => {
                setOpen(nextOpen);
                if (nextOpen) {
                    setUrl(editor.getAttributes("link").href ?? "");
                }
            }}
        >
            <PopoverTrigger
                render={
                    <Button
                        aria-label={label}
                        aria-pressed={editor.isActive("link")}
                        className={cn(
                            toolbarButtonClassName,
                            editor.isActive("link") &&
                                toolbarButtonActiveClassName,
                        )}
                        emphasis="tertiary"
                        size="icon-sm"
                        title={label}
                        type="button"
                    />
                }
            >
                <IconLink />
            </PopoverTrigger>
            <PopoverContent className="grid gap-2">
                <Label htmlFor="rich-text-link-url">
                    {t(str.richTextEditor.link.urlLabel)}
                </Label>
                <Input
                    id="rich-text-link-url"
                    onChange={(event) => setUrl(event.target.value)}
                    placeholder={t(str.richTextEditor.link.urlPlaceholder)}
                    type="url"
                    value={url}
                />
                <div className="flex justify-end gap-2">
                    {editor.isActive("link") && (
                        <Button
                            emphasis="secondary"
                            onClick={() => {
                                editor
                                    .chain()
                                    .focus()
                                    .extendMarkRange("link")
                                    .unsetLink()
                                    .run();
                                setOpen(false);
                            }}
                            size="sm"
                            type="button"
                        >
                            {t(str.richTextEditor.link.remove)}
                        </Button>
                    )}
                    <Button
                        disabled={!url}
                        onClick={() => {
                            editor
                                .chain()
                                .focus()
                                .extendMarkRange("link")
                                .setLink({ href: url })
                                .run();
                            setOpen(false);
                        }}
                        size="sm"
                        type="button"
                    >
                        {t(str.richTextEditor.link.insert)}
                    </Button>
                </div>
            </PopoverContent>
        </Popover>
    );
}

function TableInsertDialog({ editor }: { readonly editor: Editor }) {
    const t = useTranslator();
    const [open, setOpen] = useState(false);
    const [rows, setRows] = useState(3);
    const [columns, setColumns] = useState(3);
    const [withHeaderRow, setWithHeaderRow] = useState(true);

    return (
        <Dialog onOpenChange={setOpen} open={open}>
            <ToolbarButton
                icon={<IconTable />}
                label={t(str.richTextEditor.toolbar.table)}
                onClick={() => setOpen(true)}
            />
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {t(str.richTextEditor.table.dialogTitle)}
                    </DialogTitle>
                </DialogHeader>
                <DialogBody>
                    <div className="grid gap-3">
                        <div className="grid gap-1">
                            <Label htmlFor="rich-text-table-rows">
                                {t(str.richTextEditor.table.rowsLabel)}
                            </Label>
                            <Input
                                className={numberInputSpinnerlessClassName}
                                id="rich-text-table-rows"
                                min={1}
                                onChange={(event) =>
                                    setRows(
                                        Math.max(
                                            1,
                                            Math.min(
                                                Number(event.target.value) || 1,
                                                maxTableRows,
                                            ),
                                        ),
                                    )
                                }
                                type="number"
                                value={rows}
                            />
                        </div>
                        <div className="grid gap-1">
                            <Label htmlFor="rich-text-table-columns">
                                {t(str.richTextEditor.table.columnsLabel)}
                            </Label>
                            <Input
                                className={numberInputSpinnerlessClassName}
                                id="rich-text-table-columns"
                                min={1}
                                onChange={(event) =>
                                    setColumns(
                                        Math.max(
                                            1,
                                            Math.min(
                                                Number(event.target.value) || 1,
                                                maxTableColumns,
                                            ),
                                        ),
                                    )
                                }
                                type="number"
                                value={columns}
                            />
                        </div>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                checked={withHeaderRow}
                                onChange={(event) =>
                                    setWithHeaderRow(event.target.checked)
                                }
                                type="checkbox"
                            />
                            {t(str.richTextEditor.table.headerRowLabel)}
                        </label>
                    </div>
                </DialogBody>
                <DialogFooter>
                    <Button
                        emphasis="secondary"
                        onClick={() => setOpen(false)}
                        type="button"
                    >
                        {t(str.richTextEditor.table.cancel)}
                    </Button>
                    <Button
                        onClick={() => {
                            editor
                                .chain()
                                .focus()
                                .insertTable({
                                    rows,
                                    cols: columns,
                                    withHeaderRow,
                                })
                                .run();
                            setOpen(false);
                        }}
                        type="button"
                    >
                        {t(str.richTextEditor.table.insert)}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function isHeaderRowActive(editor: Editor) {
    const { state } = editor;
    if (!isInTable(state)) {
        return false;
    }
    const { map, table } = selectedRect(state);
    return rowIsHeader(map, table, 0);
}

function isHeaderColumnActive(editor: Editor) {
    const { state } = editor;
    if (!isInTable(state)) {
        return false;
    }
    const { map, table } = selectedRect(state);
    return columnIsHeader(map, table, 0);
}

function TableEditingButtons({ editor }: { readonly editor: Editor }) {
    const t = useTranslator();

    return (
        <>
            <ToolbarButton
                icon={<IconRowInsertTop />}
                label={t(str.richTextEditor.table.addRowAbove)}
                onClick={() => editor.chain().focus().addRowBefore().run()}
            />
            <ToolbarButton
                icon={<IconRowInsertBottom />}
                label={t(str.richTextEditor.table.addRowBelow)}
                onClick={() => editor.chain().focus().addRowAfter().run()}
            />
            <ToolbarButton
                icon={<IconRowRemove />}
                label={t(str.richTextEditor.table.deleteRow)}
                onClick={() => editor.chain().focus().deleteRow().run()}
            />
            <ToolbarButton
                icon={<IconColumnInsertLeft />}
                label={t(str.richTextEditor.table.addColumnBefore)}
                onClick={() => editor.chain().focus().addColumnBefore().run()}
            />
            <ToolbarButton
                icon={<IconColumnInsertRight />}
                label={t(str.richTextEditor.table.addColumnAfter)}
                onClick={() => editor.chain().focus().addColumnAfter().run()}
            />
            <ToolbarButton
                icon={<IconColumnRemove />}
                label={t(str.richTextEditor.table.deleteColumn)}
                onClick={() => editor.chain().focus().deleteColumn().run()}
            />
            <ToolbarButton
                icon={<IconTrash />}
                label={t(str.richTextEditor.table.deleteTable)}
                onClick={() => editor.chain().focus().deleteTable().run()}
            />

            <ToolbarDivider />

            <ToolbarButton
                active={isHeaderRowActive(editor)}
                icon={<IconTableRow />}
                label={t(str.richTextEditor.table.toggleHeaderRow)}
                onClick={() => editor.chain().focus().toggleHeaderRow().run()}
            />
            <ToolbarButton
                active={isHeaderColumnActive(editor)}
                icon={<IconTableColumn />}
                label={t(str.richTextEditor.table.toggleHeaderColumn)}
                onClick={() =>
                    editor.chain().focus().toggleHeaderColumn().run()
                }
            />
            <TableCellBackgroundColorButton editor={editor} />
        </>
    );
}

function TableCellBackgroundColorButton({
    editor,
}: {
    readonly editor: Editor;
}) {
    const t = useTranslator();
    const currentColor =
        editor.getAttributes("tableCell").backgroundColor ??
        editor.getAttributes("tableHeader").backgroundColor ??
        "#ffffff";
    const label = t(str.richTextEditor.table.cellBackgroundColor);
    const inputRef = useRef<HTMLInputElement>(null);

    return (
        <div className="relative">
            <Button
                aria-label={label}
                className={toolbarButtonClassName}
                emphasis="tertiary"
                onClick={() => inputRef.current?.click()}
                size="icon-sm"
                title={label}
                type="button"
            >
                <IconBucketDroplet />
            </Button>
            <input
                aria-hidden="true"
                className="absolute inset-0 -z-10 opacity-0"
                onChange={(event) =>
                    editor
                        .chain()
                        .focus()
                        .setCellAttribute("backgroundColor", event.target.value)
                        .run()
                }
                ref={inputRef}
                tabIndex={-1}
                type="color"
                value={currentColor}
            />
        </div>
    );
}
