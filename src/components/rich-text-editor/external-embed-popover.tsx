"use client";

import { IconWorld } from "@tabler/icons-react";
import type { Editor } from "@tiptap/react";
import { useState } from "react";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { detectExternalEmbed } from "@/building-blocks/domain/external-embed";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { externalEmbedProviderLabelKeywords } from "./external-embed-provider-labels";
import { toolbarButtonClassName } from "./rich-text-editor-toolbar";

export function ExternalEmbedPopover({ editor }: { readonly editor: Editor }) {
    const t = useTranslator();
    const [open, setOpen] = useState(false);
    const [url, setUrl] = useState("");
    const [invalid, setInvalid] = useState(false);

    const label = t(str.richTextEditor.toolbar.externalEmbed);

    return (
        <Popover
            open={open}
            onOpenChange={(nextOpen) => {
                setOpen(nextOpen);
                if (nextOpen) {
                    setUrl("");
                    setInvalid(false);
                }
            }}
        >
            <PopoverTrigger
                render={
                    <Button
                        aria-label={label}
                        className={toolbarButtonClassName}
                        emphasis="tertiary"
                        size="icon-sm"
                        title={label}
                        type="button"
                    />
                }
            >
                <IconWorld />
            </PopoverTrigger>
            <PopoverContent className="grid gap-2">
                <Label htmlFor="rich-text-external-embed-url">
                    {t(str.richTextEditor.externalEmbed.urlLabel)}
                </Label>
                <p className="text-xs text-muted-foreground">
                    {t(
                        str.richTextEditor.externalEmbed
                            .supportedProvidersLabel,
                    )}
                    :{" "}
                    {Object.values(externalEmbedProviderLabelKeywords)
                        .map((keyword) => t(keyword))
                        .join(", ")}
                </p>
                <Input
                    aria-describedby={
                        invalid
                            ? "rich-text-external-embed-url-error"
                            : undefined
                    }
                    aria-invalid={invalid || undefined}
                    id="rich-text-external-embed-url"
                    onChange={(event) => {
                        setUrl(event.target.value);
                        setInvalid(false);
                    }}
                    placeholder={t(
                        str.richTextEditor.externalEmbed.urlPlaceholder,
                    )}
                    type="url"
                    value={url}
                />
                {invalid && (
                    <p
                        className="text-sm text-red-600"
                        id="rich-text-external-embed-url-error"
                        role="alert"
                    >
                        {t(str.richTextEditor.externalEmbed.invalidUrl)}
                    </p>
                )}
                <div className="flex justify-end gap-2">
                    <Button
                        onClick={() => {
                            const detected = detectExternalEmbed(url);
                            if (!detected) {
                                setInvalid(true);
                                return;
                            }
                            editor
                                .chain()
                                .focus()
                                .insertExternalEmbed(detected)
                                .run();
                            setOpen(false);
                        }}
                        size="sm"
                        type="button"
                    >
                        {t(str.richTextEditor.externalEmbed.insert)}
                    </Button>
                </div>
            </PopoverContent>
        </Popover>
    );
}
