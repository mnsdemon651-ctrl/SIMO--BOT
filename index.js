const fs = require("fs");
const path = require("path");
const axios = require("axios");
const express = require("express");

const BOT_START_TIME = Date.now();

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
  console.error("[UNHANDLED EXCEPTION]", (err && err.message) || err);
});

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.get("/", (req, res) => {
  res.status(200).send("RIZE BOT is alive and running! ✅");
});

app.listen(PORT, () => {
  console.log(`🌐 خادم الويب شغّال على المنفذ ${PORT}`);
});

const BOT_VERSION = "v4.4.0-AR-COOLDOWN-COMPLETE";
const BOT_NAME = "𝑹𝑰𝒁𝑬 𝑩𝑶𝑻";
const BOT_HEADER = "❀ ࢪيـزي بـوت 𝑹𝑰𝒁𝑬 𝑩𝑶𝑻 ❀";
const BOT_FOOTER = `${BOT_HEADER}\n(๑•ᴗ•๑)♡`;
const DECOR_DIVIDER = "❦ ══════•⊰❂⊱•══════ ❦";
const APPSTATE_PATH = path.join(process.cwd(), "appstate.json");
const DATA_DIR = path.join(process.cwd(), "data");
const BANK_FILE = path.join(DATA_DIR, "bank.json");
const TOWER_FILE = path.join(DATA_DIR, "tower.json");
const REPORTS_FILE = path.join(DATA_DIR, "reports.json");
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

function isAdminConfig(uid) {
  return ADMINS.some((a) => String(a.uid) === String(uid));
}

function isGroupAdmin(api, threadID, uid) {
  return new Promise((resolve) => {
    if (isDev(uid) || isAdminConfig(uid)) return resolve(true);
    if (!api || typeof api.getThreadInfo !== "function") return resolve(false);
    api.getThreadInfo(String(threadID), (err, info) => {
      if (err || !info || !Array.isArray(info.adminIDs)) return resolve(false);
      resolve(info.adminIDs.some((a) => String(a.id || a) === String(uid)));
    });
  });
}

