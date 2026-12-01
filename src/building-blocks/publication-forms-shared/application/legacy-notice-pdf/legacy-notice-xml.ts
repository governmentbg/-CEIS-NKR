import { XMLParser } from "fast-xml-parser";

export interface LegacyXmlElement {
    readonly name: string;
    readonly text: string;
    readonly path: string;
    readonly children: readonly LegacyXmlElement[];
}

const textKey = "#text";

// The XML is stored as text, so its `utf-16` declaration is meaningless here and
// is dropped. `&#xD;` is the legacy serializer's carriage return.
const parser = new XMLParser({
    ignoreAttributes: true,
    ignoreDeclaration: true,
    parseTagValue: false,
    trimValues: true,
    htmlEntities: true,
    textNodeName: textKey,
    isArray: () => true,
});

export function parseLegacyNoticeXml(xml: string): LegacyXmlElement {
    const document = parser.parse(xml) as Record<string, unknown[]>;
    const roots = Object.entries(document);
    const [root] = roots;

    if (roots.length !== 1 || root?.[1].length !== 1) {
        throw new Error("The legacy notice XML must have exactly one root.");
    }

    return toElement(root[0], root[1][0], "");
}

function toElement(
    name: string,
    node: unknown,
    path: string,
): LegacyXmlElement {
    if (typeof node !== "object" || node === null) {
        return { name, text: normalizeText(node), path, children: [] };
    }

    const children: LegacyXmlElement[] = [];
    let text = "";

    for (const [key, values] of Object.entries(node)) {
        if (key === textKey) {
            text = normalizeText(values);
            continue;
        }

        for (const value of values as unknown[]) {
            children.push(toElement(key, value, path ? `${path}/${key}` : key));
        }
    }

    return { name, text, path, children };
}

function normalizeText(value: unknown): string {
    return String(value ?? "")
        .replaceAll(/\r\n?/g, "\n")
        .replaceAll("\t", " ")
        .trim();
}

const registryElementName = "Registry";

// Facts the registry holds about a notice but its XML does not, attached under
// `Registry/` so a layout prints them like any other path.
export function withRegistryValues(
    root: LegacyXmlElement,
    values: Readonly<Record<string, string>>,
): LegacyXmlElement {
    const registry: LegacyXmlElement = {
        name: registryElementName,
        text: "",
        path: registryElementName,
        children: Object.entries(values).map(([name, text]) => ({
            name,
            text,
            path: `${registryElementName}/${name}`,
            children: [],
        })),
    };

    return { ...root, children: [...root.children, registry] };
}

export function selectElements(
    element: LegacyXmlElement,
    path: string,
): LegacyXmlElement[] {
    let current = [element];

    for (const step of path.split("/")) {
        if (step === ".") {
            continue;
        }

        current = current.flatMap((candidate) =>
            candidate.children.filter((child) => child.name === step),
        );
    }

    return current;
}

export function collectValuePaths(element: LegacyXmlElement): Set<string> {
    const paths = new Set<string>();
    const pending = [element];

    for (let next = pending.pop(); next; next = pending.pop()) {
        if (next.text !== "") {
            paths.add(next.path);
        }

        pending.push(...next.children);
    }

    return paths;
}
