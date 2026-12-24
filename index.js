const fs = require("fs");
const path = require("path");
const axios = require("axios");
const express = require("express");
const { login } = require("ws3-fca");

// ======================================================
// 0) حماية العملية من السقوط المفاجئ
// ======================================================
process.on("unhandledRejection", (reason) => {
  const msg = reason && reason.message ? reason.message : String(reason);
  if (msg.includes("MessageID should be of type string")) {
    console.warn("[WS3-FCA WARNING]", msg);
    return;
  }
  console.error("[UNHANDLED REJECTION]", reason);
});

process.on("uncaughtException", (err) => {
  console.error("[UNCAUGHT EXCEPTION]", (err && err.message) || err);
});

// ======================================================
// 1) خادم ويب بسيط لـ Render
// ======================================================
const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.get("/", (req, res) => {
  res.status(200).send("RIZE BOT is alive and running! ✅");
});

app.listen(PORT, () => {
  console.log(`🌐 خادم الويب شغّال على المنفذ ${PORT}`);
});

const BOT_NAME = "RIZE BOT";
const BOT_NAME_AR = "ريزي بوت";
const APPSTATE_PATH = path.join(process.cwd(), "appstate.json");
const PREFIX = "/";

function loadAppState() {
  if (process.env.APPSTATE_JSON) {
    return JSON.parse(process.env.APPSTATE_JSON);
  }
  if (fs.existsSync(APPSTATE_PATH)) {
    return JSON.parse(fs.readFileSync(APPSTATE_PATH, "utf8"));
  }
  throw new Error("APPSTATE_JSON and appstate.json are both missing");
}

let appState;
try {
  appState = loadAppState();
  if (!Array.isArray(appState) || appState.length === 0) {
    throw new Error("appState must be a non-empty array");
  }
} catch (error) {
  console.error("\x1b[31m❌ خطأ: APPSTATE_JSON أو appstate.json غير موجود أو غير صالح!\x1b[0m", error.message);
  process.exit(1);
}

const guessGames = new Map();
const quizGames = new Map();
const mathGames = new Map();
const scrambleGames = new Map();
const cosplayReplies = new Map();
const towerPlayers = new Map();

// ======================================================
// 2) الوجوه التعبيرية والتنسيق والإرسال الآمن
// ======================================================
const KAOMOJIS = {
  happy: ["(⁠・⁠∀⁠・⁠)", "(⁠⁠╹⁠▽⁠╹⁠⁠)", "(⁠≧⁠▽⁠≦⁠)", "(≡^∇^≡)"],
  sad: ["(´・д・｀)"],
  judge: ["(눈‸눈)"]
};

const EN_BOLD_ITALIC = {
  A: "𝑨", B: "𝑩", C: "𝑪", D: "𝑫", E: "𝑬", F: "𝑭", G: "𝑮", H: "𝑯", I: "𝑰", J: "𝑱", K: "𝑲", L: "𝑳", M: "𝑴",
  N: "𝑵", O: "𝑶", P: "𝑷", Q: "𝑸", R: "𝑹", S: "𝑺", T: "𝑻", U: "𝑼", V: "𝑽", W: "𝑾", X: "𝑿", Y: "𝒀", Z: "𝒁",
  a: "𝒂", b: "𝒃", c: "𝒄", d: "𝒅", e: "𝒆", f: "𝒇", g: "𝒈", h: "𝒉", i: "𝒊", j: "𝒋", k: "𝒌", l: "𝒍", m: "𝒎",
  n: "𝒏", o: "𝒐", p: "𝒑", q: "𝒒", r: "𝒓", s: "𝒔", t: "𝒕", u: "𝒖", v: "𝒗", w: "𝒘", x: "𝒙", y: "𝒚", z: "𝒛"
};

const NUM_DOUBLE = {
  "0": "𝟘", "1": "𝟙", "2": "𝟚", "3": "𝟛", "4": "𝟜",
  "5": "𝟝", "6": "𝟞", "7": "𝟟", "8": "𝟠", "9": "𝟡"
};

const HARAKAT_REGEX = /[\u064B-\u065F\u0670]/g;

function pickFace(mood = "happy") {
  const pool = KAOMOJIS[mood] || KAOMOJIS.happy;
  return pool[Math.floor(Math.random() * pool.length)];
}

function stretchArabicWord(word) {
  const clean = word.replace(HARAKAT_REGEX, "");
  const chars = [...clean];
  if (chars.length < 3) return word;
  const idx = Math.min(1, chars.length - 2);
  if (chars[idx] === "ـ" || chars[idx + 1] === "ـ") return word;
  chars.splice(idx + 1, 0, "ـ");
  return chars.join("");
}

