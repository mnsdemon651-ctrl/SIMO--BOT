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

const BOT_VERSION = "v3.3.0-AR-EMERALD";
const BOT_NAME = "𝑹𝑰𝒁𝑬 𝑩𝑶𝑻";
const BOT_NAME_AR = "ريـزي بـوت";
const BOT_HEADER = "❀ 𝑹𝑰𝒁𝑬 𝑩𝑶𝑻 ريـزي بـوت ❀";
const APPSTATE_PATH = path.join(process.cwd(), "appstate.json");
const ASSETS_DIR = path.join(process.cwd(), "assets");
const DATA_DIR = path.join(process.cwd(), "data");
const BANK_FILE = path.join(DATA_DIR, "bank.json");
const TOWER_FILE = path.join(DATA_DIR, "tower.json");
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
      const found = info.adminIDs.some((a) => String(a.id || a) === String(uid));
      resolve(found);
    });
  });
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

// ==================== قاعدة البيانات واللاعبين ====================
function ensureDataDir() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch (_) {}
}

function loadJsonFile(filePath) {
  ensureDataDir();
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, "utf8"));
    }
  } catch (_) {}
  return {};
}

function saveJsonFile(filePath, data) {
  ensureDataDir();
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
  } catch (_) {}
}

let store = loadJsonFile(BANK_FILE);
function saveStore() {
  saveJsonFile(BANK_FILE, store);
}

function getUser(uid) {
  const k = String(uid);
  if (!store[k]) {
    store[k] = {
      name: `لاعب ${k.slice(-4)}`,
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
      lastDuel: 0,
      farm: {
        owned: false,
        level: 0,
        lastCollect: 0,
        accumulated: 0
      }
    };
  }
  if (!store[k].farm) {
    store[k].farm = { owned: false, level: 0, lastCollect: 0, accumulated: 0 };
  }
  return store[k];
}

// متجر الألقاب الفخمة (+31 لقب)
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

// متجر الأسلحة الفخمة
const WEAPONS_SHOP = [
  { id: 1, key: "ump", name: "رشاش UMP", price: 8500, power: 45 },
  { id: 2, key: "abyss_blade", name: "نصل الهاوية", price: 22000, power: 95 },
  { id: 3, key: "armored_sword", name: "السيف المدرع", price: 52000, power: 185 },
  { id: 4, key: "emerald_reaper", name: "منجل الزمرد", price: 135000, power: 360 }
];

// متجر الدروع الفخمة
const SHIELDS_SHOP = [
  { id: 1, key: "sky_heart", name: "القلب السماوي", price: 16000, protectPct: 25, hours: 3, power: 50 },
  { id: 2, key: "dark_shield", name: "درع الظلام", price: 48000, protectPct: 60, hours: 4, power: 130 },
  { id: 3, key: "sovereign_ward", name: "حاجز السيادة", price: 115000, protectPct: 115, hours: 5, power: 280 }
];

const JOBS_LIST = [
  { id: 1, name: "منظف حمامات", payMin: 400, payMax: 900 },
  { id: 2, name: "نجار", payMin: 1200, payMax: 2400 },
  { id: 3, name: "حداد أسلحة", payMin: 2800, payMax: 4500 },
  { id: 4, name: "مستكشف مغارات", payMin: 5000, payMax: 8500 }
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
  const maxHours = 6;
  const maxCap = ratePerHour * maxHours;

  if (!f.lastCollect) f.lastCollect = now;
  const elapsedHours = Math.floor((now - f.lastCollect) / hourMs);
  if (elapsedHours > 0) {
    const gain = Math.min(maxCap - f.accumulated, elapsedHours * ratePerHour);
    if (gain > 0) f.accumulated += gain;
    f.lastCollect += elapsedHours * hourMs;
  }
}

