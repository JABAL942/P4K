import type { BillingAction } from "./billing";
import { CATEGORIES, CATEGORY_KEYS, LINKS, LINK_LABELS, SECTION_LABEL, TYPES, TYPE_KEYS, sectionUrl, type LinkKey } from "./catalog";
import { randomId } from "./crypto";
import { buildDraft, buildSummary, isComplete, type Complete } from "./draft";
import { T } from "./i18n";
import { askPair, parsePair, type Insight } from "./insight";
import { parseHandle } from "./lookup";
import type { StatKey } from "./storage";
import type { Button, Category, ContentType, Keyboard, Lang, OutMessage, Role, Session, Step } from "./types";
import { LIMITS, cleanText, escapeHtml, hasPersonal, len, parseTarget, redactPersonal } from "./validate";

export type Input =
  | { kind: "text"; text: string }
  | { kind: "callback"; data: string }
  | { kind: "media" };

export interface Context { session: Session | null; lang: Lang; firstName: string; userId: number; now: number }

export interface Outcome {
  session: Session | null;
  out: OutMessage[];
  stats: StatKey[];
  setLang?: Lang;
  /** Also delete the stored language preference. */
  forget?: boolean;
  /** Account to look up; done by the caller because it needs I/O. */
  lookup?: string;
  billing?: BillingAction;
  insight?: Insight;
}

const chunk = <X>(items: X[], n: number): X[][] =>
  Array.from({ length: Math.ceil(items.length / n) }, (_, i) => items.slice(i * n, i * n + n));

// ---------------------------------------------------------------- static views

export function menuKeyboard(lang: Lang, session: Session | null): Keyboard {
  const t = T[lang];
  const b = (text: string, data: string): Button[] => [{ text, callback_data: `m:${data}` }];
  return [
    ...(session?.type || session?.sub ? [[{ text: t.mResume, callback_data: `s:${session.sid}:resume`, style: "success" } as Button]] : []),
    [{ text: t.mInfo, callback_data: "m:info", style: "primary" }],
    b(t.mSub, "sub"), b(t.mNew, "reports"), b(t.mSettings, "settings"),
  ];
}

const homeRow = (lang: Lang): Button[] => [{ text: T[lang].home, callback_data: "m:home" }];
const linkRows = (keys: LinkKey[], lang: Lang): Keyboard => keys.map((k) => [{ text: LINK_LABELS[k][lang], url: LINKS[k] }]);
const ruleRow = (cat: Category, lang: Lang): Button[] => [{ text: SECTION_LABEL[lang], url: sectionUrl(CATEGORIES[cat].section, lang) }];

function settingsView(lang: Lang, head = ""): OutMessage {
  const t = T[lang];
  return {
    text: head + t.settings,
    keyboard: [
      [{ text: "🇸🇦 العربية", callback_data: "l:ar" }, { text: "🇬🇧 English", callback_data: "l:en" }],
      [{ text: t.mHelp, callback_data: "m:help" }],
      [{ text: t.privacyBtn, callback_data: "m:privacy" }],
      [{ text: t.deleteBtn, callback_data: "m:delete", style: "danger" }],
      homeRow(lang),
    ],
  };
}

function guideView(lang: Lang): OutMessage {
  const buttons = CATEGORY_KEYS.map((k) => [{ text: `${CATEGORIES[k].icon} ${CATEGORIES[k].name[lang]}`, callback_data: `g:${k}` }]);
  return { text: T[lang].guide, keyboard: [...buttons, homeRow(lang)] };
}

function guideDetail(lang: Lang, cat: Category): OutMessage {
  const t = T[lang];
  const c = CATEGORIES[cat];
  const safety = c.safety ? `\n\n${t[c.safety]}` : "";
  return {
    text: `${c.icon} <b>${c.name[lang]}</b>\n\n${c.tip[lang]}${safety}\n\n${t.disclaimer}`,
    keyboard: [...linkRows(c.links, lang), ruleRow(cat, lang), [{ text: t.back, callback_data: "m:guide" }, ...homeRow(lang)]],
  };
}

// ---------------------------------------------------------------- report steps

