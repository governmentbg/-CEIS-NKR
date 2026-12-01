import { describe, expect, it } from "vitest";

import {
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import {
    BgPublicationFormKey,
    type PublicationFormSection,
    type PublicationFormVisualModel,
} from "@/building-blocks/publication-forms-shared/domain";
import { buildConcessionExecutionInfoNavItems } from "../../application/concession-execution-info-nav-items";

const formKey = BgPublicationFormKey.ProcedureOpeningNotice;
const providerVersion = "1";
const basePath =
    "/concedent/org-1/concessions/concession-1/execution-info/report-1";
const pageTitleKey = "page_execution_a";

const titledSection: PublicationFormSection = {
    id: "execution-a",
    label: "section_execution_a",
    repeatable: false,
    children: [],
};
const hiddenSection: PublicationFormSection = {
    id: "mining",
    label: "section_mining",
    repeatable: false,
    children: [],
    hidden: true,
};
const untitledSection: PublicationFormSection = {
    id: "4",
    label: "section_4",
    pointNumber: "IV.",
    repeatable: false,
    children: [],
};

const model: PublicationFormVisualModel = {
    schema: {
        formKey,
        providerVersion,
        sections: [titledSection, hiddenSection, untitledSection],
        nodes: {},
    },
    pageLayout: {
        formKey,
        pages: [
            {
                id: "execution-a",
                sectionId: titledSection.id,
                titleKey: pageTitleKey,
            },
        ],
    },
    answers: { formKey, providerVersion, repeatableInstances: {}, values: {} },
    readOnlyNodeKeys: [],
    boundFieldSources: {},
};

const translate: Translator = (key) => key;

describe("buildConcessionExecutionInfoNavItems", () => {
    describe("success", () => {
        it("lists the visible pages in form order and the publishing step last", () => {
            // Arrange / Act
            const items = buildConcessionExecutionInfoNavItems(
                model,
                basePath,
                translate,
            );

            // Assert
            expect(items).toEqual([
                {
                    href: `${basePath}/${titledSection.id}`,
                    label: pageTitleKey,
                },
                {
                    href: `${basePath}/${untitledSection.id}`,
                    label: `${untitledSection.pointNumber} ${untitledSection.label}`,
                },
                {
                    href: `${basePath}/publication`,
                    label: str.concessions.executionInfo.publication.title,
                },
            ]);
        });

        it("leaves out a section the form hides", () => {
            // Arrange / Act
            const items = buildConcessionExecutionInfoNavItems(
                model,
                basePath,
                translate,
            );

            // Assert
            expect(
                items.some((item) =>
                    item.href.endsWith(`/${hiddenSection.id}`),
                ),
            ).toBe(false);
        });
    });
});
