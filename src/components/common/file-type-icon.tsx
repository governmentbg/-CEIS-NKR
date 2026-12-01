import {
    IconFile,
    IconFileTypeDoc,
    IconFileTypeDocx,
    IconFileTypePdf,
    IconFileTypeXls,
    IconFileTypeZip,
    IconFileZip,
} from "@tabler/icons-react";
import type * as React from "react";
import { splitFileName } from "@/building-blocks/domain/file-name";
import { cn, tw } from "@/components/lib/utils";

const fileTypeByExtension: Record<
    string,
    {
        readonly Icon: React.ComponentType<{
            className?: string;
            "aria-hidden"?: boolean;
        }>;
        readonly colorClassName: string;
    }
> = {
    pdf: { Icon: IconFileTypePdf, colorClassName: tw`text-red-500` },
    doc: { Icon: IconFileTypeDoc, colorClassName: tw`text-blue-600` },
    docx: { Icon: IconFileTypeDocx, colorClassName: tw`text-blue-600` },
    xls: { Icon: IconFileTypeXls, colorClassName: tw`text-green-600` },
    xlsx: { Icon: IconFileTypeXls, colorClassName: tw`text-green-600` },
    zip: { Icon: IconFileTypeZip, colorClassName: tw`text-amber-600` },
    rar: { Icon: IconFileZip, colorClassName: tw`text-amber-600` },
};

export function FileTypeIcon({
    fileName,
    className,
}: {
    readonly fileName: string;
    readonly className?: string;
}) {
    const extension = splitFileName(fileName).extension?.toLowerCase() ?? "";
    const fileType = fileTypeByExtension[extension];
    const Icon = fileType?.Icon ?? IconFile;

    return (
        <Icon
            aria-hidden
            className={cn(
                "size-4 shrink-0",
                fileType?.colorClassName ?? "text-muted-foreground",
                className,
            )}
        />
    );
}
