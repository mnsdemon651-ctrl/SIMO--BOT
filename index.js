const fs = require("fs");
const path = require("path");
const axios = require("axios");
const express = require("express");

process.on("unhandledRejection", (reason) => {
  const msg = reason && reason.message ? reason.message : String(reason);
  if (msg.includes("MessageID should be of type string")) {
    console.warn("[FCA WARNING]", msg);
    return;
  }
  console.error("[UNHANDLED REJECTION]", reason);
});

process.on("uncaughtException", (err) => {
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

const BOT_VERSION = "v2.5.0";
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
      if (err) console.error("[SEND ERROR]", (err && err.message) || err);
      if (typeof callback === "function") callback(err, info);
    });
    if (res && typeof res.catch === "function") {
      res.catch((e) => {
        const msg = (e && e.message) || String(e);
        if (!msg.includes("MessageID should be of type string")) {
          console.error("[SEND PROMISE ERR]", msg);
        }
      });
    }
    return res;
  } catch (err) {
    console.error("[SAFE_SEND CATCH]", (err && err.message) || err);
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
    .replace(/ة/g, "ه");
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
  a: "𝔞", b: "𝔟", c: "𝔠", d: "𝔡", e: "𝔢", f: "𝔣", g: "𝔤", h: "𝔥", i: "𝔦", j: "𝔧", k: "𝔨", l: "𝔩", m: "𝔪",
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
    "1_طرد 𝐊𝐈𝐂𝐊 (🚫) (طرد شخص من المجموعة)",
    "2_حظر 𝐁𝐀𝐍 (⛔) (حظر لاعب كل ما يدخل للمجموعة ينطرد)",
    "3_فك حظر 𝐔𝐍𝐁𝐀𝐍 (✅) (فك حظر شخص كي يستطيع دخول المجموعة)",
    "4_كتم 𝐌𝐔𝐓𝐄 (🔇) (البوت لا يرد على الاعضاء فقط على الادمن و المطور)",
    "5_فك كتم 𝐔𝐍𝐌𝐔𝐓𝐄 (🔊) (إلغاء الكتم)",
    "6_تثبيت 𝐏𝐈𝐍 (📌) (تثبيت رسالة في الغروب)",
    "7_حذف رسالة 𝐃𝐄𝐋𝐄𝐓𝐄 (🗑️) (حذف رسالة ارسلها البوت)",
    "8_منشن الكل 𝐌𝐄𝐍𝐓𝐈𝐎𝐍 𝐀𝐋𝐋 (📢) (منشن لجميع من في المجموعة)",
    "9_حماية الاسم 𝐍𝐀𝐌𝐄 𝐏𝐑𝐎𝐓𝐄𝐂𝐓𝐈𝐎𝐍 (🛡️) (حماية اسم الغروب من التغيير)",
    "10_حماية الصورة 𝐏𝐇𝐎𝐓𝐎 𝐏𝐑𝐎𝐓𝐄𝐂𝐓𝐈𝐎𝐍 (🖼️) (حماية صورة مجموعة المسنجر من تغيير)",
    "11_حماية الوصف 𝐃𝐄𝐒𝐂𝐑𝐈𝐏𝐓𝐈𝐎𝐍 𝐏𝐑𝐎𝐓𝐄𝐂𝐓𝐈𝐎𝐍 (📝) (حماية الوصف)",
    "12_حماية الكنيات 𝐍𝐈𝐂𝐊𝐍𝐀𝐌𝐄 𝐏𝐑𝐎𝐓𝐄𝐂𝐓𝐈𝐎𝐍 (🏷️) (حماية كنيات المجموعة من التغيير)",
    "",
    "هذه الأوامر خاصة بالأدمن والمطور فقط."
  ], "judge");
}

function devsMenuText() {
  return formatBox("المطورين 𝐃𝐄𝐕𝐄𝐋𝐎𝐏𝐄𝐑𝐒", [
    "1_المطور 𝐃𝐄𝐕𝐄𝐋𝐎𝐏𝐄𝐑 (👨‍💻) (عرض اسم حساب المطور مع رابط حسابه)",
    "2_تواصل مع المطور 𝐂𝐎𝐍𝐓𝐀𝐂𝐓 (📩) (عرض رابط حساب المطور و طلب دخول و اجراء محادثة معه)",
    "3_إبلاغ عن خطأ 𝐁𝐔𝐆 𝐑𝐄𝐏𝐎𝐑𝐓 (🐛) (إبلاغ عن خطأ وعرض رابط المطور)",
    "4_اقتراح 𝐒𝐔𝐆𝐆𝐄𝐒𝐓𝐈𝐎𝐍 (💡) (اقتراح أمر جديد وعرض رابط المطور)",
    "5_إصدار البوت 𝐕𝐄𝐑𝐒𝐈𝐎𝐍 (🤖) (عرض إصدار البوت وحالته)",
    "6_قائمة المجموعات 𝐆𝐑𝐎𝐔𝐏𝐒 𝐋𝐈𝐒𝐓 (👥) (للمطور فقط: عرض المجموعات وطلبات الانضمام)",
    "",
    "لطلب بيانات المطور أرسل: /المطور أو /تواصل"
  ], "happy");
}

