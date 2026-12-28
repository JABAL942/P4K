import { PLAN_IDS, PRODUCTS, type PlanId, type Product } from "./config";
import { randomId } from "./crypto";
import type { Input } from "./flow";
import { parseHandle, parsePost, postUrl } from "./provider";
import type { Service, Session, UiLang } from "./types";
import { LIMITS, cleanText } from "./validate";

export type View = "home" | "welcome" | "help" | "terms" | "privacy" | "settings" | "support" | "plans" | "account" | "watch" | "invite" | "identity" | "history" | "analysis";

/** What to do next. Decided here without any I/O, carried out by perform(). */
export type Action =
  | { do: "view"; view: View; edit?: boolean }
  | { do: "ask"; svc: Service; first?: string; problem?: "invalid" | "same"; edit?: boolean }
  | { do: "run"; svc: Service; handles: string[] }
  | { do: "buy"; product: Product; handles: string[] }
  | { do: "plan"; plan: PlanId }
  | { do: "renewal"; on: boolean }
  | { do: "retry" }
  | { do: "watch"; action: "del" | "hour" | "freq"; handle: string };

export interface Routed { session: Session | null; action: Action; setLang?: UiLang; ref?: string }

const SERVICES: Service[] = ["scan", "region", "advanced", "engagement", "score", "compare", "value", "bundle", "growth", "watch", "download", "search", "followers", "following"];
/** Menu buttons that lead to a page. All others first ask for a username. */
const VIEWS: View[] = ["home", "help", "terms", "privacy", "settings", "support", "plans", "account", "watch", "invite", "identity", "history", "analysis"];
const COMMAND_VIEW: Record<string, View> = {
  help: "help", terms: "terms", privacy: "privacy", settings: "settings", language: "settings", support: "support", paysupport: "support",
  plans: "plans", subscribe: "plans", subscription: "plans", premium: "plans", account: "account", watch: "watch", watchlist: "watch", invite: "invite", history: "history",
};
const COMMAND_SERVICE: Record<string, Service> = {
  scan: "scan", info: "scan", region: "region", analyze: "advanced", engagement: "engagement", compare: "compare", score: "score", value: "value", growth: "growth", bundle: "bundle", download: "download", search: "search",
};

const isReport = (s: Session | null) => !!(s?.type || s?.sub);