function formatDuration(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${h}س ${m}د ${s}ث`;
}

// ==================== حالات ومواقيت الصلاة ====================
const PRAYER_TIMES = {
  الجزائر: "الفجر 06:05 | الظهر 13:05 | العصر 15:40 | المغرب 18:05 | العشاء 19:30",
  المغرب: "الفجر 06:25 | الظهر 13:25 | العصر 16:00 | المغرب 18:25 | العشاء 19:48",
  العراق: "الفجر 05:30 | الظهر 12:08 | العصر 14:55 | المغرب 17:02 | العشاء 18:22",
  سوريا: "الفجر 05:40 | الظهر 12:15 | العصر 14:58 | المغرب 17:05 | العشاء 18:26",
  ليبيا: "الفجر 06:00 | الظهر 12:48 | العصر 15:25 | المغرب 17:45 | العشاء 19:08"
};

const guessGames = new Map();
const seenMessages = new Set();

const mutedThreads = new Set();
const bannedByThread = new Map();
const threadProtections = new Map();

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

function formatBox(title, bodyLines = [], mood = "happy") {
  const faces = {
    happy: ["(⁠≧⁠▽⁠≦⁠)", "(⁠⁠╹⁠▽⁠╹⁠⁠)", "(≡^∇^≡)"],
    sad: ["(´・д・｀)"],
    judge: ["(눈‸눈)"]
  };
  const face = (faces[mood] || faces.happy)[Math.floor(Math.random() * 3)];
  return [
    `🌿 ✱${title}✱ ${face}`,
    "❦ ══════•⊰❂⊱•══════ ❦",
    ...(Array.isArray(bodyLines) ? bodyLines : [String(bodyLines)]),
    "",
    `${BOT_HEADER} | طابع زمردي فاخر ✨`
  ].join("\n");
}

function safeSend(api, threadID, messageID, text, extra = {}, callback = null) {
  if (!api || typeof api.sendMessage !== "function" || !threadID) return;
  const tid = String(threadID);
  const attachment = extra && extra.attachment ? extra.attachment : null;
  const payload = attachment ? { body: String(text), attachment } : String(text);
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

// ==================== بطاقات خضراء فخمة (بشخصية Reze) ====================
function resolveRezeAssetDataUri() {
  const candidates = ["reze.png", "reze.jpg", "reze.webp"];
  for (const name of candidates) {
    const full = path.join(ASSETS_DIR, name);
    if (fs.existsSync(full)) {
      const ext = name.endsWith(".png") ? "png" : name.endsWith(".webp") ? "webp" : "jpeg";
      const b64 = fs.readFileSync(full).toString("base64");
      return `data:image/${ext};base64,${b64}`;
    }
  }
  return null;
}

function saveEmeraldCardSvg(title, lines, filePrefix = "card", badge = "REZE EMERALD") {
  const esc = (s) =>
    String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  const rezeUri = resolveRezeAssetDataUri();
  const tspans = lines
    .slice(0, 12)
    .map((line, i) => `<tspan x="64" dy="${i === 0 ? 0 : 40}">${esc(line)}</tspan>`)
    .join("");

  const avatarBlock = rezeUri
    ? `
      <clipPath id="rezeClip">
        <circle cx="965" cy="360" r="160"/>
      </clipPath>
      <circle cx="965" cy="360" r="169" fill="none" stroke="#6ee7b7" stroke-width="5"/>
      <image href="${rezeUri}" x="800" y="190" width="330" height="340" preserveAspectRatio="xMidYMin slice" clip-path="url(#rezeClip)"/>
    `
    : `
      <circle cx="965" cy="360" r="160" fill="#064e3b" stroke="#6ee7b7" stroke-width="4"/>
      <text x="965" y="348" text-anchor="middle" fill="#a7f3d0" font-size="36" font-weight="bold" font-family="Tahoma, sans-serif">REZE</text>
      <text x="965" y="395" text-anchor="middle" fill="#6ee7b7" font-size="22" font-family="Tahoma, sans-serif">شعر بنفسجي • عيون خضراء</text>
    `;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1240" height="720" viewBox="0 0 1240 720">
  <defs>
    <linearGradient id="emeraldBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#041813"/>
      <stop offset="55%" stop-color="#0a3b2c"/>
      <stop offset="100%" stop-color="#137547"/>
    </linearGradient>
    <linearGradient id="accentGlow" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#34d399" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#a7f3d0" stop-opacity="0.06"/>
    </linearGradient>
  </defs>
  <rect width="1240" height="720" rx="34" fill="url(#emeraldBg)"/>
  <circle cx="1080" cy="110" r="160" fill="url(#accentGlow)"/>
  <circle cx="130" cy="650" r="180" fill="#10b981" opacity="0.14"/>
  <rect x="28" y="28" width="1184" height="664" rx="26" fill="none" stroke="#6ee7b7" stroke-opacity="0.45" stroke-width="3"/>
  <rect x="64" y="64" width="270" height="42" rx="21" fill="#065f46" stroke="#34d399" stroke-width="1.5"/>
  <text x="199" y="92" text-anchor="middle" fill="#d1fae5" font-size="20" font-weight="bold" font-family="Tahoma, sans-serif">${esc(badge)}</text>
  <text x="64" y="160" fill="#ecfdf5" font-size="46" font-weight="bold" font-family="Tahoma, sans-serif">${esc(title)}</text>
  <text x="64" y="225" fill="#a7f3d0" font-size="27" font-family="Tahoma, sans-serif">${tspans}</text>
  ${avatarBlock}
  <text x="64" y="658" fill="#6ee7b7" font-size="23" font-family="Tahoma, sans-serif">${esc(BOT_HEADER)} • تصميم زمردي أصلي</text>
</svg>`;
  const dir = path.join(process.cwd(), "cache");
  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, `${Date.now()}_${filePrefix}.svg`);
  fs.writeFileSync(filePath, svg, "utf8");
  return filePath;
}

// ==================== لعبة البرج (100 طابق) داخل البوت ====================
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

const savedTowerRooms = loadJsonFile(TOWER_FILE);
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
    name: name || `لاعب ${String(uid).slice(-4)}`,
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
  const name = isFinal
    ? "👑 ملك قمة البرج (الزعيم الأخير)"
    : isBoss
      ? `🔥 زعيم الطابق ${floor}`
      : isMiniBoss
        ? `⚔️ حارس الطابق ${floor}`
        : `👹 وحش الطابق ${floor}`;
  return { name, level: floor, hp: maxHp, maxHp, atk, isBoss, isFinal };
}

function grantTowerTitles(p, floor) {
  const unlocked = [];
  if (floor >= 10 && !p.titles.includes("فاتح العشرة (+10 هجوم)")) {
    p.titles.push("فاتح العشرة (+10 هجوم)");
    unlocked.push("فاتح العشرة");
  }
  if (p.bossKills >= 3 && !p.titles.includes("قاهر الزعماء (+20 هجوم)")) {
    p.titles.push("قاهر الزعماء (+20 هجوم)");
    unlocked.push("قاهر الزعماء");
  }
  if (floor >= 100 && !p.titles.includes("سيد البرج الأعلى (+40 هجوم/دفاع)")) {
    p.titles.push("سيد البرج الأعلى (+40 هجوم/دفاع)");
    unlocked.push("سيد البرج الأعلى");
  }
  return unlocked;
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
  const p = room.players[room.turnIndex];
  const e = room.enemy;
  const playersLines = room.players.map((pl, idx) => {
    const marker = idx === room.turnIndex ? "👉 " : "• ";
    return `${marker}${pl.name} (Lv.${pl.level}/99) | ❤️ ${pl.hp}/${pl.maxHp} | ⚡ ${pl.energy}/${pl.maxEnergy} | قدرة: ${pl.ability ? pl.ability.name : "غير محددة"} | مهارة: ${pl.skill ? pl.skill.name : "غير محددة"}`;
  });
  return formatBox(`البرج — الطابق ${room.floor}/100`, [
    `الخصم: ${e.name} | Level: ${e.level} | ❤️ ${e.hp}/${e.maxHp}`,
    ...playersLines,
    room.shopOpen ? "🛒 متجر البرج مفتوح! استخدم /متجر_البرج ثم /شراء_برج [1-3]" : "",
    "الخيارات: /هجوم | /قدرتي | /مهارتي | /جرعة"
  ].filter(Boolean), "happy");
}

