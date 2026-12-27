import type { Category, ContentType, Lang } from "./types";

type L10n = Record<Lang, string>;

/**
 * Pages of the Community Guidelines released 25 August 2026, effective
 * 24 September 2026. Category names below follow that version.
 */
export type Section =
  | "overview" | "safety-civility" | "integrity-authenticity" | "privacy-security" | "regulated-commercial-activities";
export const sectionUrl = (section: Section, lang: Lang) =>
  `https://www.tiktok.com/safety/${lang}/policies-and-engagement/${section}`;
export const SECTION_LABEL: L10n = { ar: "📜 القاعدة في إرشادات المجتمع", en: "📜 The rule in the Community Guidelines" };

const HELP = (page: string) => `https://support.tiktok.com/en/safety-hc/report-a-problem/${page}`;

/** Every external link the bot can show. All are official or established charities. */
export const LINKS = {
  reportHub: "https://support.tiktok.com/en/safety-hc/report-a-problem",
  privacyForm: "https://www.tiktok.com/legal/report/privacy",
  copyrightForm: "https://www.tiktok.com/legal/report/Copyright",
  trademarkForm: "https://www.tiktok.com/legal/report/Trademark",
  cyberTip: "https://report.cybertip.org",
  inhope: "https://www.inhope.org",
  takeItDown: "https://takeitdown.ncmec.org",
  stopNcii: "https://stopncii.org",
  findAHelpline: "https://findahelpline.com",
} as const;
export type LinkKey = keyof typeof LINKS;

export const LINK_LABELS: Record<LinkKey, L10n> = {
  reportHub: { ar: "🆘 مركز المساعدة: الإبلاغ", en: "🆘 Help Center: reporting" },
  privacyForm: { ar: "🔏 نموذج الخصوصية الرسمي", en: "🔏 Official privacy form" },
  copyrightForm: { ar: "©️ نموذج حقوق النشر", en: "©️ Copyright form" },
  trademarkForm: { ar: "®️ نموذج العلامة التجارية", en: "®️ Trademark form" },
  cyberTip: { ar: "🧒 CyberTipline (NCMEC)", en: "🧒 CyberTipline (NCMEC)" },
  inhope: { ar: "🧒 خطوط الإبلاغ الدولية INHOPE", en: "🧒 INHOPE hotlines" },
  takeItDown: { ar: "🧒 Take It Down (دون 18)", en: "🧒 Take It Down (under 18)" },
  stopNcii: { ar: "🛑 StopNCII (18+)", en: "🛑 StopNCII (18+)" },
  findAHelpline: { ar: "💚 خطوط الدعم النفسي", en: "💚 Find a helpline" },
};

export interface CategoryInfo {
  icon: string;
  name: L10n;
  /** Neutral wording that completes "may violate ... regarding". */
  draft: L10n;
  /** Guidance shown in the guide and next to the finished draft. */
  tip: L10n;
  section: Section;
  links: LinkKey[];
  /** Show the safety screen before collecting details. */
  safety?: "danger" | "child";
  /** Ask how the reporter is connected to the matter. */
  askRole?: boolean;
}

