const fs = require("fs");
const path = require("path");
const axios = require("axios");
const express = require("express");

process.on("unhandledRejection", (reason) => {
  const msg = reason && reason.message ? reason.message : String(reason);
  if (
    msg.includes("MessageID should be of type string") ||
    msg.includes("field_exception") ||
    msg.includes("setPostReaction")
  ) {
    console.warn("[FCA WARNING]", msg);
    return;
  }
  console.error("[UNHANDLED REJECTION]", reason);
});

process.on("uncaughtException", (err) => {
  const msg = (err && err.message) || String(err);
  if (msg.includes("field_exception") || msg.includes("setPostReaction")) {
    console.warn("[FCA UNCAUGHT]", msg);
    return;
  }
  console.error("[UNCAUGHT EXCEPTION]", (err && err.message) || err);
});

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.get("/", (req, res) => {
  res.status(200).send("RIZE BOT is alive and running! ✅");
});

app.listen(PORT, () => {
  console.log(`🌐 خادم الويب شغّال على المنفذ ${PORT}`);
});

const BOT_VERSION = "v2.5.2";
const BOT_NAME = "𝑹𝑰𝒁𝑬 𝑩𝑶𝑻";
const BOT_NAME_AR = "ريـزي بـوت";
const BOT_HEADER = "❀ 𝑹𝑰𝒁𝑬 𝑩𝑶𝑻 ريـزي بـوت ❀";
const APPSTATE_PATH = path.join(process.cwd(), "appstate.json");
const DATA_DIR = path.join(process.cwd(), "data");
const BANK_FILE = path.join(DATA_DIR, "bank.json");
const PREFIX = "/";

const ADMINS = [
  {
    name: "ᏒᎯᏦᎯᏁ ᎻᎾᏕᏕᎯᎷ",
    uid: "61594589318470",
    url: "https://www.facebook.com/profile.php?id=61594589318470"
  }
];

const DEVELOPERS = [
  {
    name: "Costa JK",
    uid: "61593552865410",
    url: "https://www.facebook.com/profile.php?id=61593552865410"
  }
];

function isDev(uid) {
  return DEVELOPERS.some((d) => String(d.uid) === String(uid));
}

function isAdminOrDev(uid) {
  return isDev(uid) || ADMINS.some((a) => String(a.uid) === String(uid));
}

function resolveFcaLogin() {
  const candidates = [
    process.env.FCA_PACKAGE,
    "fca-horizon-remastered",
    "@dongdev/fca-unofficial",
    "ws3-fca",
    "fca-unofficial"
  ].filter(Boolean);

  for (const pkgName of candidates) {
    try {
      const mod = require(pkgName);
      const fn = typeof mod === "function" ? mod : mod && mod.login;
      if (typeof fn === "function") {
        console.log(`✅ تم تحميل مكتبة FCA: ${pkgName}`);
        return fn;
      }
    } catch (_) {}
  }
  return null;
}

const login = resolveFcaLogin();

function loadAppState() {
  if (process.env.APPSTATE_JSON) return JSON.parse(process.env.APPSTATE_JSON);
  if (fs.existsSync(APPSTATE_PATH)) return JSON.parse(fs.readFileSync(APPSTATE_PATH, "utf8"));
  return null;
}

let appState = null;
try {
  appState = loadAppState();
} catch (error) {
  console.error("❌ خطأ في قراءة APPSTATE_JSON أو appstate.json:", error.message);
}

// تخزين البيانات والحالات
function ensureDataDir() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch (_) {}
}

function loadBankStore() {
  ensureDataDir();
  try {
    if (fs.existsSync(BANK_FILE)) {
      return JSON.parse(fs.readFileSync(BANK_FILE, "utf8"));
    }
  } catch (_) {}
  return {};
}

let bankStore = loadBankStore();
function saveBankStore() {
  ensureDataDir();
  try {
    fs.writeFileSync(BANK_FILE, JSON.stringify(bankStore, null, 2), "utf8");
  } catch (_) {}
}

function getBankUser(uid) {
  const k = String(uid);
  if (!bankStore[k]) {
    bankStore[k] = { balance: 0, lastDaily: 0, lastWork: 0 };
  }
  return bankStore[k];
}

function getWealthStatus(balance) {
  if (balance >= 1000) return "غني 💎 (⁠⁠╹⁠▽⁠╹⁠⁠)";
  if (balance >= 200) return "متوسط ⚖️ (⁠・⁠∀⁠・⁠)";
  return "فقير 🪫 (´・д・｀)";
}

const menuSessions = new Map();
const guessGames = new Map();
const quizGames = new Map();
const mathGames = new Map();
const scrambleGames = new Map();
const xoGames = new Map();
const cosplayReplies = new Map();
const towerPlayers = new Map();
const seenMessages = new Set();

// إعدادات حماية وإدارة المجموعات
const mutedThreads = new Set();
const bannedByThread = new Map();
const threadProtections = new Map();

function getThreadProt(tid) {
  const k = String(tid);
  if (!threadProtections.has(k)) {
    threadProtections.set(k, {
      name: null,
      photo: false,
      desc: null,
      nickname: false
    });
  }
  return threadProtections.get(k);
}

function getBanSet(tid) {
  const k = String(tid);
  if (!bannedByThread.has(k)) bannedByThread.set(k, new Set());
  return bannedByThread.get(k);
}

// الوجوه التعبيرية (كاوموجي)
const KAOMOJIS = {
  happy: ["(⁠・⁠∀⁠・⁠)", "(⁠⁠╹⁠▽⁠╹⁠⁠)", "(⁠≧⁠▽⁠≦⁠)", "(≡^∇^≡)"],
  sad: ["(´・д・｀)"],
  judge: ["(눈‸눈)"]
};

function pickFace(mood = "happy") {
  const pool = KAOMOJIS[mood] || KAOMOJIS.happy;
  return pool[Math.floor(Math.random() * pool.length)];
}

// تنسيق وزخرفة بأسلوب ريزي بوت الأنثوي
function formatBox(title, bodyLines = [], mood = "happy") {
  const lines = Array.isArray(bodyLines) ? bodyLines : [String(bodyLines)];
  const face = pickFace(mood);
  return [
    `✱${title}✱ ${face}`,
    "❦ ══════•⊰❂⊱•══════ ❦",
    ...lines,
    "",
    `${BOT_HEADER} ${face}`
  ].join("\n");
}

function safeSend(api, threadID, messageID, text, extra = {}, callback = null) {
  if (!api || typeof api.sendMessage !== "function" || !threadID) return;
  const tid = String(threadID);
  const attachment = extra && extra.attachment ? extra.attachment : null;
  const payload = attachment ? { body: String(text), attachment } : String(text);

  try {
    const res = api.sendMessage(payload, tid, (err, info) => {
      if (err) console.warn("[SEND WARN]", (err && err.message) || err);
      if (typeof callback === "function") callback(err, info);
    });
    if (res && typeof res.catch === "function") {
      res.catch((e) => {
        const msg = (e && e.message) || String(e);
        if (!msg.includes("MessageID should be of type string")) {
          console.warn("[SEND PROMISE WARN]", msg);
        }
      });
    }
    return res;
  } catch (err) {
    console.warn("[SAFE_SEND CATCH]", (err && err.message) || err);
    if (typeof callback === "function") callback(err, null);
  }
}

function safeUnlink(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (_) {}
}

function normalizeText(str) {
  return (str || "")
    .trim()
    .toLowerCase()
    .replace(/[إأآا]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, "");
}