// دوال مساعدة للصور والمواقيت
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
  try {
    const searchUrl = `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&per_page=1`;
    await axios.get(searchUrl, { headers: { "User-Agent": BOT_NAME }, timeout: 10000 }).catch(() => null);

    const repoUrl = "https://api.github.com/repos/HUSSEINHN123/cosplay/contents/images";
    const { data } = await axios.get(repoUrl, { headers: { "User-Agent": BOT_NAME }, timeout: 15000 });
    const files = Array.isArray(data) ? data.filter((f) => /\.(jpg|jpeg|png|gif)$/i.test(f.name)) : [];
    if (!files.length) {
      return safeSend(api, threadID, messageID, formatBox("التطبيقات", [`ما لقيت صور لـ: ${query}`], "sad"));
    }
    const chosen = pickRandom(files);
    tempPath = path.join(process.cwd(), "cache", `${Date.now()}_${chosen.name}`);
    fs.mkdirSync(path.dirname(tempPath), { recursive: true });
    const imgRes = await axios.get(chosen.download_url, { responseType: "arraybuffer", timeout: 20000 });
    fs.writeFileSync(tempPath, Buffer.from(imgRes.data));

    safeSend(
      api,
      threadID,
      messageID,
      formatBox(caption, [`تفضلي/تفضل هذي الصورة 🌸`, `🔍 ${query}`, `🖼️ ${chosen.name}`], "happy"),
      { attachment: fs.createReadStream(tempPath) },
      () => safeUnlink(tempPath)
    );
  } catch (_) {
    safeUnlink(tempPath);
    safeSend(api, threadID, messageID, formatBox("التطبيقات", [`تعذر جلب الصورة لـ: ${query}`], "sad"));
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

// معالجة ردود الكوسبلاي القديمة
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

// معالجة الجلسات الرقمية (القوائم والألعاب الفرعية)
function handleSessionInput(api, event, sessionKey, text) {
  const sess = menuSessions.get(sessionKey);
  if (!sess) return false;
  const { threadID, messageID, senderID } = event;
  const clean = text.trim();

  if (sess.step === "MAIN") {
    if (clean === "1") {
      sess.step = "DECOR_MENU";
      safeSend(api, threadID, messageID, decorMenuText());
      return true;
    }
    if (clean === "2") {
      sess.step = "GAMES_MENU";
      safeSend(api, threadID, messageID, gamesMenuText());
      return true;
    }
    if (clean === "3") {
      sess.step = "EX_MENU";
      safeSend(api, threadID, messageID, exhibitionMenuText());
      return true;
    }
    if (clean === "4") {
      sess.step = "PRAYER_MENU";
      safeSend(api, threadID, messageID, prayerMenuText());
      return true;
    }
    if (clean === "5") {
      menuSessions.delete(sessionKey);
      safeSend(api, threadID, messageID, adminMenuText());
      return true;
    }
    if (clean === "6") {
      menuSessions.delete(sessionKey);
      safeSend(api, threadID, messageID, devsMenuText());
      return true;
    }
  }

  if (sess.step === "DECOR_MENU") {
    if (clean === "1") {
      sess.step = "WAIT_NAME_DECOR";
      safeSend(api, threadID, messageID, formatBox("زخرفة اسم 𝐍𝐀𝐌𝐄 𝐃𝐄𝐂𝐎𝐑", ["أرسل الاسم اللي تحب أزخرفه لك ✨"], "happy"));
      return true;
    }
    if (clean === "2") {
      sess.step = "WAIT_AR_DECOR";
      safeSend(api, threadID, messageID, formatBox("زخرفة عربي 𝐀𝐑𝐀𝐁𝐈𝐂 𝐃𝐄𝐂𝐎𝐑", ["أرسل النص العربي 🖋️"], "happy"));
      return true;
    }
    if (clean === "3") {
      sess.step = "WAIT_EN_DECOR";
      safeSend(api, threadID, messageID, formatBox("زخرفة انجليزي 𝐄𝐍𝐆𝐋𝐈𝐒𝐇 𝐃𝐄𝐂𝐎𝐑", ["Send English text 🔤"], "happy"));
      return true;
    }
    if (clean === "4") {
      menuSessions.delete(sessionKey);
      safeSend(api, threadID, messageID, formatBox("خطوط 𝐅𝐎𝐍𝐓𝐒", [fontsShowcase(BOT_NAME)], "happy"));
      return true;
    }
    if (clean === "5") {
      menuSessions.delete(sessionKey);
      safeSend(api, threadID, messageID, formatBox("رموز 𝐒𝐘𝐌𝐁𝐎𝐋𝐒", [SYMBOLS_PACK], "happy"));
      return true;
    }
  }

  if (sess.step === "WAIT_NAME_DECOR") {
    menuSessions.delete(sessionKey);
    safeSend(api, threadID, messageID, formatBox("زخرفة اسم 𝐍𝐀𝐌𝐄 𝐃𝐄𝐂𝐎𝐑", [decorName(clean)], "happy"));
    return true;
  }
  if (sess.step === "WAIT_AR_DECOR") {
    menuSessions.delete(sessionKey);
    safeSend(api, threadID, messageID, formatBox("زخرفة عربي 𝐀𝐑𝐀𝐁𝐈𝐂 𝐃𝐄𝐂𝐎𝐑", [decorArabic(clean)], "happy"));
    return true;
  }
  if (sess.step === "WAIT_EN_DECOR") {
    menuSessions.delete(sessionKey);
    safeSend(api, threadID, messageID, formatBox("زخرفة انجليزي 𝐄𝐍𝐆𝐋𝐈𝐒𝐇 𝐃𝐄𝐂𝐎𝐑", [decorEnglish(clean)], "happy"));
    return true;
  }

  if (sess.step === "GAMES_MENU") {
    if (clean === "1") {
      sess.step = "WAIT_RPS";
      safeSend(api, threadID, messageID, formatBox("حجرة ورقة مقص 𝐑𝐎𝐂𝐊 𝐏𝐀𝐏𝐄𝐑 𝐒𝐂𝐈𝐒𝐒𝐎𝐑𝐒", [
        "اختر واحداً:",
        "1_حجرة 𝐑𝐎𝐂𝐊 (🪨)",
        "2_ورقة 𝐏𝐀𝐏𝐄𝐑 (📄)",
        "3_مقص 𝐒𝐂𝐈𝐒𝐒𝐎𝐑𝐒 (✂️)",
        "",
        "أرسل الرقم الذي اخترته"
      ], "happy"));
      return true;
    }
    if (clean === "2") {
      const target = Math.floor(Math.random() * 100) + 1;
      guessGames.set(sessionKey, { target, tries: 0 });
      menuSessions.delete(sessionKey);
      safeSend(api, threadID, messageID, formatBox("تخمين الرقم 𝐆𝐔𝐄𝐒𝐒 𝐍𝐔𝐌𝐁𝐄𝐑", [
        "اخترت رقماً من 1 إلى 100 (🔢)",
        "خمن الرقم وأرسله"
      ], "happy"));
      return true;
    }
    if (clean === "3") {
      const board = Array(9).fill(null);
      xoGames.set(sessionKey, { board });
      menuSessions.delete(sessionKey);
      safeSend(api, threadID, messageID, formatBox("اكس او 𝐗𝐎", [
        "أنت 𝐗 (❌) وأنا 𝐎 (⭕)",
        renderXoBoard(board),
        "أرسل رقم المكان الذي تريد اللعب فيه"
      ], "happy"));
      return true;
    }
    if (clean === "4") {
      const item = pickRandom(QUIZ_BANK);
      quizGames.set(String(threadID), item);
      menuSessions.delete(sessionKey);
      safeSend(api, threadID, messageID, formatBox("اسئلة 𝐐𝐔𝐄𝐒𝐓𝐈𝐎𝐍𝐒", [
        "الجواب الصحيح يأخذ 10 عملات في البنك (🪙)",
        item.q,
        ...item.options,
        "أرسل رقم الإجابة الصحيحة."
      ], "happy"));
      return true;
    }
    if (clean === "5") {
      const roll = Math.floor(Math.random() * 6) + 1;
      menuSessions.delete(sessionKey);
      safeSend(api, threadID, messageID, formatBox("نرد 𝐃𝐈𝐂𝐄", ["رميت النرد لك (🎲)", `النتيجة: ${roll}`], "happy"));
      return true;
    }
    if (clean === "6") {
      sess.step = "WAIT_LOVE";
      safeSend(api, threadID, messageID, formatBox("نسبة الحب 𝐋𝐎𝐕𝐄 𝐏𝐄𝐑𝐂𝐄𝐍𝐓𝐀𝐆𝐄", [
        "أرسل اسمين لحساب نسبة الحب بينهما (❤️)",
        "مثال:",
        "@احمد + @سارة"
      ], "happy"));
      return true;
    }
    if (clean === "7") {
      const bank = getBankUser(senderID);
      menuSessions.delete(sessionKey);
      safeSend(api, threadID, messageID, formatBox("البنك 𝐁𝐀𝐍𝐊", [
        `رصيدك: ${bank.balance} عملة (🪙)`,
        `حالتك: ${getWealthStatus(bank.balance)} (🏦)`
      ], "happy"));
      return true;
    }
    if (clean === "8") {
      const bank = getBankUser(senderID);
      const now = Date.now();
      const dayMs = 24 * 60 * 60 * 1000;
      menuSessions.delete(sessionKey);
      if (now - bank.lastDaily < dayMs) {
        const remHours = Math.ceil((dayMs - (now - bank.lastDaily)) / (60 * 60 * 1000));
        safeSend(api, threadID, messageID, formatBox("هدية يومية 𝐃𝐀𝐈𝐋𝐘 𝐆𝐈𝐅𝐓", [`أخذت هديتك اليوم، ارجع بعد ${remHours} ساعة.`], "judge"));
        return true;
      }
      const gift = Math.floor(Math.random() * 90) + 20;
      bank.balance += gift;
      bank.lastDaily = now;
      saveBankStore();
      safeSend(api, threadID, messageID, formatBox("هدية يومية 𝐃𝐀𝐈𝐋𝐘 𝐆𝐈𝐅𝐓", [
        `حصلت على ${gift} عملة (🎁)`,
        "تمت إضافتها إلى البنك 𝐁𝐀𝐍𝐊 (🏦)",
        `رصيدك الآن: ${bank.balance} عملة (🪙)`
      ], "happy"));
      return true;
    }
    if (clean === "9") {
      sess.step = "WAIT_WORK_MINE";
      safeSend(api, threadID, messageID, formatBox("عمل يومي 𝐃𝐀𝐈𝐋𝐘 𝐖𝐎𝐑𝐊", [
        "أين ستعمل في المنجم؟ (⛏️)",
        ...WORK_MINES.map((m) => `${m.id}_${m.ar} ${m.en} (${m.flag})`),
        "أرسل رقم الدولة التي تريد العمل فيها"
      ], "happy"));
      return true;
    }
  }

  if (sess.step === "WAIT_RPS") {
    menuSessions.delete(sessionKey);
    const map = { "1": "حجرة 𝐑𝐎𝐂𝐊 (🪨)", "2": "ورقة 𝐏𝐀𝐏𝐄𝐑 (📄)", "3": "مقص 𝐒𝐂𝐈𝐒𝐒𝐎𝐑𝐒 (✂️)" };
    if (!map[clean]) return false;
    const botIdx = String(Math.floor(Math.random() * 3) + 1);
    let outcome = "تعادل لطيف!";
    let mood = "happy";
    if ((clean === "1" && botIdx === "3") || (clean === "2" && botIdx === "1") || (clean === "3" && botIdx === "2")) {
      outcome = "فزت عليّ! 🎉";
    } else if (clean !== botIdx) {
      outcome = "غلبتك هالمرة! 😉";
      mood = "judge";
    }
    safeSend(api, threadID, messageID, formatBox("حجرة ورقة مقص", [`أنت: ${map[clean]}`, `ريزي بوت: ${map[botIdx]}`, outcome], mood));
    return true;
  }

  if (sess.step === "WAIT_LOVE") {
    menuSessions.delete(sessionKey);
    const pct = Math.floor(Math.random() * 101);
    safeSend(api, threadID, messageID, formatBox("نسبة الحب 𝐋𝐎𝐕𝐄 𝐏𝐄𝐑𝐂𝐄𝐍𝐓𝐀𝐆𝐄", [clean, `النسبة: ${pct}% ❤️`], "happy"));
    return true;
  }

  if (sess.step === "WAIT_WORK_MINE") {
    const mine = WORK_MINES.find((m) => m.id === clean);
    if (!mine) return false;
    menuSessions.delete(sessionKey);
    const bank = getBankUser(senderID);
    const gain = Math.floor(Math.random() * 60) + 25;
    bank.balance += gain;
    bank.lastWork = Date.now();
    saveBankStore();
    safeSend(api, threadID, messageID, formatBox("عمل يومي 𝐃𝐀𝐈𝐋𝐘 𝐖𝐎𝐑𝐊", [
      `عملت اليوم في منجم ${mine.ar} ${mine.en} (${mine.flag})`,
      `حصلت على ${gain} عملة (🪙)`,
      "تمت إضافتها إلى البنك 𝐁𝐀𝐍𝐊 (🏦)",
      `رصيدك الآن: ${bank.balance} عملة (🪙)`
    ], "happy"));
    return true;
  }

  if (sess.step === "EX_MENU") {
    if (clean === "1") {
      sess.step = "WAIT_PHOTO";
      safeSend(api, threadID, messageID, formatBox("صورة 𝐏𝐇𝐎𝐓𝐎", ["اكتب وصف الصورة التي تريدها (🖼️)", "مثال: قطة في الفضاء"], "happy"));
      return true;
    }
    if (clean === "2") {
      sess.step = "WAIT_WALLPAPER";
      safeSend(api, threadID, messageID, formatBox("خلفيات 𝐖𝐀𝐋𝐋𝐏𝐀𝐏𝐄𝐑𝐒", [
        "1_طبيعة 𝐍𝐀𝐓𝐔𝐑𝐄 (🌿)",
        "2_انمي 𝐀𝐍𝐈𝐌𝐄 (🌸)",
        "3_فضاء 𝐒𝐏𝐀𝐂𝐄 (🌌)",
        "4_سيارات 𝐂𝐀𝐑𝐒 (🚗)",
        "5_سوداء 𝐁𝐋𝐀𝐂𝐊 (🖤)",
        "أرسل رقم النوع الذي تريده"
      ], "happy"));
      return true;
    }
    if (clean === "3") {
      menuSessions.delete(sessionKey);
      sendImageFromSearch(api, threadID, messageID, "anime wallpaper", "انمي 𝐀𝐍𝐈𝐌𝐄");
      return true;
    }
    if (clean === "4") {
      sess.step = "WAIT_AVATAR";
      safeSend(api, threadID, messageID, formatBox("افتار 𝐀𝐕𝐀𝐓𝐀𝐑", [
        "1_افتار ولد 𝐁𝐎𝐘 𝐀𝐕𝐀𝐓𝐀𝐑 (👦)",
        "2_افتار بنت 𝐆𝐈𝐑𝐋 𝐀𝐕𝐀𝐓𝐀𝐑 (👧)",
        "3_افتار انمي 𝐀𝐍𝐈𝐌𝐄 𝐀𝐕𝐀𝐓𝐀𝐑 (🌸)",
        "4_افتار حيوانات 𝐀𝐍𝐈𝐌𝐀𝐋𝐒 𝐀𝐕𝐀𝐓𝐀𝐑 (🐱)",
        "أرسل رقم النوع الذي تريده"
      ], "happy"));
      return true;
    }
    if (clean === "5") {
      sess.step = "WAIT_PINTEREST";
      safeSend(api, threadID, messageID, formatBox("بنترست 𝐏𝐈𝐍𝐓𝐄𝐑𝐄𝐒𝐓", ["أرسل الشيء الذي تريد البحث عنه (📌)", "مثال: خلفيات انمي"], "happy"));
      return true;
    }
  }

  if (sess.step === "WAIT_PHOTO") {
    menuSessions.delete(sessionKey);
    sendImageFromSearch(api, threadID, messageID, clean, "صورة 𝐏𝐇𝐎𝐓𝐎");
    return true;
  }
  if (sess.step === "WAIT_WALLPAPER") {
    menuSessions.delete(sessionKey);
    const wp = { "1": "nature", "2": "anime", "3": "space", "4": "cars", "5": "black" }[clean] || "wallpaper";
    sendImageFromSearch(api, threadID, messageID, wp, "خلفيات 𝐖𝐀𝐋𝐋𝐏𝐀𝐏𝐄𝐑𝐒");
    return true;
  }
  if (sess.step === "WAIT_AVATAR") {
    menuSessions.delete(sessionKey);
    const av = { "1": "boy avatar", "2": "girl avatar", "3": "anime avatar", "4": "animals avatar" }[clean] || "avatar";
    sendImageFromSearch(api, threadID, messageID, av, "افتار 𝐀𝐕𝐀𝐓𝐀𝐑");
    return true;
  }
  if (sess.step === "WAIT_PINTEREST") {
    menuSessions.delete(sessionKey);
    sendImageFromSearch(api, threadID, messageID, `pinterest ${clean}`, "بنترست 𝐏𝐈𝐍𝐓𝐄𝐑𝐄𝐒𝐓");
    return true;
  }

  if (sess.step === "PRAYER_MENU") {
    menuSessions.delete(sessionKey);
    if (clean === "1") return safeSend(api, threadID, messageID, buildPrayerTimesText()), true;
    if (clean === "2") return safeSend(api, threadID, messageID, buildNextPrayerText()), true;
    if (clean === "3") return safeSend(api, threadID, messageID, formatBox("أذكار الصباح 𝐌𝐎𝐑𝐍𝐈𝐍𝐆 𝐀𝐃𝐇𝐊𝐀𝐑 (🌅)", MORNING_ADHKAR, "happy")), true;
    if (clean === "4") return safeSend(api, threadID, messageID, formatBox("أذكار المساء 𝐄𝐕𝐄𝐍𝐈𝐍𝐆 𝐀𝐃𝐇𝐊𝐀𝐑 (🌙)", EVENING_ADHKAR, "happy")), true;
    if (clean === "5") return safeSend(api, threadID, messageID, formatBox("آية عشوائية 𝐑𝐀𝐍𝐃𝐎𝐌 𝐀𝐘𝐀𝐇 (📖)", [pickRandom(AYAHS)], "happy")), true;
    if (clean === "6") return safeSend(api, threadID, messageID, formatBox("حديث عشوائي 𝐑𝐀𝐍𝐃𝐎𝐌 𝐇𝐀𝐃𝐈𝐓𝐇 (🤲)", [pickRandom(HADITHS)], "happy")), true;
  }

  return false;
}

function attachBotListeners(api) {
  api.setOptions({ listenEvents: true, selfListen: false, updatePresence: true });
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

    const text = String(event.body).trim();
    const messageID = event.messageID;

    if (mutedThreads.has(threadID) && !isAdminOrDev(senderID)) {
      return;
    }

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
        const hint = num < gState.target ? "أكبر شوي ⬆️" : "أصغر شوي ⬇️";
        return safeSend(api, threadID, messageID, formatBox("تخمين الرقم", [hint], "judge"));
      }

      const xo = xoGames.get(sessionKey);
      if (xo && /^[1-9]$/.test(text)) {
        const idx = Number(text) - 1;
        if (xo.board[idx]) return safeSend(api, threadID, messageID, formatBox("اكس او 𝐗𝐎", ["المكان مشغول، اختاري/اختر رقماً آخر."], "judge"));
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
        return safeSend(api, threadID, messageID, formatBox("اسئلة 𝐐𝐔𝐄𝐒𝐓𝐈𝐎𝐍𝐒", [
          `إجابة صحيحة: ${qBank.label}`,
          `+10 عملات في البنك (رصيدك: ${bank.balance})`
        ], "happy"));
      }

      if (handleSessionInput(api, event, sessionKey, text)) return;

      const norm = normalizeText(text);
      const qGame = quizGames.get(threadID);
      if (qGame && qGame.a && norm === normalizeText(qGame.a)) {
        quizGames.delete(threadID);
        return safeSend(api, threadID, messageID, formatBox("سؤال", [`إجابة صحيحة! الجواب: ${qGame.a}`], "happy"));
      }
      const rGame = guessGames.get(threadID);
      if (rGame && rGame.a && norm === normalizeText(rGame.a)) {
        guessGames.delete(threadID);
        return safeSend(api, threadID, messageID, formatBox("لغز", [`أحسنت! الحل: ${rGame.a}`], "happy"));
      }
      const sGame = scrambleGames.get(threadID);
      if (sGame && norm === normalizeText(sGame.word)) {
        scrambleGames.delete(threadID);
        return safeSend(api, threadID, messageID, formatBox("ترتيب", [`ممتاز! الكلمة: ${sGame.word}`], "happy"));
      }
      const mGame = mathGames.get(threadID);
      if (mGame && text === String(mGame.answer)) {
        mathGames.delete(threadID);
        return safeSend(api, threadID, messageID, formatBox("رياضيات", [`صحيح! الناتج: ${mGame.answer}`], "happy"));
      }
      return;
    }

    const parts = text.slice(PREFIX.length).trim().split(/\s+/);
    const command = normalizeText(parts[0] || "");
    const args = parts.slice(1);

    if (["اوامر", "قائمة", "menu", "help", "بوت", "ping"].includes(command)) {
      menuSessions.set(sessionKey, { step: "MAIN" });
      return safeSend(api, threadID, messageID, mainMenuText());
    }

    if (command === "زخرف" && args.length) {
      return safeSend(api, threadID, messageID, formatBox("زخرفة اسم 𝐍𝐀𝐌𝐄 𝐃𝐄𝐂𝐎𝐑", [decorName(args.join(" "))], "happy"));
    }

    if (command === "صورة" && args.length) {
      return sendImageFromSearch(api, threadID, messageID, args.join(" "), "صورة 𝐏𝐇𝐎𝐓𝐎");
    }
    if (command === "بنترست" && args.length) {
      return sendImageFromSearch(api, threadID, messageID, `pinterest ${args.join(" ")}`, "بنترست 𝐏𝐈𝐍𝐓𝐄𝐑𝐄𝐒𝐓");
    }
    if (command === "كوسبلاي") {
      return safeSend(api, threadID, messageID, formatBox("كوسبلاي", ["رد على هذه الرسالة بـ [صورة] أو [مقطع]"], "happy"), {}, (err, info) => {
        if (!err && info && info.messageID) cosplayReplies.set(info.messageID, { author: senderID });
      });
    }

    if (command === "طرد") {
      if (!isAdminOrDev(senderID)) return safeSend(api, threadID, messageID, formatBox("صلاحيات", ["هذا الأمر للأدمن والمطور فقط."], "judge"));
      const target = args[0] || (event.messageReply && event.messageReply.senderID);
      if (!target || typeof api.removeUserFromGroup !== "function") return safeSend(api, threadID, messageID, formatBox("طرد", ["حددي/حدد المستخدم أو رد على رسالته."], "judge"));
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
      return safeSend(api, threadID, messageID, formatBox("كتم 𝐌𝐔𝐓𝐄", ["تم كتم المجموعة (الرد للأدمن والمطور فقط)."], "judge"));
    }

    if (command === "فككتم") {
      if (!isAdminOrDev(senderID)) return safeSend(api, threadID, messageID, formatBox("صلاحيات", ["هذا الأمر للأدمن والمطور فقط."], "judge"));
      mutedThreads.delete(threadID);
      return safeSend(api, threadID, messageID, formatBox("فك كتم 𝐔𝐍𝐌𝐔𝐓𝐄", ["تم إلغاء الكتم، رجعت أرد على الجميع."], "happy"));
    }

    if (command === "تثبيت") {
      if (!isAdminOrDev(senderID)) return safeSend(api, threadID, messageID, formatBox("صلاحيات", ["هذا الأمر للأدمن والمطور فقط."], "judge"));
      const targetMsg = (event.messageReply && event.messageReply.messageID) || messageID;
      if (typeof api.pinMessage === "function") {
        api.pinMessage(targetMsg, threadID, (err) => {
          safeSend(api, threadID, messageID, formatBox("تثبيت 𝐏𝐈𝐍", [err ? "غير مدعوم في المكتبة." : "تم تثبيت الرسالة."], err ? "sad" : "happy"));
        });
        return;
      }
      return safeSend(api, threadID, messageID, formatBox("تثبيت 𝐏𝐈𝐍", ["التثبيت غير مدعوم في نسخة FCA الحالية."], "sad"));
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
      if (prot.name) {
        prot.name = null;
        return safeSend(api, threadID, messageID, formatBox("حماية الاسم", ["تم إيقاف حماية الاسم."], "happy"));
      }
      if (typeof api.getThreadInfo === "function") {
        api.getThreadInfo(threadID, (err, info) => {
          prot.name = (info && info.threadName) || BOT_HEADER;
          safeSend(api, threadID, messageID, formatBox("حماية الاسم 𝐍𝐀𝐌𝐄 𝐏𝐑𝐎𝐓𝐄𝐂𝐓𝐈𝐎𝐍", [`تم تفعيل حماية الاسم: ${prot.name}`], "happy"));
        });
      }
      return;
    }

    if (command === "حمايةالوصف") {
      if (!isAdminOrDev(senderID)) return safeSend(api, threadID, messageID, formatBox("صلاحيات", ["هذا الأمر للأدمن والمطور فقط."], "judge"));
      const prot = getThreadProt(threadID);
      prot.desc = prot.desc ? null : (args.join(" ") || `محمي بواسطة ${BOT_NAME_AR}`);
      return safeSend(api, threadID, messageID, formatBox("حماية الوصف", [prot.desc ? `تم تفعيل الحماية: ${prot.desc}` : "تم إيقاف الحماية."], "happy"));
    }

    if (command === "حمايةالصورة" || command === "حمايةالكنيات") {
      if (!isAdminOrDev(senderID)) return safeSend(api, threadID, messageID, formatBox("صلاحيات", ["هذا الأمر للأدمن والمطور فقط."], "judge"));
      const prot = getThreadProt(threadID);
      if (command === "حمايةالصورة") prot.photo = !prot.photo;
      else prot.nickname = !prot.nickname;
      return safeSend(api, threadID, messageID, formatBox("حماية المجموعة", ["تم تحديث حالة الحماية."], "happy"));
    }

    if (command === "المطور") {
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
    if (command === "الاصدار") {
      return safeSend(api, threadID, messageID, formatBox("إصدار البوت 𝐕𝐄𝐑𝐒𝐈𝐎𝐍", [`الإصدار: ${BOT_VERSION}`, "الحالة: متصل ✅"], "happy"));
    }
    if (command === "المجموعات") {
      if (!isDev(senderID)) return safeSend(api, threadID, messageID, formatBox("صلاحيات", ["هذا الأمر للمطور فقط."], "judge"));
      if (typeof api.getThreadList !== "function") return safeSend(api, threadID, messageID, formatBox("المجموعات", ["غير مدعوم."], "sad"));
      return api.getThreadList(20, null, ["INBOX", "PENDING"], (err, list) => {
        if (err || !Array.isArray(list)) return safeSend(api, threadID, messageID, formatBox("المجموعات", ["تعذر جلب القائمة."], "sad"));
        const rows = list.map((t, i) => `${i + 1}. ${t.name || "بدون اسم"} (${t.threadID}) [${t.isGroup ? "مجموعة" : "خاص"}]`);
        safeSend(api, threadID, messageID, formatBox("قائمة المجموعات 𝐆𝐑𝐎𝐔𝐏𝐒 𝐋𝐈𝐒𝐓", rows.length ? rows : ["لا توجد مجموعات."], "happy"));
      });
    }

    if (command === "برج") {
      let player = towerPlayers.get(sessionKey);
      if (!player) {
        player = createPlayer(senderID);
        towerPlayers.set(sessionKey, player);
      } else if (!player.monster && !player.awaitingDecision) {
        player.monster = spawnMonster(player.floor);
      }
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
      p.potions -= 1;
      p.hp = Math.min(p.maxHp, p.hp + 45);
      return safeSend(api, threadID, messageID, formatBox("البرج", [`صحتك الآن ${p.hp}/${p.maxHp}`], "happy"));
    }

    if (command === "التالي") {
      const p = towerPlayers.get(sessionKey);
      if (!p || !p.awaitingDecision) return safeSend(api, threadID, messageID, formatBox("البرج", ["لا يوجد طابق جاهز."], "judge"));
      p.awaitingDecision = false;
      p.floor = Math.min(100, p.floor + 1);
      p.monster = spawnMonster(p.floor);
      return safeSend(api, threadID, messageID, formatMonsterStatus(p));
    }

    if (command === "استراحة") {
      const p = towerPlayers.get(sessionKey);
      if (!p) return safeSend(api, threadID, messageID, formatBox("البرج", ["ابدأ عبر /برج أولاً."], "judge"));
      p.hp = p.maxHp;
      p.energy = p.maxEnergy;
      return safeSend(api, threadID, messageID, formatBox("البرج", ["استرحت ورجعت كامل صحتك وطاقتك!"], "happy"));
    }

    if (command === "متجر") {
      const p = towerPlayers.get(sessionKey);
      if (!p) return safeSend(api, threadID, messageID, formatBox("البرج", ["ابدأ عبر /برج أولاً."], "judge"));
      const bank = getBankUser(senderID);
      if (args[0] === "جرعة") {
        if (bank.balance < 30) return safeSend(api, threadID, messageID, formatBox("متجر البرج", ["تحتاج 30 عملة في البنك."], "sad"));
        bank.balance -= 30;
        p.potions += 1;
        saveBankStore();
        return safeSend(api, threadID, messageID, formatBox("متجر البرج", [`اشتريت جرعة! جرعاتك: ${p.potions}`], "happy"));
      }
      return safeSend(api, threadID, messageID, formatBox("متجر البرج", [`رصيد البنك: ${bank.balance} | جرعاتك: ${p.potions}`, "للشراء: /متجر جرعة"], "happy"));
    }

    return safeSend(api, threadID, messageID, mainMenuText());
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
