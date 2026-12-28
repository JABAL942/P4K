import { accountView, historyView, planCheckout, plansView, setRenewal, supportView } from "./billing";
import type { Ctx } from "./context";
import { analysisPage, homeRow, menuKeyboard, plain, viewButton } from "./render";
import type { Action, View } from "./router";
import { checkout, deliverAll, runService } from "./service";
import { tr } from "./text";
import type { OutMessage, Session } from "./types";
import { cleanText, escapeHtml } from "./validate";
import { changeWatch, watchView } from "./watch";

export const FALLBACK_NAME = { ar: "بك", en: "there", fr: "à vous" } as const;

async function view(c: Ctx, v: View, session: Session | null, firstName: string): Promise<OutMessage> {
  const { ui } = c;
  const menu = menuKeyboard(ui, session?.type || session?.sub ? session.sid : undefined);
  switch (v) {
    case "home": return { text: tr(ui, "menu"), keyboard: menu };
    case "welcome": {
      const name = escapeHtml([...cleanText(firstName).replace(/\n/g, " ")].slice(0, 40).join("")) || FALLBACK_NAME[ui];
      return { text: tr(ui, "welcome", name), keyboard: menu };
    }
    case "analysis": return analysisPage(ui);
    case "help": return plain(ui, tr(ui, "help"));
    case "terms": return plain(ui, tr(ui, "terms"));
    case "privacy": return plain(ui, tr(ui, "privacy"), [[{ text: tr(ui, "deleteBtn"), callback_data: "m:delete", style: "danger" }]]);
    case "settings": return {
      text: tr(ui, "settingsText"),
      keyboard: [
        [{ text: "العربية", callback_data: "l:ar" }, { text: "English", callback_data: "l:en" }, { text: "Français", callback_data: "l:fr" }],
        [viewButton(ui, "support"), viewButton(ui, "identity")],
        [{ text: tr(ui, "helpBtn"), callback_data: "v:help" }],
        [{ text: tr(ui, "privacyBtn"), callback_data: "v:privacy" }, { text: tr(ui, "termsBtn"), callback_data: "v:terms" }],
        [{ text: tr(ui, "deleteBtn"), callback_data: "m:delete", style: "danger" }],
        homeRow(ui),
      ],
    };
    case "identity": return plain(ui, tr(ui, "identityText"), [
      [{ text: tr(ui, "scan"), callback_data: "v:scan" }, { text: tr(ui, "compare"), callback_data: "v:compare" }],
      [{ text: tr(ui, "reportBtn"), callback_data: "m:reports" }], [{ text: tr(ui, "guideBtn"), callback_data: "m:guide" }],
    ]);
    case "invite": {
      if (!c.cfg.flags.referrals) return plain(ui, tr(ui, "off"));
      const bot = (c.env.EXPECTED_BOT_USERNAME ?? "").replace(/^@/, "");
      return plain(ui, tr(ui, "inviteText", `https://t.me/${bot}?start=r_${c.uid}`, c.person?.refs ?? 0));
    }
    case "support": return supportView(c);
    case "plans": return plansView(c);
    case "account": return accountView(c);
    case "history": return historyView(c);
    case "watch": return watchView(c);
  }
}

export async function perform(c: Ctx, a: Action, session: Session | null, firstName: string): Promise<OutMessage | null> {
  const { ui } = c;
  switch (a.do) {
    case "view": return { ...(await view(c, a.view, session, firstName)), ...(a.edit ? { edit: true } : {}) };
    case "ask": {
      const title = `<b>${tr(ui, a.svc)}</b>`;
      const link = a.svc === "download";
      const text = link ? tr(ui, "askLink", title) : a.svc === "search" ? tr(ui, "askName", title) : a.first ? tr(ui, "askSecond", title, escapeHtml(a.first)) : tr(ui, "ask", title);
      return { ...plain(ui, a.problem ? `${tr(ui, link ? "invalidLink" : a.problem)}\n\n${text}` : text), ...(a.edit ? { edit: true } : {}) };
    }
    case "run": return runService(c, a.svc, a.handles);
    case "buy": return checkout(c, a.product, a.handles);
    case "plan": return planCheckout(c, a.plan);
    case "renewal": return { ...(await setRenewal(c, a.on)), edit: true };
    case "retry": return deliverAll(c);
    case "watch": return { ...(await changeWatch(c, a.action, a.handle)), edit: true };
  }
}
