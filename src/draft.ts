import { CATEGORIES, TYPES } from "./catalog";
import type { Lang, Session } from "./types";

export type Complete = Session & Required<Pick<Session, "type" | "cat" | "target" | "desc">>;

export const isComplete = (s: Session): s is Complete => !!(s.type && s.cat && s.target && s.desc);

const ROLE = {
  ar: { affected: "الشخص المتضرر", witness: "شاهد على المحتوى", rep: "ممثل للمتضرر بإذنه" },
  en: { affected: "the affected person", witness: "a viewer of the content", rep: "a representative of the affected person, with their permission" },
};
const ROLE_IP = {
  ar: { affected: "صاحب الحق", witness: "لست صاحب الحق", rep: "ممثل مفوض عن صاحب الحق" },
  en: { affected: "the rights holder", witness: "not the rights holder", rep: "an authorised representative of the rights holder" },
};

/**
 * Builds the report from the user's own answers. Wording is deliberately
 * conditional ("may violate"): it adds no fact, severity or demand of its own.
 */
export function buildDraft(s: Complete, lang: Lang): string {
  const type = TYPES[s.type];
  const cat = CATEGORIES[s.cat];
  const role = s.role ? (s.cat === "ip" ? ROLE_IP : ROLE)[lang][s.role] : null;
  const lines =
    lang === "ar"
      ? [
          `الموضوع: بلاغ عن ${type.noun.ar}`,
          "",
          "إلى فريق السلامة في تيك توك،",
          `أود الإبلاغ عن ${type.noun.ar} أعتقد أنه قد يخالف سياساتكم فيما يخص: ${cat.draft.ar}.`,
          "",
          `المحتوى المُبلَّغ عنه: ${s.target}`,
          `وقت المشاهدة: ${s.when ?? "غير محدد"}`,
          ...(role ? [`صفة مقدّم البلاغ: ${role}`] : []),
          "",
          "وصف ما شاهدته:",
          s.desc,
          "",
          "أرجو مراجعة المحتوى وفق سياساتكم واتخاذ ما ترونه مناسباً. ما ورد أعلاه هو وصفي لما شاهدته حسب علمي.",
          "شكراً لكم.",
        ]
      : [
          `Subject: Report about ${type.noun.en}`,
          "",
          "To the TikTok Safety team,",
          `I would like to report ${type.noun.en} that I believe may violate your policies regarding: ${cat.draft.en}.`,
          "",
          `Reported content: ${s.target}`,
          `When I saw it: ${s.when ?? "not specified"}`,
          ...(role ? [`I am reporting as: ${role}`] : []),
          "",
          /[\u0600-\u06FF]/.test(s.desc) ? "What I saw (in my original wording):" : "What I saw:",
          s.desc,
          "",
          "Please review this content under your policies and take any action you find appropriate. The above is my account of what I saw, to the best of my knowledge.",
          "Thank you.",
        ];
  return lines.join("\n");
}

/** For small text fields and Telegram's copy button, which allows 256 characters. */
export function buildSummary(s: Complete, lang: Lang): string {
  const c = CATEGORIES[s.cat].draft[lang];
  const n = TYPES[s.type].noun[lang];
  const text = lang === "ar" ? `بلاغ عن ${n} قد يخالف سياساتكم فيما يخص: ${c}. ${s.target}` : `Report about ${n} that may violate your policies regarding: ${c}. ${s.target}`;
  return text.length <= 256 ? text : s.target.slice(0, 256);
}