function resolveFcaLogin() {
  const candidates = [
    process.env.FCA_PACKAGE,
    "ws3-fca",
    "fca-horizon-remastered",
    "@dongdev/fca-unofficial",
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

// ==================== قاعدة البيانات واللاعبين ====================
function ensureDataDir() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch (_) {}
}

function loadJsonFile(filePath, fallback = {}) {
  ensureDataDir();
  try {
    if (fs.existsSync(filePath)) return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (_) {}
  return fallback;
}

function saveJsonFile(filePath, data) {
  ensureDataDir();
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
  } catch (_) {}
}

let store = loadJsonFile(BANK_FILE, {});
function saveStore() {
  saveJsonFile(BANK_FILE, store);
}

let reportsData = loadJsonFile(REPORTS_FILE, { bugs: [], suggestions: [], groups: [] });
function saveReports() {
  saveJsonFile(REPORTS_FILE, reportsData);
}

function getUser(uid) {
  const k = String(uid);
  if (!store[k]) {
    store[k] = {
      name: `مستخدم ${k.slice(-4)}`,
      nameFetched: false,
      balance: 0,
      vault: 0,
      level: 1,
      exp: 0,
      titles: [],
      weapons: [],
      shields: [],
      shieldExpiresAt: 0,
      jailUntil: 0,
      lastDaily: 0,
      lastWork: 0,
      lastRobBank: 0,
      cooldowns: {
        work: 0,
        daily: 0,
        robBank: 0,
        tower: 0,
        pvp: 0,
        transfer: 0,
        vaultOps: 0,
        harvest: 0,
        bet: 0,
        steal: 0,
        shopBuy: 0
      },
      farm: { owned: false, level: 0, lastCollect: 0, accumulated: 0 }
    };
  }
  if (!store[k].farm) {
    store[k].farm = { owned: false, level: 0, lastCollect: 0, accumulated: 0 };
  }
  if (!store[k].cooldowns) {
    store[k].cooldowns = {
      work: store[k].lastWork || 0,
      daily: store[k].lastDaily || 0,
      robBank: store[k].lastRobBank || 0,
      tower: 0,
      pvp: 0,
      transfer: 0,
      vaultOps: 0,
      harvest: 0,
      bet: 0,
      steal: 0,
      shopBuy: 0
    };
  }
  return store[k];
}

function syncFbUserName(api, uid, user) {
  if (!api || typeof api.getUserInfo !== "function" || user.nameFetched) return;
  api.getUserInfo(String(uid), (err, info) => {
    if (err || !info || !info[String(uid)]) return;
    const fbName = info[String(uid)].name;
    if (fbName && typeof fbName === "string") {
      user.name = fbName.trim();
      user.nameFetched = true;
      saveStore();
    }
  });
}

function trackGroup(api, threadID) {
  const tid = String(threadID);
  if (!tid || reportsData.groups.some((g) => g.id === tid)) {
    if (api && typeof api.getThreadInfo === "function") {
      api.getThreadInfo(tid, (err, info) => {
        if (!err && info && info.threadName) {
          const existing = reportsData.groups.find((g) => g.id === tid);
          if (existing && existing.name !== info.threadName) {
            existing.name = info.threadName;
            saveReports();
          }
        }
      });
    }
    return;
  }
  reportsData.groups.push({ id: tid, name: `مجموعة ${tid.slice(-4)}` });
  saveReports();
  if (api && typeof api.getThreadInfo === "function") {
    api.getThreadInfo(tid, (err, info) => {
      if (!err && info && info.threadName) {
        const g = reportsData.groups.find((x) => x.id === tid);
        if (g) {
          g.name = info.threadName;
          saveReports();
        }
      }
    });
  }
}

// ==================== متاجر الألقاب والأسلحة والدروع ====================
const TITLES_SHOP = [
  { id: 1, name: "صائد الكنوز", price: 1500, atk: 8, def: 4 },
  { id: 2, name: "فارس الظلام", price: 2500, atk: 12, def: 6 },
  { id: 3, name: "رحالة الفجر", price: 3500, atk: 15, def: 9 },
  { id: 4, name: "حارس الزمرد", price: 5000, atk: 20, def: 14 },
  { id: 5, name: "نصل الهاوية", price: 7000, atk: 26, def: 16 },
  { id: 6, name: "ساحر الشفق", price: 9000, atk: 30, def: 20 },
  { id: 7, name: "شبح الليل", price: 12000, atk: 36, def: 24 },
  { id: 8, name: "تاجر الخزائن", price: 15000, atk: 40, def: 28 },
  { id: 9, name: "مروض الوحوش", price: 18500, atk: 48, def: 32 },
  { id: 10, name: "عاصفة البرج", price: 22000, atk: 55, def: 38 },
  { id: 11, name: "زائر المغارات", price: 26000, atk: 62, def: 44 },
  { id: 12, name: "درع الفجر", price: 30000, atk: 68, def: 56 },
  { id: 13, name: "سيد النجوم", price: 35000, atk: 78, def: 60 },
  { id: 14, name: "كاسر الأقفال", price: 42000, atk: 86, def: 66 },
  { id: 15, name: "روح السيف", price: 50000, atk: 95, def: 72 },
  { id: 16, name: "حامي القلعة", price: 60000, atk: 105, def: 88 },
  { id: 17, name: "أمير الذهب", price: 72000, atk: 118, def: 96 },
  { id: 18, name: "شبح الطوابق", price: 85000, atk: 132, def: 108 },
  { id: 19, name: "عراف الزمرد", price: 100000, atk: 148, def: 120 },
  { id: 20, name: "قاهر الزعماء", price: 120000, atk: 168, def: 136 },
  { id: 21, name: "إمبراطور الرماد", price: 145000, atk: 188, def: 154 },
  { id: 22, name: "ملك الخزنة", price: 175000, atk: 210, def: 172 },
  { id: 23, name: "سليل القمر", price: 210000, atk: 234, def: 192 },
  { id: 24, name: "صانع المعجزات", price: 250000, atk: 262, def: 214 },
  { id: 25, name: "أسطورة البرج", price: 300000, atk: 292, def: 242 },
  { id: 26, name: "فارس الأبدية", price: 360000, atk: 326, def: 272 },
  { id: 27, name: "حاكم العوالم", price: 430000, atk: 366, def: 308 },
  { id: 28, name: "نجم السماء", price: 520000, atk: 412, def: 348 },
  { id: 29, name: "عظيم الريزي", price: 650000, atk: 470, def: 400 },
  { id: 30, name: "إله البرج", price: 850000, atk: 545, def: 470 },
  { id: 31, name: "أسطورة ما وراء الحدود", price: 1100000, atk: 650, def: 560 }
];

const WEAPONS_SHOP = [
  { id: 1, key: "ump", name: "رشاش UMP", price: 8500, power: 45 },
  { id: 2, key: "abyss_blade", name: "نصل الهاوية", price: 22000, power: 95 },
  { id: 3, key: "armored_sword", name: "السيف المدرع", price: 52000, power: 185 },
  { id: 4, key: "emerald_reaper", name: "منجل الزمرد", price: 135000, power: 360 }
];

const SHIELDS_SHOP = [
  { id: 1, key: "sky_heart", name: "القلب السماوي", price: 16000, protectPct: 25, hours: 3, power: 50 },
  { id: 2, key: "dark_shield", name: "درع الظلام", price: 48000, protectPct: 60, hours: 4, power: 130 },
  { id: 3, key: "sovereign_ward", name: "حاجز السيادة", price: 115000, protectPct: 115, hours: 5, power: 280 }
];

const JOBS_LIST = [
  { id: 1, name: "منجم السعودية 𝐒𝐀𝐔𝐃𝐈 𝐀𝐑𝐀𝐁𝐈𝐀 (🇸🇦)", payMin: 600, payMax: 1500 },
  { id: 2, name: "حداد أسلحة", payMin: 2800, payMax: 4500 },
  { id: 3, name: "مستكشف مغارات", payMin: 5000, payMax: 8500 }
];

function calcPower(u) {
  let p = (u.level || 1) * 15;
  for (const wName of u.weapons || []) {
    const w = WEAPONS_SHOP.find((x) => x.name === wName);
    if (w) p += w.power;
  }
  for (const sName of u.shields || []) {
    const s = SHIELDS_SHOP.find((x) => x.name === sName);
    if (s) p += s.power;
  }
  for (const tName of u.titles || []) {
    const t = TITLES_SHOP.find((x) => x.name === tName);
    if (t) p += t.atk + t.def;
  }
  return p;
}

function addExpAndLevel(u, expGain) {
  u.exp = (u.exp || 0) + expGain;
  let bonusCoins = 0;
  let leveledUp = 0;
  while (u.level < 99) {
    const needed = u.level * 1000;
    if (u.exp < needed) break;
    u.exp -= needed;
    u.level += 1;
    leveledUp += 1;
    bonusCoins += 500 * u.level;
  }
  if (u.level >= 99) {
    u.level = 99;
    u.exp = Math.min(u.exp, 0);
  }
  u.balance += bonusCoins;
  return { leveledUp, bonusCoins };
}

function updateFarm(u) {
  const f = u.farm;
  if (!f || !f.owned || f.level <= 0) return;
  const now = Date.now();
  const hourMs = 3600 * 1000;
  const ratePerHour = f.level === 1 ? 500 : f.level === 2 ? 1000 : 2000;
  const maxCap = ratePerHour * 6;
  if (!f.lastCollect) f.lastCollect = now;
  const elapsedHours = Math.floor((now - f.lastCollect) / hourMs);
  if (elapsedHours > 0) {
    const gain = Math.min(maxCap - f.accumulated, elapsedHours * ratePerHour);
    if (gain > 0) f.accumulated += gain;
    f.lastCollect += elapsedHours * hourMs;
  }
}

function wealthStatus(balance) {
  if (balance >= 50000) return "غني";
  if (balance >= 10000) return "متوسط";
  return "فقير";
}

function formatDuration(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${h}س ${m}د ${s}ث`;
}

// ==================== نظام الكولداون الثابت والديناميكي ====================
function getUserWealth(u) {
  return Math.max(0, Number(u.balance || 0) + Number(u.vault || 0));
}

function getWealthMultiplier(u) {
  const wealth = getUserWealth(u);
  return Math.min(2.5, 1 + Math.floor(wealth / 25000) * 0.15);
}

const BASE_COOLDOWNS_MS = {
  robBank: 24 * 3600 * 1000,   // /سطو — 24 ساعة
  work: 3 * 3600 * 1000,        // /عمل — 3 ساعات
  daily: 24 * 3600 * 1000,      // /هدية — 24 ساعة
  tower: 3 * 3600 * 1000,       // /برج — 3 ساعات
  pvp: 15 * 60 * 1000,          // /مبارزة — أساس 15 دقيقة
  transfer: 2 * 60 * 1000,      // /تحويل — أساس دقيقتان
  vaultOps: 60 * 1000,          // /إيداع و /سحب — أساس دقيقة
  harvest: 30 * 60 * 1000,      // /حصاد — أساس 30 دقيقة
  bet: 3 * 60 * 1000,           // /رهان — أساس 3 دقائق
  steal: 20 * 60 * 1000,        // /سرقة — أساس 20 دقيقة
  shopBuy: 30 * 1000            // شراء الألقاب/الأسلحة/الدروع — أساس 30 ثانية
};

function getCommandCooldownMs(user, key, scaleByWealth = true) {
  const base = BASE_COOLDOWNS_MS[key] || 0;
  if (!base) return 0;
  if (!scaleByWealth) return base;
  return Math.round(base * getWealthMultiplier(user));
}

function checkAndSetCooldown(api, threadID, messageID, user, fieldName, cdKey, label, scaleByWealth = true) {
  const now = Date.now();
  if (!user.cooldowns) user.cooldowns = {};
  const last = Number(user.cooldowns[fieldName] || 0);
  const cdMs = getCommandCooldownMs(user, cdKey, scaleByWealth);
  const remaining = last + cdMs - now;

  if (remaining > 0) {
    safeSend(
      api,
      threadID,
      messageID,
      formatBox(`كولداون ${label}`, [
        `الوقت المتبقي: ${formatDuration(remaining)}`,
        `معامل الثروة الحالي: ${getWealthMultiplier(user).toFixed(2)}x`
      ])
    );
    return false;
  }

  user.cooldowns[fieldName] = now;
  return true;
}

// ==================== مواقيت الصلاة والأذكار ====================
const PRAYER_TIMES = {
  الجزائر: "الفجر 06:05 | الظهر 13:05 | العصر 15:40 | المغرب 18:05 | العشاء 19:30",
  المغرب: "الفجر 06:25 | الظهر 13:25 | العصر 16:00 | المغرب 18:25 | العشاء 19:48",
  العراق: "الفجر 05:30 | الظهر 12:08 | العصر 14:55 | المغرب 17:02 | العشاء 18:22",
  سوريا: "الفجر 05:40 | الظهر 12:15 | العصر 14:58 | المغرب 17:05 | العشاء 18:26",
  ليبيا: "الفجر 06:00 | الظهر 12:48 | العصر 15:25 | المغرب 17:45 | العشاء 19:08"
};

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

// ==================== ذاكرة الجلسات والقوائم ====================
const guessGames = new Map();
const rpsGames = new Map();
const xoGames = new Map();
const quizGames = new Map();
const seenMessages = new Set();
const mutedThreads = new Set();
const bannedByThread = new Map();
const threadProtections = new Map();
const menuContexts = new Map();
const pendingInput = new Map();

function saveMenuContext(threadID, sentMessageID, menuType) {
  if (!sentMessageID) return;
  menuContexts.set(`${String(threadID)}:${String(sentMessageID)}`, {
    menu: String(menuType),
    expiresAt: Date.now() + 20 * 60 * 1000
  });
}

function getReplyMenuContext(threadID, event) {
  const replyID = event && event.messageReply && event.messageReply.messageID;
  if (!replyID) return null;
  const ctx = menuContexts.get(`${String(threadID)}:${String(replyID)}`);
  if (!ctx || ctx.expiresAt < Date.now()) return null;
  return ctx.menu;
}

function getThreadProt(tid) {
  const k = String(tid);
  if (!threadProtections.has(k)) {
    threadProtections.set(k, { name: null, photo: false, desc: null, nickname: false });
  }
  return threadProtections.get(k);
}

function getBanSet(tid) {
  const k = String(tid);
  if (!bannedByThread.has(k)) bannedByThread.set(k, new Set());
  return bannedByThread.get(k);
}

function formatBox(title, bodyLines = [], prompt = null) {
  const lines = [
    `✱${title}✱`,
    DECOR_DIVIDER,
    ...(Array.isArray(bodyLines) ? bodyLines : [String(bodyLines)])
  ];
  if (prompt) lines.push("", prompt);
  lines.push("", BOT_FOOTER);
  return lines.join("\n");
}

function safeSend(api, threadID, messageID, text, extra = {}, callback = null) {
  if (!api || typeof api.sendMessage !== "function" || !threadID) return;
  const tid = String(threadID);
  const attachment = extra && extra.attachment ? extra.attachment : null;
  const rawBody = String(text || "");
  const payload = attachment ? { body: rawBody, attachment } : rawBody;
  try {
    api.sendMessage(payload, tid, (err, info) => {
      if (err) console.warn("[SEND WARN]", (err && err.message) || err);
      if (typeof callback === "function") callback(err, info);
    });
  } catch (err) {
    console.warn("[SAFE_SEND CATCH]", (err && err.message) || err);
    if (typeof callback === "function") callback(err, null);
  }
}

function sendMenu(api, threadID, messageID, text, menuTag, extra = {}) {
  safeSend(api, threadID, messageID, text, extra, (err, info) => {
    if (!err && info && info.messageID && menuTag) {
      saveMenuContext(threadID, info.messageID, menuTag);
    }
  });
}

function normalizeText(str) {
  return (str || "")
    .trim()
    .toLowerCase()
    .replace(/[إأآا]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/_/g, "")
    .replace(/\s+/g, "");
}

function cleanQuery(raw) {
  return String(raw || "")
    .replace(/^pinterest\s*/i, "")
    .replace(/^\+\s*/, "")
    .replace(/\s*\+\s*/g, " ")
    .trim();
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ==================== القوائم المنظمة ====================
function mainMenuText() {
  return formatBox(
    `اوامــر ${BOT_NAME}`,
    [
      "1_زخرفة 𝐃𝐄𝐂𝐎𝐑 (✨)",
      "2_اوامـر الالعـاب 𝐆𝐀𝐌𝐄𝐒 (🎮)",
      "3_التطبيقات 𝐄𝐗𝐇𝐈𝐁𝐈𝐓𝐈𝐎𝐍 (🖼️)",
      "4_اوامـر الصـلاة 𝐏𝐑𝐀𝐘𝐄𝐑 (🕌)",
      "5_اوامـر الادمن 𝐀𝐃𝐌𝐈𝐍 (👑)",
      "6_المطورين 𝐃𝐄𝐕𝐄𝐋𝐎𝐏𝐄𝐑𝐒 (👨‍💻)"
    ],
    "اڪتب رقم الامر المراد استعماله•-•🪷✨"
  );
}

function developersMenuText() {
  return formatBox(
    "المطورين 𝐃𝐄𝐕𝐄𝐋𝐎𝐏𝐄𝐑𝐒",
    [
      "1_المطور 𝐃𝐄𝐕𝐄𝐋𝐎𝐏𝐄𝐑 (👨‍💻)",
      "2_تواصل مع المطور 𝐂𝐎𝐍𝐓𝐀𝐂𝐓 (📩)",
      "3_إبلاغ عن خطأ 𝐁𝐔𝐆 𝐑𝐄𝐏𝐎𝐑𝐓 (🐛)",
      "4_اقتراح 𝐒𝐔𝐆𝐆𝐄𝐒𝐓𝐈𝐎𝐍 (💡)",
      "5_إصدار البوت 𝐕𝐄𝐑𝐒𝐈𝐎𝐍 (🤖)",
      "6_قائمة المجموعات 𝐆𝐑𝐎𝐔𝐏𝐒 𝐋𝐈𝐒𝐓 (👥)"
    ],
    "اڪتب رقم الامر المراد استعماله•-•🪷✨"
  );
}

function categoryMenuText(num) {
  const n = String(num).trim();
  if (n === "1") {
    return formatBox(
      "زخرفة 𝐃𝐄𝐂𝐎𝐑",
      [
        "1_زخرفة اسم 𝐍𝐀𝐌𝐄 𝐃𝐄𝐂𝐎𝐑 (✨)",
        "2_زخرفة عربي 𝐀𝐑𝐀𝐁𝐈𝐂 𝐃𝐄𝐂𝐎𝐑 (🖋️)",
        "3_زخرفة انجليزي 𝐄𝐍𝐆𝐋𝐈𝐒𝐇 𝐃𝐄𝐂𝐎𝐑 (🔤)",
        "4_خطوط 𝐅𝐎𝐍𝐓𝐒 (✍️)",
        "5_رموز 𝐒𝐘𝐌𝐁𝐎𝐋𝐒 (⭐)"
      ],
      "اڪتب رقم الامر المراد استعماله•-•🪷✨"
    );
  }
  if (n === "2") {
    return formatBox(
      "اوامـر الالعـاب 𝐆𝐀𝐌𝐄𝐒",
      [
        "1_حجرة ورقة مقص 𝐑𝐎𝐂𝐊 𝐏𝐀𝐏𝐄𝐑 𝐒𝐂𝐈𝐒𝐒𝐎𝐑𝐒 (✂️)",
        "2_تخمين الرقم 𝐆𝐔𝐄𝐒𝐒 𝐍𝐔𝐌𝐁𝐄𝐑 (🔢)",
        "3_اكس او 𝐗𝐎 (❌)",
        "4_اسئلة 𝐐𝐔𝐄𝐒𝐓𝐈𝐎𝐍𝐒 (❓)",
        "5_نرد 𝐃𝐈𝐂𝐄 (🎲)",
        "6_نسبة الحب 𝐋𝐎𝐕𝐄 𝐏𝐄𝐑𝐂𝐄𝐍𝐓𝐀𝐆𝐄 (❤️)",
        "7_البنك 𝐁𝐀𝐍𝐊 (🏦)",
        "8_هدية يومية 𝐃𝐀𝐈𝐋𝐘 𝐆𝐈𝐅𝐓 (🎁)",
        "9_عمل يومي 𝐃𝐀𝐈𝐋𝐘 𝐖𝐎𝐑𝐊 (⛏️)",
        "10_البرج 100 طابق 𝐓𝐎𝐖𝐄𝐑 (🏰)",
        "11_متجر الألقاب 𝐓𝐈𝐓𝐋𝐄𝐒 𝐒𝐇𝐎𝐏 (🏅)",
        "12_متجر الأسلحة والدروع 𝐖𝐄𝐀𝐏𝐎𝐍𝐒 (⚔️)",
        "13_المزرعة والتصنيف 𝐅𝐀𝐑𝐌 (🌾)"
      ],
      "اڪتب رقم الامر المراد استعماله•-•🪷✨"
    );
  }
  if (n === "3") {
    return formatBox(
      "التطبيقات 𝐄𝐗𝐇𝐈𝐁𝐈𝐓𝐈𝐎𝐍",
      [
        "1_صورة 𝐏𝐇𝐎𝐓𝐎 (🖼️)",
        "2_خلفيات 𝐖𝐀𝐋𝐋𝐏𝐀𝐏𝐄𝐑𝐒 (🌌)",
        "3_انمي 𝐀𝐍𝐈𝐌𝐄 (🌸)",
        "4_افتار 𝐀𝐕𝐀𝐓𝐀𝐑 (👤)",
        "5_بنترست 𝐏𝐈𝐍𝐓𝐄𝐑𝐄𝐒𝐓 (📌)",
        "6_تيك توك 𝐓𝐈𝐊𝐓𝐎𝐊 (🎬)",
        "7_الدردشة مع ريزي 𝐑𝐈𝐙𝐄 𝐂𝐇𝐀𝐓 (🌿)"
      ],
      "اڪتب رقم الامر المراد استعماله•-•🪷✨"
    );
  }
  if (n === "4") {
    return formatBox(
      "اوامـر الصـلاة 𝐏𝐑𝐀𝐘𝐄𝐑",
      [
        "1_مواقيت الصلاة 𝐏𝐑𝐀𝐘𝐄𝐑 𝐓𝐈𝐌𝐄𝐒 (🕌)",
        "2_الصلاة القادمة 𝐍𝐄𝐗𝐓 𝐏𝐑𝐀𝐘𝐄𝐑 (⏰)",
        "3_أذكار الصباح 𝐌𝐎𝐑𝐍𝐈𝐍𝐆 𝐀𝐃𝐇𝐊𝐀𝐑 (🌅)",
        "4_أذكار المساء 𝐄𝐕𝐄𝐍𝐈𝐍𝐆 𝐀𝐃𝐇𝐊𝐀𝐑 (🌙)",
        "5_آية عشوائية 𝐑𝐀𝐍𝐃𝐎𝐌 𝐀𝐘𝐀𝐇 (📖)",
        "6_حديث عشوائي 𝐑𝐀𝐍𝐃𝐎𝐌 𝐇𝐀𝐃𝐈𝐓𝐇 (🤲)"
      ],
      "اڪتب رقم الامر المراد استعماله•-•🪷✨"
    );
  }
  if (n === "5") {
    return formatBox(
      "اوامـر الادمن 𝐀𝐃𝐌𝐈𝐍",
      [
        "1_طرد 𝐊𝐈𝐂𝐊 (🚫)",
        "2_حظر 𝐁𝐀𝐍 (⛔)",
        "3_فك_حظر 𝐔𝐍𝐁𝐀𝐍 (✅)",
        "4_كتم 𝐌𝐔𝐓𝐄 (🔇)",
        "5_فك_كتم 𝐔𝐍𝐌𝐔𝐓𝐄 (🔊)",
        "6_تثبيت 𝐏𝐈𝐍 (📌)",
        "7_حذف_رسالة 𝐃𝐄𝐋𝐄𝐓𝐄 (🗑️)",
        "8_منشن_الكل 𝐌𝐄𝐍𝐓𝐈𝐎𝐍 𝐀𝐋𝐋 (📢)",
        "9_حماية_الاسم 𝐍𝐀𝐌𝐄 𝐏𝐑𝐎𝐓𝐄𝐂𝐓𝐈𝐎𝐍 (🛡️)",
        "10_حماية_الصورة 𝐏𝐇𝐎𝐓𝐎 𝐏𝐑𝐎𝐓𝐄𝐂𝐓𝐈𝐎𝐍 (🖼️)",
        "11_حماية_الوصف 𝐃𝐄𝐒𝐂𝐑𝐈𝐏𝐓𝐈𝐎𝐍 𝐏𝐑𝐎𝐓𝐄𝐂𝐓𝐈𝐎𝐍 (📝)",
        "12_حماية_الكنيات 𝐍𝐈𝐂𝐊𝐍𝐀𝐌𝐄 𝐏𝐑𝐎𝐓𝐄𝐂𝐓𝐈𝐎𝐍 (🏷️)",
        "13_إلغاء_البرج 𝐂𝐀𝐍𝐂𝐄𝐋 𝐓𝐎𝐖𝐄𝐑 (🏰)"
      ],
      "اڪتب رقم الامر المراد استعماله•-•🪷✨"
    );
  }
  if (n === "6") return developersMenuText();
  return null;
}

function subOptionAction(menu, num, sessionKey) {
  const n = String(num).trim();
  if (menu === "6") {
    const devMap = {
      "1": "CMD:المطور",
      "2": "CMD:تواصل",
      "3": () => {
        pendingInput.set(sessionKey, "bug");
        return formatBox("إبلاغ عن خطأ 𝐁𝐔𝐆 𝐑𝐄𝐏𝐎𝐑𝐓", ["اكتب وصف الخطأ الآن في رسالة."]);
      },
      "4": () => {
        pendingInput.set(sessionKey, "suggestion");
        return formatBox("اقتراح 𝐒𝐔𝐆𝐆𝐄𝐒𝐓𝐈𝐎𝐍", ["اكتب اقتراحك الآن في رسالة."]);
      },
      "5": "CMD:الإصدار",
      "6": "CMD:المجموعات"
    };
    const item = devMap[n];
    return typeof item === "function" ? item() : item || null;
  }
  if (menu === "1") {
    const map = {
      "1": () => {
        pendingInput.set(sessionKey, "name");
        return formatBox("زخرفة اسم 𝐍𝐀𝐌𝐄 𝐃𝐄𝐂𝐎𝐑", ["أرسل الاسم الجديد الآن."]);
      },
      "2": () => {
        pendingInput.set(sessionKey, "decor");
        return formatBox("زخرفة عربي 𝐀𝐑𝐀𝐁𝐈𝐂 𝐃𝐄𝐂𝐎𝐑", ["أرسل النص العربي الآن."]);
      },
      "3": () => {
        pendingInput.set(sessionKey, "decor");
        return formatBox("زخرفة انجليزي 𝐄𝐍𝐆𝐋𝐈𝐒𝐇 𝐃𝐄𝐂𝐎𝐑", ["أرسل النص الإنجليزي الآن."]);
      },
      "4": formatBox("خطوط 𝐅𝐎𝐍𝐓𝐒", ["✦ ࢪيـزي ✦", "❖ ــ ريـزي ــ ❖", "『 ريزي 』"]),
      "5": formatBox("رموز 𝐒𝐘𝐌𝐁𝐎𝐋𝐒", ["❀ ❦ ❖ ✦ ✧ ❂ ⋆ ♕"])
    };
    const item = map[n];
    return typeof item === "function" ? item() : item || null;
  }
  if (menu === "2") {
    const map = {
      "1": "CMD:حجرة",
      "2": "CMD:تخمين",
      "3": "CMD:اكس_او",
      "4": "CMD:اسئلة",
      "5": "CMD:نرد",
      "6": () => {
        pendingInput.set(sessionKey, "love");
        return formatBox("نسبة الحب 𝐋𝐎𝐕𝐄 𝐏𝐄𝐑𝐂𝐄𝐍𝐓𝐀𝐆𝐄", ["أرسل الاسمين هكذا: احمد + سارة"]);
      },
      "7": "CMD:حسابي",
      "8": "CMD:هدية",
      "9": "CMD:عمل",
      "10": "CMD:برج",
      "11": "CMD:ألقاب",
      "12": "CMD:أسلحة",
      "13": "CMD:مزرعة"
    };
    const item = map[n];
    return typeof item === "function" ? item() : item || null;
  }
  if (menu === "3") {
    const map = {
      "1": () => {
        pendingInput.set(sessionKey, "photo");
        return formatBox("صورة 𝐏𝐇𝐎𝐓𝐎", ["أرسل وصف الصورة الآن."]);
      },
      "2": "CMD:خلفيات",
      "3": "CMD:انمي",
      "4": "CMD:افتار",
      "5": () => {
        pendingInput.set(sessionKey, "pinterest");
        return formatBox("بنترست 𝐏𝐈𝐍𝐓𝐄𝐑𝐄𝐒𝐓", ["أرسل وصف البحث الآن."]);
      },
      "6": () => {
        pendingInput.set(sessionKey, "tiktok");
        return formatBox("تيك توك 𝐓𝐈𝐊𝐓𝐎𝐊", ["أرسل وصف المقطع الآن."]);
      },
      "7": () => {
        pendingInput.set(sessionKey, "rize");
        return formatBox("الدردشة مع ريزي 𝐑𝐈𝐙𝐄 𝐂𝐇𝐀𝐓", ["أرسل رسالتك لريزي الآن."]);
      }
    };
    const item = map[n];
    return typeof item === "function" ? item() : item || null;
  }
  if (menu === "4") {
    const map = {
      "1": "CMD:الصلاة",
      "2": "CMD:الصلاة",
      "3": "CMD:أذكار_الصباح",
      "4": "CMD:أذكار_المساء",
      "5": "CMD:آية",
      "6": "CMD:حديث"
    };
    return map[n] || null;
  }
  if (menu === "5") {
    const map = {
      "1": formatBox("طرد 𝐊𝐈𝐂𝐊", ["رد على رسالة العضو واكتب: /طرد"]),
      "2": formatBox("حظر 𝐁𝐀𝐍", ["رد على رسالة العضو واكتب: /حظر"]),
      "3": formatBox("فك حظر 𝐔𝐍𝐁𝐀𝐍", ["أرسل: /فك_حظر + الآيدي"]),
      "4": "CMD:كتم",
      "5": "CMD:فك_كتم",
      "6": "CMD:تثبيت",
      "7": "CMD:حذف_رسالة",
      "8": "CMD:منشن_الكل",
      "9": "CMD:حماية_الاسم",
      "10": "CMD:حماية_الصورة",
      "11": "CMD:حماية_الوصف",
      "12": "CMD:حماية_الكنيات",
      "13": "CMD:إلغاء_البرج"
    };
    return map[n] || null;
  }
  return null;
}

// ==================== لعبة البرج (100 طابق) ====================
const TOWER_ABILITIES = [
  { id: "flame", name: "لهب الزمرد", desc: "يزيد ضرر الهجوم بنسبة 15%" },
  { id: "aegis", name: "درع الغابة", desc: "يقلل ضرر الوحوش بنسبة 20%" },
  { id: "pulse", name: "نبض الفراغ", desc: "يزيد ضرر المهارات بنسبة 20%" }
];

const TOWER_SKILLS = [
  { id: "slash", name: "ضربة الشفق", cost: 25, mult: 2.2 },
  { id: "heal", name: "ترميم أخضر", cost: 30, heal: 45 },
  { id: "nova", name: "انفجار البرج", cost: 45, mult: 3.1 }
];

const savedTowerRooms = loadJsonFile(TOWER_FILE, {});
const towerRooms = new Map(Object.entries(savedTowerRooms || {}));

function saveTowerRooms() {
  saveJsonFile(TOWER_FILE, Object.fromEntries(towerRooms.entries()));
}

function getTowerRoom(threadID) {
  return towerRooms.get(String(threadID)) || null;
}

function createTowerPlayer(uid, name) {
  return {
    uid: String(uid),
    name: name || getUser(uid).name,
    hp: 100,
    maxHp: 100,
    energy: 100,
    maxEnergy: 100,
    level: 1,
    exp: 0,
    coins: 0,
    towerCoins: 0,
    potions: 2,
    resources: [],
    titles: [],
    ability: null,
    skill: null,
    bossKills: 0
  };
}

function spawnTowerEnemy(floor) {
  const isFinal = floor === 100;
  const isBoss = isFinal || floor % 10 === 0;
  const isMiniBoss = !isBoss && floor % 5 === 0;
  const maxHp = isFinal ? 2500 : isBoss ? 180 + floor * 22 : isMiniBoss ? 120 + floor * 14 : 65 + floor * 9;
  const atk = isFinal ? 160 : isBoss ? 26 + Math.floor(floor * 1.4) : isMiniBoss ? 18 + Math.floor(floor * 1.0) : 10 + Math.floor(floor * 0.7);
  const name = isFinal ? "👑 ملك قمة البرج" : isBoss ? `🔥 زعيم الطابق ${floor}` : isMiniBoss ? `⚔️ حارس الطابق ${floor}` : `👹 وحش الطابق ${floor}`;
  return { name, level: floor, hp: maxHp, maxHp, atk, isBoss, isFinal };
}

function towerShopItems(floor) {
  const tier = Math.max(1, Math.ceil(floor / 5));
  return [
    { id: 1, name: "جرعة شفاء برجية", cost: 25 * tier, type: "potion", value: 1 },
    { id: 2, name: "بلورة طاقة", cost: 35 * tier, type: "energy", value: 60 },
    { id: 3, name: "جوهرة قلب البرج", cost: 80 * tier, type: "relic", value: `جوهرة مستوى ${tier}` }
  ];
}

function formatTowerBattle(room) {
  const e = room.enemy;
  const playersLines = room.players.map((pl, idx) => {
    const marker = idx === room.turnIndex ? "👉 " : "• ";
    const realName = getUser(pl.uid).name || pl.name;
    return `${marker}${realName} (Lv.${pl.level}/99) | ❤️ ${pl.hp}/${pl.maxHp} | ⚡ ${pl.energy}/${pl.maxEnergy}`;
  });
  return formatBox(`البرج — الطابق ${room.floor}/100`, [
    `الخصم: ${e.name} | ❤️ ${e.hp}/${e.maxHp}`,
    ...playersLines,
    "الأوامر: /هجوم | /قدرتي | /مهارتي | /جرعة"
  ]);
}

function addTowerExp(p, expGain) {
  p.exp += expGain;
  while (p.level < 99 && p.exp >= p.level * 1000) {
    p.exp -= p.level * 1000;
    p.level += 1;
    p.maxHp += 15;
    p.maxEnergy += 10;
    p.hp = p.maxHp;
    p.energy = p.maxEnergy;
  }
  if (p.level >= 99) {
    p.level = 99;
    p.exp = 0;
  }
}

function handleTowerCommands(api, threadID, messageID, senderID, command, args, isAdminNow) {
  const tid = String(threadID);
  const uid = String(senderID);
  let room = getTowerRoom(tid);

  if (["الغاءالبرج", "إلغاءالبرج"].includes(command)) {
    if (!isAdminNow) {
      safeSend(api, tid, messageID, formatBox("صلاحيات", ["هذا الأمر للأدمن فقط."]));
      return true;
    }
    towerRooms.delete(tid);
    saveTowerRooms();
    safeSend(api, tid, messageID, formatBox("البرج", ["تم إلغاء غرفة البرج."]));
    return true;
  }

  if (command === "برج" || command === "برجثنائي") {
    const bankUser = getUser(uid);
    if (!room) {
      if (!checkAndSetCooldown(api, tid, messageID, bankUser, "tower", "tower", "البرج", false)) {
        saveStore();
        return true;
      }
      saveStore();
    }
    const mode = command === "برجثنائي" || args[0] === "2" ? 2 : 1;
    room = {
      mode,
      floor: 1,
      players: [createTowerPlayer(uid, bankUser.name)],
      turnIndex: 0,
      enemy: spawnTowerEnemy(1),
      awaitingNext: false,
      shopOpen: false,
      started: mode === 1
    };
    towerRooms.set(tid, room);
    saveTowerRooms();
    safeSend(
      api,
      tid,
      messageID,
      formatBox("بدء مغامرة البرج", [
        mode === 2 ? "وضع لاعبين — اكتب /انضمام للّاعب الثاني." : "وضع لاعب واحد — الطابق 1 جاهز.",
        "اختر: /اختيار_قدرة [flame|aegis|pulse]",
        "و /اختيار_مهارة [slash|heal|nova]"
      ])
    );
    return true;
  }

  if (command === "انضمام") {
    if (!room || room.mode !== 2 || room.players.length >= 2) {
      safeSend(api, tid, messageID, formatBox("البرج", ["لا يمكن الانضمام الآن."]));
      return true;
    }
    if (room.players[0].uid === uid) {
      safeSend(api, tid, messageID, formatBox("البرج", ["أنت اللاعب الأول بالفعل."]));
      return true;
    }
    room.players.push(createTowerPlayer(uid, getUser(uid).name));
    room.started = true;
    saveTowerRooms();
    safeSend(api, tid, messageID, formatBox("البرج", ["انضم اللاعب الثاني!"]));
    return true;
  }

  if (!room) return false;
  const playerIdx = room.players.findIndex((p) => p.uid === uid);

  if (command === "اختيارقدرة") {
    if (playerIdx === -1) return true;
    const chosen = TOWER_ABILITIES.find((a) => a.id === (args[0] || "").toLowerCase());
    if (!chosen) {
      safeSend(api, tid, messageID, formatBox("البرج", ["اختر: flame أو aegis أو pulse"]));
      return true;
    }
    room.players[playerIdx].ability = chosen;
    saveTowerRooms();
    safeSend(api, tid, messageID, formatBox("البرج", [`تم تثبيت قدرتك: ${chosen.name}`]));
    return true;
  }

  if (command === "اختيارمهارة") {
    if (playerIdx === -1) return true;
    const chosen = TOWER_SKILLS.find((s) => s.id === (args[0] || "").toLowerCase());
    if (!chosen) {
      safeSend(api, tid, messageID, formatBox("البرج", ["اختر: slash أو heal أو nova"]));
      return true;
    }
    room.players[playerIdx].skill = chosen;
    saveTowerRooms();
    safeSend(api, tid, messageID, formatBox("البرج", [`تم تثبيت مهارتك: ${chosen.name}`]));
    return true;
  }

  if (command === "حالةالبرج") {
    safeSend(api, tid, messageID, formatTowerBattle(room));
    return true;
  }

  if (command === "متجرالبرج") {
    if (!room.shopOpen) {
      safeSend(api, tid, messageID, formatBox("متجر البرج", ["متجر البرج يظهر كل 5 طوابق."]));
      return true;
    }
    safeSend(
      api,
      tid,
      messageID,
      formatBox(`متجر الطابق ${room.floor}`, towerShopItems(room.floor).map((i) => `${i.id}. ${i.name} — ${i.cost}`))
    );
    return true;
  }

  if (command === "شراءبرج") {
    if (!room.shopOpen || playerIdx === -1) return true;
    const p = room.players[playerIdx];
    const item = towerShopItems(room.floor).find((i) => i.id === Number(args[0]));
    if (!item || p.towerCoins < item.cost) {
      safeSend(api, tid, messageID, formatBox("متجر البرج", ["رصيد البرج غير كافٍ."]));
      return true;
    }
    p.towerCoins -= item.cost;
    if (item.type === "potion") p.potions += item.value;
    else if (item.type === "energy") p.energy = Math.min(p.maxEnergy, p.energy + item.value);
    else p.resources.push(item.value);
    saveTowerRooms();
    safeSend(api, tid, messageID, formatBox("متجر البرج", [`تم شراء: ${item.name}`]));
    return true;
  }

  if (command === "التالي") {
    if (!room.awaitingNext) {
      safeSend(api, tid, messageID, formatBox("البرج", ["أنهِ المعركة الحالية أولاً."]));
      return true;
    }
    if (room.floor >= 100) {
      safeSend(api, tid, messageID, formatBox("البرج", ["أنهيت البرج!"]));
      return true;
    }
    room.floor += 1;
    room.awaitingNext = false;
    room.shopOpen = room.floor % 5 === 0;
    room.enemy = spawnTowerEnemy(room.floor);
    room.turnIndex = 0;
    saveTowerRooms();
    safeSend(api, tid, messageID, formatTowerBattle(room));
    return true;
  }

  if (command === "استراحة") {
    room.players.forEach((pl) => {
      pl.hp = pl.maxHp;
      pl.energy = pl.maxEnergy;
    });
    saveTowerRooms();
    safeSend(api, tid, messageID, formatBox("البرج", ["اكتملت الصحة والطاقة."]));
    return true;
  }

  if (["هجوم", "قدرتي", "مهارتي", "جرعة"].includes(command)) {
    if (room.awaitingNext) {
      safeSend(api, tid, messageID, formatBox("البرج", ["اكتب /التالي أو /استراحة."]));
      return true;
    }
    const active = room.players[room.turnIndex];
    if (!active || active.uid !== uid) {
      safeSend(api, tid, messageID, formatBox("البرج", ["ليس دورك الآن!"]));
      return true;
    }

    let actionMsg = "";
    if (command === "جرعة") {
      if (active.potions <= 0) {
        safeSend(api, tid, messageID, formatBox("البرج", ["لا تملك جرعات."]));
        return true;
      }
      active.potions -= 1;
      active.hp = Math.min(active.maxHp, active.hp + 45);
      actionMsg = `${getUser(uid).name} استخدم جرعة (+45 HP).`;
    } else if (command === "قدرتي") {
      if (!active.ability) {
        safeSend(api, tid, messageID, formatBox("البرج", ["لم تختر قدرة بعد."]));
        return true;
      }
      const dmg = Math.floor((18 + active.level * 5) * (active.ability.id === "flame" ? 1.15 : 1.0));
      room.enemy.hp = Math.max(0, room.enemy.hp - dmg);
      actionMsg = `${getUser(uid).name} فعّل ${active.ability.name} (-${dmg}).`;
    } else if (command === "مهارتي") {
      if (!active.skill) {
        safeSend(api, tid, messageID, formatBox("البرج", ["لم تختر مهارة بعد."]));
        return true;
      }
      if (active.energy < active.skill.cost) {
        safeSend(api, tid, messageID, formatBox("البرج", ["طاقتك غير كافية."]));
        return true;
      }
      active.energy -= active.skill.cost;
      if (active.skill.heal) {
        active.hp = Math.min(active.maxHp, active.hp + active.skill.heal);
        actionMsg = `${getUser(uid).name} استخدم ${active.skill.name} (+${active.skill.heal} HP).`;
      } else {
        const dmg = Math.floor((20 + active.level * 6) * active.skill.mult);
        room.enemy.hp = Math.max(0, room.enemy.hp - dmg);
        actionMsg = `${getUser(uid).name} أطلق ${active.skill.name} (-${dmg}).`;
      }
    } else {
      const dmg = Math.floor((15 + active.level * 4) * (active.ability && active.ability.id === "flame" ? 1.15 : 1.0));
      room.enemy.hp = Math.max(0, room.enemy.hp - dmg);
      actionMsg = `${getUser(uid).name} هاجم (-${dmg}).`;
    }

    if (room.enemy.hp <= 0) {
      const expGain = (room.enemy.isBoss ? 1400 : 500) + room.floor * 40;
      const coinGain = (room.enemy.isBoss ? 600 : 180) + room.floor * 25;
      const tCoins = (room.enemy.isBoss ? 60 : 20) + Math.floor(room.floor / 2);
      room.players.forEach((pl) => {
        if (room.enemy.isBoss) pl.bossKills += 1;
        pl.coins += coinGain;
        pl.towerCoins += tCoins;
        addTowerExp(pl, expGain);
        const bankUser = getUser(pl.uid);
        bankUser.balance += coinGain;
        addExpAndLevel(bankUser, Math.floor(expGain / 2));
      });
      saveStore();
      room.awaitingNext = true;
      room.shopOpen = (room.floor + 1) % 5 === 0;
      saveTowerRooms();
      safeSend(api, tid, messageID, formatBox("فوز في الطابق", [actionMsg, `+${expGain} EXP | +${coinGain} عملة`, "اكتب /التالي أو /استراحة"]));
      return true;
    }

    const defMult = active.ability && active.ability.id === "aegis" ? 0.8 : 1.0;
    const eDmg = Math.max(1, Math.floor(room.enemy.atk * defMult));
    active.hp = Math.max(0, active.hp - eDmg);
    if (active.hp <= 0) {
      active.hp = Math.floor(active.maxHp / 2);
      active.energy = active.maxEnergy;
    }
    room.turnIndex = (room.turnIndex + 1) % room.players.length;
    saveTowerRooms();
    safeSend(api, tid, messageID, `${actionMsg}\n👹 ${room.enemy.name} (-${eDmg} HP)\n\n${formatTowerBattle(room)}`);
    return true;
  }

  return false;
}

// ==================== بحث الصور وريزي ====================
async function searchImageUrl(query) {
  const clean = cleanQuery(query) || "anime";
  try {
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=10&gsrsearch=${encodeURIComponent(clean + " filetype:bitmap")}&prop=imageinfo&iiprop=url&format=json&origin=*`;
    const res = await axios.get(url, { headers: { "User-Agent": `${BOT_NAME}/1.0` }, timeout: 12000 });
    const pages = res.data && res.data.query && res.data.query.pages ? Object.values(res.data.query.pages) : [];
    const found = pages.map((p) => p.imageinfo && p.imageinfo[0] && p.imageinfo[0].url).find((u) => u && /\.(jpg|jpeg|png|webp)$/i.test(u));
    return found || null;
  } catch (_) {
    return null;
  }
}