function sendTowerCard(api, threadID, messageID, title, lines, mood = "happy") {
  const card = saveEmeraldCardSvg(title, lines, "tower", "برج 100 طابق");
  return safeSend(
    api,
    threadID,
    messageID,
    formatBox(title, lines, mood),
    { attachment: fs.createReadStream(card) },
    () => safeUnlink(card)
  );
}

function addTowerExp(p, expGain) {
  p.exp += expGain;
  let levels = 0;
  while (p.level < 99 && p.exp >= p.level * 1000) {
    p.exp -= p.level * 1000;
    p.level += 1;
    p.maxHp += 15;
    p.maxEnergy += 10;
    p.hp = p.maxHp;
    p.energy = p.maxEnergy;
    levels += 1;
  }
  if (p.level >= 99) {
    p.level = 99;
    p.exp = 0;
  }
  return levels;
}

function handleTowerCommands(api, threadID, messageID, senderID, command, args, isAdminNow) {
  const tid = String(threadID);
  const uid = String(senderID);
  let room = getTowerRoom(tid);

  if (command === "الغاءالبرج" || command === "إلغاءالبرج" || command === "إلغاء_البرج") {
    if (!isAdminNow) return safeSend(api, tid, messageID, formatBox("صلاحيات", ["هذا الأمر للأدمن والمطور فقط."], "judge"));
    towerRooms.delete(tid);
    saveTowerRooms();
    return safeSend(api, tid, messageID, formatBox("البرج", ["تم إلغاء غرفة البرج في هذه المجموعة."], "happy"));
  }

  if (command === "برج" || command === "برجثنائي") {
    const mode = command === "برجثنائي" || args[0] === "2" ? 2 : 1;
    const bankUser = getUser(uid);
    const p1 = createTowerPlayer(uid, bankUser.name || "لاعب 1");
    room = {
      mode,
      floor: 1,
      players: [p1],
      turnIndex: 0,
      enemy: spawnTowerEnemy(1),
      awaitingNext: false,
      shopOpen: false,
      started: mode === 1
    };
    towerRooms.set(tid, room);
    saveTowerRooms();
    const abilitiesTxt = TOWER_ABILITIES.map((a) => `${a.id}: ${a.name}`).join(" | ");
    const skillsTxt = TOWER_SKILLS.map((s) => `${s.id}: ${s.name} [⚡${s.cost}]`).join(" | ");
    return sendTowerCard(api, tid, messageID, "بدء مغامرة البرج", [
      mode === 2 ? "وضع لاعبين اثنين — اكتب /انضمام للّاعب الثاني." : "وضع لاعب واحد — الطابق 1 جاهز.",
      `القدرات: ${abilitiesTxt}`,
      `المهارات: ${skillsTxt}`,
      "اختر مرة واحدة: /اختيار_قدرة [flame|aegis|pulse] و /اختيار_مهارة [slash|heal|nova]"
    ], "happy");
  }

  if (command === "انضمام") {
    if (!room || room.mode !== 2) return safeSend(api, tid, messageID, formatBox("البرج", ["لا توجد غرفة ثنائية بانتظار لاعب ثانٍ."], "judge"));
    if (room.players.length >= 2) return safeSend(api, tid, messageID, formatBox("البرج", ["الغرفة مكتملة بلاعبين."], "judge"));
    if (room.players[0].uid === uid) return safeSend(api, tid, messageID, formatBox("البرج", ["أنت اللاعب الأول بالفعل."], "judge"));
    const bankUser = getUser(uid);
    room.players.push(createTowerPlayer(uid, bankUser.name || "لاعب 2"));
    room.started = true;
    saveTowerRooms();
    return safeSend(api, tid, messageID, formatBox("البرج", ["انضم اللاعب الثاني! حدد كل لاعب قدرته ومهارته ثم ابدأ بـ /حالة_البرج."], "happy"));
  }

  if (!room) return false;
  const playerIdx = room.players.findIndex((p) => p.uid === uid);

  if (command === "اختيارقدرة" || command === "اختيار_قدرة") {
    if (playerIdx === -1) return true;
    const p = room.players[playerIdx];
    if (p.ability) return safeSend(api, tid, messageID, formatBox("البرج", [`قدرتك (${p.ability.name}) مثبتة ولا يمكن تغييرها من تلقاء نفسها.`], "judge"));
    const chosen = TOWER_ABILITIES.find((a) => a.id === (args[0] || "").toLowerCase());
    if (!chosen) return safeSend(api, tid, messageID, formatBox("البرج", ["اختر: flame أو aegis أو pulse"], "judge"));
    p.ability = chosen;
    saveTowerRooms();
    return safeSend(api, tid, messageID, formatBox("البرج", [`تم تثبيت قدرتك: ${chosen.name}`], "happy"));
  }

  if (command === "اختيارمهارة" || command === "اختيار_مهارة") {
    if (playerIdx === -1) return true;
    const p = room.players[playerIdx];
    if (p.skill) return safeSend(api, tid, messageID, formatBox("البرج", [`مهارتك (${p.skill.name}) مثبتة ولا يمكن تغييرها من تلقاء نفسها.`], "judge"));
    const chosen = TOWER_SKILLS.find((s) => s.id === (args[0] || "").toLowerCase());
    if (!chosen) return safeSend(api, tid, messageID, formatBox("البرج", ["اختر: slash أو heal أو nova"], "judge"));
    p.skill = chosen;
    saveTowerRooms();
    return safeSend(api, tid, messageID, formatBox("البرج", [`تم تثبيت مهارتك: ${chosen.name}`], "happy"));
  }

  if (command === "حالةالبرج" || command === "حالة_البرج") {
    const p = room.players[room.turnIndex];
    const e = room.enemy;
    return sendTowerCard(api, tid, messageID, `البرج — الطابق ${room.floor}/100`, [
      `الخصم: ${e.name} | ❤️ ${e.hp}/${e.maxHp}`,
      `الدور: ${p.name} (Lv.${p.level}/99) | ❤️ ${p.hp}/${p.maxHp} | ⚡ ${p.energy}/${p.maxEnergy}`,
      "الخيارات: /هجوم | /قدرتي | /مهارتي | /جرعة"
    ], "happy");
  }

  if (command === "متجرالبرج" || command === "متجر_البرج") {
    if (!room.shopOpen) return safeSend(api, tid, messageID, formatBox("متجر البرج", ["متجر البرج يظهر كل 5 طوابق (5، 10، 15...)."], "judge"));
    const items = towerShopItems(room.floor).map((i) => `${i.id}. ${i.name} — ${i.cost} عملة برج`);
    return sendTowerCard(api, tid, messageID, `متجر الطابق ${room.floor}`, items, "happy");
  }

  if (command === "شراءبرج" || command === "شراء_برج") {
    if (!room.shopOpen || playerIdx === -1) return true;
    const p = room.players[playerIdx];
    const item = towerShopItems(room.floor).find((i) => i.id === Number(args[0]));
    if (!item || p.towerCoins < item.cost) return safeSend(api, tid, messageID, formatBox("متجر البرج", ["رقم غير صحيح أو عملات البرج غير كافية."], "sad"));
    p.towerCoins -= item.cost;
    if (item.type === "potion") p.potions += item.value;
    else if (item.type === "energy") p.energy = Math.min(p.maxEnergy, p.energy + item.value);
    else p.resources.push(item.value);
    saveTowerRooms();
    return safeSend(api, tid, messageID, formatBox("متجر البرج", [`تم شراء: ${item.name}`], "happy"));
  }

  if (command === "التالي") {
    if (!room.awaitingNext) return safeSend(api, tid, messageID, formatBox("البرج", ["أنهِ المعركة الحالية أولاً."], "judge"));
    if (room.floor >= 100) return safeSend(api, tid, messageID, formatBox("البرج", ["وصلت إلى الطابق 100 وأنهيت البرج!"], "happy"));
    room.floor += 1;
    room.awaitingNext = false;
    room.shopOpen = room.floor % 5 === 0;
    room.enemy = spawnTowerEnemy(room.floor);
    room.turnIndex = 0;
    saveTowerRooms();
    return sendTowerCard(api, tid, messageID, `البرج — الطابق ${room.floor}/100`, [
      `الخصم: ${room.enemy.name} | ❤️ ${room.enemy.hp}/${room.enemy.maxHp}`,
      "الخيارات: /هجوم | /قدرتي | /مهارتي | /جرعة"
    ], "happy");
  }

  if (command === "استراحة") {
    room.players.forEach((pl) => {
      pl.hp = pl.maxHp;
      pl.energy = pl.maxEnergy;
    });
    saveTowerRooms();
    return safeSend(api, tid, messageID, formatBox("البرج", [
      "استرحتم واكتملت الصحة والطاقة.",
      room.awaitingNext ? "اكتب /التالي عندما تقرر الصعود." : "جاهزون للقتال."
    ], "happy"));
  }

  if (["هجوم", "قدرتي", "مهارتي", "جرعة"].includes(command)) {
    if (room.awaitingNext) return safeSend(api, tid, messageID, formatBox("البرج", ["الطابق منتهٍ! اختر /التالي أو /استراحة."], "judge"));
    const active = room.players[room.turnIndex];
    if (!active || active.uid !== uid) return safeSend(api, tid, messageID, formatBox("البرج", ["ليس دورك الآن!"], "judge"));

    let actionMsg = "";
    if (command === "جرعة") {
      if (active.potions <= 0) return safeSend(api, tid, messageID, formatBox("البرج", ["لا تملك جرعات."], "sad"));
      active.potions -= 1;
      active.hp = Math.min(active.maxHp, active.hp + 45);
      actionMsg = `${active.name} استخدم جرعة (+45 HP).`;
    } else if (command === "قدرتي") {
      if (!active.ability) return safeSend(api, tid, messageID, formatBox("البرج", ["لم تختر قدرة بعد."], "judge"));
      const dmg = Math.floor((18 + active.level * 5) * (active.ability.id === "flame" ? 1.15 : 1.0));
      room.enemy.hp = Math.max(0, room.enemy.hp - dmg);
      actionMsg = `${active.name} فعّل قدرته (${active.ability.name}) وألحق ${dmg} ضرر.`;
    } else if (command === "مهارتي") {
      if (!active.skill) return safeSend(api, tid, messageID, formatBox("البرج", ["لم تختر مهارة بعد."], "judge"));
      if (active.energy < active.skill.cost) return safeSend(api, tid, messageID, formatBox("البرج", ["طاقتك غير كافية للمهارة!"], "sad"));
      active.energy -= active.skill.cost;
      if (active.skill.heal) {
        active.hp = Math.min(active.maxHp, active.hp + active.skill.heal);
        actionMsg = `${active.name} استخدم ${active.skill.name} واستعاد ${active.skill.heal} HP.`;
      } else {
        const dmg = Math.floor((20 + active.level * 6) * active.skill.mult * (active.ability && active.ability.id === "pulse" ? 1.2 : 1.0));
        room.enemy.hp = Math.max(0, room.enemy.hp - dmg);
        actionMsg = `${active.name} أطلق ${active.skill.name} وألحق ${dmg} ضرر.`;
      }
    } else {
      const dmg = Math.floor((15 + active.level * 4) * (active.ability && active.ability.id === "flame" ? 1.15 : 1.0));
      room.enemy.hp = Math.max(0, room.enemy.hp - dmg);
      actionMsg = `${active.name} هاجم وألحق ${dmg} ضرر.`;
    }

    if (room.enemy.hp <= 0) {
      const expGain = (room.enemy.isBoss ? 1400 : 500) + room.floor * 40;
      const coinGain = (room.enemy.isBoss ? 600 : 180) + room.floor * 25;
      const tCoins = (room.enemy.isBoss ? 60 : 20) + Math.floor(room.floor / 2);
      const resourceDrop = `كنز الطابق ${room.floor}`;
      const unlockedAll = [];
      room.players.forEach((pl) => {
        if (room.enemy.isBoss) pl.bossKills += 1;
        pl.coins += coinGain;
        pl.towerCoins += tCoins;
        pl.resources.push(resourceDrop);
        addTowerExp(pl, expGain);
        unlockedAll.push(...grantTowerTitles(pl, room.floor));

        const bankUser = getUser(pl.uid);
        bankUser.balance += coinGain;
        addExpAndLevel(bankUser, Math.floor(expGain / 2));
      });
      saveStore();
      room.awaitingNext = true;
      room.shopOpen = (room.floor + 1) % 5 === 0;
      saveTowerRooms();
      return sendTowerCard(api, tid, messageID, "فوز في الطابق", [
        actionMsg,
        `المكافآت: +${expGain} EXP | +${coinGain} عملة | +${tCoins} عملة برج`,
        unlockedAll.length ? `ألقاب جديدة: ${unlockedAll.join("، ")}` : "",
        "انتهى الطابق — اختر: /التالي أو /استراحة"
      ].filter(Boolean), "happy");
    }

    const defMult = active.ability && active.ability.id === "aegis" ? 0.8 : 1.0;
    const eDmg = Math.max(1, Math.floor(room.enemy.atk * defMult));
    active.hp = Math.max(0, active.hp - eDmg);
    const counterMsg = `👹 ${room.enemy.name} هاجم ${active.name} (-${eDmg} HP).`;
    if (active.hp <= 0) {
      active.hp = Math.floor(active.maxHp / 2);
      active.energy = active.maxEnergy;
      room.turnIndex = (room.turnIndex + 1) % room.players.length;
      saveTowerRooms();
      return sendTowerCard(api, tid, messageID, "سقوط في البرج", [actionMsg, counterMsg, `سقط ${active.name} وتم إنعاشه بنصف الصحة.`], "sad");
    }

    room.turnIndex = (room.turnIndex + 1) % room.players.length;
    saveTowerRooms();
    return safeSend(api, tid, messageID, formatTowerBattle(room));
  }

  return false;
}