/** Null hands the update to the report helper. */
export function routeInput(session: Session | null, input: Input): Routed | null {
  // A pending question never survives another button or command.
  const { ask, ...bare } = session ?? ({} as Session);
  const rest: Session | null = session && (isReport(session) || !ask) ? bare : null;
  const go = (action: Action, extra: Partial<Routed> = {}): Routed => ({ session: rest, action, ...extra });
  const question = (svc: Service, first?: string, problem?: "invalid" | "same", edit?: boolean): Routed => ({
    session: { ...(rest ?? { sid: randomId(), step: "type" }), ask: { svc, ...(first ? { first } : {}) } },
    action: { do: "ask", svc, ...(first ? { first } : {}), ...(problem ? { problem } : {}), ...(edit ? { edit } : {}) },
  });
  /** One username, or two for a comparison; asks for whatever is missing. */
  const service = (svc: Service, words: string[], first?: string): Routed => {
    if (!words.length) return question(svc, first);
    if (svc === "download") {
      const url = parsePost(words.join(" "));
      return url ? go({ do: "run", svc, handles: [url] }) : question(svc, undefined, "invalid");
    }
    if (svc === "search") return go({ do: "run", svc, handles: [[...words.join(" ")].slice(0, 50).join("")] });
    const found = words.map(parseHandle);
    if (found.some((h) => !h) || found.length > (svc === "compare" && !first ? 2 : 1)) return question(svc, first, "invalid");
    const handles = [...(first ? [first] : []), ...(found as string[])];
    if (svc !== "compare") return go({ do: "run", svc, handles });
    if (handles.length === 1) return question(svc, handles[0]);
    return handles[0] === handles[1] ? question(svc, handles[0], "same") : go({ do: "run", svc, handles });
  };

  if (input.kind === "media") return null;
  if (input.kind === "text") {
    if (input.text.length > LIMITS.inputMax) return null;
    const text = cleanText(input.text);
    const cmd = text.match(/^\/([a-z]+)(?:@\w+)?(?:\s|$)/i)?.[1]?.toLowerCase();
    const words = text.split(/\s+/).filter(Boolean);
    if (cmd) {
      const args = words.slice(1);
      if (cmd === "start") return go({ do: "view", view: "welcome" }, { ref: args[0]?.match(/^r_([A-Za-z0-9_-]{24})$/)?.[1] });
      if (cmd === "watch" && args.length) return service("watch", args);
      const view = COMMAND_VIEW[cmd];
      if (view) return go({ do: "view", view });
      const svc = COMMAND_SERVICE[cmd];
      return svc ? service(svc, args) : null;
    }
    if (ask) return service(ask.svc, words, ask.first);
    // While a report is being written, a username belongs to that report.
    if (isReport(session)) return null;
    const post = parsePost(text);
    if (post) return go({ do: "run", svc: "download", handles: [post] });
    return parseHandle(text) ? go({ do: "run", svc: "scan", handles: [parseHandle(text)!] }) : null;
  }

  const [scope, a = "", b = "", c = ""] = input.data.split(":");
  const [h, h2] = [parseHandle(b), parseHandle(c)];
  switch (scope) {
    case "l": return a === "ar" || a === "en" || a === "fr" ? go({ do: "view", view: "settings", edit: true }, { setLang: a }) : null;
    case "v":
      if (VIEWS.includes(a as View)) return go({ do: "view", view: a as View, edit: true });
      return SERVICES.includes(a as Service) ? question(a as Service, undefined, undefined, true) : null;
    case "d": return a === "music" && h && /^\d{8,25}$/.test(c) ? go({ do: "run", svc: "music", handles: [postUrl(b, c)] }) : null;
    case "r": {
      if (!SERVICES.includes(a as Service) || !h) return null;
      if (a !== "compare") return go({ do: "run", svc: a as Service, handles: [h] });
      return h2 && h2 !== h ? go({ do: "run", svc: "compare", handles: [h, h2] }) : null;
    }
    // Buttons of messages sent before VITO INTEL use "x" and some of the "m" ones.
    case "x": return !h ? null : a === "an" ? go({ do: "run", svc: "advanced", handles: [h] }) : question("compare", h);
    case "b":
      if (a === "plan") return PLAN_IDS.includes(b as PlanId) && b !== "free" ? go({ do: "plan", plan: b as PlanId }) : null;
      if (!PRODUCTS.includes(a as Product) || !h) return null;
      if (a === "compare") return h2 && h2 !== h ? go({ do: "buy", product: "compare", handles: [h, h2] }) : null;
      return go({ do: "buy", product: a as Product, handles: [h] });
    case "p":
      if (a === "cancel" || a === "resume") return go({ do: "renewal", on: a === "resume" });
      return a === "retry" ? go({ do: "retry" }) : a === "history" ? go({ do: "view", view: "history", edit: true }) : null;
    case "w":
      if (a === "add") return question("watch", undefined, undefined, true);
      if (a === "del") return h ? go({ do: "watch", action: "del", handle: h }) : null;
      return a === "hour" || a === "freq" ? go({ do: "watch", action: a, handle: "" }) : null;
    case "m": {
      const view = ({ home: "home", settings: "settings", help: "help", privacy: "privacy", sub: "plans" } as Record<string, View>)[a];
      if (view) return go({ do: "view", view, edit: true });
      return a === "info" ? question("scan", undefined, undefined, true) : null;
    }
    default: return null;
  }
}
