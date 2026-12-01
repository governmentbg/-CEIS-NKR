import "server-only";

import { XMLBuilder } from "fast-xml-parser";

import type { PublicationFormAnswers } from "../../../../domain/publication-form-answers";
import type { VisibilityPredicate } from "../../../../domain/publication-form-visibility";
import type { EformsSerializationModel } from "../sdk/load-serialization-model";
import { findEformsSubtype } from "../subtypes/registry";
import {
    buildConceptualModel,
    type EformsPresetField,
} from "./build-conceptual-model";
import type { UblElement } from "./xpath-tree";

const attributePrefix = "@_";

// The fixed eForms UBL namespace prefixes, in the order TED writes them on the
// document root. `cac`/`cbc`/`efac`/`efbc`/`ext` are literal prefixed tag names
// throughout the serialized model, so these bindings are constant. The default
// namespace is not: it names the document type, which follows the subtype.
const eformsNamespaces = (rootElement: string): Record<string, string> => ({
    xmlns: `urn:oasis:names:specification:ubl:schema:xsd:${rootElement}-2`,
    "xmlns:ext":
        "urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2",
    "xmlns:cbc":
        "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2",
    "xmlns:efext": "http://data.europa.eu/p27/eforms-ubl-extensions/1",
    "xmlns:efbc":
        "http://data.europa.eu/p27/eforms-ubl-extension-basic-components/1",
    "xmlns:efac":
        "http://data.europa.eu/p27/eforms-ubl-extension-aggregate-components/1",
    "xmlns:cac":
        "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2",
    "xmlns:xsi": "http://www.w3.org/2001/XMLSchema-instance",
});

const xmlDeclaration = '<?xml version="1.0" encoding="UTF-8"?>';

type PreservedNode = Record<string, unknown>;

function toAttributeBag(
    attributes: Record<string, string>,
): PreservedNode | undefined {
    const entries = Object.entries(attributes);

    if (entries.length === 0) {
        return undefined;
    }

    const bag: PreservedNode = {};
    for (const [name, value] of entries) {
        bag[`${attributePrefix}${name}`] = value;
    }

    return bag;
}

// Converts one UBL element into fast-xml-parser's preserveOrder node shape: a
// single-key object whose value is the ordered child array, plus an optional
// `:@` attribute bag. Leaves carry a `#text` child.
function toPreservedNode(element: UblElement): PreservedNode {
    const node: PreservedNode = {};

    if (element.children.length === 0) {
        node[element.tag] = [{ "#text": element.text ?? "" }];
    } else {
        node[element.tag] = element.children.map(toPreservedNode);
    }

    const attributes = toAttributeBag(element.attributes);
    if (attributes) {
        node[":@"] = attributes;
    }

    return node;
}

// Serializes neutral answers into an eForms UBL notice for the given form.
// Sibling order follows the SDK's xsdSequenceOrder (via `preserveOrder`) and
// typed values are written as element attributes (e.g. currencyID, listName).
export function serializeAnswersToUbl(
    answers: PublicationFormAnswers,
    model: EformsSerializationModel,
    visibility?: Readonly<Record<string, VisibilityPredicate>>,
    presets: readonly EformsPresetField[] = [],
    hiddenNodeIds: ReadonlySet<string> = new Set(),
): string {
    const rootElement = findEformsSubtype(answers.formKey)?.ublRootElement;

    if (!rootElement) {
        throw new Error(
            `No UBL root element mapped for form key "${answers.formKey}".`,
        );
    }

    const root = buildConceptualModel(
        answers,
        model,
        visibility,
        presets,
        hiddenNodeIds,
    );

    const documentNode: PreservedNode = {
        [rootElement]: root.children.map(toPreservedNode),
        ":@": Object.fromEntries(
            Object.entries(eformsNamespaces(rootElement)).map(
                ([name, value]) => [`${attributePrefix}${name}`, value],
            ),
        ),
    };

    const builder = new XMLBuilder({
        preserveOrder: true,
        ignoreAttributes: false,
        attributeNamePrefix: attributePrefix,
        format: true,
        indentBy: "  ",
        suppressEmptyNode: true,
    });

    const body = builder.build([documentNode]).trim();

    return `${xmlDeclaration}\n${body}\n`;
}
