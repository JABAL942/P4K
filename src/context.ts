import type { Entitlement } from "./billing";
import type { Config } from "./config";
import { validOwner } from "./health";
import type { Provider } from "./provider";
import type { Person, StatKey, Store } from "./storage";
import type { Telegram } from "./telegram";
import type { Env, UiLang } from "./types";

/** A day number far in the future: such counters are never purged. */
export const FOREVER = 9_999_999;

/** Everything one request needs to run a service. */
export interface Ctx {
  userId: number; uid: string; ui: UiLang; owner: boolean; now: number;
  env: Env; cfg: Config; store: Store; tg: Telegram; provider: Provider;
  person: Person | null; ent: Entitlement; support: string;
  stats: StatKey[];
  /** Set when the person cancelled a renewal in this request. */
  cancelled?: boolean;
}

export const supportName = (env: Env) => env.SUPPORT_USERNAME?.trim().match(/^@?([A-Za-z0-9_]{5,32})$/)?.[1] ?? "";

/** Nothing is sold until somebody can be contacted, can refund, and data is available. */
export const sellable = (env: Env): boolean => !!supportName(env) && validOwner(env.OWNER_ID) && !!env.SCRAPECREATORS_KEY?.trim();