/** Steps this particular report goes through, in order. */
export function route(s: Session): Step[] {
  const c = s.cat && CATEGORIES[s.cat];
  return [
    "type",
    ...(s.sub ? ["sub" as const] : []),
    "cat",
    ...(c?.safety ? ["urgent" as const] : []),
    ...(c?.askRole ? ["role" as const] : []),
    "target", "desc", "when", "review",
  ];
}

function filled(s: Session, step: Step): boolean {
  switch (step) {
    case "type": return !!s.type || !!s.sub;
    case "sub": return !!s.type;
    case "cat": return !!s.cat;
    case "urgent": return s.ack === s.cat;
    case "role": return !!s.role;
    case "target": return !!s.target;
    case "desc": return !!s.desc;
    case "when": return s.when !== undefined;
    default: return false;
  }
}

/** Moves to the first unanswered step, or to the review when all are answered. */
const advance = (s: Session): Session => ({ ...s, editing: false, step: route(s).find((x) => !filled(s, x)) ?? "review" });

function setType(s: Session, type: ContentType, sub: boolean): Session {
  const next: Session = { ...s, type, sub };
  if (next.target) {
    const again = parseTarget(next.target, type);
    if (!again.ok) delete next.target;
  }
  return next;
}

function setCategory(s: Session, cat: Category): Session {
  const next: Session = { ...s, cat };
  if ((s.cat === "ip") !== (cat === "ip") || !CATEGORIES[cat].askRole) delete next.role;
  return next;
}

export function renderStep(s: Session, lang: Lang, head = ""): OutMessage {
  const t = T[lang];
  const cb = (text: string, action: string, style?: Button["style"]): Button => ({
    text, callback_data: `s:${s.sid}:${action}`, ...(style ? { style } : {}),
  });
  const nav: Keyboard = [
    ...(filled(s, s.step) && !s.editing ? [[cb(lang === "ar" ? "▶️ التالي" : "▶️ Next", "next")]] : []),
    [cb(t.back, "back"), cb(t.cancel, "cancel")],
    [cb(t.restart, "restart")],
  ];
  const path = route(s);
  const at = path.indexOf(s.step);
  const progress = at >= 0 && !s.editing ? `${t.progress(at + 1, path.length)}\n\n` : "";
  const view = (body: string, rows: Keyboard = []): OutMessage => ({ text: head + progress + body, keyboard: [...rows, ...nav] });

  switch (s.step) {
    case "type":
      return view(t.askType, [
        ...(["live", "video", "account"] as const).map((k) => [cb(`${TYPES[k].icon} ${TYPES[k].name[lang]}`, `type.${k}`)]),
        [cb(lang === "ar" ? "💬 تعليق أو رسالة" : "💬 Comment or message", "type.cm")],
        [{ text: t.mGuide, callback_data: "m:guide" }],
      ]);
    case "sub":
      return view(t.askSub, (["comment", "livecomment", "dm"] as const).map((k) => [cb(`${TYPES[k].icon} ${TYPES[k].name[lang]}`, `sub.${k}`)]));
    case "cat":
      return view(t.askCat, CATEGORY_KEYS.map((k) => [cb(`${CATEGORIES[k].icon} ${CATEGORIES[k].name[lang]}`, `cat.${k}`)]));
    case "urgent": {
      const c = CATEGORIES[s.cat!];
      return view(t[c.safety!], [...linkRows(c.links, lang), [cb(t.understood, "ack", "primary")]]);
    }
    case "role": {
      const ip = s.cat === "ip";
      const labels = ip ? t.rolesIp : t.roles;
      return view(ip ? t.askRoleIp : t.askRole, (["affected", "rep", "witness"] as Role[]).map((r) => [cb(labels[r], `role.${r}`)]));
    }
    case "target":
      return view(`${t.target[s.type!]}\n\n${t.targetNote}`);
    case "desc":
      return view(t.askDesc + (s.cat === "child" ? t.descChild : ""));
    case "when":
      return view(t.askWhen, [[cb(t.now, "when.now"), cb(t.unknown, "when.skip")]]);
    case "edit":
      return {
        text: t.askEdit,
        keyboard: [
          ...chunk(route(s).filter((x) => t.stepName[x]).map((x) => cb(t.stepName[x]!, `edit.${x}`)), 2),
          [cb(t.back, "back"), cb(t.cancel, "cancel")],
          [cb(t.restart, "restart")],
        ],
      };
    case "review":
    case "done": {
      const personal = hasPersonal(s.desc ?? "");
      const row = (label: string, value: string) => `<b>${label}:</b> ${value}`;
      const text = [
        head + t.review,
        "",
        row(t.fType, `${TYPES[s.type!].icon} ${TYPES[s.type!].name[lang]}`),
        row(t.fCat, `${CATEGORIES[s.cat!].icon} ${CATEGORIES[s.cat!].name[lang]}`),
        ...(s.role ? [row(t.fRole, (s.cat === "ip" ? t.rolesIp : t.roles)[s.role])] : []),
        row(t.fTarget, `<code>${escapeHtml(s.target!)}</code>`),
        row(t.fWhen, escapeHtml(s.when || t.notGiven)),
        row(t.fDesc, `\n${escapeHtml(s.desc!)}`),
        "",
        ...(s.shortLink ? [t.shortNote] : []),
        ...(personal ? [t.personalNote] : []),
        t.reviewAsk,
      ].join("\n");
      return {
        text,
        keyboard: [
          [cb(t.draftAr, "draft.ar", "primary"), cb(t.draftEn, "draft.en", "primary")],
          ...(personal ? [[cb(t.redact, "redact")]] : []),
          [cb(t.edit, "edit")],
          [cb(t.back, "back"), cb(t.cancel, "cancel")],
          [cb(t.restart, "restart")],
        ],
      };
    }
  }
}

