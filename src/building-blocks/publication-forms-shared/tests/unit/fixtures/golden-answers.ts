import type { PublicationFormAnswers } from "../../../domain/publication-form-answers";
import { TedPublicationFormKey } from "../../../domain/ted-form-keys";

export const goldenSdkVersion = "1.14.0";

// A curated subtype-19 answer set exercising every serialization mechanic:
// notice-header fields, a code with a list attribute, a multilingual text, an
// amount with a currency, two repeatable organisations (auto-assigned ids), and
// a lot (auto-assigned id + nested project). `cn-19-reference.xml` is the
// serializer's verified output for exactly these answers; the byte-for-byte test
// guards it against regressions. If the serializer changes intentionally,
// regenerate that file by re-running `serializeAnswersToUbl` over this input.
export const goldenAnswers: PublicationFormAnswers = {
    formKey: TedPublicationFormKey.ConcessionNotice,
    providerVersion: goldenSdkVersion,
    repeatableInstances: {},
    values: {
        "OPT-001-notice#0": "2.3",
        "OPT-002-notice#0": "eforms-sdk-1.14",
        "BT-701-notice#0": "4039abd1-af19-42cf-bce0-7c55806601e8",
        "BT-04-notice#0": "fe181e9c-327f-4a7c-8669-ef0774c9a749",
        "BT-757-notice#0": "01",
        "BT-05(a)-notice#0": "2020-04-14+01:00",
        "BT-01-notice#0": "32014L0023",
        "BT-02-notice#0": "cn-standard",
        "BT-03-notice#0": "competition",
        "OPP-070-notice#0": "19",
        "BT-24-Procedure#0": "Concession de service public",
        "BT-24-Procedure-Language#0": "FRA",
        "BT-27-Procedure#0": "1000000",
        "BT-27-Procedure-Currency#0": "EUR",
        "BT-500-Organization-Company#0.0": "Communaute de communes",
        "BT-500-Organization-Company-Language#0.0": "FRA",
        "BT-500-Organization-Company#0.1": "Tribunal administratif",
        "BT-500-Organization-Company-Language#0.1": "FRA",
        "BT-21-Lot#0.0": "Lot title",
        "BT-21-Lot-Language#0.0": "FRA",
    },
};

// A curated subtype-32 answer set exercising what the award notice adds over the
// concession notice: the result tree (tendering party, settled contract, lot
// tender, lot result) with its cross-references, the concession revenue terms,
// the previous-notice reference, and a third organisation for the winner.
// `can-32-reference.xml` is the serializer's verified output for exactly these
// answers, regenerated the same way as the subtype-19 reference.
export const can32GoldenAnswers: PublicationFormAnswers = {
    formKey: TedPublicationFormKey.ConcessionAwardNotice,
    providerVersion: goldenSdkVersion,
    repeatableInstances: {},
    values: {
        "OPT-001-notice#0": "2.3",
        "OPT-002-notice#0": "eforms-sdk-1.14",
        "BT-701-notice#0": "0f1d5a2c-8f4f-4f0e-9a1b-2c3d4e5f6a7b",
        "BT-04-notice#0": "6b2c1d0e-3f4a-4b5c-8d9e-0a1b2c3d4e5f",
        "BT-757-notice#0": "01",
        "BT-05(a)-notice#0": "2026-08-11+03:00",
        "BT-01-notice#0": "32014L0023",
        "BT-02-notice#0": "can-standard",
        "BT-03-notice#0": "result",
        "OPP-070-notice#0": "32",
        "BT-24-Procedure#0": "Концесия за морски плаж",
        "OPP-090-Procedure#0.0": "123456-2026",
        "BT-500-Organization-Company#0.0": "Община Варна",
        "BT-500-Organization-Company#0.1": "Комисия за защита на конкуренцията",
        "BT-500-Organization-Company#0.2": "Морски плаж ЕООД",
        "BT-21-Lot#0.0": "Морски плаж „Офицерски“",
        "BT-36-Lot#0.0": "240",
        "BT-36-Lot-Unit#0.0": "MONTH",
        "BT-161-NoticeResult#0": "1200000",
        "BT-161-NoticeResult-Currency#0": "EUR",
        "OPT-300-Tenderer#0.0.0": "ORG-0003",
        "BT-3201-Tender#0.0": "TENDER-0001",
        "OPT-310-Tender#0.0": "TPA-0001",
        "BT-13714-Tender#0.0": "LOT-0001",
        "BT-720-Tender#0.0": "1200000",
        "BT-720-Tender-Currency#0.0": "EUR",
        "BT-160-Tender#0.0": "500000",
        "BT-160-Tender-Currency#0.0": "EUR",
        "BT-162-Tender#0.0": "700000",
        "BT-162-Tender-Currency#0.0": "EUR",
        "BT-163-Tender#0.0":
            "Годишно концесионно възнаграждение в размер на 4 на сто от приходите.",
        "BT-150-Contract#0.0": "CONTRACT-0001",
        "BT-145-Contract#0.0": "2026-07-01+03:00",
        "BT-3202-Contract#0.0.0": "TEN-0001",
        "BT-142-LotResult#0.0": "selec-w",
        "BT-13713-LotResult#0.0": "LOT-0001",
        "OPT-320-LotResult#0.0.0": "TEN-0001",
        "OPT-315-LotResult#0.0.0": "CON-0001",
    },
};

