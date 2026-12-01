import { str } from "@/building-blocks/application/localization";
import type { NkrBreadcrumbItem } from "@/components/page/nkr-breadcrumb";

export const newsBreadcrumbs: NkrBreadcrumbItem[] = [
    { href: "/", label: str.core.start },
    {
        href: "/news",
        label: str.core.nav.news,
    },
];