export const CATEGORIES: Record<Category, CategoryInfo> = {
  harass: {
    icon: "😣",
    name: { ar: "تنمر أو مضايقة أو إساءة", en: "Bullying, harassment or abuse" },
    draft: { ar: "المضايقة والتنمر (Harassment and Bullying)", en: "Harassment and Bullying" },
    tip: {
      ar: "اختر سبب «المضايقة والتنمر». اذكر العبارات أو التصرفات التي شاهدتها كما هي، وبيّن من المستهدف بها. يمكنك أيضاً حظر الحساب وتقييد التعليقات.",
      en: "Choose the harassment and bullying reason. Quote what you saw as it was, and say who it targeted. You can also block the account and filter comments.",
    },
    section: "safety-civility",
    links: [],
  },
  threat: {
    icon: "⚠️",
    name: { ar: "تهديد أو ابتزاز", en: "Threats or blackmail" },
    draft: { ar: "السلوك العنيف والإجرامي، ومنه التهديد أو الابتزاز (Violent and Criminal Behavior)", en: "Violent and Criminal Behavior (threats or extortion)" },
    tip: {
      ar: "لا تدفع ولا ترسل صوراً إضافية، واحتفظ بالأدلة على جهازك، وأبلغ الشرطة أو جهة مكافحة الجرائم الإلكترونية في بلدك. إذا كان الابتزاز بصور خاصة فتساعد الروابط أدناه على الحد من انتشارها.",
      en: "Do not pay or send more images. Keep the evidence on your device and contact the police or your national cybercrime unit. If private images are involved, the links below help limit their spread.",
    },
    section: "safety-civility",
    links: ["stopNcii", "takeItDown"],
    safety: "danger",
  },
  imperson: {
    icon: "🎭",
    name: { ar: "انتحال شخصية أو حساب مزيف", en: "Impersonation or fake account" },
    draft: { ar: "السلوك المضلل، ومنه انتحال الشخصية (Deceptive Behavior: impersonation)", en: "Deceptive Behavior (impersonation)" },
    tip: {
      ar: "أبلغ عن الحساب نفسه من ملفه الشخصي، واذكر الحساب الأصلي إن وُجد. يوفر تيك توك أيضاً نموذجاً خاصاً بالانتحال، وقد يطلب فيه إثبات هوية. أرسل أي وثيقة إلى تيك توك فقط، وليس إلى هذا البوت.",
      en: "Report the account itself from its profile and name the genuine account if there is one. TikTok also has an impersonation form that may ask for ID. Send documents only to TikTok, never to this bot.",
    },
    section: "integrity-authenticity",
    links: ["reportHub"],
    askRole: true,
  },
  scam: {
    icon: "💸",
    name: { ar: "احتيال أو نصب", en: "Fraud or scam" },
    draft: { ar: "عمليات النصب والاحتيال (Frauds and Scams)", en: "Frauds and Scams" },
    tip: {
      ar: "اذكر ما طُلب أو وُعد به وكيف. لا تكتب أرقام بطاقاتك أو حساباتك. إذا دفعت مالاً فتواصل فوراً مع مصرفك ومع الشرطة.",
      en: "Say what was requested or promised, and how. Do not write card or account numbers. If you paid, contact your bank and the police right away.",
    },
    section: "regulated-commercial-activities",
    links: [],
  },
  hate: {
    icon: "🚫",
    name: { ar: "خطاب كراهية أو تمييز", en: "Hate speech or discrimination" },
    draft: { ar: "خطاب الكراهية والسلوك القائم على الكراهية (Hate Speech and Hateful Behavior)", en: "Hate Speech and Hateful Behavior" },
    tip: {
      ar: "بيّن الفئة المستهدفة والعبارة أو الرمز المستخدم، ووقت ظهوره في الفيديو أو البث إن أمكن.",
      en: "State which group was targeted, the phrase or symbol used, and when it appears in the video or LIVE if you can.",
    },
    section: "safety-civility",
    links: [],
  },
  privacy: {
    icon: "🔏",
    name: { ar: "انتهاك خصوصية أو نشر معلومات شخصية", en: "Privacy or personal information" },
    draft: { ar: "مشاركة المعلومات الشخصية (Personal Information)", en: "Personal Information" },
    tip: {
      ar: "صف نوع المعلومة المنشورة (عنوان، رقم، صورة) دون إعادة كتابتها. ويتيح نموذج الخصوصية الرسمي تقديم طلب أكثر تفصيلاً.",
      en: "Describe the kind of information exposed (address, number, photo) without repeating it. The official privacy form allows a more detailed request.",
    },
    section: "privacy-security",
    links: ["privacyForm"],
    askRole: true,
  },
  child: {
    icon: "🧒",
    name: { ar: "سلامة الأطفال", en: "Child safety" },
    draft: { ar: "سلامة صغار السن (Youth Safety)", en: "the safety of minors" },
    tip: {
      ar: "أبلغ داخل تيك توك فوراً. إذا اشتبهت باستغلال طفل فأبلغ أيضاً الشرطة أو أحد الخطوط المختصة أدناه. لا تحفظ المادة ولا تصورها ولا ترسلها إلى أي أحد، ويكفي الرابط.",
      en: "Report it in TikTok right away. If you suspect exploitation, also tell the police or one of the hotlines below. Do not save, screenshot or forward the material to anyone. The link is enough.",
    },
    section: "safety-civility",
    links: ["cyberTip", "inhope", "takeItDown"],
    safety: "child",
  },
  violence: {
    icon: "🩸",
    name: { ar: "عنف أو محتوى خطير أو إيذاء النفس", en: "Violence, dangerous acts or self-harm" },
    draft: { ar: "العنف أو السلوكيات الخطرة أو إيذاء النفس", en: "violence, dangerous activity or self-harm" },
    tip: {
      ar: "اختر السبب الأقرب: عنف، أو أنشطة وتحديات خطرة، أو انتحار وإيذاء النفس. إذا بدا أن شخصاً في خطر الآن فاتصل بالطوارئ أولاً.",
      en: "Pick the closest reason: violence, dangerous activities and challenges, or suicide and self-harm. If someone seems to be in danger now, call emergency services first.",
    },
    section: "overview",
    links: ["findAHelpline"],
    safety: "danger",
  },
  spam: {
    icon: "📨",
    name: { ar: "رسائل مزعجة أو سبام", en: "Spam" },
    draft: { ar: "السلوك المضلل، ومنه الرسائل المزعجة (Deceptive Behavior: spam)", en: "Deceptive Behavior (spam)" },
    tip: {
      ar: "بيّن نمط التكرار: عدد المرات تقريباً ومضمون الرسالة. لا تفتح الروابط المشبوهة.",
      en: "Describe the pattern: roughly how often, and what the message says. Do not open suspicious links.",
    },
    section: "integrity-authenticity",
    links: [],
  },
  ip: {
    icon: "©️",
    name: { ar: "ملكية فكرية (حقوق نشر أو علامة)", en: "Intellectual property (copyright, trademark)" },
    draft: { ar: "حقوق الملكية الفكرية (Intellectual Property Rights)", en: "Intellectual Property Rights" },
    tip: {
      ar: "هذا مسار مختلف عن بلاغات المحتوى: يقدمه صاحب الحق أو ممثله المفوض عبر النموذج الرسمي، مع إثبات الملكية وإقرار بصحة المعلومات. قد يطّلع الطرف الآخر على بعض بياناتك، وقد تترتب مسؤولية قانونية على البلاغ الكاذب. حقوق النشر تخص الأعمال الأصلية، والعلامة التجارية تخص الأسماء والشعارات.",
      en: "This is a different route from content reports. The rights holder or an authorised representative files it through the official form, with proof of ownership and a statement that it is accurate. The other party may see some of your details, and a false claim can carry legal liability. Copyright covers original works. Trademark covers names and logos.",
    },
    section: "integrity-authenticity",
    links: ["copyrightForm", "trademarkForm"],
    askRole: true,
  },
  other: {
    icon: "❔",
    name: { ar: "سبب آخر", en: "Another reason" },
    draft: { ar: "سبب آخر موضح في الوصف أدناه", en: "another issue explained in the description below" },
    tip: {
      ar: "راجع إرشادات المجتمع لاختيار أقرب سبب في قائمة تيك توك. عدم إعجابك بالمحتوى لا يعني أنه مخالف.",
      en: "Check the Community Guidelines to find the closest reason in TikTok's list. Disliking content does not by itself make it a violation.",
    },
    section: "overview",
    links: [],
  },
};
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as Category[];