async function sendImageFromSearch(api, threadID, messageID, query, caption) {
  const clean = cleanQuery(query) || "anime";
  const foundUrl = await searchImageUrl(clean);
  if (!foundUrl) return safeSend(api, threadID, messageID, formatBox(caption, [`لم أجد نتيجة لـ: ${clean}`]));
  const tempPath = path.join(DATA_DIR, `${Date.now()}_img.jpg`);
  try {
    const imgRes = await axios.get(foundUrl, { responseType: "arraybuffer", timeout: 20000 });
    fs.writeFileSync(tempPath, Buffer.from(imgRes.data));
    safeSend(api, threadID, messageID, formatBox(caption, [`🔍 ${clean}`]), { attachment: fs.createReadStream(tempPath) }, () => {
      try { fs.unlinkSync(tempPath); } catch (_) {}
    });
  } catch (_) {
    try { fs.unlinkSync(tempPath); } catch (_) {}
    safeSend(api, threadID, messageID, formatBox(caption, [foundUrl]));
  }
}

function rizeCuteReply(prompt) {
  const p = String(prompt || "").trim();
  if (!p) return "نعم يا قلبي؟ 🌿";
  return `بخصوص "${p}"، أنا هنا أساعدك 🌿`;
}

// ==================== منفّذ الأوامر الموحد ====================
async function executeCommand(api, event, threadID, messageID, senderID, user, isAdminNow, commandRaw, args = []) {
  const sessionKey = `${threadID}:${senderID}`;
  const command = normalizeText(commandRaw || "");
  syncFbUserName(api, senderID, user);
  trackGroup(api, threadID);

  if (handleTowerCommands(api, threadID, messageID, senderID, command, args, isAdminNow)) return;

  if (["اوامر", "قائمة", "menu", "help", "بوت"].includes(command)) {
    return sendMenu(api, threadID, messageID, mainMenuText(), "main");
  }

  if (command === "كولداون") {
    const now = Date.now();
    const mult = getWealthMultiplier(user);
    const items = [
      ["سطو", "robBank", false],
      ["عمل", "work", false],
      ["هدية", "daily", false],
      ["برج", "tower", false],
      ["مبارزة", "pvp", true],
      ["تحويل", "transfer", true],
      ["الخزنة", "vaultOps", true],
      ["حصاد", "harvest", true],
      ["رهان", "bet", true],
      ["سرقة", "steal", true],
      ["شراء", "shopBuy", true]
    ];
    const lines = [`معامل الثروة: ${mult.toFixed(2)}x (الثروة: ${getUserWealth(user)})`];
    for (const [label, key, scale] of items) {
      const cd = getCommandCooldownMs(user, key, scale);
      const rem = (user.cooldowns && user.cooldowns[key] ? user.cooldowns[key] : 0) + cd - now;
      lines.push(`• ${label}: ${rem > 0 ? formatDuration(rem) : "جاهز ✅"}`);
    }
    return safeSend(api, threadID, messageID, formatBox("حالة الكولداون", lines));
  }

  if (["المطورين", "مطورين"].includes(command)) {
    return sendMenu(api, threadID, messageID, developersMenuText(), "6");
  }

  if (command === "المطور") {
    const dev = DEVELOPERS[0];
    return safeSend(api, threadID, messageID, formatBox("المطور 𝐃𝐄𝐕𝐄𝐋𝐎𝐏𝐄𝐑", [`الاسم: ${dev.name}`, `الرابط: ${dev.url}`]));
  }

  if (command === "تواصل") {
    const dev = DEVELOPERS[0];
    return safeSend(api, threadID, messageID, formatBox("تواصل مع المطور 𝐂𝐎𝐍𝐓𝐀𝐂𝐓", [`تواصل مباشرة عبر: ${dev.url}`]));
  }

  if (command === "بلاغ") {
    const text = args.join(" ").trim();
    if (!text) return safeSend(api, threadID, messageID, formatBox("إبلاغ عن خطأ", ["اكتب: /بلاغ + وصف الخطأ"]));
    reportsData.bugs.push({ by: user.name, text, date: new Date().toISOString() });
    saveReports();
    return safeSend(api, threadID, messageID, formatBox("إبلاغ عن خطأ", ["تم تسجيل البلاغ بنجاح."]));
  }

  if (command === "اقتراح") {
    const text = args.join(" ").trim();
    if (!text) return safeSend(api, threadID, messageID, formatBox("اقتراح", ["اكتب: /اقتراح + فكرتك"]));
    reportsData.suggestions.push({ by: user.name, text, date: new Date().toISOString() });
    saveReports();
    return safeSend(api, threadID, messageID, formatBox("اقتراح", ["تم تسجيل اقتراحك بنجاح."]));
  }

  if (["الاصدار", "version"].includes(command)) {
    return safeSend(api, threadID, messageID, formatBox("إصدار البوت 𝐕𝐄𝐑𝐒𝐈𝐎𝐍", [`النسخة: ${BOT_VERSION}`, `البادئة: ${PREFIX}`]));
  }

  if (command === "المجموعات") {
    const lines = reportsData.groups.length
      ? reportsData.groups.map((g, i) => `${i + 1}_ ${g.name}`)
      : ["لا توجد مجموعات مسجلة بعد."];
    return safeSend(api, threadID, messageID, formatBox("قائمة المجموعات", lines));
  }

  if (command === "متجر") {
    return safeSend(
      api,
      threadID,
      messageID,
      formatBox("متاجر ريـزي بوت", [
        "1_ /ألقاب [1|2|3] — 31 لقباً فاخراً",
        "2_ /شراء_لقب [رقم]",
        "3_ /أسلحة — الأسلحة والدروع",
        "4_ /شراء_سلاح [رقم] | /شراء_درع [رقم]"
      ])
    );
  }

  if (["القاب", "ألقاب"].includes(command)) {
    const page = [1, 2, 3].includes(Number(args[0])) ? Number(args[0]) : 1;
    const start = (page - 1) * 11;
    const slice = TITLES_SHOP.slice(start, start + 11);
    const lines = slice.map((t) => `${t.id}_ ${t.name} — ${t.price} (+${t.atk + t.def})`);
    return safeSend(api, threadID, messageID, formatBox(`متجر الألقاب (${page}/3)`, lines));
  }

  if (["شراءلقب", "شراء_لقب"].includes(command)) {
    const item = TITLES_SHOP.find((t) => t.id === Number(args[0]));
    if (!item || user.balance < item.price) return safeSend(api, threadID, messageID, formatBox("الألقاب", ["رقم غير صحيح أو رصيد غير كافٍ."]));
    if (!checkAndSetCooldown(api, threadID, messageID, user, "shopBuy", "shopBuy", "الشراء", true)) {
      saveStore();
      return;
    }
    user.balance -= item.price;
    if (!user.titles.includes(item.name)) user.titles.push(item.name);
    saveStore();
    return safeSend(api, threadID, messageID, formatBox("تم شراء اللقب", [`اللقب: ${item.name}`, `الرصيد المتبقي: ${user.balance}`]));
  }

  if (["اسلحة", "أسلحة"].includes(command)) {
    const lines = [
      ...WEAPONS_SHOP.map((w) => `⚔️ ${w.id}_ ${w.name} — ${w.price} (+${w.power})`),
      ...SHIELDS_SHOP.map((s) => `🛡️ ${s.id}_ ${s.name} — ${s.price} (${s.protectPct}%/${s.hours}س)`)
    ];
    return safeSend(api, threadID, messageID, formatBox("متجر الأسلحة والدروع", lines));
  }

  if (["شراءسلاح", "شراء_سلاح"].includes(command)) {
    const item = WEAPONS_SHOP.find((w) => w.id === Number(args[0]));
    if (!item || user.balance < item.price) return safeSend(api, threadID, messageID, formatBox("الترسانة", ["رقم غير صحيح أو رصيد غير كافٍ."]));
    if (!checkAndSetCooldown(api, threadID, messageID, user, "shopBuy", "shopBuy", "الشراء", true)) {
      saveStore();
      return;
    }
    user.balance -= item.price;
    user.weapons.push(item.name);
    saveStore();
    return safeSend(api, threadID, messageID, formatBox("تم شراء السلاح", [`السلاح: ${item.name}`, `قوة إضافية: +${item.power}`]));
  }

  if (["شراءدرع", "شراء_درع"].includes(command)) {
    const item = SHIELDS_SHOP.find((s) => s.id === Number(args[0]));
    if (!item || user.balance < item.price) return safeSend(api, threadID, messageID, formatBox("الترسانة", ["رقم غير صحيح أو رصيد غير كافٍ."]));
    if (!checkAndSetCooldown(api, threadID, messageID, user, "shopBuy", "shopBuy", "الشراء", true)) {
      saveStore();
      return;
    }
    user.balance -= item.price;
    user.shields.push(item.name);
    user.shieldExpiresAt = Date.now() + item.hours * 3600000;
    saveStore();
    return safeSend(api, threadID, messageID, formatBox("تم تفعيل الدرع", [`الدرع: ${item.name}`, `الحماية: ${item.protectPct}% لمدة ${item.hours}س`]));
  }

  if (command === "حجرة") {
    rpsGames.set(sessionKey, true);
    return safeSend(api, threadID, messageID, formatBox("حجرة ورقة مقص 𝐑𝐎𝐂𝐊 𝐏𝐀𝐏𝐄𝐑 𝐒𝐂𝐈𝐒𝐒𝐎𝐑𝐒", [
      "1_حجرة 𝐑𝐎𝐂𝐊 (🪨)",
      "2_ورقة 𝐏𝐀𝐏𝐄𝐑 (📄)",
      "3_مقص 𝐒𝐂𝐈𝐒𝐒𝐎𝐑𝐒 (✂️)"
    ], "اڪتب رقم الامر المراد استعماله•-•🪷✨"));
  }

  if (command === "تخمين") {
    guessGames.set(sessionKey, { target: Math.floor(Math.random() * 100) + 1, tries: 0 });
    return safeSend(api, threadID, messageID, formatBox("تخمين الرقم 𝐆𝐔𝐄𝐒𝐒 𝐍𝐔𝐌𝐁𝐄𝐑", ["اخترت رقماً من 1 إلى 100 (🔢)", "أرسل تخمينك الآن."]));
  }

  if (["اكس_او", "اكساو", "xo"].includes(command)) {
    xoGames.set(sessionKey, Array(9).fill(" "));
    return safeSend(api, threadID, messageID, formatBox("اكس او 𝐗𝐎", ["أنت 𝐗 (❌) وأنا 𝐎 (⭕)", "1 | 2 | 3", "4 | 5 | 6", "7 | 8 | 9"]));
  }

  if (command === "اسئلة") {
    quizGames.set(sessionKey, true);
    return safeSend(api, threadID, messageID, formatBox("اسئلة 𝐐𝐔𝐄𝐒𝐓𝐈𝐎𝐍𝐒", [
      "ما هي عاصمة اليابان؟ (❓)",
      "1_بكين", "2_طوكيو", "3_سيول", "4_بانكوك"
    ]));
  }

  if (command === "نرد") return safeSend(api, threadID, messageID, formatBox("نرد 𝐃𝐈𝐂𝐄", [`النتيجة: ${Math.floor(Math.random() * 6) + 1}`]));

  if (command === "حب") {
    const [a, b] = args.join(" ").split("+").map((s) => s.trim());
    if (!a || !b) return safeSend(api, threadID, messageID, formatBox("نسبة الحب", ["مثال: /حب احمد + سارة"]));
    return safeSend(api, threadID, messageID, formatBox("نسبة الحب", [`${a} ❤️ ${b}`, `النسبة: ${Math.floor(Math.random() * 101)}%`]));
  }

  if (["زخرفة", "زخرف"].includes(command)) {
    const raw = args.join(" ").trim();
    if (!raw) return safeSend(api, threadID, messageID, formatBox("زخرفة 𝐃𝐄𝐂𝐎𝐑", ["اكتب: /زخرفة + النص"]));
    return safeSend(api, threadID, messageID, formatBox("زخرفة 𝐃𝐄𝐂𝐎𝐑", [`✦ ${raw} ✦`, `❖ ــ ${raw.split(/\s+/).join("ـ")} ــ ❖`]));
  }

  if (["تغييرالاسم", "تغيير_اسم"].includes(command)) {
    const newName = args.join(" ").trim();
    if (!newName || newName.length > 24) return safeSend(api, threadID, messageID, formatBox("تغيير الاسم", ["اكتب اسماً حتى 24 حرفاً."]));
    user.name = newName;
    user.nameFetched = true;
    saveStore();
    return safeSend(api, threadID, messageID, formatBox("تغيير الاسم", [`تم التحديث: ${newName}`]));
  }

  if (["حالةالسيرفر", "uptime"].includes(command)) {
    return safeSend(api, threadID, messageID, formatBox("حالة السيرفر", [
      `النسخة: ${BOT_VERSION}`,
      `التشغيل: ${formatDuration(Date.now() - BOT_START_TIME)}`,
      `اللاعبون: ${Object.keys(store).length}`
    ]));
  }

  if (command === "مبارزة") {
    const targetId = (event.messageReply && String(event.messageReply.senderID || "")) || args[0];
    if (!targetId || String(targetId) === senderID) return safeSend(api, threadID, messageID, formatBox("المبارزة", ["رد على رسالة الخصم."]));
    if (!checkAndSetCooldown(api, threadID, messageID, user, "pvp", "pvp", "المبارزة", true)) {
      saveStore();
      return;
    }
    const rival = getUser(targetId);
    const winner = calcPower(user) * Math.random() >= calcPower(rival) * Math.random() ? user : rival;
    winner.balance += 1200;
    saveStore();
    return safeSend(api, threadID, messageID, formatBox("نتيجة المبارزة", [`🏆 الفائز: ${winner.name}`, "الجائزة: +1200 عملة"]));
  }

  if (command === "ريزي") return safeSend(api, threadID, messageID, formatBox("ريزي 🌿", [rizeCuteReply(args.join(" "))]));
  if (["صورة", "صور", "بنترست"].includes(command)) return sendImageFromSearch(api, threadID, messageID, args.join(" "), "صورة");
  if (command === "خلفيات") return sendImageFromSearch(api, threadID, messageID, args.join(" ") || "wallpaper", "خلفيات");
  if (command === "انمي") return sendImageFromSearch(api, threadID, messageID, args.join(" ") || "anime", "انمي");
  if (command === "افتار") return sendImageFromSearch(api, threadID, messageID, args.join(" ") || "avatar", "افتار");
  if (["تيكتوك", "tiktok"].includes(command)) {
    const q = cleanQuery(args.join(" "));
    return safeSend(api, threadID, messageID, formatBox("تيك توك", [q ? `https://www.tiktok.com/search?q=${encodeURIComponent(q)}` : "اكتب: /تيكتوك + وصف"]));
  }

  if (["الصلاة", "الصلاه", "مواقيت"].includes(command)) return safeSend(api, threadID, messageID, formatBox("مواقيت الصلاة", Object.entries(PRAYER_TIMES).map(([c, t]) => `${c}: ${t}`)));
  if (command === "اذكارالصباح") return safeSend(api, threadID, messageID, formatBox("أذكار الصباح (🌅)", MORNING_ADHKAR));
  if (command === "اذكارالمساء") return safeSend(api, threadID, messageID, formatBox("أذكار المساء (🌙)", EVENING_ADHKAR));
  if (command === "اية") return safeSend(api, threadID, messageID, formatBox("آية عشوائية", ["﴿إِنَّ مَعَ الْعُسْرِ يُسْرًا﴾", "[الشرح: 6]"]));
  if (command === "حديث") return safeSend(api, threadID, messageID, formatBox("حديث عشوائي", ["«إنما الأعمال بالنيات، وإنما لكل امرئ ما نوى»", "متفق عليه"]));

  if (command === "حسابي") {
    return safeSend(api, threadID, messageID, formatBox(`حساب ${user.name}`, [
      `اللفل: ${user.level}/99 | القوة: ${calcPower(user)}`,
      `الرصيد: ${user.balance} | الخزنة: ${user.vault}`,
      `الحالة: ${wealthStatus(user.balance)}`,
      `الألقاب: ${user.titles.length}`
    ]));
  }

  if (command === "عمل") {
    if (!checkAndSetCooldown(api, threadID, messageID, user, "work", "work", "العمل", false)) {
      saveStore();
      return;
    }
    user.lastWork = Date.now();
    const job = pickRandom(JOBS_LIST);
    const pay = Math.floor(Math.random() * (job.payMax - job.payMin + 1)) + job.payMin;
    user.balance += pay;
    addExpAndLevel(user, 200);
    saveStore();
    return safeSend(api, threadID, messageID, formatBox("عمل يومي", [`${job.name}: +${pay}`, `الرصيد: ${user.balance}`]));
  }

  if (command === "هدية") {
    if (!checkAndSetCooldown(api, threadID, messageID, user, "daily", "daily", "الهدية", false)) {
      saveStore();
      return;
    }
    user.lastDaily = Date.now();
    const gift = Math.floor(Math.random() * 1500) + 500;
    user.balance += gift;
    saveStore();
    return safeSend(api, threadID, messageID, formatBox("هدية يومية", [`+${gift}`, `الرصيد: ${user.balance}`]));
  }

  if (command === "سطو") {
    const now = Date.now();
    if ((user.jailUntil || 0) > now) {
      return safeSend(api, threadID, messageID, formatBox("السجن", [
        `أنت مسجون، المتبقي: ${formatDuration(user.jailUntil - now)}`,
        "استخدم /رشوة [المبلغ] للخروج."
      ]));
    }
    if (!checkAndSetCooldown(api, threadID, messageID, user, "robBank", "robBank", "السطو", false)) {
      saveStore();
      return;
    }
    user.lastRobBank = now;
    if (Math.random() < 0.45) {
      const loot = Math.floor(Math.random() * 4500) + 1500;
      user.balance += loot;
      saveStore();
      return safeSend(api, threadID, messageID, formatBox("سطو ناجح", [`غنيمة البنك: +${loot} عملة`]));
    }
    user.jailUntil = now + 30 * 60 * 1000;
    saveStore();
    return safeSend(api, threadID, messageID, formatBox("فشل السطو", ["تم القبض عليك وسجنك 30 دقيقة."]));
  }

  if (command === "رشوة") {
    const now = Date.now();
    if ((user.jailUntil || 0) <= now) return safeSend(api, threadID, messageID, formatBox("الرشوة", ["لست مسجوناً حالياً."]));
    const bribe = Number(args[0]);
    if (!bribe || bribe < 1000 || user.balance < bribe) return safeSend(api, threadID, messageID, formatBox("الرشوة", ["الحد الأدنى للرشوة 1000 عملة."]));
    user.balance -= bribe;
    if (Math.random() < Math.min(0.9, bribe / 8000)) {
      user.jailUntil = 0;
      saveStore();
      return safeSend(api, threadID, messageID, formatBox("الرشوة", ["تم قبول الرشوة وخروجك من السجن."]));
    }
    saveStore();
    return safeSend(api, threadID, messageID, formatBox("الرشوة", ["رُفضت الرشوة وخسرت المبلغ."]));
  }

  if (command === "رهان") {
    const amt = Number(args[0]);
    if (!amt || amt < 7000 || user.balance < amt) return safeSend(api, threadID, messageID, formatBox("الرهان", ["الحد الأدنى للرهان 7000 عملة."]));
    if (!checkAndSetCooldown(api, threadID, messageID, user, "bet", "bet", "الرهان", true)) {
      saveStore();
      return;
    }
    if (Math.random() < 0.5) {
      user.balance += amt;
      saveStore();
      return safeSend(api, threadID, messageID, formatBox("الرهان", [`ربحت! +${amt} عملة`]));
    }
    user.balance -= amt;
    saveStore();
    return safeSend(api, threadID, messageID, formatBox("الرهان", [`خسرت! -${amt} عملة`]));
  }

  if (command === "سرقة") {
    const targetId = (event.messageReply && String(event.messageReply.senderID || "")) || args[0];
    if (!targetId || String(targetId) === senderID) return safeSend(api, threadID, messageID, formatBox("السرقة", ["رد على رسالة الضحية."]));
    if (!checkAndSetCooldown(api, threadID, messageID, user, "steal", "steal", "السرقة", true)) {
      saveStore();
      return;
    }
    const victim = getUser(targetId);
    if ((victim.shieldExpiresAt || 0) > Date.now()) {
      saveStore();
      return safeSend(api, threadID, messageID, formatBox("السرقة", [`${victim.name} محمي بدرع نشط.`]));
    }
    const stolen = Math.min(victim.vault, Math.floor(Math.random() * 1200) + 200);
    if (stolen <= 0) {
      saveStore();
      return safeSend(api, threadID, messageID, formatBox("السرقة", ["خزنة الضحية فارغة."]));
    }
    victim.vault -= stolen;
    user.balance += stolen;
    saveStore();
    return safeSend(api, threadID, messageID, formatBox("السرقة", [`سرقت ${stolen} من خزنة ${victim.name}.`]));
  }

  if (command === "تحويل") {
    const targetId = (event.messageReply && String(event.messageReply.senderID || "")) || args[0];
    const amt = Number(event.messageReply ? args[0] : args[1]);
    if (!targetId || !amt || amt <= 0 || user.balance < amt) return safeSend(api, threadID, messageID, formatBox("التحويل", ["بيانات أو رصيد غير صحيح."]));
    if (!checkAndSetCooldown(api, threadID, messageID, user, "transfer", "transfer", "التحويل", true)) {
      saveStore();
      return;
    }
    const recipient = getUser(targetId);
    user.balance -= amt;
    recipient.balance += amt;
    saveStore();
    return safeSend(api, threadID, messageID, formatBox("التحويل", [`تم تحويل ${amt} إلى ${recipient.name}.`]));
  }

  if (["ايداع", "إيداع"].includes(command)) {
    const amt = args[0] === "الكل" ? user.balance : Number(args[0]);
    if (!amt || amt <= 0 || user.balance < amt) return safeSend(api, threadID, messageID, formatBox("الخزنة", ["مبلغ غير صحيح."]));
    if (!checkAndSetCooldown(api, threadID, messageID, user, "vaultOps", "vaultOps", "الخزنة", true)) {
      saveStore();
      return;
    }
    user.balance -= amt;
    user.vault += amt;
    saveStore();
    return safeSend(api, threadID, messageID, formatBox("الخزنة", [`تم إيداع ${amt}.`]));
  }

  if (command === "سحب") {
    const amt = args[0] === "الكل" ? user.vault : Number(args[0]);
    if (!amt || amt <= 0 || user.vault < amt) return safeSend(api, threadID, messageID, formatBox("الخزنة", ["مبلغ غير صحيح."]));
    if (!checkAndSetCooldown(api, threadID, messageID, user, "vaultOps", "vaultOps", "الخزنة", true)) {
      saveStore();
      return;
    }
    user.vault -= amt;
    user.balance += amt;
    saveStore();
    return safeSend(api, threadID, messageID, formatBox("الخزنة", [`تم سحب ${amt}.`]));
  }

  if (command === "مزرعة") {
    if (!user.farm.owned) {
      if (user.balance < 10000) return safeSend(api, threadID, messageID, formatBox("المزرعة", ["تحتاج 10000."]));
      user.balance -= 10000;
      user.farm = { owned: true, level: 1, lastCollect: Date.now(), accumulated: 0 };
      saveStore();
    }
    return safeSend(api, threadID, messageID, formatBox(`مزرعة — لفل ${user.farm.level}`, [`المخزون: ${user.farm.accumulated}`]));
  }

  if (command === "ترقية") {
    if (!user.farm.owned || user.farm.level >= 3) return safeSend(api, threadID, messageID, formatBox("المزرعة", ["لا يمكن الترقية."]));
    const cost = user.farm.level === 1 ? 15000 : 30000;
    if (user.balance < cost) return safeSend(api, threadID, messageID, formatBox("المزرعة", [`تحتاج ${cost}.`]));
    user.balance -= cost;
    user.farm.level += 1;
    saveStore();
    return safeSend(api, threadID, messageID, formatBox("المزرعة", [`لفل ${user.farm.level}`]));
  }

  if (command === "حصاد") {
    if (!checkAndSetCooldown(api, threadID, messageID, user, "harvest", "harvest", "الحصاد", true)) {
      saveStore();
      return;
    }
    const gain = user.farm.accumulated || 0;
    user.farm.accumulated = 0;
    user.balance += gain;
    saveStore();
    return safeSend(api, threadID, messageID, formatBox("الحصاد", [`+${gain}`]));
  }

  if (["تصنيفلفل", "تصنيفمال", "تصنيفقوة"].includes(command)) {
    const entries = Object.values(store).map((u) => ({ name: u.name, level: u.level, wealth: u.balance + u.vault, power: calcPower(u) }));
    const key = command === "تصنيفلفل" ? "level" : command === "تصنيفمال" ? "wealth" : "power";
    entries.sort((a, b) => b[key] - a[key]);
    return safeSend(api, threadID, messageID, formatBox("التصنيف", entries.slice(0, 10).map((e, i) => `${i + 1}_ ${e.name}: ${e[key]}`)));
  }

  const adminCommands = [
    "طرد", "حظر", "فكحظر", "كتم", "فككتم", "تثبيت",
    "حذفرسالة", "حذف", "منشن", "منشنالكل",
    "حمايةالاسم", "حمايةالوصف", "حمايةالصورة", "حمايةالكنيات"
  ];
  if (adminCommands.includes(command)) {
    if (!isAdminNow) return safeSend(api, threadID, messageID, formatBox("صلاحيات", ["هذا الأمر للأدمن فقط."]));
    if (command === "كتم") {
      mutedThreads.add(threadID);
      return safeSend(api, threadID, messageID, formatBox("كتم", ["تم كتم المجموعة."]));
    }
    if (command === "فككتم") {
      mutedThreads.delete(threadID);
      return safeSend(api, threadID, messageID, formatBox("فك_كتم", ["تم إلغاء الكتم."]));
    }
    if (command === "طرد") {
      const targetId = (event.messageReply && String(event.messageReply.senderID || "")) || args[0];
      if (!targetId) return safeSend(api, threadID, messageID, formatBox("طرد", ["رد على رسالة العضو أو اكتب الآيدي."]));
      if (typeof api.removeUserFromGroup === "function") {
        api.removeUserFromGroup(String(targetId), threadID, () => {});
      }
      return safeSend(api, threadID, messageID, formatBox("طرد", [`تم طرد ${targetId}.`]));
    }
    if (command === "حظر") {
      const targetId = (event.messageReply && String(event.messageReply.senderID || "")) || args[0];
      if (!targetId) return safeSend(api, threadID, messageID, formatBox("حظر", ["رد على رسالة العضو أو اكتب الآيدي."]));
      getBanSet(threadID).add(String(targetId));
      if (typeof api.removeUserFromGroup === "function") {
        api.removeUserFromGroup(String(targetId), threadID, () => {});
      }
      return safeSend(api, threadID, messageID, formatBox("حظر", [`تم حظر ${targetId}.`]));
    }
    if (command === "فكحظر") {
      const targetId = args[0];
      if (!targetId) return safeSend(api, threadID, messageID, formatBox("فك_حظر", ["اكتب الآيدي."]));
      getBanSet(threadID).delete(String(targetId));
      return safeSend(api, threadID, messageID, formatBox("فك_حظر", [`تم فك الحظر عن ${targetId}.`]));
    }
    if (command === "حذف" || command === "حذفرسالة") {
      const targetMsgId = event.messageReply && event.messageReply.messageID;
      if (!targetMsgId) return safeSend(api, threadID, messageID, formatBox("حذف_رسالة", ["رد على الرسالة المراد حذفها."]));
      if (typeof api.unsendMessage === "function") {
        api.unsendMessage(String(targetMsgId), () => {});
      }
      return;
    }
    if (command === "تثبيت") {
      const targetMsgId = event.messageReply && event.messageReply.messageID;
      if (!targetMsgId) return safeSend(api, threadID, messageID, formatBox("تثبيت", ["رد على الرسالة المراد تثبيتها."]));
      if (typeof api.markAsPinned === "function") {
        api.markAsPinned(String(targetMsgId), true, () => {});
      }
      return safeSend(api, threadID, messageID, formatBox("تثبيت", ["تم تثبيت الرسالة."]));
    }
    if (command === "منشن" || command === "منشنالكل") {
      if (typeof api.getThreadInfo === "function") {
        api.getThreadInfo(threadID, (err, info) => {
          if (err || !info || !Array.isArray(info.participantIDs)) {
            return safeSend(api, threadID, messageID, formatBox("منشن_الكل", ["تعذر جلب قائمة الأعضاء."]));
          }
          const ids = info.participantIDs.map(String);
          const mentions = ids.map((id) => ({ tag: "@الجميع", id }));
          return safeSend(api, threadID, messageID, formatBox("منشن_الكل", [ids.map(() => "@الجميع").join(" ")]), { mentions });
        });
        return;
      }
      return safeSend(api, threadID, messageID, formatBox("منشن_الكل", ["الميزة غير مدعومة في النسخة الحالية."]));
    }
    if (command === "حمايةالاسم") {
      const prot = getThreadProt(threadID);
      prot.name = prot.name ? null : args.join(" ") || "حماية";
      return safeSend(api, threadID, messageID, formatBox("حماية_الاسم", [prot.name ? "تم التفعيل." : "تم الإيقاف."]));
    }
    if (command === "حمايةالوصف") {
      const prot = getThreadProt(threadID);
      prot.desc = !prot.desc;
      return safeSend(api, threadID, messageID, formatBox("حماية_الوصف", [prot.desc ? "تم التفعيل." : "تم الإيقاف."]));
    }
    if (command === "حمايةالصورة") {
      const prot = getThreadProt(threadID);
      prot.photo = !prot.photo;
      return safeSend(api, threadID, messageID, formatBox("حماية_الصورة", [prot.photo ? "تم التفعيل." : "تم الإيقاف."]));
    }
    if (command === "حمايةالكنيات") {
      const prot = getThreadProt(threadID);
      prot.nickname = !prot.nickname;
      return safeSend(api, threadID, messageID, formatBox("حماية_الكنيات", [prot.nickname ? "تم التفعيل." : "تم الإيقاف."]));
    }
  }

  return safeSend(api, threadID, messageID, formatBox("تنبيه", ["أمر غير معروف، اكتب /بوت."]));
}

