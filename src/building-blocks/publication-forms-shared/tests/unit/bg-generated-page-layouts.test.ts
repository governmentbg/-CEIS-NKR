import { describe, expect, it } from "vitest";

import { bgProvider } from "../../application/providers/bg/bg-provider";
import { bgp001V1PageLayout } from "../../application/providers/bg/layouts/generated/bgp001.v1.generated";
import { concessionAmendmentNoticeV1PageLayout } from "../../application/providers/bg/layouts/generated/concession-amendment-notice.v1.generated";
import { concessionExecutionInfoV1PageLayout } from "../../application/providers/bg/layouts/generated/concession-execution-info.v1.generated";
import { zkAnnex4OpenConcessionLotV1PageLayout } from "../../application/providers/bg/layouts/generated/zk-annex4-open-concession-lot.v1.generated";
import { zkAwardNoticeV1PageLayout } from "../../application/providers/bg/layouts/generated/zk-award-notice.v1.generated";
import { zpbOpenConcessionLotV1PageLayout } from "../../application/providers/bg/layouts/generated/zpb-open-concession-lot.v1.generated";
import { zuchkAwardNoticeV1PageLayout } from "../../application/providers/bg/layouts/generated/zuchk-award-notice.v1.generated";
import { zvOpenConcessionLotV1PageLayout } from "../../application/providers/bg/layouts/generated/zv-open-concession-lot.v1.generated";

const generatedPageLayouts = [
    bgp001V1PageLayout,
    concessionAmendmentNoticeV1PageLayout,
    concessionExecutionInfoV1PageLayout,
    zkAnnex4OpenConcessionLotV1PageLayout,
    zkAwardNoticeV1PageLayout,
    zpbOpenConcessionLotV1PageLayout,
    zuchkAwardNoticeV1PageLayout,
    zvOpenConcessionLotV1PageLayout,
];

describe("generated BG page layouts", () => {
    describe("success", () => {
        it.each(generatedPageLayouts)(
            "matches the v1 page layout the provider serves for $formKey",
            (layout) => {
                // Act
                const providerLayout = bgProvider.getPageLayout?.(
                    layout.formKey,
                    "v1",
                );

                // Assert
                expect(layout).toEqual(providerLayout);
            },
        );
    });
});
