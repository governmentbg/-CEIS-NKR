import {
    IconFile,
    IconFileAnalytics,
    IconFileDescription,
    IconFolderOpen,
    IconWorld,
} from "@tabler/icons-react";
import type * as React from "react";
import { tw } from "@/components/lib/utils";
import { PublicContentItemType } from "../domain/public-content-item-type";

export const publicContentItemIconByType: Record<
    PublicContentItemType,
    {
        readonly Icon: React.ComponentType<{ className?: string }>;
        readonly colorClassName: string;
    }
> = {
    [PublicContentItemType.InternalFolderLink]: {
        Icon: IconFolderOpen,
        colorClassName: tw`text-amber-500`,
    },
    [PublicContentItemType.InternalFileLink]: {
        Icon: IconFile,
        colorClassName: tw`text-sky-600`,
    },
    [PublicContentItemType.Page]: {
        Icon: IconFileDescription,
        colorClassName: tw`text-violet-400`,
    },
    [PublicContentItemType.ReferencePage]: {
        Icon: IconFileAnalytics,
        colorClassName: tw`text-violet-800`,
    },
    [PublicContentItemType.ExternalLink]: {
        Icon: IconWorld,
        colorClassName: tw`text-teal-600`,
    },
};
