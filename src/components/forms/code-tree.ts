import type { CultureType } from "@/building-blocks/domain/culture-type";
import type {
    NomenclatureEntry,
    NomenclatureHierarchy,
} from "@/building-blocks/domain/nomenclatures";

export interface CodeTreeNomenclature extends NomenclatureHierarchy {
    readonly getById: (id: string) => NomenclatureEntry | undefined;
}

export interface CodeTreeRow {
    readonly entry: NomenclatureEntry;
    readonly depth: number;
    // Whether any child rows are shown beneath this one; a search narrows them.
    readonly hasChildren: boolean;
    readonly expanded: boolean;
    // Whether the nomenclature itself has nothing beneath this entry.
    readonly isLeaf: boolean;
    readonly isMatch: boolean;
}

export function getEntryName(
    entry: NomenclatureEntry,
    locale: CultureType,
): string {
    return locale === "en" ? entry.nameEn : entry.name;
}

export function formatCodeLabel(
    nomenclature: CodeTreeNomenclature,
    id: string,
    locale: CultureType,
): string {
    const entry = nomenclature.getById(id);

    return entry ? `${entry.id} — ${getEntryName(entry, locale)}` : id;
}

export function buildCodeTreeRows(
    nomenclature: CodeTreeNomenclature,
    expandedIds: ReadonlySet<string>,
): CodeTreeRow[] {
    const rows: CodeTreeRow[] = [];

    const visit = (entry: NomenclatureEntry, depth: number) => {
        const hasChildren = nomenclature.hasChildren(entry.id);
        const expanded = hasChildren && expandedIds.has(entry.id);
        rows.push({
            entry,
            depth,
            hasChildren,
            expanded,
            isLeaf: !hasChildren,
            isMatch: true,
        });

        if (expanded) {
            for (const child of nomenclature.getChildren(entry.id)) {
                visit(child, depth + 1);
            }
        }
    };

    for (const root of nomenclature.roots) {
        visit(root, 0);
    }

    return rows;
}

export function buildCodeSearchRows(
    nomenclature: CodeTreeNomenclature,
    query: string,
): CodeTreeRow[] {
    const matches = nomenclature.search(query);
    const matchIds = new Set(matches.map((entry) => entry.id));
    const visibleIds = new Set(matchIds);
    for (const entry of matches) {
        for (const ancestorId of nomenclature.getAncestorIds(entry.id)) {
            visibleIds.add(ancestorId);
        }
    }

    const rows: CodeTreeRow[] = [];

    const visit = (entry: NomenclatureEntry, depth: number) => {
        if (!visibleIds.has(entry.id)) {
            return;
        }

        const children = nomenclature
            .getChildren(entry.id)
            .filter((child) => visibleIds.has(child.id));
        const hasChildren = children.length > 0;
        rows.push({
            entry,
            depth,
            hasChildren,
            expanded: hasChildren,
            isLeaf: !nomenclature.hasChildren(entry.id),
            isMatch: matchIds.has(entry.id),
        });

        for (const child of children) {
            visit(child, depth + 1);
        }
    };

    for (const root of nomenclature.roots) {
        visit(root, 0);
    }

    return rows;
}