function rizeFont(text) {
  if (!text) return "";
  return String(text)
    .split(/(\s+)/)
    .map((token) => {
      if (/^\s+$/.test(token)) return token;
      const hasArabic = /[\u0600-\u06FF]/.test(token);
      const processed = hasArabic ? stretchArabicWord(token) : token;
      return [...processed]
        .map((ch) => EN_BOLD_ITALIC[ch] || NUM_DOUBLE[ch] || ch)
        .join("");
    })
    .join("");
}

function frameText(body, mood = "happy") {
  const face = pickFace(mood);
  const lines = String(body)
    .split("\n")
    .map((line) => rizeFont(line));
  return [
    "╔.★. .═══════════╗",
    `  ${face}  ${rizeFont(BOT_NAME)}`,
    ...lines.map((l) => `  ${l}`),
    "╚═══════════. .★.╝"
  ].join("\n");
}

function safeSend(api, threadID, _messageID, body, mood = "happy", extra = {}, callback = null) {
  if (!api || typeof api.sendMessage !== "function" || !threadID) return;

  const tid = String(threadID).valueOf();
  const formatted = frameText(body, mood);
  const attachment = extra && extra.attachment ? extra.attachment : null;
  const payload = attachment ? { body: formatted, attachment } : formatted;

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

// ======================================================
// 3) مواقيت الدول العربية والعالم
// ======================================================
function buildWorldTimesText() {
  const now = new Date();
  const zones = [
    { label: "الجزائر", tz: "Africa/Algiers" },
    { label: "المغرب", tz: "Africa/Casablanca" },
    { label: "تونس", tz: "Africa/Tunis" },
    { label: "مصر", tz: "Africa/Cairo" },
    { label: "السعودية", tz: "Asia/Riyadh" },
    { label: "الإمارات", tz: "Asia/Dubai" },
    { label: "العراق", tz: "Asia/Baghdad" },
    { label: "فلسطين/الأردن", tz: "Asia/Amman" },
    { label: "فرنسا", tz: "Europe/Paris" },
    { label: "اليابان", tz: "Asia/Tokyo" }
  ];

  const rows = zones.map((z) => {
    try {
      const t = new Intl.DateTimeFormat("ar-DZ", {
        timeZone: z.tz,
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
      }).format(now);
      return `• ${z.label}: ${t}`;
    } catch (_) {
      return `• ${z.label}: --:--`;
    }
  });

  return ["🕒 مواقيت الدول العربية والعالم:", ...rows].join("\n");
}

// ======================================================
// 4) بنوك الأسئلة والألعاب
// ======================================================
const questions = [
  { q: "ما هي عاصمة الجزائر؟", a: "الجزائر" },
  { q: "كم عدد قارات العالم؟", a: "7" },
  { q: "ما هو أسرع حيوان بري؟", a: "الفهد" },
  { q: "كم عدد أيام السنة العادية؟", a: "365" },
  { q: "ما هو أكبر محيط في العالم؟", a: "المحيط الهادئ" },
  { q: "ما هي أطول سورة في القرآن الكريم؟", a: "البقرة" },
  { q: "ما هو الكوكب الملقب بالكوكب الأحمر؟", a: "المريخ" },
  { q: "كم عدد ألوان قوس قزح؟", a: "7" },
  { q: "ما هي عاصمة اليابان؟", a: "طوكيو" },
  { q: "ما هو أكبر كوكب في المجموعة الشمسية؟", a: "المشتري" }
];

const riddles = [
  { q: "ما هو الشيء الذي كلما أخذت منه كبر؟", a: "الحفرة" },
  { q: "ما هو الشيء الذي يمشي ويقف وليس له أرجل؟", a: "الساعة" },
  { q: "ما هو الشيء الذي له أسنان ولا يعض؟", a: "المشط" },
  { q: "ما هو الشيء الذي يكتب ولا يقرأ؟", a: "القلم" },
  { q: "ما هو الشيء الذي إذا أكلت نصفه مت وإذا أكلته كله لم تمت؟", a: "سمسم" }
];

const truthList = [
  "ما هو أكبر سر لم تخبر به أحداً؟",
  "من هو أكثر شخص تثق به في هذه المجموعة؟",
  "ما هو أكثر موقف محرج مررت به؟",
  "ما هي العادة التي تتمنى التخلص منها؟",
  "ما هو حلمك الذي لم تحققه بعد؟"
];

const dareList = [
  "أرسل إيموجي يصف مزاجك الآن في 3 رسائل متتالية!",
  "اكتب جملة تمدح فيها نفسك بأسلوب درامي!",
  "تحدى شخصاً في المجموعة بلعبة /حجر أو /ورقة أو /مقص!",
  "استعمل أمر /زخرف على اسمك الآن!",
  "اكتب نكتة قصيرة لإضحاك المجموعة!"
];

const jokes = [
  "واحد اشترى ساعة، لقاها واقفة، جابلها كرسي!",
  "سألوا طالب: ليه ما جبت دفتر الرياضيات؟ قال: لأني أحل المشاكل في عقلي!",
  "واحد قال لصاحبه: عقلي اليوم شغال 100%.. قاله: طبيعي لأنه على وضع الطيران!",
  "مبرمج دخل المطبخ، قال لأمه: لو في أكل أرجعيه، لو لا ارمي Error!"
];

const quotes = [
  "النجاح ليس نهاية، والفشل ليس قاتلاً، الشجاعة في الاستمرار هي الأهم.",
  "لا تنتظر الفرصة، اصنعها بنفسك.",
  "من جدّ وجد، ومن زرع حصد.",
  "كل إنجاز عظيم بدأ بقرار المحاولة.",
  "الثقة بالنفس هي أول سر من أسرار النجاح."
];

const facts = [
  "الأخطبوط يمتلك 3 قلوب ودمه لونه أزرق!",
  "النحل لا ينام أبداً طوال حياته!",
  "الفيل هو الحيوان الوحيد الذي لا يستطيع القفز!",
  "العسل هو الطعام الوحيد الذي لا يفسد مهما طال الزمن!",
  "كوكب الزهرة يدور حول نفسه بعكس اتجاه معظم الكواكب!"
];

const scrambleWords = ["الجزائر", "البرمجة", "أنمي", "كمبيوتر", "مغامرة", "البرج", "الزعيم", "كرة", "ذكاء"];

const styles = {
  boldItalic: { name: "مائل عريض (𝑵)", map: EN_BOLD_ITALIC },
  doubleStruck: {
    name: "مزدوج (𝕍)",
    map: {
      A: "𝔸", B: "𝔹", C: "ℂ", D: "𝔻", E: "𝔼", F: "𝔽", G: "𝔾", H: "ℍ", I: "𝕀", J: "𝕁", K: "𝕂", L: "𝕃", M: "𝕄",
      N: "ℕ", O: "𝕆", P: "ℙ", Q: "ℚ", R: "ℝ", S: "𝕊", T: "𝕋", U: "𝕌", V: "𝕍", W: "𝕎", X: "𝕏", Y: "𝕐", Z: "ℤ",
      a: "𝕒", b: "𝕓", c: "𝕔", d: "𝕕", e: "𝕖", f: "𝕗", g: "𝕘", h: "𝕙", i: "𝕚", j: "𝕛", k: "𝕜", l: "𝕝", m: "𝕞",
      n: "𝕟", o: "𝕠", p: "𝕡", q: "𝕢", r: "𝕣", s: "𝕤", t: "𝕥", u: "𝕦", v: "𝕧", w: "𝕨", x: "𝕩", y: "𝕪", z: "𝕫"
    }
  }
};

function stylizeText(text, map) {
  return [...String(text)].map((ch) => map[ch] || ch).join("");
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ======================================================
// 5) نظام لعبة برج الـ 100 طابق
// ======================================================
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
  return [
    `🏰 الطابق: ${p.floor} / 100`,
    `👹 الوحش: ${m.name} (Lv.${m.level})`,
    `❤️ صحة الوحش: ${m.hp}/${m.maxHp}`,
    `👤 ${p.name} (Lv.${p.level}) | ❤️ ${p.hp}/${p.maxHp} | ⚡ ${p.energy}/${p.maxEnergy}`,
    "الخيارات: /هجوم | /قدرة | /مهارة | /جرعة"
  ].join("\n");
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
  const resourceGain = p.monster.isBoss ? 3 : 1;

  p.exp += expGain;
  p.coins += coinGain;
  p.resources += resourceGain;
  p.monstersDefeated += 1;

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

  let titleText = "";
  if (p.floor === 1 && !p.titles.includes("بداية المغامرة")) {
    p.titles.push("بداية المغامرة");
    titleText += "\n🏅 لقب: بداية المغامرة";
  }
  if (p.floor === 10 && !p.titles.includes("قاهر الزعماء")) {
    p.titles.push("قاهر الزعماء");
    titleText += "\n🏅 لقب: قاهر الزعماء";
  }
  if (p.floor === 100 && !p.titles.includes("سيد البرج")) {
    p.titles.push("سيد البرج");
    titleText += "\n👑 لقب: سيد البرج";
  }

  const finishedFloor = p.floor;
  p.monster = null;
  p.awaitingDecision = finishedFloor < 100;

  if (finishedFloor >= 100) {
    return `🎉 ختمت البرج بالكامل!${levelUpText}${titleText}`;
  }

  const shopNote = finishedFloor % 5 === 0 ? "\n🏪 المتجر متاح الآن (/متجر)" : "";
  return [
    `🎉 فزت في الطابق ${finishedFloor}!`,
    `+${expGain} EXP | +${coinGain} عملة | +${resourceGain} موارد${levelUpText}${titleText}${shopNote}`,
    "1️⃣ /التالي | 2️⃣ /استراحة"
  ].join("\n");
}

// ======================================================
// 6) معالجة الرد على أمر الكوسبلاي
// ======================================================
async function handleCosplayReply(api, event) {
  const input = (event.body || "").trim().toLowerCase();
  const threadID = event.threadID;
  const messageID = event.messageID;

  if (input === "صورة") {
    let tempImagePath = null;
    try {
      const apiUrl = "https://api.github.com/repos/HUSSEINHN123/cosplay/contents/images";
      const { data } = await axios.get(apiUrl, { headers: { "User-Agent": BOT_NAME }, timeout: 15000 });
      const files = Array.isArray(data) ? data.filter((f) => /\.(jpg|jpeg|png|gif)$/i.test(f.name)) : [];
      if (!files.length) return safeSend(api, threadID, messageID, "❌ لم يتم العثور على صور.", "sad");

      const randomFile = pickRandom(files);
      tempImagePath = path.join(process.cwd(), "cache", `${Date.now()}_${randomFile.name}`);
      fs.mkdirSync(path.dirname(tempImagePath), { recursive: true });
      const imgRes = await axios.get(randomFile.download_url, { responseType: "arraybuffer", timeout: 20000 });
      fs.writeFileSync(tempImagePath, Buffer.from(imgRes.data));

      if (typeof api.setMessageReaction === "function") {
        api.setMessageReaction("💐", messageID, () => {}, true);
      }
      safeSend(
        api,
        threadID,
        messageID,
        `🌺 تفضل صورة الكوسبلاي\n🖼️ ${randomFile.name}`,
        "happy",
        { attachment: fs.createReadStream(tempImagePath) },
        () => safeUnlink(tempImagePath)
      );
    } catch (_) {
      safeUnlink(tempImagePath);
      safeSend(api, threadID, messageID, "❌ تعذر جلب الصورة الآن.", "sad");
    }
    return;
  }

  if (input === "مقطع") {
    let tempVideoPath = null;
    try {
      const apiUrl = "https://api.github.com/repos/ajirodesu/cosplay/contents";
      const { data } = await axios.get(apiUrl, { headers: { "User-Agent": BOT_NAME }, timeout: 15000 });
      const files = Array.isArray(data) ? data.filter((f) => /\.mp4$/i.test(f.name)) : [];
      if (!files.length) return safeSend(api, threadID, messageID, "❌ لم يتم العثور على مقاطع.", "sad");

      const randomFile = pickRandom(files);
      tempVideoPath = path.join(process.cwd(), "temp", `${Date.now()}_cosplay.mp4`);
      fs.mkdirSync(path.dirname(tempVideoPath), { recursive: true });
      const videoRes = await axios.get(randomFile.download_url, { responseType: "stream", timeout: 30000 });
      const writeStream = fs.createWriteStream(tempVideoPath);
      videoRes.data.pipe(writeStream);

      writeStream.on("finish", () => {
        if (typeof api.setMessageReaction === "function") {
          api.setMessageReaction("💐", messageID, () => {}, true);
        }
        safeSend(
          api,
          threadID,
          messageID,
          "🌺 تفضل مقطع الكوسبلاي",
          "happy",
          { attachment: fs.createReadStream(tempVideoPath) },
          () => safeUnlink(tempVideoPath)
        );
      });
      writeStream.on("error", () => {
        safeUnlink(tempVideoPath);
        safeSend(api, threadID, messageID, "❌ فشل تحميل المقطع.", "sad");
      });
    } catch (_) {
      safeUnlink(tempVideoPath);
      safeSend(api, threadID, messageID, "❌ تعذر تنزيل المقطع الآن.", "sad");
    }
    return;
  }

  safeSend(api, threadID, messageID, "⚠️ اكتب [صورة] أو [مقطع] فقط.", "judge");
}

// ======================================================
// 7) تسجيل الدخول والاستماع
// ======================================================
login({ appState }, (err, api) => {
  if (err) {
    console.error("\x1b[31m❌ فشل تسجيل الدخول:\x1b[0m", err);
    return;
  }

  api.setOptions({ listenEvents: true, selfListen: false, updatePresence: true });
  console.log(`\x1b[32m✅ ${BOT_NAME} (${BOT_NAME_AR}) شغّال ومتصل بنجاح!\x1b[0m`);

  api.listenMqtt((listenErr, event) => {
    if (listenErr) {
      console.error("خطأ في الاستماع:", listenErr);
      return;
    }

    if (!event || !event.body) return;
    if (event.type !== "message" && event.type !== "message_reply") return;

    const text = String(event.body).trim();
    const threadID = event.threadID;
    const messageID = event.messageID;
    const senderID = event.senderID;

    if (event.type === "message_reply" && event.messageReply) {
      const pending = cosplayReplies.get(event.messageReply.messageID);
      if (pending && String(senderID) === String(pending.author)) {
        return handleCosplayReply(api, event);
      }
    }

    if (!text.startsWith(PREFIX)) return;

    const parts = text.slice(PREFIX.length).trim().split(/\s+/);
    const command = normalizeText(parts[0] || "");
    const args = parts.slice(1);

    if (command === "بوت" || command === "ping") {
      return safeSend(api, threadID, messageID, `${BOT_NAME_AR} شغّال 100%`, "happy");
    }

    if (command === "اوامر" || command === "help") {
      return safeSend(
        api,
        threadID,
        messageID,
        [
          "قائمة الأوامر الأساسية:",
          "/بوت - فحص الحالة",
          "/الوقت - مواقيت الدول",
          "/نكتة - /حكمه - /معلومه",
          "/صراحه - /تحدي - /لغز",
          "/كوسبلاي - رد بـ صورة أو مقطع",
          "/برج - بدء برج الـ 100 طابق"
        ].join("\n"),
        "happy"
      );
    }

    if (command === "الوقت") {
      return safeSend(api, threadID, messageID, buildWorldTimesText(), "happy");
    }

    if (command === "نكتة") return safeSend(api, threadID, messageID, pickRandom(jokes), "happy");
    if (command === "حكمه" || command === "حكمة") return safeSend(api, threadID, messageID, pickRandom(quotes), "happy");
    if (command === "معلومه" || command === "معلومة") return safeSend(api, threadID, messageID, pickRandom(facts), "happy");
    if (command === "صراحه" || command === "صراحة") return safeSend(api, threadID, messageID, pickRandom(truthList), "judge");
    if (command === "تحدي") return safeSend(api, threadID, messageID, pickRandom(dareList), "happy");
    if (command === "لغز") {
      const item = pickRandom(riddles);
      return safeSend(api, threadID, messageID, `🧩 ${item.q}`, "judge");
    }

    if (command === "زخرف" && args.length) {
      const styled = stylizeText(args.join(" "), styles.doubleStruck.map);
      return safeSend(api, threadID, messageID, styled, "happy");
    }

    if (command === "كوسبلاي") {
      return safeSend(
        api,
        threadID,
        messageID,
        "رد على هذه الرسالة بـ [صورة] أو [مقطع]",
        "happy",
        {},
        (sendErr, info) => {
          if (!sendErr && info && info.messageID) {
            cosplayReplies.set(info.messageID, { author: senderID });
          }
        }
      );
    }

    if (command === "برج") {
      const key = String(senderID);
      let player = towerPlayers.get(key);
      if (!player) {
        player = {
          name: `لاعب ${key.slice(-4)}`,
          level: 1,
          exp: 0,
          hp: 100,
          maxHp: 100,
          energy: 50,
          maxEnergy: 50,
          coins: 0,
          resources: 0,
          monstersDefeated: 0,
          titles: [],
          floor: 1,
          monster: spawnMonster(1),
          awaitingDecision: false
        };
        towerPlayers.set(key, player);
      } else if (!player.monster) {
        player.monster = spawnMonster(player.floor);
      }
      return safeSend(api, threadID, messageID, formatMonsterStatus(player), "happy");
    }

    return safeSend(api, threadID, messageID, "أمر غير معروف، اكتب /اوامر", "judge");
  });
});