// A curated subtype-14 answer set: the concession notice's shape — the same two
// organisations, the same lot — with the light-regime notice header and the
// interest-expression deadline pair (BT-630) that replaces the tender deadline
// subtype 14 forbids. `pin-cfc-social-14-reference.xml` is the serializer's
// verified output for exactly these answers, regenerated the same way as the
// subtype-19 reference.
export const pinCfcSocial14GoldenAnswers: PublicationFormAnswers = {
    formKey: TedPublicationFormKey.PriorInformationNotice,
    providerVersion: goldenSdkVersion,
    repeatableInstances: {},
    values: {
        "OPT-001-notice#0": "2.3",
        "OPT-002-notice#0": "eforms-sdk-1.14",
        "BT-701-notice#0": "7c1e2f3a-5b6d-4c8e-9f0a-1b2c3d4e5f60",
        "BT-04-notice#0": "0a9b8c7d-6e5f-4a3b-8c2d-1e0f9a8b7c6d",
        "BT-757-notice#0": "01",
        "BT-05(a)-notice#0": "2026-10-26+02:00",
        "BT-01-notice#0": "32014L0023",
        "BT-02-notice#0": "pin-cfc-social",
        "BT-03-notice#0": "competition",
        "OPP-070-notice#0": "14",
        "BT-21-Procedure#0": "Концесия за социални услуги в общински домове",
        "BT-24-Procedure#0":
            "Предоставяне на социални услуги по Приложение № 3 към ЗК.",
        "BT-27-Procedure#0": "6000000",
        "BT-27-Procedure-Currency#0": "EUR",
        "BT-500-Organization-Company#0.0": "Община Варна",
        "BT-500-Organization-Company#0.1": "Комисия за защита на конкуренцията",
        "BT-21-Lot#0.0": "Социални услуги в общински домове",
        "BT-36-Lot#0.0": "120",
        "BT-36-Lot-Unit#0.0": "MONTH",
        "BT-630(d)-Lot#0.0": "2026-12-01+02:00",
        "BT-630(t)-Lot#0.0": "17:00:00+02:00",
    },
};

// A curated subtype-35 answer set: the award notice's shape — the result tree
// with its cross-references, the revenue terms, the previous-notice reference
// and the winner organisation — under the light-regime notice header.
// `can-social-35-reference.xml` is the serializer's verified output for exactly
// these answers, regenerated the same way as the subtype-32 reference.
export const canSocial35GoldenAnswers: PublicationFormAnswers = {
    formKey: TedPublicationFormKey.ConcessionLightRegimeAwardNotice,
    providerVersion: goldenSdkVersion,
    repeatableInstances: {},
    values: {
        "OPT-001-notice#0": "2.3",
        "OPT-002-notice#0": "eforms-sdk-1.14",
        "BT-701-notice#0": "3d4e5f60-7a8b-4c9d-8e0f-1a2b3c4d5e6f",
        "BT-04-notice#0": "9f8e7d6c-5b4a-4392-8170-6f5e4d3c2b1a",
        "BT-757-notice#0": "01",
        "BT-05(a)-notice#0": "2027-03-15+02:00",
        "BT-01-notice#0": "32014L0023",
        "BT-02-notice#0": "can-social",
        "BT-03-notice#0": "result",
        "OPP-070-notice#0": "35",
        "BT-24-Procedure#0": "Концесия за социални услуги в общински домове",
        "OPP-090-Procedure#0.0": "654321-2026",
        "BT-500-Organization-Company#0.0": "Община Варна",
        "BT-500-Organization-Company#0.1": "Комисия за защита на конкуренцията",
        "BT-500-Organization-Company#0.2": "Социални грижи ЕООД",
        "BT-21-Lot#0.0": "Социални услуги в общински домове",
        "BT-36-Lot#0.0": "120",
        "BT-36-Lot-Unit#0.0": "MONTH",
        "BT-161-NoticeResult#0": "6200000",
        "BT-161-NoticeResult-Currency#0": "EUR",
        "OPT-300-Tenderer#0.0.0": "ORG-0003",
        "BT-3201-Tender#0.0": "TENDER-0001",
        "OPT-310-Tender#0.0": "TPA-0001",
        "BT-13714-Tender#0.0": "LOT-0001",
        "BT-720-Tender#0.0": "6200000",
        "BT-720-Tender-Currency#0.0": "EUR",
        "BT-160-Tender#0.0": "900000",
        "BT-160-Tender-Currency#0.0": "EUR",
        "BT-162-Tender#0.0": "5300000",
        "BT-162-Tender-Currency#0.0": "EUR",
        "BT-163-Tender#0.0":
            "Годишно концесионно възнаграждение в размер на 3 на сто от приходите.",
        "BT-150-Contract#0.0": "CONTRACT-0001",
        "BT-145-Contract#0.0": "2027-02-01+02:00",
        "BT-3202-Contract#0.0.0": "TEN-0001",
        "BT-142-LotResult#0.0": "selec-w",
        "BT-13713-LotResult#0.0": "LOT-0001",
        "OPT-320-LotResult#0.0.0": "TEN-0001",
        "OPT-315-LotResult#0.0.0": "CON-0001",
    },
};