// ==================== بحث صور وتيك توك ====================
async function searchImageUrl(query) {
  const clean = cleanQuery(query) || "anime";
  const tokens = clean.toLowerCase().split(/\s+/).filter(Boolean);
  try {
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=15&gsrsearch=${encodeURIComponent(clean + " filetype:bitmap")}&prop=imageinfo&iiprop=url&format=json&origin=*`;
    const res = await axios.get(url, {
      headers: { "User-Agent": `${BOT_NAME}/1.0` },
      timeout: 12000
    });
    const pages = res.data && res.data.query && res.data.query.pages
      ? Object.values(res.data.query.pages)
      : [];
    const ranked = pages
      .map((p) => ({
        title: String(p.title || "").toLowerCase(),
        url: p.imageinfo && p.imageinfo[0] && p.imageinfo[0].url
      }))
      .filter((x) => x.url && /\.(jpg|jpeg|png|webp)$/i.test(x.url))
      .map((x) => ({
        ...x,
        score: tokens.reduce((acc, t) => acc + (x.title.includes(t) ? 1 : 0), 0)
      }))
      .sort((a, b) => b.score - a.score);
    if (ranked.length) return ranked[0].url;
  } catch (_) {}
  return null;
}

async function sendImageFromSearch(api, threadID, messageID, query, caption) {
  const clean = cleanQuery(query) || "anime";
  const foundUrl = await searchImageUrl(clean);
  if (!foundUrl) {
    return safeSend(
      api,
      threadID,
      messageID,
      formatBox(caption, [
        `لم أجد نتيجة مطابقة كافية لـ: ${clean}`,
        `جرّب البحث المباشر: https://www.pinterest.com/search/pins/?q=${encodeURIComponent(clean)}`
      ], "sad")
    );
  }
  const cacheDir = path.join(process.cwd(), "cache");
  fs.mkdirSync(cacheDir, { recursive: true });
  const tempPath = path.join(cacheDir, `${Date.now()}_img.jpg`);
  try {
    const imgRes = await axios.get(foundUrl, {
      headers: { "User-Agent": `${BOT_NAME}/1.0` },
      responseType: "arraybuffer",
      timeout: 20000
    });
    fs.writeFileSync(tempPath, Buffer.from(imgRes.data));
    safeSend(
      api,
      threadID,
      messageID,
      formatBox(caption, [`🔍 البحث: ${clean}`, "تفضل/تفضلي 🌿"], "happy"),
      { attachment: fs.createReadStream(tempPath) },
      () => safeUnlink(tempPath)
    );
  } catch (_) {
    safeUnlink(tempPath);
    safeSend(api, threadID, messageID, formatBox(caption, [`تعذر تنزيل الصورة: ${foundUrl}`], "sad"));
  }
}