function cleanSearchQuery(raw) {
  return String(raw || "")
    .replace(/^pinterest\s*/i, "")
    .replace(/^\+\s*/, "")
    .replace(/\s*\+\s*/g, " ")
    .trim();
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// زخرفة النصوص والخطوط والرموز
const EN_BOLD_ITALIC = {
  A: "𝑨", B: "𝑩", C: "𝑪", D: "𝑫", E: "𝑬", F: "𝑭", G: "𝑮", H: "𝑯", I: "𝑰", J: "𝑱", K: "𝑲", L: "𝑳", M: "𝑴",
  N: "𝑵", O: "𝑶", P: "𝑷", Q: "𝑸", R: "𝑹", S: "𝑺", T: "𝑻", U: "𝑼", V: "𝑽", W: "𝑾", X: "𝑿", Y: "𝒀", Z: "𝒁",
  a: "𝒂", b: "𝒃", c: "𝒄", d: "𝒅", e: "𝒆", f: "𝒇", g: "𝒈", h: "𝒉", i: "𝒊", j: "𝒋", k: "𝒌", l: "𝒍", m: "𝒎",
  n: "𝒏", o: "𝒐", p: "𝒑", q: "𝒒", r: "𝒓", s: "𝒔", t: "𝒕", u: "𝒖", v: "𝒗", w: "𝒘", x: "𝒙", y: "𝒚", z: "𝒛"
};

const DOUBLE_STRUCK = {
  A: "𝔸", B: "𝔹", C: "ℂ", D: "𝔻", E: "𝔼", F: "𝔽", G: "𝔾", H: "ℍ", I: "𝕀", J: "𝕁", K: "𝕂", L: "𝕃", M: "𝕄",
  N: "ℕ", O: "𝕆", P: "ℙ", Q: "ℚ", R: "ℝ", S: "𝕊", T: "𝕋", U: "𝕌", V: "𝕍", W: "𝕎", X: "𝕏", Y: "𝕐", Z: "ℤ",
  a: "𝕒", b: "𝕓", c: "𝕔", d: "𝕕", e: "𝕖", f: "𝕗", g: "𝕘", h: "𝕙", i: "𝕚", j: "𝕛", k: "𝕜", l: "𝕝", m: "𝕞",
  n: "𝕟", o: "𝕠", p: "𝕡", q: "𝕢", r: "𝕣", s: "𝕤", t: "𝕥", u: "𝕦", v: "𝕧", w: "𝕨", x: "𝕩", y: "𝕪", z: "𝕫"
};

const FRAKTUR = {
  A: "𝔄", B: "𝔅", C: "ℭ", D: "𝔇", E: "𝔈", F: "𝔉", G: "𝔊", H: "ℌ", I: "ℑ", J: "𝔍", K: "𝔎", L: "𝔏", M: "𝔐",
  N: "𝔑", O: "𝔒", P: "𝔓", Q: "𝔔", R: "ℜ", S: "𝔖", T: "𝔗", U: "𝔘", V: "𝔙", W: "𝔚", X: "𝔛", Y: "𝔜", Z: "ℨ",
  a: "𝔞", b: "𝔟", c: "𝔠", d: "𝔡", e: "𝔢", f: "𝔣", g: "𝔤", h: "𝔥", i: "𝔦", j: "𝔧", k: "𝔩", l: "𝔩", m: "𝔪",
  n: "𝔫", o: "𝔬", p: "𝔭", q: "𝔮", r: "𝔯", s: "𝔰", t: "𝔱", u: "𝔲", v: "𝔳", w: "𝔴", x: "𝔵", y: "𝔶", z: "𝔷"
};

const ARABIC_DIACRITICS = {
  ا: "آـ", ب: "بّـ", ت: "تّـ", ث: "ثّـ", ج: "جـ", ح: "حـ", خ: "خـ",
  د: "د", ذ: "ذ", ر: "ر", ز: "ز", س: "سـ", ش: "شـ", ص: "صـ",
  ض: "ضـ", ط: "طـ", ظ: "ظـ", ع: "عـ", غ: "غـ", ف: "فـ", ق: "قـ",
  ك: "كـ", ل: "لـ", م: "مـ", ن: "نـ", ه: "هـ", و: "و", ي: "يـ"
};

function mapChars(text, dict) {
  return [...String(text)].map((ch) => dict[ch] || dict[ch.toLowerCase()] || ch).join("");
}

function decorName(name) {
  return [
    `✦ ${mapChars(name, EN_BOLD_ITALIC)} ✦`,
    `꧁༺ ${mapChars(name, FRAKTUR)} ༻꧂`,
    `『 ${mapChars(name, DOUBLE_STRUCK)} 』`
  ].join("\n");
}

function decorArabic(text) {
  const ornate = [...String(text)].map((ch) => ARABIC_DIACRITICS[ch] || ch).join("");
  return [`❖ ${ornate}`, `༺ ${text} ༻`, `✺ ${text} ✺`].join("\n");
}

function decorEnglish(text) {
  return [
    `• ${mapChars(text, EN_BOLD_ITALIC)}`,
    `• ${mapChars(text, DOUBLE_STRUCK)}`,
    `• ${mapChars(text, FRAKTUR)}`
  ].join("\n");
}

function fontsShowcase(text = BOT_NAME) {
  return [
    `1. Bold Italic: ${mapChars(text, EN_BOLD_ITALIC)}`,
    `2. Double: ${mapChars(text, DOUBLE_STRUCK)}`,
    `3. Gothic: ${mapChars(text, FRAKTUR)}`
  ].join("\n");
}

const SYMBOLS_PACK = "★ ☆ ✦ ✧ ❖ ❀ ✿ ❁ ❂ ❃ ꧁ ꧂ ༺ ༻ ♛ ♕ ⚡ ☄️ ❄ ☽ ☾ ♠ ♥ ♦ ♣";

// بيانات الألعاب والأسئلة والأذكار
const WORK_MINES = [
  { id: "1", ar: "أمريكا", en: "AMERICA", flag: "🇺🇸" },
  { id: "2", ar: "السودان", en: "SUDAN", flag: "🇸🇩" },
  { id: "3", ar: "اليابان", en: "JAPAN", flag: "🇯🇵" },
  { id: "4", ar: "مصر", en: "EGYPT", flag: "🇪🇬" },
  { id: "5", ar: "السعودية", en: "SAUDI ARABIA", flag: "🇸🇦" }
];

const QUIZ_BANK = [
  {
    q: "ما هي عاصمة اليابان؟ (❓)",
    options: [
      "1_بكين 𝐁𝐄𝐈𝐉𝐈𝐍𝐆 (🇨🇳)",
      "2_طوكيو 𝐓𝐎𝐊𝐘𝐎 (🇯🇵)",
      "3_سيول 𝐒𝐄𝐎𝐔𝐋 (🇰🇷)",
      "4_بانكوك 𝐁𝐀𝐍𝐆𝐊𝐎𝐊 (🇹🇭)"
    ],
    answer: "2",
    label: "طوكيو 𝐓𝐎𝐊𝐘𝐎 (🇯🇵)"
  },
  {
    q: "ما هو أكبر محيط في العالم؟ (❓)",
    options: ["1_الأطلسي", "2_الهادئ", "3_الهندي", "4_المتجمد"],
    answer: "2",
    label: "الهادئ"
  },
  {
    q: "كم عدد قارات العالم؟ (❓)",
    options: ["1_5", "2_6", "3_7", "4_8"],
    answer: "3",
    label: "7"
  }
];

const MORNING_ADHKAR = [
  "1_آية الكرسي (1)",
  "2_الإخلاص والفلق والناس (3)",
  "3_أصبحنا وأصبح الملك لله، والحمد لله، لا إله إلا الله وحده لا شريك له (1)",
  "4_اللهم بك أصبحنا، وبك أمسينا، وبك نحيا، وبك نموت، وإليك النشور (1)",
  "5_سبحان الله وبحمده (100)",
  "6_لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير (10)",
  "7_أستغفر الله وأتوب إليه (100)",
  "8_رضيت بالله رباً، وبالإسلام ديناً، وبمحمد ﷺ نبياً (3)"
];

const EVENING_ADHKAR = [
  "1_آية الكرسي (1)",
  "2_الإخلاص والفلق والناس (3)",
  "3_أمسينا وأمسى الملك لله، والحمد لله، لا إله إلا الله وحده لا شريك له (1)",
  "4_اللهم بك أمسينا، وبك أصبحنا، وبك نحيا، وبك نموت، وإليك المصير (1)",
  "5_سبحان الله وبحمده (100)",
  "6_لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير (10)",
  "7_أستغفر الله وأتوب إليه (100)",
  "8_رضيت بالله رباً، وبالإسلام ديناً، وبمحمد ﷺ نبياً (3)"
];

const AYAHS = [
  "﴿إِنَّ مَعَ الْعُسْرِ يُسْرًا﴾\n[الشرح: 6]",
  "﴿وَمَن يَتَّقِ اللَّهَ يَجْعَل لَّهُ مَخْرَجًا﴾\n[الطلاق: 2]",
  "﴿فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ﴾\n[البقرة: 152]"
];

const HADITHS = [
  "قال رسول الله ﷺ:\n«إنما الأعمال بالنيات، وإنما لكل امرئ ما نوى»\nمتفق عليه",
  "قال رسول الله ﷺ:\n«الكلمة الطيبة صدقة»\nمتفق عليه"
];

// قوائم القوالب
function mainMenuText() {
  return formatBox(`اوامــر ${BOT_NAME}`, [
    "أهلاً بك يا لطيف~ أنا هنا لأساعدك بكل سرور ✨",
    "1_زخرفة 𝐃𝐄𝐂𝐎𝐑 (✨)",
    "2_اوامـر الالعـاب 𝐆𝐀𝐌𝐄𝐒 (🎮)",
    "3_التطبيقات 𝐄𝐗𝐇𝐈𝐁𝐈𝐓𝐈𝐎𝐍 (🖼️)",
    "4_اوامـر الصـلاة 𝐏𝐑𝐀𝐘𝐄𝐑 (🕌)",
    "5_اوامـر الادمن 𝐀𝐃𝐌𝐈𝐍 (👑)",
    "6ـالمطورين 𝐃𝐄𝐕𝐄𝐋𝐎𝐏𝐄𝐑𝐒 (💻)",
    "",
    "إن أردت رؤية الأوامر أرسل أي رقم ✨"
  ], "happy");
}

function decorMenuText() {
  return formatBox("زخرفة 𝐃𝐄𝐂𝐎𝐑", [
    "اختاري/اختر الستايل اللي يعجبك 🌸",
    "1_زخرفة اسم 𝐍𝐀𝐌𝐄 𝐃𝐄𝐂𝐎𝐑 (✨)",
    "2_زخرفة عربي 𝐀𝐑𝐀𝐁𝐈𝐂 𝐃𝐄𝐂𝐎𝐑 (🖋️)",
    "3_زخرفة انجليزي 𝐄𝐍𝐆𝐋𝐈𝐒𝐇 𝐃𝐄𝐂𝐎𝐑 (🔤)",
    "4_خطوط 𝐅𝐎𝐍𝐓𝐒 (✍️)",
    "5_رموز 𝐒𝐘𝐌𝐁𝐎𝐋𝐒 (⭐)",
    "",
    "أرسل رقم الخيار أو اكتب الأمر مباشرة"
  ], "happy");
}

function gamesMenuText() {
  return formatBox("اوامـر الالعـاب 𝐆𝐀𝐌𝐄𝐒", [
    "جاهز نلعب شوي؟ 🎮",
    "1_حجرة ورقة مقص 𝐑𝐎𝐂𝐊 𝐏𝐀𝐏𝐄𝐑 𝐒𝐂𝐈𝐒𝐒𝐎𝐑𝐒 (✂️)",
    "2_تخمين الرقم 𝐆𝐔𝐄𝐒𝐒 𝐍𝐔𝐌𝐁𝐄𝐑 (🔢)",
    "3_اكس او 𝐗𝐎 (❌)",
    "4_اسئلة 𝐐𝐔𝐄𝐒𝐓𝐈𝐎𝐍𝐒 (❓)",
    "5_نرد 𝐃𝐈𝐂𝐄 (🎲)",
    "6_نسبة الحب 𝐋𝐎𝐕𝐄 𝐏𝐄𝐑𝐂𝐄𝐍𝐓𝐀𝐆𝐄 (❤️)",
    "7_البنك 𝐁𝐀𝐍𝐊 (🏦)",
    "8_هدية يومية 𝐃𝐀𝐈𝐋𝐘 𝐆𝐈𝐅𝐓 (🎁)",
    "9_عمل يومي 𝐃𝐀𝐈𝐋𝐘 𝐖𝐎𝐑𝐊 (⛏️)",
    "",
    "أرسل رقم اللعبة التي تريدها"
  ], "happy");
}

function exhibitionMenuText() {
  return formatBox("التطبيقات 𝐄𝐗𝐇𝐈𝐁𝐈𝐓𝐈𝐎𝐍", [
    "شنو تحب أشوفلك اليوم؟ 🖼️",
    "1_صورة 𝐏𝐇𝐎𝐓𝐎 (🖼️)",
    "2_خلفيات 𝐖𝐀𝐋𝐋𝐏𝐀𝐏𝐄𝐑𝐒 (🌌)",
    "3_انمي 𝐀𝐍𝐈𝐌𝐄 (🌸)",
    "4_افتار 𝐀𝐕𝐀𝐓𝐀𝐑 (👤)",
    "5_بنترست 𝐏𝐈𝐍𝐓𝐄𝐑𝐄𝐒𝐓 (📌)",
    "",
    "أرسل رقم الخيار أو اكتب: صورة / بنترست + وصف"
  ], "happy");
}

function prayerMenuText() {
  return formatBox("اوامـر الصـلاة 𝐏𝐑𝐀𝐘𝐄𝐑", [
    "الله يتقبل منا ومنكم 🕌",
    "1_مواقيت الصلاة 𝐏𝐑𝐀𝐘𝐄𝐑 𝐓𝐈𝐌𝐄𝐒 (🕌)",
    "2_الصلاة القادمة 𝐍𝐄𝐗𝐓 𝐏𝐑𝐀𝐘𝐄𝐑 (⏰)",
    "3_أذكار الصباح 𝐌𝐎𝐑𝐍𝐈𝐍𝐆 𝐀𝐃𝐇𝐊𝐀𝐑 (🌅)",
    "4_أذكار المساء 𝐄𝐕𝐄𝐍𝐈𝐍𝐆 𝐀𝐃𝐇𝐊𝐀𝐑 (🌙)",
    "5_آية عشوائية 𝐑𝐀𝐍𝐃𝐎𝐌 𝐀𝐘𝐀𝐇 (📖)",
    "6_حديث عشوائي 𝐑𝐀𝐍𝐃𝐎𝐌 𝐇𝐀𝐃𝐈𝐓𝐇 (🤲)",
    "",
    "أرسل رقم الأمر الذي تريده"
  ], "happy");
}

function adminMenuText() {
  return formatBox("اوامـر الادمن 𝐀𝐃𝐌𝐈𝐍", [
    "1_طرد 𝐊𝐈𝐂𝐊 (🚫) - /طرد",
    "2_حظر 𝐁𝐀𝐍 (⛔) - /حظر",
    "3_فك حظر 𝐔𝐍𝐁𝐀𝐍 (✅) - /فكحظر",
    "4_كتم 𝐌𝐔𝐓𝐄 (🔇) - /كتم",
    "5_فك كتم 𝐔𝐍𝐌𝐔𝐓𝐄 (🔊) - /فككتم",
    "6_تثبيت 𝐏𝐈𝐍 (📌) - /تثبيت",
    "7_حذف رسالة 𝐃𝐄𝐋𝐄𝐓𝐄 (🗑️) - /حذف",
    "8_منشن الكل 𝐌𝐄𝐍𝐓𝐈𝐎𝐍 𝐀𝐋𝐋 (📢) - /منشن",
    "9_حماية الاسم 𝐍𝐀𝐌𝐄 𝐏𝐑𝐎𝐓𝐄𝐂𝐓𝐈𝐎𝐍 (🛡️) - /حمايةالاسم",
    "10_حماية الصورة 𝐏𝐇𝐎𝐓𝐎 𝐏𝐑𝐎𝐓𝐄𝐂𝐓𝐈𝐎𝐍 (🖼️) - /حمايةالصورة",
    "11_حماية الوصف 𝐃𝐄𝐒𝐂𝐑𝐈𝐏𝐓𝐈𝐎𝐍 𝐏𝐑𝐎𝐓𝐄𝐂𝐓𝐈𝐎𝐍 (📝) - /حمايةالوصف",
    "12_حماية الكنيات 𝐍𝐈𝐂𝐊𝐍𝐀𝐌𝐄 𝐏𝐑𝐎𝐓𝐄𝐂𝐓𝐈𝐎𝐍 (🏷️) - /حمايةالكنيات",
    "",
    "هذه الأوامر خاصة بالأدمن والمطور فقط."
  ], "judge");
}

function devsMenuText() {
  return formatBox("المطورين 𝐃𝐄𝐕𝐄𝐋𝐎𝐏𝐄𝐑𝐒", [
    "1_المطور 𝐃𝐄𝐕𝐄𝐋𝐎𝐏𝐄𝐑 (👨‍💻) - /المطور",
    "2_تواصل مع المطور 𝐂𝐎𝐍𝐓𝐀𝐂𝐓 (📩) - /تواصل",
    "3_إبلاغ عن خطأ 𝐁𝐔𝐆 𝐑𝐄𝐏𝐎𝐑𝐓 (🐛) - /ابلاغ",
    "4_اقتراح 𝐒𝐔𝐆𝐆𝐄𝐒𝐓𝐈𝐎𝐍 (💡) - /اقتراح",
    "5_إصدار البوت 𝐕𝐄𝐑𝐒𝐈𝐎𝐍 (🤖) - /الاصدار",
    "6_قائمة المجموعات 𝐆𝐑𝐎𝐔𝐏𝐒 𝐋𝐈𝐒𝐓 (👥) - /المجموعات",
    "",
    "لطلب بيانات المطور أرسل: /المطور أو /تواصل"
  ], "happy");
}

function buildPrayerTimesText() {
  const now = new Date();
  const timeStr = new Intl.DateTimeFormat("ar-DZ", {
    timeZone: "Africa/Algiers",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  }).format(now);
  return formatBox("مواقيت الصلاة 𝐏𝐑𝐀𝐘𝐄𝐑 𝐓𝐈𝐌𝐄𝐒", [
    `الوقت الحالي (الجزائر): ${timeStr}`,
    "الفجر: 05:55 | الظهر: 13:05 | العصر: 15:45 | المغرب: 18:10 | العشاء: 19:35"
  ], "happy");
}

function buildNextPrayerText() {
  return formatBox("الصلاة القادمة 𝐍𝐄𝐗𝐓 𝐏𝐑𝐀𝐘𝐄𝐑", [
    "الصلاة القادمة التقريبية: المغرب 🕌",
    "تأكد من ضبط المنطقة الزمنية في إعدادات الخادم للدقة المحلية."
  ], "happy");
}

async function sendImageFromSearch(api, threadID, messageID, query, caption) {
  let tempPath = null;
  const cleanQuery = cleanSearchQuery(query) || "anime";

  try {
    let chosenUrl = null;
    let fileName = `${Date.now()}_image.jpg`;

    // 1) بحث حقيقي عبر Wikimedia Commons
    try {
      const wikiUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=10&gsrsearch=${encodeURIComponent(cleanQuery + " filetype:bitmap")}&prop=imageinfo&iiprop=url&format=json&origin=*`;
      const wikiRes = await axios.get(wikiUrl, {
        headers: { "User-Agent": `${BOT_NAME}/1.0` },
        timeout: 12000
      });
      const pages = wikiRes.data && wikiRes.data.query && wikiRes.data.query.pages
        ? Object.values(wikiRes.data.query.pages)
        : [];
      const urls = pages
        .map((p) => p.imageinfo && p.imageinfo[0] && p.imageinfo[0].url)
        .filter((u) => u && /\.(jpg|jpeg|png|webp)$/i.test(u));
      if (urls.length) {
        chosenUrl = pickRandom(urls);
        fileName = `${Date.now()}_wiki.jpg`;
      }
    } catch (_) {}

    // 2) احتياط عبر مستودع GitHub القديم
    if (!chosenUrl) {
      const repoUrl = "https://api.github.com/repos/HUSSEINHN123/cosplay/contents/images";
      const { data } = await axios.get(repoUrl, {
        headers: { "User-Agent": BOT_NAME },
        timeout: 12000
      });
      const files = Array.isArray(data) ? data.filter((f) => /\.(jpg|jpeg|png|gif)$/i.test(f.name)) : [];
      if (files.length) {
        const chosen = pickRandom(files);
        chosenUrl = chosen.download_url;
        fileName = `${Date.now()}_${chosen.name}`;
      }
    }

    if (!chosenUrl) {
      const searchLink = `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(cleanQuery)}`;
      return safeSend(
        api,
        threadID,
        messageID,
        formatBox(caption, [`ما قدرت أرفع الصورة لـ: ${cleanQuery}`, `رابط البحث: ${searchLink}`], "sad")
      );
    }

    tempPath = path.join(process.cwd(), "cache", fileName);
    fs.mkdirSync(path.dirname(tempPath), { recursive: true });
    const imgRes = await axios.get(chosenUrl, {
      headers: { "User-Agent": `${BOT_NAME}/1.0` },
      responseType: "arraybuffer",
      timeout: 20000
    });
    fs.writeFileSync(tempPath, Buffer.from(imgRes.data));

    safeSend(
      api,
      threadID,
      messageID,
      formatBox(caption, [`تفضلي/تفضل هذي الصورة 🌸`, `🔍 ${cleanQuery}`], "happy"),
      { attachment: fs.createReadStream(tempPath) },
      () => safeUnlink(tempPath)
    );
  } catch (err) {
    safeUnlink(tempPath);
    console.warn("[IMAGE FETCH ERR]", (err && err.message) || err);
    const searchLink = `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(cleanQuery)}`;
    safeSend(
      api,
      threadID,
      messageID,
      formatBox(caption, [`تعذر جلب الصورة لـ: ${cleanQuery}`, `جرب الرابط: ${searchLink}`], "sad")
    );
  }
}

// نظام البرج القديم (محفوظ بالكامل)
function spawnMonster(floor) {
  const isBoss = floor === 100 || floor % 10 === 0;
  const isMiniBoss = !isBoss && floor % 5 === 0;
  const baseHp = isBoss ? 120 + floor * 12 : isMiniBoss ? 80 + floor * 8 : 40 + floor * 6;
  const baseAtk = isBoss ? 15 + Math.floor(floor * 0.9) : 8 + Math.floor(floor * 0.6);
  let name = "وحش الظل";
  if (floor === 100) name = "👑 إمبراطور البرج (الزعيم الأخير)";
  else if (isBoss) name = `🔥 زعيم الطابق ${floor}`;
  else if (isMiniBoss) name = `⚔️ حارس الطابق ${floor}`;
  else {
    const names = ["غوبلن الظلام", "ذئب الليل", "هيكل عظمي", "فارس مكسور", "وحش الحجر", "شبح البرج"];
    name = names[floor % names.length];
  }
  return { name, level: floor, hp: baseHp, maxHp: baseHp, atk: baseAtk, isBoss };
}

function formatMonsterStatus(p) {
  const m = p.monster;
  return formatBox("البرج 𝐓𝐎𝐖𝐄𝐑", [
    `🏰 الطابق: ${p.floor} / 100`,
    `👹 الوحش: ${m.name} (Lv.${m.level})`,
    `❤️ صحة الوحش: ${m.hp}/${m.maxHp}`,
    `👤 ${p.name} (Lv.${p.level}) | ❤️ ${p.hp}/${p.maxHp} | ⚡ ${p.energy}/${p.maxEnergy}`,
    "الخيارات: /هجوم | /قدرة | /مهارة | /جرعة"
  ], "happy");
}

function getTitleBonus(p) {
  let bonus = 0;
  if (p.titles.includes("بداية المغامرة")) bonus += 2;
  if (p.titles.includes("قاهر الزعماء")) bonus += 5;
  if (p.titles.includes("سيد البرج")) bonus += 15;
  return bonus;
}

function handleTowerVictory(p) {
  const expGain = p.monster.isBoss ? 100 + p.floor * 5 : 35 + p.floor * 3;
  const coinGain = p.monster.isBoss ? 80 + p.floor * 4 : 20 + p.floor * 2;
  p.exp += expGain;
  p.coins += coinGain;
  const bank = getBankUser(p.uid);
  bank.balance += coinGain;
  saveBankStore();

  let levelUpText = "";
  while (p.exp >= p.level * 100 && p.level < 99) {
    p.exp -= p.level * 100;
    p.level += 1;
    p.maxHp += 15;
    p.maxEnergy += 10;
    p.hp = p.maxHp;
    p.energy = p.maxEnergy;
    levelUpText += `\n⬆️ ارتفعت إلى Level ${p.level}!`;
  }
  const finishedFloor = p.floor;
  p.monster = null;
  p.awaitingDecision = finishedFloor < 100;
  return formatBox("انتصار البرج", [
    `يا سلام! فزت في الطابق ${finishedFloor}!`,
    `+${expGain} EXP | +${coinGain} عملة (أضيفت للبنك)${levelUpText}`,
    finishedFloor >= 100 ? "👑 ختمت البرج بالكامل!" : "1️⃣ /التالي | 2️⃣ /استراحة"
  ], "happy");
}

function createPlayer(uid) {
  const k = String(uid);
  return {
    uid: k,
    name: `لاعب ${k.slice(-4)}`,
    level: 1,
    exp: 0,
    hp: 100,
    maxHp: 100,
    energy: 50,
    maxEnergy: 50,
    coins: 0,
    potions: 2,
    titles: [],
    floor: 1,
    monster: spawnMonster(1),
    awaitingDecision: false
  };
}

function runMonsterCounter(p, prefixLines = []) {
  const m = p.monster;
  if (!m) return prefixLines.join("\n");
  const dmg = Math.max(1, m.atk - Math.floor(getTitleBonus(p) / 2));
  p.hp = Math.max(0, p.hp - dmg);
  const lines = [...prefixLines, `👹 هجم ${m.name} وألحق بك ${dmg} ضرر.`];
  let mood = "judge";
  if (p.hp <= 0) {
    p.hp = Math.floor(p.maxHp / 2);
    p.energy = p.maxEnergy;
    p.monster = null;
    mood = "sad";
    lines.push("أوه لا! سقطت في البرج، أنعشتك بنصف الصحة.");
  }
  return formatBox("قتال البرج", [...lines, `❤️ صحتك: ${p.hp}/${p.maxHp}`], mood);
}

// لعبة XO
function renderXoBoard(board) {
  const cell = (i) => board[i] || String(i + 1);
  return [
    `${cell(0)} | ${cell(1)} | ${cell(2)}`,
    `${cell(3)} | ${cell(4)} | ${cell(5)}`,
    `${cell(6)} | ${cell(7)} | ${cell(8)}`
  ].join("\n");
}

function checkXoWinner(b) {
  const lines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];
  for (const [a, c, d] of lines) {
    if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
  }
  return b.every(Boolean) ? "DRAW" : null;
}

async function handleCosplayReply(api, event) {
  const input = (event.body || "").trim().toLowerCase();
  const { threadID, messageID } = event;
  if (input === "صورة") return sendImageFromSearch(api, threadID, messageID, "cosplay", "كوسبلاي 𝐂𝐎𝐒𝐏𝐋𝐀𝐘");
  if (input === "مقطع") {
    let tempVideoPath = null;
    try {
      const apiUrl = "https://api.github.com/repos/ajirodesu/cosplay/contents";
      const { data } = await axios.get(apiUrl, { headers: { "User-Agent": BOT_NAME }, timeout: 15000 });
      const files = Array.isArray(data) ? data.filter((f) => /\.mp4$/i.test(f.name)) : [];
      if (!files.length) return safeSend(api, threadID, messageID, formatBox("كوسبلاي", ["ما لقيت مقاطع الحين."], "sad"));
      const randomFile = pickRandom(files);
      tempVideoPath = path.join(process.cwd(), "temp", `${Date.now()}_cosplay.mp4`);
      fs.mkdirSync(path.dirname(tempVideoPath), { recursive: true });
      const videoRes = await axios.get(randomFile.download_url, { responseType: "stream", timeout: 30000 });
      const writeStream = fs.createWriteStream(tempVideoPath);
      videoRes.data.pipe(writeStream);
      writeStream.on("finish", () => {
        safeSend(api, threadID, messageID, formatBox("كوسبلاي", ["🌺 تفضل مقطع الكوسبلاي"], "happy"), { attachment: fs.createReadStream(tempVideoPath) }, () => safeUnlink(tempVideoPath));
      });
      writeStream.on("error", () => {
        safeUnlink(tempVideoPath);
        safeSend(api, threadID, messageID, formatBox("كوسبلاي", ["فشل تحميل المقطع."], "sad"));
      });
    } catch (_) {
      safeUnlink(tempVideoPath);
      safeSend(api, threadID, messageID, formatBox("كوسبلاي", ["تعذر تنزيل المقطع."], "sad"));
    }
    return;
  }
  safeSend(api, threadID, messageID, formatBox("كوسبلاي", ["اكتب [صورة] أو [مقطع] فقط يا حلو."], "judge"));
}

function handleSessionInput(api, event, sessionKey, text) {
  const sess = menuSessions.get(sessionKey);
  if (!sess) return false;
  const { threadID, messageID, senderID } = event;
  const clean = text.trim().replace(/^\/+/, "");

  if (sess.step === "MAIN") {
    if (clean === "1") { sess.step = "DECOR_MENU"; safeSend(api, threadID, messageID, decorMenuText()); return true; }
    if (clean === "2") { sess.step = "GAMES_MENU"; safeSend(api, threadID, messageID, gamesMenuText()); return true; }
    if (clean === "3") { sess.step = "EX_MENU"; safeSend(api, threadID, messageID, exhibitionMenuText()); return true; }
    if (clean === "4") { sess.step = "PRAYER_MENU"; safeSend(api, threadID, messageID, prayerMenuText()); return true; }
    if (clean === "5") { menuSessions.delete(sessionKey); safeSend(api, threadID, messageID, adminMenuText()); return true; }
    if (clean === "6") { menuSessions.delete(sessionKey); safeSend(api, threadID, messageID, devsMenuText()); return true; }
  }

  if (sess.step === "DECOR_MENU") {
    if (clean === "1") { sess.step = "WAIT_NAME_DECOR"; safeSend(api, threadID, messageID, formatBox("زخرفة اسم 𝐍𝐀𝐌𝐄 𝐃𝐄𝐂𝐎𝐑", ["أرسل الاسم اللي تحب أزخرفه لك ✨"])); return true; }
    if (clean === "2") { sess.step = "WAIT_AR_DECOR"; safeSend(api, threadID, messageID, formatBox("زخرفة عربي 𝐀𝐑𝐀𝐁𝐈𝐂 𝐃𝐄𝐂𝐎𝐑", ["أرسل النص العربي 🖋️"])); return true; }
    if (clean === "3") { sess.step = "WAIT_EN_DECOR"; safeSend(api, threadID, messageID, formatBox("زخرفة انجليزي 𝐄𝐍𝐆𝐋𝐈𝐒𝐇 𝐃𝐄𝐂𝐎𝐑", ["Send English text 🔤"])); return true; }
    if (clean === "4") { menuSessions.delete(sessionKey); safeSend(api, threadID, messageID, formatBox("خطوط 𝐅𝐎𝐍𝐓𝐒", [fontsShowcase(BOT_NAME)])); return true; }
    if (clean === "5") { menuSessions.delete(sessionKey); safeSend(api, threadID, messageID, formatBox("رموز 𝐒𝐘𝐌𝐁𝐎𝐋𝐒", [SYMBOLS_PACK])); return true; }
  }

  if (sess.step === "WAIT_NAME_DECOR") { menuSessions.delete(sessionKey); safeSend(api, threadID, messageID, formatBox("زخرفة اسم 𝐍𝐀𝐌𝐄 𝐃𝐄𝐂𝐎𝐑", [decorName(clean)])); return true; }
  if (sess.step === "WAIT_AR_DECOR") { menuSessions.delete(sessionKey); safeSend(api, threadID, messageID, formatBox("زخرفة عربي 𝐀𝐑𝐀𝐁𝐈𝐂 𝐃𝐄𝐂𝐎𝐑", [decorArabic(clean)])); return true; }
  if (sess.step === "WAIT_EN_DECOR") { menuSessions.delete(sessionKey); safeSend(api, threadID, messageID, formatBox("زخرفة انجليزي 𝐄𝐍𝐆𝐋𝐈𝐒𝐇 𝐃𝐄𝐂𝐎𝐑", [decorEnglish(clean)])); return true; }

  if (sess.step === "GAMES_MENU") {
    if (clean === "1") { sess.step = "WAIT_RPS"; safeSend(api, threadID, messageID, formatBox("حجرة ورقة مقص", ["1_حجرة", "2_ورقة", "3_مقص"])); return true; }
    if (clean === "2") { const target = Math.floor(Math.random() * 100) + 1; guessGames.set(sessionKey, { target, tries: 0 }); menuSessions.delete(sessionKey); safeSend(api, threadID, messageID, formatBox("تخمين الرقم", ["اخترت رقماً من 1 إلى 100 🔢"])); return true; }
    if (clean === "3") { const board = Array(9).fill(null); xoGames.set(sessionKey, { board }); menuSessions.delete(sessionKey); safeSend(api, threadID, messageID, formatBox("اكس او", ["أنت X وأنا O", renderXoBoard(board)])); return true; }
    if (clean === "4") { const item = pickRandom(QUIZ_BANK); quizGames.set(String(threadID), item); menuSessions.delete(sessionKey); safeSend(api, threadID, messageID, formatBox("اسئلة", [item.q, ...item.options])); return true; }
    if (clean === "5") { menuSessions.delete(sessionKey); safeSend(api, threadID, messageID, formatBox("نرد", [`النتيجة: ${Math.floor(Math.random() * 6) + 1} 🎲`])); return true; }
    if (clean === "6") { sess.step = "WAIT_LOVE"; safeSend(api, threadID, messageID, formatBox("نسبة الحب", ["أرسل اسمين ❤️"])); return true; }
    if (clean === "7") { const b = getBankUser(senderID); menuSessions.delete(sessionKey); safeSend(api, threadID, messageID, formatBox("البنك", [`رصيدك: ${b.balance}`, `حالتك: ${getWealthStatus(b.balance)}`])); return true; }
    if (clean === "8") {
      const b = getBankUser(senderID);
      const now = Date.now();
      menuSessions.delete(sessionKey);
      if (now - b.lastDaily < 86400000) { safeSend(api, threadID, messageID, formatBox("هدية يومية", ["أخذت هديتك اليوم ⏳"], "judge")); return true; }
      const gift = Math.floor(Math.random() * 90) + 20;
      b.balance += gift; b.lastDaily = now; saveBankStore();
      safeSend(api, threadID, messageID, formatBox("هدية يومية", [`حصلت على ${gift} | رصيدك: ${b.balance}`]));
      return true;
    }
    if (clean === "9") { sess.step = "WAIT_WORK_MINE"; safeSend(api, threadID, messageID, formatBox("عمل يومي", WORK_MINES.map((m) => `${m.id}_${m.ar} ${m.flag}`))); return true; }
  }

  if (sess.step === "WAIT_RPS") { menuSessions.delete(sessionKey); safeSend(api, threadID, messageID, formatBox("حجرة ورقة مقص", [`أنت: ${clean} | ريزي: ${Math.floor(Math.random() * 3) + 1}`])); return true; }
  if (sess.step === "WAIT_LOVE") { menuSessions.delete(sessionKey); safeSend(api, threadID, messageID, formatBox("نسبة الحب", [clean, `${Math.floor(Math.random() * 101)}% ❤️`])); return true; }
  if (sess.step === "WAIT_WORK_MINE") {
    menuSessions.delete(sessionKey);
    const b = getBankUser(senderID);
    const gain = Math.floor(Math.random() * 60) + 25;
    b.balance += gain; saveBankStore();
    safeSend(api, threadID, messageID, formatBox("عمل يومي", [`حصلت على ${gain} | رصيدك: ${b.balance}`]));
    return true;
  }

  if (sess.step === "EX_MENU") {
    menuSessions.delete(sessionKey);
    const qMap = { "1": "photo", "2": "wallpaper", "3": "anime", "4": "avatar", "5": "pinterest" };
    sendImageFromSearch(api, threadID, messageID, qMap[clean] || clean, "التطبيقات");
    return true;
  }

  if (sess.step === "PRAYER_MENU") {
    menuSessions.delete(sessionKey);
    if (clean === "1") { safeSend(api, threadID, messageID, buildPrayerTimesText()); return true; }
    if (clean === "2") { safeSend(api, threadID, messageID, buildNextPrayerText()); return true; }
    if (clean === "3") { safeSend(api, threadID, messageID, formatBox("أذكار الصباح", MORNING_ADHKAR)); return true; }
    if (clean === "4") { safeSend(api, threadID, messageID, formatBox("أذكار المساء", EVENING_ADHKAR)); return true; }
    if (clean === "5") { safeSend(api, threadID, messageID, formatBox("آية عشوائية", [pickRandom(AYAHS)])); return true; }
    if (clean === "6") { safeSend(api, threadID, messageID, formatBox("حديث عشوائي", [pickRandom(HADITHS)])); return true; }
  }

  return false;
}

function attachBotListeners(api) {
  try {
    api.setOptions({ listenEvents: true, selfListen: false, updatePresence: false });
  } catch (_) {}
  console.log(`\x1b[32m✅ ${BOT_HEADER} شغّال ومتصل بنجاح!\x1b[0m`);

  api.listenMqtt((listenErr, event) => {
    if (listenErr) {
      console.error("خطأ في الاستماع:", listenErr);
      return;
    }
    if (!event) return;

    const threadID = String(event.threadID || "");
    const senderID = String(event.senderID || "");
    const sessionKey = `${threadID}:${senderID}`;

    if (event.logMessageType === "log:subscribe" && event.logMessageData && event.logMessageData.addedParticipants) {
      const banSet = getBanSet(threadID);
      for (const p of event.logMessageData.addedParticipants) {
        const uid = String(p.userFbId || "");
        if (uid && banSet.has(uid) && typeof api.removeUserFromGroup === "function") {
          api.removeUserFromGroup(uid, threadID, () => {});
        }
      }
      return;
    }

    if (event.logMessageType === "log:thread-name") {
      const prot = getThreadProt(threadID);
      if (prot.name && event.logMessageData && event.logMessageData.name !== prot.name && typeof api.setTitle === "function") {
        api.setTitle(prot.name, threadID, () => {});
      }
      return;
    }

    if (!event.body) return;
    if (event.type !== "message" && event.type !== "message_reply") return;

    const mid = String(event.messageID || "");
    if (mid && seenMessages.has(mid)) return;
    if (mid) {
      seenMessages.add(mid);
      if (seenMessages.size > 5000) seenMessages.clear();
    }

    const text = String(event.body).trim();
    const messageID = event.messageID;

    if (mutedThreads.has(threadID) && !isAdminOrDev(senderID)) return;

    if (event.type === "message_reply" && event.messageReply) {
      const pending = cosplayReplies.get(event.messageReply.messageID);
      if (pending && String(senderID) === String(pending.author)) {
        return handleCosplayReply(api, event);
      }
    }

    if (!text.startsWith(PREFIX)) {
      const gState = guessGames.get(sessionKey);
      if (gState && /^\d+$/.test(text)) {
        const num = Number(text);
        gState.tries += 1;
        if (num === gState.target) {
          guessGames.delete(sessionKey);
          return safeSend(api, threadID, messageID, formatBox("تخمين الرقم", [`برافو! الرقم هو ${num} بعد ${gState.tries} محاولات.`], "happy"));
        }
        return safeSend(api, threadID, messageID, formatBox("تخمين الرقم", [num < gState.target ? "أكبر شوي ⬆️" : "أصغر شوي ⬇️"], "judge"));
      }

      const xo = xoGames.get(sessionKey);
      if (xo && /^[1-9]$/.test(text)) {
        const idx = Number(text) - 1;
        if (xo.board[idx]) return safeSend(api, threadID, messageID, formatBox("اكس او 𝐗𝐎", ["المكان مشغول."], "judge"));
        xo.board[idx] = "X";
        let win = checkXoWinner(xo.board);
        if (!win) {
          const empty = xo.board.map((v, i) => (v ? null : i)).filter((v) => v !== null);
          if (empty.length) xo.board[pickRandom(empty)] = "O";
          win = checkXoWinner(xo.board);
        }
        if (win) {
          xoGames.delete(sessionKey);
          const msg = win === "X" ? "فزت عليّ! 🎉" : win === "O" ? "غلبتك هالمرة! 😉" : "تعادل لطيف! 🤝";
          return safeSend(api, threadID, messageID, formatBox("اكس او 𝐗𝐎", [renderXoBoard(xo.board), msg], win === "O" ? "judge" : "happy"));
        }
        return safeSend(api, threadID, messageID, formatBox("اكس او 𝐗𝐎", [renderXoBoard(xo.board), "دورك (1-9):"], "happy"));
      }

      const qBank = quizGames.get(threadID);
      if (qBank && text === qBank.answer) {
        quizGames.delete(threadID);
        const bank = getBankUser(senderID);
        bank.balance += 10;
        saveBankStore();
        return safeSend(api, threadID, messageID, formatBox("اسئلة 𝐐𝐔𝐄𝐒𝐓𝐈𝐎𝐍𝐒", [`إجابة صحيحة: ${qBank.label}`, `+10 عملات (رصيدك: ${bank.balance})`], "happy"));
      }

      if (handleSessionInput(api, event, sessionKey, text)) return;
      return;
    }

    const parts = text.slice(PREFIX.length).trim().split(/\s+/);
    const command = normalizeText(parts[0] || "");
    const args = parts.slice(1);

    if (["اوامر", "قائمة", "menu", "help", "بوت", "ping"].includes(command)) {
      menuSessions.set(sessionKey, { step: "MAIN" });
      return safeSend(api, threadID, messageID, mainMenuText());
    }
    if (["زخرفة", "زخرف", "ديكور"].includes(command)) {
      if (args.length) return safeSend(api, threadID, messageID, formatBox("زخرفة اسم 𝐍𝐀𝐌𝐄 𝐃𝐄𝐂𝐎𝐑", [decorName(cleanSearchQuery(args.join(" ")))], "happy"));
      menuSessions.set(sessionKey, { step: "DECOR_MENU" });
      return safeSend(api, threadID, messageID, decorMenuText());
    }
    if (["الالعاب", "العاب", "العابي", "games"].includes(command)) {
      menuSessions.set(sessionKey, { step: "GAMES_MENU" });
      return safeSend(api, threadID, messageID, gamesMenuText());
    }
    if (["التطبيقات", "تطبيقات", "صور", "صورة", "بنترست"].includes(command)) {
      if (args.length) return sendImageFromSearch(api, threadID, messageID, args.join(" "), command === "بنترست" ? "بنترست 𝐏𝐈𝐍𝐓𝐄𝐑𝐄𝐒𝐓" : "صورة 𝐏𝐇𝐎𝐓𝐎");
      menuSessions.set(sessionKey, { step: "EX_MENU" });
      return safeSend(api, threadID, messageID, exhibitionMenuText());
    }
    if (["الصلاة", "الصلاه", "مواقيت", "اذكار"].includes(command)) {
      menuSessions.set(sessionKey, { step: "PRAYER_MENU" });
      return safeSend(api, threadID, messageID, prayerMenuText());
    }
    if (["الادمن", "ادمن", "admin"].includes(command)) {
      return safeSend(api, threadID, messageID, adminMenuText());
    }
    if (["المطورين", "مطورين", "developers"].includes(command)) {
      return safeSend(api, threadID, messageID, devsMenuText());
    }
    if (command === "المطور" || command === "مطور") {
      const dev = DEVELOPERS[0];
      return safeSend(api, threadID, messageID, formatBox("المطور 𝐃𝐄𝐕𝐄𝐋𝐎𝐏𝐄𝐑", [`الاسم: ${dev.name}`, `الرابط: ${dev.url}`], "happy"));
    }
    if (command === "تواصل") {
      const dev = DEVELOPERS[0];
      return safeSend(api, threadID, messageID, formatBox("تواصل مع المطور", [`تواصل مباشرة: ${dev.url}`], "happy"));
    }
    if (command === "ابلاغ") {
      const dev = DEVELOPERS[0];
      return safeSend(api, threadID, messageID, formatBox("إبلاغ عن خطأ", [`أرسل تفاصيل الخطأ للمطور: ${dev.url}`], "sad"));
    }
    if (command === "اقتراح") {
      const dev = DEVELOPERS[0];
      return safeSend(api, threadID, messageID, formatBox("اقتراح", [`أرسل اقتراحك للمطور: ${dev.url}`], "happy"));
    }
    if (command === "الاصدار" || command === "اصدار") {
      return safeSend(api, threadID, messageID, formatBox("إصدار البوت 𝐕𝐄𝐑𝐒𝐈𝐎𝐍", [`الإصدار: ${BOT_VERSION}`, "الحالة: متصل ✅"], "happy"));
    }
    if (command === "المجموعات" || command === "مجموعات") {
      if (!isDev(senderID)) return safeSend(api, threadID, messageID, formatBox("صلاحيات", ["هذا الأمر للمطور فقط."], "judge"));
      if (typeof api.getThreadList !== "function") return safeSend(api, threadID, messageID, formatBox("المجموعات", ["غير مدعوم."], "sad"));
      return api.getThreadList(20, null, ["INBOX", "PENDING"], (err, list) => {
        if (err || !Array.isArray(list)) return safeSend(api, threadID, messageID, formatBox("المجموعات", ["تعذر جلب القائمة."], "sad"));
        const rows = list.map((t, i) => `${i + 1}. ${t.name || "بدون اسم"} (${t.threadID})`);
        safeSend(api, threadID, messageID, formatBox("قائمة المجموعات 𝐆𝐑𝐎𝐔𝐏𝐒 𝐋𝐈𝐒𝐓", rows.length ? rows : ["لا توجد مجموعات."], "happy"));
      });
    }
    if (command === "البنك" || command === "بنك") {
      const b = getBankUser(senderID);
      return safeSend(api, threadID, messageID, formatBox("البنك 𝐁𝐀𝐍𝐊", [`رصيدك: ${b.balance}`, `حالتك: ${getWealthStatus(b.balance)}`], "happy"));
    }
    if (command === "هدية") {
      const b = getBankUser(senderID);
      const now = Date.now();
      if (now - b.lastDaily < 86400000) return safeSend(api, threadID, messageID, formatBox("هدية يومية", ["أخذت هديتك اليوم ⏳"], "judge"));
      const gift = Math.floor(Math.random() * 90) + 20;
      b.balance += gift; b.lastDaily = now; saveBankStore();
      return safeSend(api, threadID, messageID, formatBox("هدية يومية", [`حصلت على ${gift} | رصيدك: ${b.balance}`], "happy"));
    }
    if (command === "عمل") {
      const b = getBankUser(senderID);
      const gain = Math.floor(Math.random() * 60) + 25;
      b.balance += gain; saveBankStore();
      return safeSend(api, threadID, messageID, formatBox("عمل يومي", [`حصلت على ${gain} | رصيدك: ${b.balance}`], "happy"));
    }
    if (command === "كوسبلاي") {
      return safeSend(api, threadID, messageID, formatBox("كوسبلاي", ["رد على هذه الرسالة بـ [صورة] أو [مقطع]"], "happy"), {}, (err, info) => {
        if (!err && info && info.messageID) cosplayReplies.set(info.messageID, { author: senderID });
      });
    }
    if (command === "طرد") {
      if (!isAdminOrDev(senderID)) return safeSend(api, threadID, messageID, formatBox("صلاحيات", ["هذا الأمر للأدمن والمطور فقط."], "judge"));
      const target = args[0] || (event.messageReply && event.messageReply.senderID);
      if (!target || typeof api.removeUserFromGroup !== "function") return safeSend(api, threadID, messageID, formatBox("طرد", ["حدد المستخدم أو رد على رسالته."], "judge"));
      return api.removeUserFromGroup(target, threadID, (err) => {
        safeSend(api, threadID, messageID, formatBox("طرد 𝐊𝐈𝐂𝐊", [err ? "فشل الطرد." : "تم الطرد بنجاح."], err ? "sad" : "happy"));
      });
    }
    if (command === "حظر") {
      if (!isAdminOrDev(senderID)) return safeSend(api, threadID, messageID, formatBox("صلاحيات", ["هذا الأمر للأدمن والمطور فقط."], "judge"));
      const target = args[0] || (event.messageReply && event.messageReply.senderID);
      if (!target) return safeSend(api, threadID, messageID, formatBox("حظر", ["أرسل الآيدي أو رد على رسالة العضو."], "judge"));
      getBanSet(threadID).add(String(target));
      if (typeof api.removeUserFromGroup === "function") api.removeUserFromGroup(target, threadID, () => {});
      return safeSend(api, threadID, messageID, formatBox("حظر 𝐁𝐀𝐍", [`تم حظر ${target} من المجموعة.`], "judge"));
    }
    if (command === "فكحظر") {
      if (!isAdminOrDev(senderID)) return safeSend(api, threadID, messageID, formatBox("صلاحيات", ["هذا الأمر للأدمن والمطور فقط."], "judge"));
      const target = args[0];
      if (!target) return safeSend(api, threadID, messageID, formatBox("فك حظر", ["أرسل الآيدي."], "judge"));
      getBanSet(threadID).delete(String(target));
      return safeSend(api, threadID, messageID, formatBox("فك حظر 𝐔𝐍𝐁𝐀𝐍", [`تم فك الحظر عن ${target}.`], "happy"));
    }
    if (command === "كتم") {
      if (!isAdminOrDev(senderID)) return safeSend(api, threadID, messageID, formatBox("صلاحيات", ["هذا الأمر للأدمن والمطور فقط."], "judge"));
      mutedThreads.add(threadID);
      return safeSend(api, threadID, messageID, formatBox("كتم 𝐌𝐔𝐓𝐄", ["تم كتم المجموعة."], "judge"));
    }
    if (command === "فككتم") {
      if (!isAdminOrDev(senderID)) return safeSend(api, threadID, messageID, formatBox("صلاحيات", ["هذا الأمر للأدمن والمطور فقط."], "judge"));
      mutedThreads.delete(threadID);
      return safeSend(api, threadID, messageID, formatBox("فك كتم 𝐔𝐍𝐌𝐔𝐓𝐄", ["تم إلغاء الكتم."], "happy"));
    }
    if (command === "تثبيت") {
      if (!isAdminOrDev(senderID)) return safeSend(api, threadID, messageID, formatBox("صلاحيات", ["هذا الأمر للأدمن والمطور فقط."], "judge"));
      const targetMsg = (event.messageReply && event.messageReply.messageID) || messageID;
      if (typeof api.pinMessage === "function") {
        api.pinMessage(targetMsg, threadID, (err) => {
          safeSend(api, threadID, messageID, formatBox("تثبيت 𝐏𝐈𝐍", [err ? "غير مدعوم." : "تم التثبيت."], err ? "sad" : "happy"));
        });
        return;
      }
      return safeSend(api, threadID, messageID, formatBox("تثبيت 𝐏𝐈𝐍", ["غير مدعوم في نسخة FCA الحالية."], "sad"));
    }
    if (command === "حذف") {
      if (!isAdminOrDev(senderID)) return safeSend(api, threadID, messageID, formatBox("صلاحيات", ["هذا الأمر للأدمن والمطور فقط."], "judge"));
      const targetMsg = event.messageReply && event.messageReply.messageID;
      if (!targetMsg || typeof api.unsendMessage !== "function") return safeSend(api, threadID, messageID, formatBox("حذف", ["رد على رسالة البوت لحذفها."], "judge"));
      return api.unsendMessage(targetMsg, (err) => {
        safeSend(api, threadID, messageID, formatBox("حذف 𝐃𝐄𝐋𝐄𝐓𝐄", [err ? "تعذر الحذف." : "تم الحذف."], err ? "sad" : "happy"));
      });
    }
    if (command === "منشن" || command === "منشنالكل") {
      if (!isAdminOrDev(senderID)) return safeSend(api, threadID, messageID, formatBox("صلاحيات", ["هذا الأمر للأدمن والمطور فقط."], "judge"));
      if (typeof api.getThreadInfo !== "function") return;
      return api.getThreadInfo(threadID, (err, info) => {
        if (err || !info || !Array.isArray(info.participantIDs)) return;
        const mentions = info.participantIDs.map((id) => ({ tag: "@الكل", id: String(id) }));
        api.sendMessage({ body: formatBox("منشن الكل 𝐌𝐄𝐍𝐓𝐈𝐎𝐍 𝐀𝐋𝐋", ["نداء للجميع!"], "happy"), mentions }, threadID);
      });
    }
    if (command === "حمايةالاسم") {
      if (!isAdminOrDev(senderID)) return safeSend(api, threadID, messageID, formatBox("صلاحيات", ["هذا الأمر للأدمن والمطور فقط."], "judge"));
      const prot = getThreadProt(threadID);
      if (prot.name) { prot.name = null; return safeSend(api, threadID, messageID, formatBox("حماية الاسم", ["تم إيقاف الحماية."], "happy")); }
      if (typeof api.getThreadInfo === "function") {
        api.getThreadInfo(threadID, (err, info) => {
          prot.name = (info && info.threadName) || BOT_HEADER;
          safeSend(api, threadID, messageID, formatBox("حماية الاسم", [`تم التفعيل: ${prot.name}`], "happy"));
        });
      }
      return;
    }
    if (command === "حمايةالوصف") {
      if (!isAdminOrDev(senderID)) return safeSend(api, threadID, messageID, formatBox("صلاحيات", ["هذا الأمر للأدمن والمطور فقط."], "judge"));
      const prot = getThreadProt(threadID);
      prot.desc = prot.desc ? null : (args.join(" ") || `محمي بواسطة ${BOT_NAME_AR}`);
      return safeSend(api, threadID, messageID, formatBox("حماية الوصف", [prot.desc ? `تم التفعيل: ${prot.desc}` : "تم الإيقاف."], "happy"));
    }
    if (command === "حمايةالصورة" || command === "حمايةالكنيات") {
      if (!isAdminOrDev(senderID)) return safeSend(api, threadID, messageID, formatBox("صلاحيات", ["هذا الأمر للأدمن والمطور فقط."], "judge"));
      const prot = getThreadProt(threadID);
      if (command === "حمايةالصورة") prot.photo = !prot.photo;
      else prot.nickname = !prot.nickname;
      return safeSend(api, threadID, messageID, formatBox("حماية المجموعة", ["تم تحديث الحالة."], "happy"));
    }
    if (command === "برج") {
      let player = towerPlayers.get(sessionKey);
      if (!player) { player = createPlayer(senderID); towerPlayers.set(sessionKey, player); }
      else if (!player.monster && !player.awaitingDecision) player.monster = spawnMonster(player.floor);
      if (player.awaitingDecision) return safeSend(api, threadID, messageID, formatBox("البرج", ["اختر /التالي أو /استراحة"], "happy"));
      return safeSend(api, threadID, messageID, formatMonsterStatus(player));
    }
    if (["هجوم", "قدرة", "مهارة"].includes(command)) {
      const p = towerPlayers.get(sessionKey);
      if (!p || !p.monster) return safeSend(api, threadID, messageID, formatBox("البرج", ["ابدأ القتال أولاً عبر /برج"], "judge"));
      const cost = command === "هجوم" ? 0 : command === "قدرة" ? 10 : 20;
      if (p.energy < cost) return safeSend(api, threadID, messageID, formatBox("البرج", ["طاقتك غير كافية!"], "sad"));
      p.energy -= cost;
      const mult = command === "هجوم" ? 1 : command === "قدرة" ? 1.5 : 2.2;
      const dmg = Math.floor((14 + p.level * 4 + getTitleBonus(p)) * mult);
      p.monster.hp = Math.max(0, p.monster.hp - dmg);
      if (p.monster.hp <= 0) return safeSend(api, threadID, messageID, handleTowerVictory(p));
      return safeSend(api, threadID, messageID, runMonsterCounter(p, [`ألحقت ${dmg} ضرر بـ ${p.monster.name}!`]));
    }
    if (command === "جرعة") {
      const p = towerPlayers.get(sessionKey);
      if (!p) return safeSend(api, threadID, messageID, formatBox("البرج", ["ابدأ عبر /برج أولاً."], "judge"));
      if (p.potions <= 0) return safeSend(api, threadID, messageID, formatBox("البرج", ["ما عندك جرعات!"], "sad"));
      p.potions -= 1; p.hp = Math.min(p.maxHp, p.hp + 45);
      return safeSend(api, threadID, messageID, formatBox("البرج", [`صحتك الآن ${p.hp}/${p.maxHp}`], "happy"));
    }
    if (command === "التالي") {
      const p = towerPlayers.get(sessionKey);
      if (!p || !p.awaitingDecision) return safeSend(api, threadID, messageID, formatBox("البرج", ["لا يوجد طابق جاهز."], "judge"));
      p.awaitingDecision = false; p.floor = Math.min(100, p.floor + 1); p.monster = spawnMonster(p.floor);
      return safeSend(api, threadID, messageID, formatMonsterStatus(p));
    }
    if (command === "استراحة") {
      const p = towerPlayers.get(sessionKey);
      if (!p) return safeSend(api, threadID, messageID, formatBox("البرج", ["ابدأ عبر /برج أولاً."], "judge"));
      p.hp = p.maxHp; p.energy = p.maxEnergy;
      return safeSend(api, threadID, messageID, formatBox("البرج", ["استرحت ورجعت كامل صحتك وطاقتك!"], "happy"));
    }
    if (command === "متجر") {
      const p = towerPlayers.get(sessionKey);
      if (!p) return safeSend(api, threadID, messageID, formatBox("البرج", ["ابدأ عبر /برج أولاً."], "judge"));
      const bank = getBankUser(senderID);
      if (args[0] === "جرعة") {
        if (bank.balance < 30) return safeSend(api, threadID, messageID, formatBox("متجر البرج", ["تحتاج 30 عملة في البنك."], "sad"));
        bank.balance -= 30; p.potions += 1; saveBankStore();
        return safeSend(api, threadID, messageID, formatBox("متجر البرج", [`اشتريت جرعة! جرعاتك: ${p.potions}`], "happy"));
      }
      return safeSend(api, threadID, messageID, formatBox("متجر البرج", [`رصيد البنك: ${bank.balance} | جرعاتك: ${p.potions}`, "للشراء: /متجر جرعة"], "happy"));
    }

    return safeSend(api, threadID, messageID, formatBox("تنبيه", ["ما عرفت هالأمر، اكتب /اوامر للقائمة ✨"], "judge"));
  });
}

if (!login) {
  console.warn("⚠️ لم يتم العثور على أي مكتبة FCA مثبتة حالياً؛ السيرفر سيبقى شغالاً بدون إسقاط الحاوية.");
} else if (!Array.isArray(appState) || appState.length === 0) {
  console.warn("⚠️ APPSTATE_JSON أو appstate.json غير موجود أو غير صالح.");
} else {
  login({ appState }, (err, api) => {
    if (err) {
      console.error("\x1b[31m❌ فشل تسجيل الدخول:\x1b[0m", err);
      return;
    }
    attachBotListeners(api);
  });
}
