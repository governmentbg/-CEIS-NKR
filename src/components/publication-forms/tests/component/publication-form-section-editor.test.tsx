import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import * as forms from "@/building-blocks/application/forms";
import { str } from "@/building-blocks/application/localization-client";
import { success } from "@/building-blocks/domain/result";
import {
    type PublicationFormAnswers,
    PublicationFormStatus,
    type PublicationFormVisualModel,
} from "@/building-blocks/publication-forms-shared/domain";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";
import { PublicationFormSectionEditor } from "../../publication-form-section-editor";

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
    usePathname: () => "/section",
    useSearchParams: () => new URLSearchParams(),
}));

let useRefreshOnHistoryTraversalSpy: MockInstance<
    typeof forms.useRefreshOnHistoryTraversal
>;

const sectionId = "root";
const nodeId = "field";
const nodeKey = `${nodeId}#0`;
const formKey = "test:section-editor";
const statusLabel = "Статус";
const exportSlotLabel = "Export slot";
const headerNoteText = "Header note";

const answers: PublicationFormAnswers = {
    formKey,
    providerVersion: "1",
    values: { [nodeKey]: "EUR" },
    repeatableInstances: {},
};

const model: PublicationFormVisualModel = {
    schema: {
        formKey,
        providerVersion: "1",
        sections: [
            {
                id: sectionId,
                label: str.publicationForms.statusLabel,
                repeatable: false,
                children: [{ kind: "node", nodeId }],
            },
        ],
        nodes: {
            [nodeId]: {
                id: nodeId,
                fieldType: "text",
                label: str.publicationForms.field.currency,
                repeatable: false,
                readOnly: false,
            },
        },
    },
    pageLayout: {
        formKey,
        pages: [{ id: "page-1", sectionId, tabSectionIds: [] }],
    },
    answers,
    readOnlyNodeKeys: [],
    boundFieldSources: {},
};

function renderEditor(status: PublicationFormStatus) {
    const saveDraft = vi.fn(async () => success());

    return {
        saveDraft,
        ...renderWithLocalization(
            <PublicationFormSectionEditor
                exportButton={() => (
                    <button type="button">{exportSlotLabel}</button>
                )}
                headerNote={<span>{headerNoteText}</span>}
                model={model}
                saveDraft={saveDraft}
                sectionBasePath="/forms/1"
                sectionId={sectionId}
                status={status}
                statusKeyword={str.publicationForms.statuses.draft}
            />,
        ),
    };
}

beforeEach(() => {
    useRefreshOnHistoryTraversalSpy = vi
        .spyOn(forms, "useRefreshOnHistoryTraversal")
        .mockReturnValue(false);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("PublicationFormSectionEditor", () => {
    describe("success", () => {
        it("renders the status, the caller's header note and export slot, and the editable section", async () => {
            // Arrange / Act
            const { container, getByText, getByRole, getByLabelText } =
                renderEditor(PublicationFormStatus.Draft);

            // Assert
            expect(getByText(statusLabel)).toBeVisible();
            expect(getByText("Чернова")).toBeVisible();
            expect(getByText(headerNoteText)).toBeVisible();
            expect(
                getByRole("button", { name: exportSlotLabel }),
            ).toBeVisible();
            expect(getByLabelText(/Валута/)).toBeEnabled();
            await expectNoAccessibilityViolations(container);
        });

        it("locks the section once the form is no longer editable", () => {
            // Arrange / Act
            const { getByLabelText } = renderEditor(
                PublicationFormStatus.Published,
            );

            // Assert
            expect(getByLabelText(/Валута/)).toBeDisabled();
        });

        it("locks the section while a form shown by Back or Forward re-reads its stored answers", () => {
            // Arrange
            useRefreshOnHistoryTraversalSpy.mockReturnValue(true);

            // Act
            const { getByLabelText } = renderEditor(
                PublicationFormStatus.Draft,
            );

            // Assert
            expect(getByLabelText(/Валута/)).toBeDisabled();
        });
    });
});