async function handleTikTokCommand(api, threadID, messageID, query) {
  const q = cleanQuery(query);
  if (!q) {
    return safeSend(api, threadID, messageID, formatBox("تيك توك", ["اكتب: /تيكتوك + اسم المقطع أو الوصف"], "judge"));
  }
  if (process.env.TIKTOK_API_URL) {
    try {
      const { data } = await axios.get(`${process.env.TIKTOK_API_URL}?q=${encodeURIComponent(q)}`, { timeout: 15000 });
      const videoUrl = data && (data.video || data.url || data.play);
      if (videoUrl) {
        return safeSend(api, threadID, messageID, formatBox("تيك توك", [`🎬 ${q}`, videoUrl], "happy"));
      }
    } catch (_) {}
  }
  return safeSend(
    api,
    threadID,
    messageID,
    formatBox("تيك توك", [
      `🔍 البحث المطلوب: ${q}`,
      `رابط البحث: https://www.tiktok.com/search?q=${encodeURIComponent(q)}`,
      "ملاحظة: التحميل المباشر من تيك توك على السيرفر يحتاج ربط TIKTOK_API_URL لتجاوز حظر المنصة."
    ], "judge")
  );
}

// ==================== ردود ريزي الذكية ====================
function rizeCuteReply(prompt) {
  const p = String(prompt || "").trim();
  if (!p) return "نعم يا قلبي؟ قوليلي إيش تبغين أبحثلك أو أساعدك فيه 🌿";
  if (p.includes("مطور") || p.includes("صنعك") || p.includes("مين انت")) {
    return `أنا ${BOT_NAME_AR} ✨ مطوري هو Costa JK، والأدمن حقنا ᏒᎯᏦᎯᏁ ᎻᎾᏕᏕᎯᎷ! أتكلم معك بكل حب ولطافة 🌿`;
  }
  return `يا عيوني~ بخصوص "${p}"، أنا هنا أساعدك وأرتبها لك بأحلى شكل! (⁠≧⁠▽⁠≦⁠) 🌿`;
}

