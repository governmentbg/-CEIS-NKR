export interface NomenclatureEntry {
    readonly id: string;
    readonly name: string;
    readonly nameEn: string;
}

export interface NomenclatureHierarchy<
    T extends NomenclatureEntry = NomenclatureEntry,
> {
    readonly roots: readonly T[];
    readonly getParentId: (id: string) => string | null;
    readonly getChildren: (id: string) => readonly T[];
    readonly hasChildren: (id: string) => boolean;
    readonly getAncestorIds: (id: string) => readonly string[];
    readonly search: (query: string) => readonly T[];
}

// Builds the tree of a nomenclature whose ids encode their own hierarchy.
// `toStructuralParentId` derives the id one level up; when the nomenclature has
// no entry for it (e.g. CPV 30192121 exists but 30192120 does not) the entry
// attaches to the nearest ancestor that does exist.
export function buildNomenclatureHierarchy<T extends NomenclatureEntry>(
    all: readonly T[],
    toStructuralParentId: (id: string) => string | null,
): NomenclatureHierarchy<T> {
    const byId = new Map(all.map((entry) => [entry.id, entry]));

    const toParentId = (id: string): string | null => {
        let candidate = toStructuralParentId(id);
        while (candidate !== null && !byId.has(candidate)) {
            candidate = toStructuralParentId(candidate);
        }

        return candidate;
    };

    const parentIdById = new Map(
        all.map((entry) => [entry.id, toParentId(entry.id)]),
    );
    const childrenByParentId = new Map<string, T[]>();
    const roots: T[] = [];
    for (const entry of all) {
        const parentId = parentIdById.get(entry.id) ?? null;
        if (parentId === null) {
            roots.push(entry);
            continue;
        }

        const siblings = childrenByParentId.get(parentId);
        if (siblings) {
            siblings.push(entry);
        } else {
            childrenByParentId.set(parentId, [entry]);
        }
    }

    const noChildren: readonly T[] = [];

    const getAncestorIds = (id: string): readonly string[] => {
        const ancestorIds: string[] = [];
        let parentId = parentIdById.get(id) ?? null;
        while (parentId !== null) {
            ancestorIds.unshift(parentId);
            parentId = parentIdById.get(parentId) ?? null;
        }

        return ancestorIds;
    };

    const searchTextById = new Map(
        all.map((entry) => [
            entry.id,
            {
                id: entry.id.toLocaleLowerCase(),
                names: `${entry.name} ${entry.nameEn}`.toLocaleLowerCase(),
            },
        ]),
    );

    const matchesToken = (entry: T, token: string): boolean => {
        const searchText = searchTextById.get(entry.id);

        return (
            searchText !== undefined &&
            (searchText.id.startsWith(token) ||
                searchText.names.includes(token))
        );
    };

    const search = (query: string): readonly T[] => {
        const tokens = query
            .trim()
            .toLocaleLowerCase()
            .split(/\s+/)
            .filter(Boolean);
        if (tokens.length === 0) {
            return all;
        }

        return all.filter((entry) =>
            tokens.every((token) => matchesToken(entry, token)),
        );
    };

    return {
        roots,
        getParentId: (id) => parentIdById.get(id) ?? null,
        getChildren: (id) => childrenByParentId.get(id) ?? noChildren,
        hasChildren: (id) => childrenByParentId.has(id),
        getAncestorIds,
        search,
    };
}
