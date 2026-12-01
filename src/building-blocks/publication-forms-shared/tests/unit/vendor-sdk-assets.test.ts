import { basename, dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { publicationFormLabelKeyword } from "../../domain/publication-form-label-keyword";

const virtualFiles = new Map<string, string>();
const virtualDirs = new Set<string>();

function notFound(path: string): Error {
    return Object.assign(
        new Error(`ENOENT: no such file or directory, '${path}'`),
        { code: "ENOENT" },
    );
}

function addDirectory(path: string): void {
    let current = normalize(path);

    while (!virtualDirs.has(current)) {
        virtualDirs.add(current);
        const parent = dirname(current);

        if (parent === current) {
            return;
        }
        current = parent;
    }
}

function directoryEntryNames(path: string): string[] {
    const dir = normalize(path);

    if (!virtualDirs.has(dir)) {
        throw notFound(path);
    }

    const names = new Set<string>();
    for (const file of virtualFiles.keys()) {
        if (dirname(file) === dir) {
            names.add(basename(file));
        }
    }
    for (const child of virtualDirs) {
        if (child !== dir && dirname(child) === dir) {
            names.add(basename(child));
        }
    }

    return [...names].sort();
}

vi.mock("node:fs", async (importOriginal) => ({
    ...(await importOriginal<typeof import("node:fs")>()),
    existsSync: (path: string) =>
        virtualFiles.has(normalize(path)) || virtualDirs.has(normalize(path)),
    mkdirSync: (path: string) => addDirectory(path),
    readdirSync: (path: string, options?: { withFileTypes?: boolean }) => {
        const names = directoryEntryNames(path);

        if (!options?.withFileTypes) {
            return names;
        }

        return names.map((name) => ({
            name,
            isDirectory: () => virtualDirs.has(normalize(join(path, name))),
        }));
    },
    readFileSync: (path: string) => {
        const content = virtualFiles.get(normalize(path));

        if (content === undefined) {
            throw notFound(path);
        }

        return content;
    },
    writeFileSync: (path: string, data: string) => {
        addDirectory(dirname(path));
        virtualFiles.set(normalize(path), String(data));
    },
}));

const eformsDir = fileURLToPath(
    new URL("../../application/providers/eforms", import.meta.url),
);
const assetsDir = join(eformsDir, "assets");
const generatedDir = join(eformsDir, "sdk", "generated");
const languagesDir = join(process.cwd(), "public", "languages");
const localizationDir = join(
    process.cwd(),
    "src",
    "building-blocks",
    "application",
    "localization",
);

const sdkTag = "1.15.0";
const originalArgv = process.argv;

const fetchMock = vi.fn<(url: string) => Promise<Response>>();
let logMock: ReturnType<typeof vi.spyOn>;
let warnMock: ReturnType<typeof vi.spyOn>;

function rawUrl(path: string): string {
    return `https://raw.githubusercontent.com/OP-TED/eForms-SDK/${sdkTag}/${path}`;
}

function writeVirtual(path: string, content: string): void {
    addDirectory(dirname(path));
    virtualFiles.set(normalize(path), content);
}

function readVirtualJson<T>(path: string): T {
    const content = virtualFiles.get(normalize(path));

    if (content === undefined) {
        throw new Error(`Expected ${path} to be written.`);
    }

    return JSON.parse(content) as T;
}

function readVirtual(path: string): string {
    const content = virtualFiles.get(normalize(path));

    if (content === undefined) {
        throw new Error(`Expected ${path} to be written.`);
    }

    return content;
}

function hasVirtual(path: string): boolean {
    return virtualFiles.has(normalize(path));
}

async function runVendorScript(args: string[] = []): Promise<void> {
    vi.resetModules();
    process.argv = [originalArgv[0], "vendor-sdk-assets.ts", ...args];
    await import("../../application/providers/eforms/vendor-sdk-assets");
}

function field(id: string, overrides: Record<string, unknown> = {}) {
    return {
        id,
        type: "string",
        parentNodeId: "N-procedure",
        xpathRelative: `cbc:${id}`,
        xsdSequenceOrder: [{ [`cbc:${id}`]: 1 }],
        ...overrides,
    };
}

function leaf(id: string, overrides: Record<string, unknown> = {}) {
    return { contentType: "field", id, ...overrides };
}

const sdkFields = [
    field("OPT-001-notice", {
        parentNodeId: "N-notice",
        xpathRelative: "cbc:UBLVersionID",
    }),
    field("BT-24-Procedure", {
        maxLength: 100,
        pattern: { value: "^.+$" },
        mandatory: {
            value: true,
            constraints: [
                { noticeTypes: ["32"], value: true },
                { value: false },
            ],
        },
    }),
    field("BT-03-notice", {
        parentNodeId: "N-notice",
        type: "code",
        idScheme: "legal-scheme",
        idSchemes: ["legal-scheme-a", "legal-scheme-b"],
        codeList: {
            value: { id: "legal-basis" },
            constraints: [
                { noticeTypes: ["19"], value: { id: "legal-basis-19" } },
            ],
        },
        mandatory: {
            value: true,
            constraints: [{ noticeTypes: ["19"], value: true }],
        },
    }),
    field("BT-514-Lot", {
        type: "code",
        codeList: {
            value: { id: "nuts-country" },
            constraints: [
                { value: { id: "never" } },
                { noticeTypes: ["32"], value: { id: "other" } },
                { noticeTypes: ["19"] },
            ],
        },
    }),
    field("BT-05-Lot", {
        mandatory: {
            value: false,
            constraints: [
                {
                    noticeTypes: ["19"],
                    value: true,
                    condition: "BT-24-Procedure is present",
                },
            ],
        },
    }),
    field("BT-06-Lot", {
        forbidden: {
            value: false,
            constraints: [
                {
                    noticeTypes: ["19"],
                    value: true,
                    condition:
                        "BT-514-Lot in (nuts-country) or BT-514-Lot not in (open)",
                },
            ],
        },
    }),
    field("BT-07-Lot", {
        codeList: { value: { id: "cpv" } },
        forbidden: {
            constraints: [
                { noticeTypes: ["19"], condition: "BT-1-Lot == 'oops" },
            ],
        },
    }),
    field("BT-08-Lot", {
        codeList: {},
        forbidden: {
            constraints: [
                { noticeTypes: ["19"], value: false },
                { value: false },
                {
                    noticeTypes: ["32"],
                    value: true,
                    condition: "BT-24-Procedure is present",
                },
            ],
        },
        mandatory: { value: false },
    }),
    field("BT-09-Lot", {
        mandatory: {
            value: true,
            constraints: [{ noticeTypes: ["19"], condition: "BT-1-Lot ==" }],
        },
    }),
    field("BT-10-Lot", {
        mandatory: { value: true },
        forbidden: {
            value: false,
            constraints: [
                {
                    noticeTypes: ["19"],
                    value: true,
                    condition: "BT-11-Lot == 'preset-11'",
                },
            ],
        },
    }),
    field("BT-11-Lot"),
    field("BT-12-Lot", {
        mandatory: { value: true },
        forbidden: {
            constraints: [
                {
                    noticeTypes: ["19"],
                    value: true,
                    condition:
                        "BT-514-Lot in (nuts-country) and BT-24-Procedure is present",
                },
            ],
        },
    }),
    field("BT-14-Lot", { attributes: ["BT-14-attr"] }),
    field("BT-14-attr", {
        attributeName: "listName",
        attributeOf: "BT-14-Lot",
        xpathRelative: "@listName",
    }),
    field("BT-22-Lot", { codeList: { value: { id: "orphan-list" } } }),
    field("BT-30-Lot", { presetValue: "preset-30" }),
    field("BT-ID-Procedure", {
        idScheme: "notice-id",
        xpathRelative: "cbc:ID",
    }),
    field("BT-15-Lot", {
        type: "amount",
        attributes: ["BT-15-unit"],
        mandatory: { value: true },
        numericRange: { value: { minNumber: 0, maxNumber: 999 } },
    }),
    field("BT-15-unit", {
        attributeName: "unitCode",
        attributeOf: "BT-15-Lot",
        xpathRelative: "@unitCode",
    }),
    field("BT-16-Lot", {
        type: "amount",
        attributes: ["BT-16-unit"],
        mandatory: {
            value: false,
            constraints: [
                {
                    noticeTypes: ["19"],
                    value: true,
                    condition: "BT-24-Procedure is present",
                },
            ],
        },
    }),
    field("BT-16-unit", {
        parentNodeId: "N-lot",
        attributeName: "unitCode",
        attributeOf: "BT-16-Lot",
        xpathRelative: "@unitCode",
    }),
    field("BT-17-Lot", {
        type: "amount",
        attributes: ["BT-17-unit"],
    }),
    field("BT-17-unit", {
        attributeName: "unitCode",
        attributeOf: "BT-17-missing",
        xpathRelative: "@unitCode",
    }),
    field("BT-18-Lot", {
        type: "amount",
        attributes: ["BT-18-unit"],
    }),
    field("BT-18-unit", {
        attributeName: "unitCode",
        attributeOf: "BT-18-Lot",
        xpathRelative: "@unitCode",
    }),
    field("BT-19-Lot", {
        type: "amount",
        attributes: ["BT-19-unit"],
        mandatory: { value: false },
        forbidden: {
            constraints: [
                {
                    noticeTypes: ["19"],
                    value: true,
                    condition: "BT-24-Procedure == 'open'",
                },
            ],
        },
    }),
    field("BT-19-unit", {
        attributeName: "unitCode",
        attributeOf: "BT-19-Lot",
        xpathRelative: "@unitCode",
    }),
    field("BT-NOPARENT", { parentNodeId: undefined }),
    field("BT-NOXPATH", { xpathRelative: undefined }),
    field("BT-NOORDER", { xsdSequenceOrder: undefined }),
];

const defaultXmlStructure = [
    { id: "N-notice", xpathRelative: "/" },
    {
        id: "N-procedure",
        parentId: "N-notice",
        xpathRelative: "cac:ProcurementProject",
        xsdSequenceOrder: [{ "cac:ProcurementProject": 1 }],
        repeatable: true,
        identifierFieldId: "BT-ID-Procedure",
    },
    {
        id: "N-lot",
        parentId: "N-procedure",
        xpathRelative: "cac:ProcurementProjectLot",
        repeatable: true,
    },
];

const notice19 = {
    metadata: [leaf("OPT-001-notice")],
    content: [
        {
            contentType: "group",
            id: "GR-Procedure",
            content: [
                leaf("BT-24-Procedure"),
                leaf("BT-514-Lot"),
                leaf("BT-03-notice"),
                leaf("BT-05-Lot"),
                leaf("BT-06-Lot"),
                leaf("BT-07-Lot"),
                leaf("BT-08-Lot"),
                leaf("BT-09-Lot"),
                leaf("BT-10-Lot"),
                leaf("BT-11-Lot", { hidden: true, _presetValue: "preset-11" }),
                leaf("BT-12-Lot"),
                leaf("BT-13-Lot", {
                    hidden: true,
                    description: "Hidden without preset",
                }),
                leaf("BT-14-Lot", {
                    _presetValue: "p14",
                    _label: "field|name|BT-14-Lot",
                }),
                leaf("BT-30-Lot"),
                leaf("BT-22-Lot"),
                leaf("BT-15-Lot"),
                leaf("BT-16-Lot"),
                leaf("BT-17-Lot"),
                leaf("BT-18-Lot"),
                leaf("BT-18-unit"),
                leaf("BT-19-Lot"),
                leaf("BT-99-missing"),
                leaf("BT-NOPARENT"),
                leaf("BT-NOXPATH"),
                leaf("BT-NOORDER"),
                { contentType: "field" },
                {
                    contentType: "group",
                    id: "GR-Lot",
                    content: [leaf("BT-24-Procedure")],
                },
            ],
        },
    ],
};

const notice32 = {
    content: [
        {
            contentType: "group",
            id: "GR-Procedure",
            content: [leaf("BT-24-Procedure"), leaf("BT-514-Lot")],
        },
    ],
};

const notice33 = {
    metadata: [leaf("OPT-001-notice")],
};

const sdkLabelsEn = `<entries>
<entry key="field|name|BT-24-Procedure">Procedure &amp; title</entry>
<entry key="field|name|BT-03-notice">Legal basis</entry>
<entry key="field|name|BT-514-Lot">Country</entry>
<entry key="group|name|GR-Procedure">Procedure</entry>
<entry key="field|description|BT-24-Procedure">Ignored description</entry>
</entries>`;

const sdkLabelsBg = `<entries>
<entry key="field|name|BT-24-Procedure">Заглавие</entry>
<entry key="group|name|GR-Procedure">Процедура</entry>
</entries>`;

function genericode(
    rows: { code?: string; eng?: string; bul?: string }[],
): string {
    const renderedRows = rows
        .map((row) => {
            const values = [
                row.code === undefined
                    ? ""
                    : `<Value ColumnRef="code"><SimpleValue>${row.code}</SimpleValue></Value>`,
                row.eng === undefined
                    ? ""
                    : `<Value ColumnRef="eng_label"><SimpleValue>${row.eng}</SimpleValue></Value>`,
                row.bul === undefined
                    ? ""
                    : `<Value ColumnRef="bul_label"><SimpleValue>${row.bul}</SimpleValue></Value>`,
            ].join("");

            return `<Row>${values}</Row>`;
        })
        .join("\n");

    return `<?xml version="1.0" encoding="UTF-8"?>\n<CodeList>\n${renderedRows}\n</CodeList>`;
}

const legalBasisCodelist = genericode([
    { code: "AB", eng: "Alpha &amp; Beta", bul: "Алфа" },
    { eng: "Row without a code" },
    { code: "CD", eng: "Gamma" },
    { code: "EE" },
]);

const nutsCountryCodelist = genericode([
    { code: "BG", eng: "Bulgaria", bul: "България" },
    { code: "AT", eng: "Austria" },
]);

const bigCodelist = genericode(
    Array.from({ length: 2001 }, (_, index) => ({
        code: `C${index}`,
        eng: `Code ${index}`,
        bul: `Код ${index}`,
    })),
);

function sdkFieldsDocument(
    xmlStructure: unknown[] = defaultXmlStructure,
): string {
    return JSON.stringify({ fields: sdkFields, xmlStructure });
}

function fetchRoutes(overrides: Record<string, string> = {}) {
    return {
        [rawUrl("notice-types/19.json")]: JSON.stringify(notice19),
        [rawUrl("notice-types/32.json")]: JSON.stringify(notice32),
        [rawUrl("fields/fields.json")]: sdkFieldsDocument(),
        [rawUrl("codelists/codelists.json")]: JSON.stringify({
            codelists: [
                { id: "legal-basis-19", filename: "legal-basis-19.gc" },
                { id: "nuts-country", filename: "nuts-country.gc" },
                { id: "cpv", filename: "cpv.gc" },
            ],
        }),
        [rawUrl("translations/field_en.xml")]: sdkLabelsEn,
        [rawUrl("translations/field_bg.xml")]: sdkLabelsBg,
        [rawUrl("translations/group_en.xml")]: "<entries></entries>",
        [rawUrl("translations/group_bg.xml")]: "<entries></entries>",
        [rawUrl("codelists/legal-basis-19.gc")]: legalBasisCodelist,
        [rawUrl("codelists/nuts-country.gc")]: nutsCountryCodelist,
        [rawUrl("codelists/cpv.gc")]: bigCodelist,
        ...overrides,
    };
}

function serveRoutes(
    routes: Record<string, string | { status: number }>,
): void {
    fetchMock.mockImplementation(async (url: string) => {
        const route = routes[url];

        if (route === undefined) {
            return new Response("", { status: 404 });
        }
        if (typeof route === "object") {
            return new Response("", { status: route.status });
        }

        return new Response(route, { status: 200 });
    });
}

function seedVendoredAssets(): void {
    writeVirtual(join(assetsDir, "1.13.0", "notes.txt"), "");

    writeVirtual(
        join(assetsDir, "1.14.0", "notice-types", "19.json"),
        JSON.stringify({
            content: [
                leaf("BT-24-Procedure", { description: "Procedure title" }),
                leaf("BT-ONLY-114", { description: "Only in 1.14" }),
            ],
        }),
    );
    writeVirtual(
        join(assetsDir, "1.14.0", "notice-types", "32.json"),
        JSON.stringify({}),
    );
    writeVirtual(join(assetsDir, "1.14.0", "notice-types", "notes.txt"), "");
    writeVirtual(
        join(assetsDir, "1.14.0", "field-metadata", "19.json"),
        JSON.stringify({}),
    );
    writeVirtual(
        join(assetsDir, "1.14.0", "serialization-model.json"),
        JSON.stringify({ nodes: {}, fields: {} }),
    );
    writeVirtual(
        join(assetsDir, "1.14.0", "codelists", "legal-basis-19.json"),
        JSON.stringify([]),
    );

    writeVirtual(
        join(assetsDir, sdkTag, "notice-types", "32.json"),
        JSON.stringify(notice32),
    );
    writeVirtual(
        join(assetsDir, sdkTag, "notice-types", "33.json"),
        JSON.stringify(notice33),
    );
}

function seedLanguages(): void {
    writeVirtual(
        join(languagesDir, "bg.json"),
        JSON.stringify({ common_save: "Запази" }),
    );
    writeVirtual(join(languagesDir, "en.json"), JSON.stringify({}));
    writeVirtual(join(languagesDir, "fr.json"), JSON.stringify({}));
}

beforeEach(() => {
    virtualFiles.clear();
    virtualDirs.clear();
    seedLanguages();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    logMock = vi.spyOn(console, "log").mockImplementation(() => undefined);
    warnMock = vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
    process.argv = originalArgv;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe("vendor-sdk-assets", () => {
    describe("success", () => {
        it("writes the fetched notice type under its notice id", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            expect(
                readVirtualJson(
                    join(assetsDir, sdkTag, "notice-types", "19.json"),
                ),
            ).toEqual(notice19);
        });

        it("fetches the notice type named on the command line instead of notice 19", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag, "32"]);

            // Assert
            expect(fetchMock).toHaveBeenCalledWith(
                rawUrl("notice-types/32.json"),
            );
            expect(fetchMock).not.toHaveBeenCalledWith(
                rawUrl("notice-types/19.json"),
            );
            expect(
                hasVirtual(join(assetsDir, sdkTag, "notice-types", "19.json")),
            ).toBe(false);
        });

        it("distills each laid-out field into metadata for the notice subtype", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            const metadata = readVirtualJson<Record<string, unknown>>(
                join(assetsDir, sdkTag, "field-metadata", "19.json"),
            );
            expect(metadata["BT-24-Procedure"]).toEqual({
                type: "string",
                maxLength: 100,
                required: true,
                pattern: "^.+$",
            });
        });

        it("records the code list, identifier schemes and required flag of a coded field", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            const metadata = readVirtualJson<Record<string, unknown>>(
                join(assetsDir, sdkTag, "field-metadata", "19.json"),
            );
            expect(metadata["BT-03-notice"]).toEqual({
                type: "code",
                codeListId: "legal-basis-19",
                idScheme: "legal-scheme",
                idSchemes: ["legal-scheme-a", "legal-scheme-b"],
                required: true,
            });
        });

        it("keeps a mandatory field optional when its visibility depends only on hidden presets", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            const metadata = readVirtualJson<Record<string, unknown>>(
                join(assetsDir, sdkTag, "field-metadata", "19.json"),
            );
            expect(metadata["BT-10-Lot"]).toEqual({
                type: "string",
                visibleWhen: {
                    op: "not",
                    operand: {
                        op: "eq",
                        field: { id: "BT-11-Lot", absolute: false },
                        value: "preset-11",
                    },
                },
            });
        });

        it("keeps a mandatory field required when its visibility depends on a field the user answers", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            const metadata = readVirtualJson<Record<string, unknown>>(
                join(assetsDir, sdkTag, "field-metadata", "19.json"),
            );
            expect(metadata["BT-12-Lot"]).toMatchObject({ required: true });
        });

        it("distills a conditional mandatory rule into requiredWhen rather than a hard requirement", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            const metadata = readVirtualJson<Record<string, unknown>>(
                join(assetsDir, sdkTag, "field-metadata", "19.json"),
            );
            expect(metadata["BT-05-Lot"]).toEqual({
                type: "string",
                requiredWhen: {
                    op: "present",
                    field: { id: "BT-24-Procedure", absolute: false },
                },
            });
        });

        it("leaves a field optional and warns when its mandatory condition cannot be parsed", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            const metadata = readVirtualJson<Record<string, unknown>>(
                join(assetsDir, sdkTag, "field-metadata", "19.json"),
            );
            expect(metadata["BT-09-Lot"]).toEqual({ type: "string" });
            expect(warnMock).toHaveBeenCalledWith(
                expect.stringContaining(
                    "skipped mandatory condition for BT-09-Lot",
                ),
            );
        });

        it("leaves a field visible and warns when its forbidden condition cannot be parsed", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            const metadata = readVirtualJson<Record<string, unknown>>(
                join(assetsDir, sdkTag, "field-metadata", "19.json"),
            );
            expect(metadata["BT-07-Lot"]).toEqual({
                type: "string",
                codeListId: "cpv",
            });
            expect(warnMock).toHaveBeenCalledWith(
                expect.stringContaining(
                    "skipped forbidden condition for BT-07-Lot",
                ),
            );
        });

        it("keeps the field's default code list when the subtype constraint names none", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            const metadata = readVirtualJson<Record<string, unknown>>(
                join(assetsDir, sdkTag, "field-metadata", "19.json"),
            );
            expect(metadata["BT-514-Lot"]).toEqual({
                type: "code",
                codeListId: "nuts-country",
            });
        });

        it("collects the codelists that membership conditions reference", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            const metadata = readVirtualJson<Record<string, unknown>>(
                join(assetsDir, sdkTag, "field-metadata", "19.json"),
            );
            expect(metadata["BT-06-Lot"]).toEqual({
                type: "string",
                visibleWhen: {
                    op: "not",
                    operand: {
                        op: "or",
                        operands: [
                            {
                                op: "in",
                                field: { id: "BT-514-Lot", absolute: false },
                                values: ["nuts-country"],
                            },
                            {
                                op: "notIn",
                                field: { id: "BT-514-Lot", absolute: false },
                                values: ["open"],
                            },
                        ],
                    },
                },
            });
            expect(
                hasVirtual(
                    join(assetsDir, sdkTag, "codelists", "nuts-country.json"),
                ),
            ).toBe(true);
        });

        it("vendors each referenced codelist, compacting lists above the row threshold", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            const compact = readVirtual(
                join(assetsDir, sdkTag, "codelists", "cpv.json"),
            );
            const pretty = readVirtual(
                join(assetsDir, sdkTag, "codelists", "legal-basis-19.json"),
            );
            expect(compact.split("\n")).toHaveLength(2);
            expect(JSON.parse(compact)).toHaveLength(2001);
            expect(pretty).toContain('\n  {\n    "value": "AB"');
            expect(
                readVirtualJson(
                    join(assetsDir, sdkTag, "codelists", "legal-basis-19.json"),
                ),
            ).toEqual([
                { value: "AB", en: "Alpha & Beta", bg: "Алфа" },
                { value: "CD", en: "Gamma", bg: "" },
                { value: "EE", en: "", bg: "" },
            ]);
        });

        it("skips a referenced codelist missing from the SDK index with a warning", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            expect(warnMock).toHaveBeenCalledWith(
                expect.stringContaining(
                    "no index entry for codelist orphan-list",
                ),
            );
            expect(
                hasVirtual(
                    join(assetsDir, sdkTag, "codelists", "orphan-list.json"),
                ),
            ).toBe(false);
        });

        it("writes the labels from the SDK translations and falls back where one is missing", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            const labels = readVirtualJson<
                Record<string, { en: string; bg: string }>
            >(join(assetsDir, sdkTag, "labels.json"));
            expect(labels["BT-24-Procedure"]).toEqual({
                en: "Procedure & title",
                bg: "Заглавие",
            });
            expect(labels["BT-03-notice"]).toEqual({
                en: "Legal basis",
                bg: "Legal basis",
            });
            expect(labels["BT-13-Lot"]).toEqual({
                en: "Hidden without preset",
                bg: "Hidden without preset",
            });
            expect(labels["BT-15-unit"]).toEqual({
                en: "BT-15-unit",
                bg: "BT-15-unit",
            });
        });

        it("writes the serialization model with the nodes and fields the notice can carry", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            const model = readVirtualJson<{
                nodes: Record<string, Record<string, unknown>>;
                fields: Record<string, Record<string, unknown>>;
            }>(join(assetsDir, sdkTag, "serialization-model.json"));
            expect(Object.keys(model.nodes).sort()).toEqual([
                "N-lot",
                "N-notice",
                "N-procedure",
            ]);
            expect(model.nodes["N-procedure"]).toEqual({
                parentId: "N-notice",
                xpathRelative: "cac:ProcurementProject",
                xsdSequenceOrder: [{ "cac:ProcurementProject": 1 }],
                repeatable: true,
                identifierFieldId: "BT-ID-Procedure",
            });
            expect(model.fields["BT-ID-Procedure"]).toMatchObject({
                parentNodeId: "N-procedure",
                idScheme: "notice-id",
            });
            expect(model.fields["BT-30-Lot"]).toMatchObject({
                presetValue: "preset-30",
            });
            expect(model.fields["BT-15-unit"]).toMatchObject({
                attributeOf: "BT-15-Lot",
            });
            expect(model.fields["BT-15-Lot"]).toMatchObject({
                attributes: ["BT-15-unit"],
            });
            expect(model.fields["BT-NOXPATH"]).toBeUndefined();
            expect(model.fields["BT-NOPARENT"]).toBeUndefined();
            expect(model.fields["BT-99-missing"]).toBeUndefined();
        });

        it("assigns a unit selector the measure's mandatory and conditional rules", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            const metadata = readVirtualJson<
                Record<string, Record<string, unknown>>
            >(join(assetsDir, sdkTag, "field-metadata", "19.json"));
            expect(metadata["BT-15-unit"]).toEqual({
                type: "string",
                unitOf: "BT-15-Lot",
                required: true,
            });
            expect(metadata["BT-16-unit"]).toEqual({
                type: "string",
                unitOf: "BT-16-Lot",
                requiredWhen: {
                    op: "present",
                    field: { id: "BT-24-Procedure", absolute: false },
                },
            });
            expect(metadata["BT-15-Lot"]).toMatchObject({
                unitFieldId: "BT-15-unit",
                required: true,
            });
        });

        it("gives a unit selector its measure's visibility condition", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            const metadata = readVirtualJson<
                Record<string, Record<string, unknown>>
            >(join(assetsDir, sdkTag, "field-metadata", "19.json"));
            expect(metadata["BT-19-unit"]).toEqual({
                type: "string",
                unitOf: "BT-19-Lot",
                visibleWhen: {
                    op: "not",
                    operand: {
                        op: "eq",
                        field: { id: "BT-24-Procedure", absolute: false },
                        value: "open",
                    },
                },
            });
        });

        it("does not give a unit selector to a measure whose unit the layout already carries", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            const metadata = readVirtualJson<
                Record<string, Record<string, unknown>>
            >(join(assetsDir, sdkTag, "field-metadata", "19.json"));
            expect(metadata["BT-18-Lot"]).toEqual({ type: "amount" });
            expect(metadata["BT-18-unit"]).toEqual({
                type: "string",
                unitOf: "BT-18-Lot",
            });
            expect(metadata["BT-17-Lot"]).toEqual({
                type: "amount",
                unitFieldId: "BT-17-unit",
            });
        });

        it("distills an unlinked unit selector without a measure to pair it with", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            const metadata = readVirtualJson<
                Record<string, Record<string, unknown>>
            >(join(assetsDir, sdkTag, "field-metadata", "19.json"));
            expect(metadata["BT-17-unit"]).toEqual({
                type: "string",
                unitOf: "BT-17-missing",
            });
        });

        it("re-distills every notice type already vendored under the tag, not only the fetched one", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            expect(
                readVirtualJson(
                    join(assetsDir, sdkTag, "field-metadata", "32.json"),
                ),
            ).toEqual({
                "BT-24-Procedure": {
                    type: "string",
                    maxLength: 100,
                    required: true,
                    pattern: "^.+$",
                },
                "BT-514-Lot": { type: "code", codeListId: "other" },
            });
            expect(
                readVirtualJson(
                    join(assetsDir, sdkTag, "field-metadata", "33.json"),
                ),
            ).toEqual({});
            expect(warnMock).toHaveBeenCalledWith(
                expect.stringContaining("no index entry for codelist other"),
            );
        });

        it("writes loader maps for every vendored version that has the asset, and the tag just fetched", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            const noticeTypes = readVirtual(
                join(generatedDir, "notice-types.generated.ts"),
            );
            expect(noticeTypes).toContain(
                'import noticeType_1_15_0_19 from "../../assets/1.15.0/notice-types/19.json";',
            );
            expect(noticeTypes).toContain('"1.14.0": {');
            expect(noticeTypes).not.toContain('"1.13.0"');
            const serializationModels = readVirtual(
                join(generatedDir, "serialization-model.generated.ts"),
            );
            expect(serializationModels).toContain(
                '"1.14.0": serializationModel_1_14_0,',
            );
            expect(serializationModels).toContain(
                '"1.15.0": serializationModel_1_15_0,',
            );
            expect(serializationModels).not.toContain('"1.13.0"');
        });

        it("writes the publication form keyword registry with every vendored label", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            const registry = readVirtual(
                join(localizationDir, "publication-form-keywords.generated.ts"),
            );
            expect(registry).toContain(
                `    "${publicationFormLabelKeyword("BT-24-Procedure")}",`,
            );
            expect(registry).toContain(
                `    "${publicationFormLabelKeyword("BT-ONLY-114")}",`,
            );
        });

        it("merges the generated keywords into the catalogues without overwriting an existing translation", async () => {
            // Arrange
            seedVendoredAssets();
            const bgKeyword = publicationFormLabelKeyword("BT-24-Procedure");
            writeVirtual(
                join(languagesDir, "bg.json"),
                JSON.stringify({
                    common_save: "Запази",
                    [bgKeyword]: "Собствено заглавие",
                    [publicationFormLabelKeyword("RETIRED-LABEL")]: "Стара",
                }),
            );
            serveRoutes(fetchRoutes());

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            const bg = readVirtualJson<Record<string, string>>(
                join(languagesDir, "bg.json"),
            );
            expect(bg).toMatchObject({
                common_save: "Запази",
                [bgKeyword]: "Собствено заглавие",
                [publicationFormLabelKeyword("BT-03-notice")]: "Legal basis",
                [publicationFormLabelKeyword("BT-ONLY-114")]: "Only in 1.14",
                [publicationFormLabelKeyword("GR-Procedure")]: "Процедура",
            });
            expect(bg).not.toHaveProperty(
                publicationFormLabelKeyword("RETIRED-LABEL"),
            );
        });

        it("warns about and leaves untouched a language catalogue it has no locale for", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes(fetchRoutes());
            const frenchCatalogue = JSON.stringify({
                common_save: "Enregistrer",
            });
            writeVirtual(join(languagesDir, "fr.json"), frenchCatalogue);

            // Act
            await runVendorScript([sdkTag]);

            // Assert
            expect(readVirtual(join(languagesDir, "fr.json"))).toBe(
                frenchCatalogue,
            );
            expect(warnMock).toHaveBeenCalledWith(
                expect.stringContaining(
                    "fr.json: skipped — not a supported locale catalogue",
                ),
            );
        });

        it("derives labels from notice-type descriptions for a version vendored before labels existed", async () => {
            // Arrange
            seedVendoredAssets();

            // Act
            await runVendorScript();

            // Assert
            expect(warnMock).toHaveBeenCalledWith(
                expect.stringContaining("no labels.json for 1.14.0"),
            );
            const keywords = readVirtual(
                join(localizationDir, "publication-form-keywords.generated.ts"),
            );
            expect(keywords).toContain(
                `    "${publicationFormLabelKeyword("BT-ONLY-114")}",`,
            );
        });

        it("regenerates the loader maps from vendored assets without fetching when no tag is given", async () => {
            // Arrange
            seedVendoredAssets();

            // Act
            await runVendorScript();

            // Assert
            expect(fetchMock).not.toHaveBeenCalled();
            expect(
                readVirtual(join(generatedDir, "codelists.generated.ts")),
            ).toContain(
                'import codelist_1_14_0_legal_basis_19 from "../../assets/1.14.0/codelists/legal-basis-19.json";',
            );
            expect(
                readVirtual(join(generatedDir, "field-metadata.generated.ts")),
            ).toContain('"1.14.0": {\n        "19": fieldMetadata_1_14_0_19,');
            expect(logMock).toHaveBeenCalledWith(
                "Regenerated loader maps for versions: 1.13.0, 1.14.0, 1.15.0",
            );
        });
    });

    describe("failure", () => {
        it("throws when no SDK version has been vendored", async () => {
            // Act
            const running = runVendorScript();

            // Assert
            await expect(running).rejects.toThrow(
                "No vendored SDK versions found under",
            );
        });

        it("rejects when an SDK asset responds with an error status", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes({
                ...fetchRoutes(),
                [rawUrl("fields/fields.json")]: { status: 500 },
            });

            // Act
            const running = runVendorScript([sdkTag]);

            // Assert
            await expect(running).rejects.toThrow(
                `Failed to fetch ${rawUrl("fields/fields.json")}: 500`,
            );
        });

        it("throws when a field's parent node has no XPath in the SDK structure", async () => {
            // Arrange
            seedVendoredAssets();
            serveRoutes({
                ...fetchRoutes(),
                [rawUrl("fields/fields.json")]: sdkFieldsDocument([
                    { id: "N-notice", xpathRelative: "/" },
                    { id: "N-procedure", parentId: "N-notice" },
                    {
                        id: "N-lot",
                        parentId: "N-procedure",
                        xpathRelative: "cac:ProcurementProjectLot",
                    },
                ]),
            });

            // Act
            const running = runVendorScript([sdkTag]);

            // Assert
            await expect(running).rejects.toThrow(
                "Node N-procedure has no xpathRelative in fields.json",
            );
        });
    });
});