// ==================== قوائم الأوامر ====================
function mainMenuText() {
  return formatBox(`أوامر ${BOT_NAME}`, [
    "البرج: /برج /برج_ثنائي /انضمام /اختيار_قدرة /اختيار_مهارة /التالي /استراحة /إلغاء_البرج",
    "اقتصاد: /حسابي /تغيير_اسم /عمل /هدية /تحويل /رهان /سطو /رشوة /إيداع /سحب /سرقة",
    "المتاجر: /ألقاب [صفحة] /شراءلقب /أسلحة /شراءسلاح /شراءدرع /مزرعة /ترقية /حصاد",
    "الألعاب والتصنيف: /تخمين /مبارزة /تصنيف_لفل /تصنيف_مال /تصنيف_قوة /حالة_السيرفر",
    "الميديا: /صورة /بنترست /تيكتوك /الصلاة /ريزي + كلامك"
  ], "happy");
}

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
    updateFarm(user);

    const isAdminNow = await isGroupAdmin(api, threadID, senderID);
    if (mutedThreads.has(threadID) && !isAdminNow) return;

    if (!text.startsWith(PREFIX)) {
      const gState = guessGames.get(sessionKey);
      if (gState && /^\d+$/.test(text)) {
        const num = Number(text);
        gState.tries += 1;
        if (num === gState.target) {
          guessGames.delete(sessionKey);
          const reward = addExpAndLevel(user, 150);
          user.balance += 400;
          saveStore();
          const card = saveEmeraldCardSvg("تخمين الرقم — فوز!", [
            `الرقم الصحيح: ${num}`,
            `المكافأة: +400 عملة | +150 EXP`,
            `اللفل الحالي: ${user.level}/99`
          ], "guess_win", "ألعاب");
          return safeSend(
            api,
            threadID,
            messageID,
            formatBox("تخمين الرقم", [`صح! الرقم ${num} (+400 عملة، +150 EXP، لفل ${user.level})`, reward.bonusCoins ? `مكافأة لفل: +${reward.bonusCoins}` : ""], "happy"),
            { attachment: fs.createReadStream(card) },
            () => safeUnlink(card)
          );
        }
        return safeSend(api, threadID, messageID, formatBox("تخمين الرقم", [num < gState.target ? "أكبر ⬆️" : "أصغر ⬇️"], "judge"));
      }
      return;
    }

    const parts = text.slice(PREFIX.length).trim().split(/\s+/);
    const command = normalizeText(parts[0] || "");
    const args = parts.slice(1);

    if (handleTowerCommands(api, threadID, messageID, senderID, command, args, isAdminNow)) return;

    if (["اوامر", "قائمة", "menu", "help", "بوت"].includes(command)) {
      const svg = saveEmeraldCardSvg("قائمة أوامر ريزي بوت", [
        `اللفل: ${user.level}/99 | الرصيد: ${user.balance} | الخزنة: ${user.vault}`,
        "البرج: /برج /برج_ثنائي /انضمام /اختيار_قدرة /اختيار_مهارة",
        "المتاجر: /ألقاب [1-2] /شراءلقب /أسلحة /شراءسلاح /شراءدرع",
        "اقتصاد: /عمل /هدية /تحويل /إيداع /سحب /مزرعة /ترقية /حصاد",
        "ألعاب وميديا: /تخمين /مبارزة /صورة /بنترست /تيكتوك /ريزي"
      ], "menu", "القائمة الرئيسية");
      return safeSend(api, threadID, messageID, mainMenuText(), { attachment: fs.createReadStream(svg) }, () => safeUnlink(svg));
    }

    if (["حالةالسيرفر", "حالة_السيرفر", "uptime"].includes(command)) {
      const usersCount = Object.keys(store).length;
      const towerCount = towerRooms.size;
      const uptime = formatDuration(Date.now() - BOT_START_TIME);
      const svg = saveEmeraldCardSvg("حالة السيرفر", [
        `النسخة: ${BOT_VERSION}`,
        `مدة التشغيل: ${uptime}`,
        `اللاعبون المسجلون: ${usersCount}`,
        `غرف البرج النشطة: ${towerCount}`
      ], "server", "النظام");
      return safeSend(
        api,
        threadID,
        messageID,
        formatBox("حالة السيرفر", [`النسخة: ${BOT_VERSION}`, `مدة التشغيل: ${uptime}`, `اللاعبون: ${usersCount} | غرف البرج: ${towerCount}`], "happy"),
        { attachment: fs.createReadStream(svg) },
        () => safeUnlink(svg)
      );
    }

    if (["تغييرالاسم", "تغيير_اسم"].includes(command)) {
      const newName = args.join(" ").trim();
      if (!newName || newName.length > 24) {
        return safeSend(api, threadID, messageID, formatBox("تغيير الاسم", ["اكتب: /تغيير_اسم + الاسم الجديد (حتى 24 حرفاً)."], "judge"));
      }
      user.name = newName;
      saveStore();
      return safeSend(api, threadID, messageID, formatBox("تغيير الاسم", [`تم تحديث اسمك إلى: ${newName}`], "happy"));
    }

    if (command === "تخمين") {
      const target = Math.floor(Math.random() * 50) + 1;
      guessGames.set(sessionKey, { target, tries: 0 });
      const card = saveEmeraldCardSvg("لعبة تخمين الرقم", [
        "اخترت رقماً بين 1 و 50.",
        "أرسل رقمك مباشرة في الدردشة للتخمين!"
      ], "guess", "ألعاب");
      return safeSend(
        api,
        threadID,
        messageID,
        formatBox("تخمين الرقم", ["اخترت رقماً بين 1 و 50، أرسل تخمينك."], "happy"),
        { attachment: fs.createReadStream(card) },
        () => safeUnlink(card)
      );
    }

    if (command === "مبارزة") {
      const targetId = (event.messageReply && String(event.messageReply.senderID || "")) || args[0];
      if (!targetId || String(targetId) === senderID) {
        return safeSend(api, threadID, messageID, formatBox("المبارزة", ["رد على رسالة الخصم أو اكتب /مبارزة + الآيدي."], "judge"));
      }
      const now = Date.now();
      if (now - (user.lastDuel || 0) < 300000) {
        const rem = Math.ceil((300000 - (now - user.lastDuel)) / 60000);
        return safeSend(api, threadID, messageID, formatBox("المبارزة", [`انتظر ${rem} دقيقة قبل المبارزة التالية.`], "judge"));
      }
      const rival = getUser(targetId);
      user.lastDuel = now;
      const myScore = calcPower(user) * (0.75 + Math.random() * 0.5);
      const rivalScore = calcPower(rival) * (0.75 + Math.random() * 0.5);
      const prize = 1200;
      const winner = myScore >= rivalScore ? user : rival;
      const loser = winner === user ? rival : user;
      winner.balance += prize;
      addExpAndLevel(winner, 180);
      saveStore();
      const card = saveEmeraldCardSvg("نتيجة المبارزة", [
        `الفائز: ${winner.name} (+${prize} عملة)`,
        `المنافس: ${loser.name}`,
        `قوة الفائز: ${calcPower(winner)} | قوة المنافس: ${calcPower(loser)}`
      ], "duel", "ساحة القتال");
      return safeSend(
        api,
        threadID,
        messageID,
        formatBox("المبارزة", [`🏆 الفائز: ${winner.name} (+${prize} عملة، +180 EXP)`], "happy"),
        { attachment: fs.createReadStream(card) },
        () => safeUnlink(card)
      );
    }

    if (command === "ريزي") {
      return safeSend(api, threadID, messageID, formatBox("ريزي 🌿", [rizeCuteReply(args.join(" "))], "happy"));
    }

    if (["صورة", "صور", "بنترست"].includes(command)) {
      if (!args.length) return safeSend(api, threadID, messageID, formatBox("البحث", ["اكتب: /بنترست + وصف واضح"], "judge"));
      return sendImageFromSearch(api, threadID, messageID, args.join(" "), command === "بنترست" ? "بنترست" : "صورة");
    }

    if (["تيكتوك", "tiktok"].includes(command)) {
      return handleTikTokCommand(api, threadID, messageID, args.join(" "));
    }

    if (["الصلاة", "الصلاه", "مواقيت"].includes(command)) {
      const lines = Object.entries(PRAYER_TIMES).map(([city, t]) => `🕌 ${city}: ${t}`);
      return safeSend(api, threadID, messageID, formatBox("مواقيت الصلاة", lines, "happy"));
    }

    if (command === "حسابي") {
      const power = calcPower(user);
      const shieldActive = user.shieldExpiresAt > Date.now() ? "مفعّل" : "منتهٍ/غير مفعّل";
      const svg = saveEmeraldCardSvg(`حالة ${user.name}`, [
        `Level: ${user.level}/99 | EXP: ${user.exp}/${user.level * 1000}`,
        `الرصيد: ${user.balance} | الخزنة: ${user.vault}`,
        `القوة: ${power} | الألقاب: ${user.titles.length}`,
        `الأسلحة: ${user.weapons.join("، ") || "لا يوجد"}`,
        `الدرع: ${shieldActive}`
      ], "status", "الملف الشخصي");
      return safeSend(api, threadID, messageID, formatBox("حالة اللاعب", [
        `👤 ${user.name} | ⭐ Lv.${user.level}/99 | ⚡ قوة ${power}`,
        `💰 الرصيد: ${user.balance} | 🏦 الخزنة: ${user.vault}`,
        `🏅 الألقاب (${user.titles.length}): ${user.titles.join("، ") || "لا يوجد"}`
      ], "happy"), { attachment: fs.createReadStream(svg) }, () => safeUnlink(svg));
    }

    if (command === "عمل") {
      const cd = 3 * 3600 * 1000;
      const now = Date.now();
      if (now - user.lastWork < cd) {
        const rem = Math.ceil((cd - (now - user.lastWork)) / 60000);
        return safeSend(api, threadID, messageID, formatBox("العمل", [`انتظر ${rem} دقيقة للكولداون (3 ساعات).`], "judge"));
      }
      const job = pickRandom(JOBS_LIST);
      const pay = Math.floor(Math.random() * (job.payMax - job.payMin + 1)) + job.payMin;
      user.lastWork = now;
      user.balance += pay;
      const lvl = addExpAndLevel(user, 200);
      saveStore();
      return safeSend(api, threadID, messageID, formatBox("العمل", [
        `المهنة: ${job.name}`,
        `الأجر: +${pay} | +200 EXP`,
        lvl.bonusCoins ? `مكافأة لفل: +${lvl.bonusCoins}` : `اللفل: ${user.level}`
      ], "happy"));
    }

    if (command === "هدية") {
      const now = Date.now();
      if (now - user.lastDaily < 86400000) return safeSend(api, threadID, messageID, formatBox("الهدية اليومية", ["أخذت هديتك اليوم ⏳"], "judge"));
      const gift = Math.floor(Math.random() * 1500) + 500;
      user.lastDaily = now;
      user.balance += gift;
      saveStore();
      return safeSend(api, threadID, messageID, formatBox("الهدية اليومية", [`حصلت على +${gift} عملة!`], "happy"));
    }

    if (command === "تحويل") {
      const targetId = (event.messageReply && String(event.messageReply.senderID || "")) || args[0];
      const amt = Number(event.messageReply ? args[0] : args[1]);
      if (!targetId || String(targetId) === senderID || !amt || amt <= 0) {
        return safeSend(api, threadID, messageID, formatBox("التحويل", ["رد على رسالة اللاعب واكتب /تحويل [المبلغ]."], "judge"));
      }
      if (user.balance < amt) return safeSend(api, threadID, messageID, formatBox("التحويل", ["رصيدك لا يكفي."], "sad"));
      const recipient = getUser(targetId);
      user.balance -= amt;
      recipient.balance += amt;
      saveStore();
      return safeSend(api, threadID, messageID, formatBox("التحويل", [`تم تحويل ${amt} عملة إلى ${recipient.name}.`], "happy"));
    }

    if (command === "رهان") {
      const bet = Number(args[0]);
      if (!bet || bet < 7000) return safeSend(api, threadID, messageID, formatBox("المراهنة", ["الحد الأدنى للمراهنة 7000 عملة."], "judge"));
      if (user.balance < bet) return safeSend(api, threadID, messageID, formatBox("المراهنة", ["رصيدك لا يكفي."], "sad"));
      const r = Math.random();
      let symbols, mult, label;
      if (r < 0.01) { symbols = ["ألماس", "ألماس", "ألماس"]; mult = 10; label = "نادرة جداً جداً ×10"; }
      else if (r < 0.06) { symbols = ["ذهب", "ذهب", "ذهب"]; mult = 5; label = "نادرة جداً ×5"; }
      else if (r < 0.18) { symbols = ["فضة", "فضة", "فضة"]; mult = 3; label = "متوسطة ×3"; }
      else if (r < 0.42) { symbols = ["تفاح", "تفاح", "تفاح"]; mult = 2; label = "عادية ×2"; }
      else {
        const pool = ["تفاح", "فضة", "ذهب", "ألماس"];
        symbols = [pickRandom(pool), pickRandom(pool), pickRandom(pool)];
        if (symbols[0] === symbols[1] && symbols[1] === symbols[2]) symbols[2] = "تفاح";
        mult = 0;
        label = "خسارة";
      }
      if (mult > 0) {
        user.balance += bet * (mult - 1);
        saveStore();
        const card = saveEmeraldCardSvg("رهان رابح!", [`${symbols.join(" / ")}`, `${label} → ربحك: ${bet * mult}`], "bet_win", "كازينو البرج");
        return safeSend(api, threadID, messageID, formatBox("المراهنة", [`${symbols.join(" / ")}`, `${label} → ربحك: ${bet * mult}`], "happy"), { attachment: fs.createReadStream(card) }, () => safeUnlink(card));
      }
      user.balance -= bet;
      saveStore();
      return safeSend(api, threadID, messageID, formatBox("المراهنة", [`${symbols.join(" / ")}`, `خسرت رهانك: -${bet}`], "sad"));
    }

    if (command === "سطو") {
      const now = Date.now();
      if (user.jailUntil > now) {
        return safeSend(api, threadID, messageID, formatBox("السجن", ["أنت في السجن! استخدم /رشوة [مبلغ] لمحاولة الخروج."], "judge"));
      }
      if (now - user.lastRobBank < 86400000) {
        return safeSend(api, threadID, messageID, formatBox("سطو بنك", ["السطو متاح كل 24 ساعة."], "judge"));
      }
      user.lastRobBank = now;
      const powerBonus = Math.min(0.35, calcPower(user) / 5000);
      const success = Math.random() < 0.42 + powerBonus;
      if (success) {
        user.balance += 15000;
        saveStore();
        return safeSend(api, threadID, messageID, formatBox("سطو بنك", ["نجح السطو! حصلت على +15000 عملة."], "happy"));
      }
      const loss = Math.floor(user.balance * 0.3);
      user.balance = Math.max(0, user.balance - loss);
      user.jailUntil = now + 1800 * 1000;
      saveStore();
      return safeSend(api, threadID, messageID, formatBox("السجن", [`فشل السطو ودخلت السجن! خسرت 30% من رصيدك (-${loss}).`], "sad"));
    }

    if (command === "رشوة") {
      const now = Date.now();
      if (user.jailUntil <= now) return safeSend(api, threadID, messageID, formatBox("الرشوة", ["لست في السجن."], "happy"));
      const bribe = Number(args[0]);
      if (!bribe || bribe <= 0 || user.balance < bribe) return safeSend(api, threadID, messageID, formatBox("الرشوة", ["حدد مبلغ رشوة صحيح تملكه في رصيدك."], "judge"));
      user.balance -= bribe;
      const chance = Math.min(0.9, 0.2 + bribe / 20000);
      if (Math.random() < chance) {
        user.jailUntil = 0;
        saveStore();
        return safeSend(api, threadID, messageID, formatBox("الرشوة", ["نجحت الرشوة وخرجت من السجن!"], "happy"));
      }
      saveStore();
      return safeSend(api, threadID, messageID, formatBox("الرشوة", [`فشلت الرشوة وراح المبلغ (-${bribe}).`], "sad"));
    }

    if (["ايداع", "إيداع"].includes(command)) {
      const amt = args[0] === "الكل" ? user.balance : Number(args[0]);
      if (!amt || amt <= 0 || user.balance < amt) return safeSend