export interface TypeInfo {
  icon: string;
  name: L10n;
  /** "the ..." form used inside drafts. */
  noun: L10n;
  steps: L10n;
  page: string;
}

export const TYPES: Record<ContentType, TypeInfo> = {
  live: {
    icon: "📺",
    name: { ar: "بث مباشر", en: "LIVE" },
    noun: { ar: "بث مباشر", en: "a LIVE video" },
    steps: {
      ar: "1. افتح البث المباشر في تيك توك.\n2. اضغط زر المشاركة.\n3. اختر «إبلاغ» ثم السبب الأقرب، والسبب الفرعي إن ظهر.\n4. أضف الوصف إن ظهر حقل له، ثم أرسل.",
      en: "1. Open the LIVE in TikTok.\n2. Tap Share.\n3. Tap Report and pick the closest reason, and a subtopic if asked.\n4. Add the description if there is a field for it, then submit.",
    },
    page: HELP("report-a-live-video"),
  },
  video: {
    icon: "🎬",
    name: { ar: "فيديو أو صور", en: "Video or photo post" },
    noun: { ar: "منشور فيديو أو صور", en: "a video or photo post" },
    steps: {
      ar: "1. افتح الفيديو في تيك توك.\n2. اضغط زر المشاركة، أو اضغط مطولاً على الفيديو.\n3. اختر «إبلاغ» ثم السبب الأقرب، والسبب الفرعي إن ظهر.\n4. أضف الوصف إن ظهر حقل له، ثم أرسل.",
      en: "1. Open the video in TikTok.\n2. Tap Share, or press and hold the video.\n3. Tap Report and pick the closest reason, and a subtopic if asked.\n4. Add the description if there is a field for it, then submit.",
    },
    page: HELP("report-a-video"),
  },
  account: {
    icon: "👤",
    name: { ar: "حساب", en: "Account" },
    noun: { ar: "حساب", en: "an account" },
    steps: {
      ar: "1. افتح الملف الشخصي للحساب.\n2. اضغط زر المشاركة أعلى الشاشة.\n3. اختر «إبلاغ» ثم «الإبلاغ عن الحساب».\n4. اختر السبب الأقرب واتبع الخطوات حتى الإرسال.",
      en: "1. Open the account's profile.\n2. Tap the Share button at the top.\n3. Tap Report, then Report account.\n4. Pick the closest reason and follow the steps to submit.",
    },
    page: HELP("report-a-user"),
  },
  comment: {
    icon: "💬",
    name: { ar: "تعليق على فيديو", en: "Comment on a video" },
    noun: { ar: "تعليق على منشور", en: "a comment on a post" },
    steps: {
      ar: "1. افتح التعليقات تحت الفيديو.\n2. اضغط مطولاً على التعليق المقصود.\n3. اختر «إبلاغ» ثم السبب الأقرب، ثم أرسل.",
      en: "1. Open the comments on the video.\n2. Press and hold the comment.\n3. Tap Report, pick the closest reason, then submit.",
    },
    page: HELP("report-a-comment"),
  },
  dm: {
    icon: "✉️",
    name: { ar: "رسالة خاصة", en: "Direct message" },
    noun: { ar: "رسالة خاصة واردة من حساب", en: "a direct message from an account" },
    steps: {
      ar: "1. افتح «صندوق الوارد» ثم المحادثة.\n2. اضغط مطولاً على الرسالة، أو افتح خيارات المحادثة للإبلاغ عنها كاملة.\n3. اختر «إبلاغ» ثم السبب، ثم «إبلاغ» أو «إبلاغ وحظر».",
      en: "1. Open Inbox, then the chat.\n2. Press and hold the message, or open More options to report the whole chat.\n3. Tap Report, pick a reason, then Report or Report and block.",
    },
    page: HELP("report-a-direct-message"),
  },
  livecomment: {
    icon: "🗨️",
    name: { ar: "تعليق في بث مباشر", en: "Comment in a LIVE" },
    noun: { ar: "تعليق في بث مباشر", en: "a comment in a LIVE" },
    steps: {
      ar: "1. افتح البث المباشر.\n2. اضغط مطولاً على التعليق المقصود.\n3. اختر «إبلاغ» ثم السبب والسبب الفرعي إن ظهر، ثم أرسل.",
      en: "1. Go to the LIVE.\n2. Press and hold the comment.\n3. Tap Report, pick a reason and a subtopic if asked, then submit.",
    },
    page: HELP("report-a-live-comment"),
  },
};
export const TYPE_KEYS = Object.keys(TYPES) as ContentType[];
