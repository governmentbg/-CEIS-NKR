"use client";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { Badge } from "@/components/ui/badge";

export function VisibilityBadge({
    isFolder,
    isPublic,
}: {
    readonly isFolder: boolean;
    readonly isPublic: boolean;
}) {
    const t = useTranslator();
    const keywords = isFolder
        ? str.contentLibrary.folder
        : str.contentLibrary.file;

    return (
        <Badge variant={isPublic ? "success" : "secondary"}>
            {t(isPublic ? keywords.public : keywords.hidden)}
        </Badge>
    );
}
