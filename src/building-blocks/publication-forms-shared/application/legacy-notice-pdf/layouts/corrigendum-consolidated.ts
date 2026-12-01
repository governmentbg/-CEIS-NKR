import type { LegacyNoticeLayout } from "../legacy-notice-layout";
import { nationalNoticeLayout } from "./national-notice";

// The old portal's `/Preview/ConcessionProcedure/…` page of a corrigendum: the
// national notice's page over the corrigendum's own XML, under a title of its
// own. Its corrections are printed by the correction notice, not here.
export const corrigendumConsolidatedLayout: LegacyNoticeLayout = {
    ...nationalNoticeLayout,
    name: "corrigendum-consolidated",
    title: [
        [
            "АКТУАЛНО СЪСТОЯНИЕ КЪМ ДАТА НА ТЕКУЩИ ПОПРАВКИ НА ОБЯВЛЕНИЕ ЗА ОТКРИВАНЕ НА ПРОЦЕДУРА ЗА ВЪЗЛАГАНЕ НА КОНЦЕСИЯ И/ИЛИ НА ДОКУМЕНТАЦИЯ ЗА КОНЦЕСИЯТА",
        ],
        ["(ОБЯВЛЕНИЕ ЗА ПОПРАВКА)"],
        [
            "за концесия без трансграничен интерес по чл. 50, ал. 1, т. 2 от Закона за концесиите",
        ],
    ],
    notPrinted: [
        ...nationalNoticeLayout.notPrinted,
        "Corrections",
        "FileCorrections",
    ],
};