function renderDraft(s: Complete, draftLang: Lang, lang: Lang): OutMessage[] {
  const t = T[lang];
  const type = TYPES[s.type];
  const cat = CATEGORIES[s.cat];
  const cb = (text: string, action: string, style?: Button["style"]): Button => ({
    text, callback_data: `s:${s.sid}:${action}`, ...(style ? { style } : {}),
  });
  const forDraft: Complete = { ...s, ...(s.when ? {} : { when: undefined }) };
  const how =
    s.cat === "ip"
      ? t.howToIp + (s.role === "witness" ? t.howToIpWitness : "")
      : `${t.howTo}\n\n${type.steps[lang]}\n\n<i>${t.fieldNote}</i>`;
  return [
    {
      text: `${t.draftHead}\n\n<pre>${escapeHtml(buildDraft(forDraft, draftLang))}</pre>\n\n${t.draftFoot}`,
      keyboard: [
        [
          { text: t.copyShort, copy_text: { text: buildSummary(forDraft, draftLang) } },
          { text: t.copyTarget, copy_text: { text: s.target.slice(0, 256) } },
        ],
      ],
    },
    {
      text: `${how}\n\n${t.tip}: ${cat.tip[lang]}\n\n${t.disclaimer}`,
      keyboard: [
        ...(s.cat === "ip" ? [] : [[{ text: t.officialSteps, url: type.page }]]),
        ...linkRows(cat.links, lang),
        ruleRow(s.cat, lang),
        [cb(draftLang === "ar" ? "📝 English draft" : "📝 مسودة عربية", `draft.${draftLang === "ar" ? "en" : "ar"}`), cb(t.edit, "edit")],
        [cb(t.wipe, "wipe", "danger")],
        [{ text: t.another, callback_data: "m:new" }, ...homeRow(lang)],
      ],
    },
  ];
}

// -------------------------------------------------------------------- reducer