// ==================== مستمع البوت ====================
function attachBotListeners(api) {
  try {
    api.setOptions({ listenEvents: true, selfListen: false, updatePresence: false });
  } catch (_) {}
  console.log(`\x1b[32m✅ ${BOT_HEADER} شغّال ومتصل بنجاح!\x1b[0m`);

  api.listenMqtt(async (listenErr, event) => {
    if (listenErr || !event) return;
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

    if (!event.body || (event.type !== "message" && event.type !== "message_reply")) return;
    const mid = String(event.messageID || "");
    if (mid && seenMessages.has(mid)) return;
    if (mid) {
      seenMessages.add(mid);
      if (seenMessages.size > 5000) seenMessages.clear();
    }

    const text = String(event.body).trim();
    const messageID = event.messageID;
    const user = getUser(senderID);
    syncFbUserName(api, senderID, user);
    trackGroup(api, threadID);
    updateFarm(user);

    const isAdminNow = await isGroupAdmin(api, threadID, senderID);
    if (mutedThreads.has(threadID) && !isAdminNow) return;

    if (!text.startsWith(PREFIX)) {
      const pending = pendingInput.get(sessionKey);
      if (pending) {
        pendingInput.delete(sessionKey);
        if (pending === "name") return executeCommand(api, event, threadID, messageID, senderID, user, isAdminNow, "تغيير_اسم", [text]);
        if (pending === "decor") return executeCommand(api, event, threadID, messageID, senderID, user, isAdminNow, "زخرفة", [text]);
        if (pending === "love") return executeCommand(api, event, threadID, messageID, senderID, user, isAdminNow, "حب", [text]);
        if (pending === "photo") return executeCommand(api, event, threadID, messageID, senderID, user, isAdminNow, "صورة", [text]);
        if (pending === "pinterest") return executeCommand(api, event, threadID, messageID, senderID, user, isAdminNow, "بنترست", [text]);
        if (pending === "tiktok") return executeCommand(api, event, threadID, messageID, senderID, user, isAdminNow, "تيكتوك", [text]);
        if (pending === "rize") return executeCommand(api, event, threadID, messageID, senderID, user, isAdminNow, "ريزي", [text]);
        if (pending === "bug") return executeCommand(api, event, threadID, messageID, senderID, user, isAdminNow, "بلاغ", [text]);
        if (pending === "suggestion") return executeCommand(api, event, threadID, messageID, senderID, user, isAdminNow, "اقتراح", [text]);
      }

      if (rpsGames.has(sessionKey) && ["1", "2", "3"].includes(text)) {
        rpsGames.delete(sessionKey);
        const bChoice = Math.floor(Math.random() * 3) + 1;
        const pChoice = Number(text);
        let resText = "تعادل!";
        if ((pChoice === 1 && bChoice === 3) || (pChoice === 2 && bChoice === 1) || (pChoice === 3 && bChoice === 2)) {
          resText = "فزت! (+200 عملة)";
          user.balance += 200;
          saveStore();
        } else if (pChoice !== bChoice) resText = "فاز البوت!";
        return safeSend(api, threadID, messageID, formatBox("حجرة ورقة مقص", [resText]));
      }

      if (xoGames.has(sessionKey) && /^[1-9]$/.test(text)) {
        const board = xoGames.get(sessionKey);
        const idx = Number(text) - 1;
        if (board[idx] !== " ") return safeSend(api, threadID, messageID, formatBox("اكس او", ["المكان مشغول."]));
        board[idx] = "X";
        const empty = board.map((v, i) => (v === " " ? i : -1)).filter((i) => i !== -1);
        if (empty.length > 0) board[pickRandom(empty)] = "O";
        if (board.every((v) => v !== " ")) xoGames.delete(sessionKey);
        return safeSend(api, threadID, messageID, formatBox("اكس او", [
          `${board[0] || "1"}|${board[1] || "2"}|${board[2] || "3"}`,
          `${board[3] || "4"}|${board[4] || "5"}|${board[5] || "6"}`,
          `${board[6] || "7"}|${board[7] || "8"}|${board[8] || "9"}`
        ]));
      }

      if (quizGames.has(sessionKey) && ["1", "2", "3", "4"].includes(text)) {
        quizGames.delete(sessionKey);
        if (text === "2") {
          user.balance += 10;
          saveStore();
          return safeSend(api, threadID, messageID, formatBox("اسئلة", ["صحيح! طوكيو (+10 عملات)"]));
        }
        return safeSend(api, threadID, messageID, formatBox("اسئلة", ["خطأ! الصحيحة: 2_طوكيو"]));
      }

      const gState = guessGames.get(sessionKey);
      if (gState && /^\d+$/.test(text)) {
        const num = Number(text);
        if (num === gState.target) {
          guessGames.delete(sessionKey);
          user.balance += 400;
          addExpAndLevel(user, 150);
          saveStore();
          return safeSend(api, threadID, messageID, formatBox("تخمين الرقم", [`صح! ${num} (+400 عملة)`]));
        }
        return safeSend(api, threadID, messageID, formatBox("تخمين الرقم", [num < gState.target ? "أكبر ⬆️" : "أصغر ⬇️"]));
      }

      if (/^\d+$/.test(text)) {
        const replyCtx = getReplyMenuContext(threadID, event);
        if (!replyCtx) return;
        if (replyCtx === "main") {
          const catText = categoryMenuText(text);
          if (catText) return sendMenu(api, threadID, messageID, catText, text);
          return;
        }
        const action = subOptionAction(replyCtx, text, sessionKey);
        if (!action) return;
        if (action.startsWith("CMD:")) return executeCommand(api, event, threadID, messageID, senderID, user, isAdminNow, action.slice(4), []);
        return safeSend(api, threadID, messageID, action);
      }
      return;
    }

    const parts = text.slice(PREFIX.length).trim().split(/\s+/);
    return executeCommand(api, event, threadID, messageID, senderID, user, isAdminNow, parts[0] || "", parts.slice(1));
  });
}

if (!login) {
  console.warn("⚠️ لم يتم العثور على أي مكتبة FCA مثبتة حالياً.");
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