/** Pure: decides the next state and replies. It performs no I/O. */
export function reduce(ctx: Context, input: Input): Outcome {
  const { session, lang, now } = ctx;
  const t = T[lang];
  const reply = (s: Session | null, ...out: OutMessage[]): Outcome => ({ session: s, out, stats: [] });
  const menu = (head: string, s: Session | null = session): OutMessage => ({ text: head, keyboard: menuKeyboard(lang, s) });
  const show = (s: Session, edit: boolean, head = ""): Outcome => reply(s, { ...renderStep(s, lang, head), edit });
  const start = (preset: Partial<Session>, edit: boolean): Outcome => ({
    ...show(advance({ sid: randomId(), step: "type", ...preset }), edit),
    stats: ["reports_started"],
  });
  const forget = (edit: boolean): Outcome => ({
    ...reply(null, { text: t.deleted, keyboard: [homeRow(lang)], edit }),
    forget: true,
  });

  if (input.kind === "media") return reply(session, { text: t.noMedia, ...(session ? {} : { keyboard: menuKeyboard(lang, null) }) });

  // ---- text and commands
  if (input.kind === "text") {
    if (input.text.length > LIMITS.inputMax) return reply(session, { text: t.tooLong });
    const text = cleanText(input.text);
    const cmd = text.match(/^\/([a-z]+)(?:@\w+)?(?:\s|$)/i)?.[1]?.toLowerCase();
    switch (cmd) {
      case undefined: break;
      case "start": {
        const name = escapeHtml([...cleanText(ctx.firstName).replace(/\n/g, " ")].slice(0, 40).join("")) || (lang === "ar" ? "بك" : "there");
        return reply(session, menu(t.welcome(name)));
      }
      case "subscribe":
      case "subscription": return { ...reply(session), billing: "view" };
      case "compare": {
        const handles = parsePair(text.replace(/^\S+\s*/, ""));
        return handles ? { ...reply(session), insight: { kind: "compare", handles } } : reply(session, askPair(lang));
      }
      case "paysupport": return { ...reply(session), billing: "support" };
      case "info": {
        const arg = text.replace(/^\S+\s*/, "");
        return arg ? { ...reply(session), lookup: arg } : reply(session, { text: session ? t.askInfoBusy : t.askInfo, keyboard: [homeRow(lang)] });
      }
      case "help": return reply(session, { text: t.help, keyboard: menuKeyboard(lang, session) });
      case "newreport": return start({}, false);
      case "cancel": return reply(null, menu(session ? t.cancelled : t.nothing, null));
      case "language":
      case "settings": return reply(session, settingsView(lang));
      case "privacy": return reply(session, { text: t.privacy, keyboard: [[{ text: t.deleteBtn, callback_data: "m:delete", style: "danger" }], homeRow(lang)] });
      case "delete": return forget(false);
      case "myid": return reply(session, { text: t.myId(ctx.userId) });
      default: return reply(session, { text: t.unknownCmd });
    }
    if (!session) return parseHandle(text) ? { ...reply(null), lookup: text } : reply(null, menu(t.noSession, null));
    // Only the reports list was opened, so a username still means a lookup.
    if (!session.type && !session.sub && parseHandle(text)) return { ...reply(null), lookup: text };
    switch (session.step) {
      case "target": {
        const r = parseTarget(text, session.type!);
        if (!r.ok) return show(session, false, `❗ ${t.targetErr[r.error]}\n\n`);
        return show(advance({ ...session, target: r.value, shortLink: r.shortLink }), false);
      }
      case "desc": {
        const n = len(text);
        if (n < LIMITS.descMin) return show(session, false, `❗ ${t.descShort}\n\n`);
        if (n > LIMITS.descMax) return show(session, false, `❗ ${t.descLong(n)}\n\n`);
        return show(advance({ ...session, desc: text }), false);
      }
      case "when": {
        const when = text.replace(/\n/g, " ");
        if (!when || len(when) > LIMITS.whenMax) return show(session, false, `❗ ${t.whenLong}\n\n`);
        return show(advance({ ...session, when }), false);
      }
      default: return show(session, false, `${t.useButtons}\n\n`);
    }
  }

  // ---- buttons
  const [scope, a = "", b = ""] = input.data.split(":");
  if (scope === "l" && (a === "ar" || a === "en")) {
    return { ...reply(session, { ...settingsView(a, `${T[a].langSet}\n\n`), edit: true }), setLang: a };
  }
  if (scope === "g" && CATEGORY_KEYS.includes(a as Category)) {
    return reply(session, { ...guideDetail(lang, a as Category), edit: true });
  }
  const handle = scope === "x" ? parseHandle(b) : null;
  if (handle) {
    return a === "an" ? { ...reply(session), insight: { kind: "analyze", handle } } : reply(session, askPair(lang, handle));
  }
  if (scope === "p" && (a === "cancel" || a === "resume")) return { ...reply(session), billing: a };
  if (scope === "m") {
    switch (a) {
      case "sub": return { ...reply(session), billing: "view" };
      case "home": return reply(session, { ...menu(t.menu), edit: true });
      case "info": return reply(session, { text: session ? t.askInfoBusy : t.askInfo, keyboard: [homeRow(lang)], edit: true });
      case "reports": return start({}, true);
      case "new": return start({}, false);
      case "live": case "video": case "account": return start({ type: a }, true);
      case "cm": return start({ sub: true }, true);
      case "guide": return reply(session, { ...guideView(lang), edit: true });
      case "settings": return reply(session, { ...settingsView(lang), edit: true });
      case "help": return reply(session, { text: t.help, keyboard: [[{ text: t.privacyBtn, callback_data: "m:privacy" }], homeRow(lang)], edit: true });
      case "privacy": return reply(session, { text: t.privacy, keyboard: [[{ text: t.deleteBtn, callback_data: "m:delete", style: "danger" }], homeRow(lang)], edit: true });
      case "delete": return forget(true);
    }
  }
  if (scope !== "s" || !session || session.sid !== a) {
    return reply(session, { ...menu(scope === "s" ? t.expired : t.menu), edit: scope !== "s" });
  }

  const [action, arg = ""] = b.split(".");
  const s = session;
  switch (action) {
    case "cancel": return reply(null, { ...menu(t.cancelled, null), edit: true });
    case "wipe": return reply(null, { ...menu(t.cancelled, null) });
    case "restart": return start({}, true);
    case "resume": return show(s, true);
    case "next": if (filled(s, s.step)) return show(advance(s), true); break;
    case "back": {
      if (s.step === "edit" || s.editing) return show({ ...s, step: "review", editing: false }, true);
      const path = route(s);
      const i = path.indexOf(s.step === "done" ? "review" : s.step);
      return i > 0 ? show({ ...s, step: path[i - 1]! }, true) : reply(s.cat ? s : null, { ...menu(t.menu, s.cat ? s : null), edit: true });
    }
    case "type":
      if (s.step !== "type") break;
      if (arg === "cm") {
        // Keep the earlier choice when it already was a comment or message.
        const { type, ...rest } = s;
        const keep = s.sub && type ? { type } : {};
        return show({ ...rest, ...keep, sub: true, step: "sub" }, true);
      }
      if (arg === "live" || arg === "video" || arg === "account") return show(advance(setType(s, arg, false)), true);
      break;
    case "sub":
      if (s.step === "sub" && TYPE_KEYS.includes(arg as ContentType)) return show(advance(setType(s, arg as ContentType, true)), true);
      break;
    case "cat":
      if (s.step === "cat" && CATEGORY_KEYS.includes(arg as Category)) return show(advance(setCategory(s, arg as Category)), true);
      break;
    case "ack":
      if (s.step === "urgent") return show(advance({ ...s, ack: s.cat }), true);
      break;
    case "role":
      if (s.step === "role" && (arg === "affected" || arg === "witness" || arg === "rep")) return show(advance({ ...s, role: arg }), true);
      break;
    case "when":
      if (s.step !== "when") break;
      return show(advance({ ...s, when: arg === "now" ? `${new Date(now).toISOString().slice(0, 16).replace("T", " ")} UTC` : "" }), true);
    case "redact":
      if (s.desc && isComplete(s)) return show({ ...s, desc: redactPersonal(s.desc, t.redacted), step: "review" }, true);
      break;
    case "edit":
      if (!isComplete(s) || s.when === undefined) break;
      if (!arg) return show({ ...s, step: "edit", editing: false }, s.step !== "done");
      if (t.stepName[arg as Step] && route(s).includes(arg as Step)) return show({ ...s, step: arg as Step, editing: true }, true);
      break;
    case "draft":
      if ((s.step === "review" || s.step === "done") && isComplete(s) && (arg === "ar" || arg === "en")) {
        return { session: { ...s, step: "done" }, out: renderDraft(s, arg, lang), stats: s.step === "review" ? ["drafts"] : [] };
      }
      break;
  }
  // A button from an earlier step: show where the report stands now.
  return show(s, false);
}
