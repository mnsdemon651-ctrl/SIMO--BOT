const fs = require("fs");
const path = require("path");
const axios = require("axios");
const express = require("express");
const { login } = require("ws3-fca");

process.on("unhandledRejection", (reason) => {
  console.error("[UNHANDLED REJECTION]", reason);
});

// ======================================================
// 1) خادم ويب بسيط لكي تعمل الاستضافة المجانية (Render)
// ======================================================
const app = express();
const PORT = process.env.PORT || 3000;

app.get("/", (req, res) => {
  res.send("RIZE BOT is alive and running! ✅");
});

app.listen(PORT, () => {
  console.log(`🌐 خادم الويب شغّال على المنفذ ${PORT}`);
});

const BOT_NAME = "RIZE BOT";
const BOT_NAME_AR = "ريزي بوت";
const APPSTATE_PATH = "./appstate.json";

let appState;
try {
  if (process.env.APPSTATE_JSON) {
    appState = JSON.parse(process.env.APPSTATE_JSON);
  } else {
    appState = JSON.parse(fs.readFileSync(APPSTATE_PATH, "utf8"));
  }
} catch (error) {
  console.error("\x1b[31m❌ خطأ: لم يتم العثور على APPSTATE_JSON أو أن صيغته غير صحيحة!\x1b[0m");
  process.exit(1);
}

const PREFIX = "/";
const guessGames = new Map();
const quizGames = new Map();
const mathGames = new Map();
const scrambleGames = new Map();
const cosplayReplies = new Map();
const towerPlayers = new Map();

// ======================================================
// 2) الوجوه التعبيرية (Kaomoji) + الإطار الدائم
// ======================================================
const KAOMOJIS = {
  happy: ["(⁠・⁠∀⁠・⁠)", "(⁠⁠╹⁠▽⁠╹⁠⁠)", "(⁠≧⁠▽⁠≦⁠)", "(≡^∇^≡)"],
  sad: ["(´・д・｀)"],
  judge: ["(눈‸눈)"]
};

function pickFace(mood = "happy") {
  const pool = KAOMOJIS[mood] || KAOMOJIS.happy;
  return pool[Math.floor(Math.random() * pool.length)];
}

const EN_BOLD_ITALIC = {
  A:"𝑨",B:"𝑩",C:"𝑪",D:"𝑫",E:"𝑬",F:"𝑭",G:"𝑮",H:"𝑯",I:"𝑰",J:"𝑱",K:"𝑲",L:"𝑳",M:"𝑴",
  N:"𝑵",O:"𝑶",P:"𝑷",Q:"𝑸",R:"𝑹",S:"𝑺",T:"𝑻",U:"𝑼",V:"𝑽",W:"𝑾",X:"𝑿",Y:"𝒀",Z:"𝒁",
  a:"𝒂",b:"𝒃",c:"𝒄",d:"𝒅",e:"𝒆",f:"𝒇",g:"𝒈",h:"𝒉",i:"𝒊",j:"𝒋",k:"𝒌",l:"𝒍",m:"𝒎",
  n:"𝒏",o:"𝒐",p:"𝒑",q:"𝒒",r:"𝒓",s:"𝒔",t:"𝒕",u:"𝒖",v:"𝒗",w:"𝒘",x:"𝒙",y:"𝒚",z:"𝒛"
};

const NUM_DOUBLE = {
  "0": "𝟘", "1": "𝟙", "2": "𝟚", "3": "𝟛", "4": "𝟜",
  "5": "𝟝", "6": "𝟞", "7": "𝟟", "8": "𝟠", "9": "𝟡"
};

const HARAKAT_REGEX = /[\u064B-\u065F\u0670]/g;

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
    `  ${face}${rizeFont(BOT_NAME)}`,
    ...lines.map((l) => `  ${l}`), "╚═══════════. .★.╝" ].join("\n"); }  function safeSend(api, threadID, _messageID, body, mood = "happy", extra = {}, callback = null) { if (!threadID) return; const tid = String(threadID); const formatted = frameText(body, mood); const hasAttachment = extra && extra.attachment; const payload = hasAttachment ? { body: formatted, attachment: extra.attachment } : formatted;  try { const res = api.sendMessage(payload, tid, (err, info) => { if (err) console.error("[SEND ERROR]", err.message \vert{}\vert{} err); if (typeof callback === "function") callback(err, info); }); if (res && typeof res.catch === "function") { res.catch((e) => console.error("[SEND PROMISE ERR]", e && e.message ? e.message : e)); } return res; } catch (err) { console.error("[SAFE_SEND CATCH]", err && err.message ? err.message : err); if (typeof callback === "function") callback(err, null); } }  // ====================================================== // 3) مواقيت الدول العربية والعالم // ====================================================== function buildWorldTimesText() { const now = new Date(); const zones = [ { label: "الجزائر", tz: "Africa/Algiers" }, { label: "المغرب", tz: "Africa/Casablanca" }, { label: "تونس", tz: "Africa/Tunis" }, { label: "مصر", tz: "Africa/Cairo" }, { label: "السعودية", tz: "Asia/Riyadh" }, { label: "الإمارات", tz: "Asia/Dubai" }, { label: "العراق", tz: "Asia/Baghdad" }, { label: "فلسطين/الأردن", tz: "Asia/Amman" }, { label: "فرنسا", tz: "Europe/Paris" }, { label: "اليابان", tz: "Asia/Tokyo" } ];  const rows = zones.map((z) => { try { const t = new Intl.DateTimeFormat("ar-DZ", { timeZone: z.tz, hour: "2-digit", minute: "2-digit", hour12: true }).format(now); return `• ${z.label}: ${t}`; } catch (_) { return `• ${z.label}: --:--`;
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
  { q: "ما هو أكبر كوكب في المجموعة الشمسية؟", a: "المشتري" },
  { q: "كم عدد أسنان الإنسان البالغ؟", a: "32" },
  { q: "ما هو المعدن السائل في درجة حرارة الغرفة؟", a: "الزئبق" },
  { q: "ما هي عاصمة مصر؟", a: "القاهرة" },
  { q: "من هو مخترع المصباح الكهربائي؟", a: "إديسون" },
  { q: "كم عدد أضلاع المثلث؟", a: "3" },
  { q: "ما هو أطول نهر في العالم؟", a: "النيل" },
  { q: "ما هي عاصمة فرنسا؟", a: "باريس" },
  { q: "كم عدد لاعبي فريق كرة القدم في الملعب؟", a: "11" },
  { q: "ما هو أضخم حيوان بحري؟", a: "الحوت الأزرق" },
  { q: "ما هي عملة المملكة العربية السعودية؟", a: "الريال" },
  { q: "ما هو الغاز الذي نتنفسه للبقاء على قيد الحياة؟", a: "الأكسجين" },
  { q: "كم عدد ساعات اليوم الواحد؟", a: "24" },
  { q: "ما هي عاصمة إسبانيا؟", a: "مدريد" },
  { q: "ما هو أصلب معدن طبيعي على الأرض؟", a: "الألماس" },
  { q: "كم عدد أركان الإسلام؟", a: "5" },
  { q: "ما هي عاصمة المغرب؟", a: "الرباط" },
  { q: "ما هو اسم صوت الأسد؟", a: "زئير" },
  { q: "كم عدد شهور السنة الميلادية؟", a: "12" },
  { q: "ما هي عاصمة تونس؟", a: "تونس" },
  { q: "ما هو أكبر بلد عربي من حيث المساحة؟", a: "الجزائر" },
  { q: "كم عدد أصابع اليد الواحدة؟", a: "5" },
  { q: "ما هو الكوكب الأقرب إلى الشمس؟", a: "عطارد" },
  { q: "ما هي لغة البرازيل الرسمية؟", a: "البرتغالية" },
  { q: "من هو مؤلف سلسلة أنمي ناروتو؟", a: "كيشيموتو" },
  { q: "ما هو اسم بطل أنمي هجوم العمالقة؟", a: "إيرين" }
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
  boldItalic: {
    name: "مائل عريض (𝑵)",
    map: EN_BOLD_ITALIC
  },
  doubleStruck: {
    name: "مزدوج (𝕍)",
    map: {
      A:"𝔸",B:"𝔹",C:"ℂ",D:"𝔻",E:"𝔼",F:"𝔽",G:"𝔾",H:"ℍ",I:"𝕀",J:"𝕁",K:"𝕂",L:"𝕃",M:"𝕄",
      N:"ℕ",O:"𝕆",P:"ℙ",Q:"ℚ",R:"ℝ",S:"𝕊",T:"𝕋",U:"𝕌",V:"𝕍",W:"𝕎",X:"𝕏",Y:"𝕐",Z:"ℤ",
      a:"𝕒",b:"𝕓",c:"𝕔",d:"𝕕",e:"𝕖",f:"𝕗",g:"𝕘",h:"𝕙",i:"𝕚",j:"𝕛",k:"𝕜",l:"𝕝",m:"𝕞",
      n:"𝕟",o:"𝕠",p:"𝕡",q:"𝕢",r:"𝕣",s:"𝕤",t:"𝕥",u:"𝕦",v:"𝕧",w:"𝕨",x:"𝕩",y:"𝕪",z:"𝕫"
    }
  }
};

function stylizeText(text, map) {
  return [...String(text)].map((ch) => map[ch] || ch).join("");
}

function safeUnlink(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (_) {}
}

function normalizeText(str) {
  return (str || "").trim().toLowerCase().replace(/[إأآا]/g, "ا").replace(/ة/g, "ه");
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
  else if (isBoss) name = `🔥 زعيم الطابق ${floor}`; else if (isMiniBoss) name = `⚔️ حارس الطابق ${floor}`;
  else {
    const names = ["غوبلن الظلام", "ذئب الليل", "هيكل عظمي", "فارس مكسور", "وحش الحجر", "شبح البرج"];
    name = names[floor % names.length];
  }

  return { name, level: floor, hp: baseHp, maxHp: baseHp, atk: baseAtk, isBoss };
}

function formatMonsterStatus(p) {
  const m = p.monster;
  return [
    `🏰 الطابق: ${p.floor} / 100`, `👹 الوحش: ${m.name} (Lv.${m.level})`, `❤️ صحة الوحش: ${m.hp}/${m.maxHp}`, `👤 ${p.name} (Lv.${p.level}) \vert{} ❤️ ${p.hp}/${p.maxHp} \vert{} ⚡${p.energy}/${p.maxEnergy}`, "الخيارات: /هجوم \vert{} /قدرة \vert{} /مهارة \vert{} /جرعة" ].join("\n"); }  function getTitleBonus(p) { let bonus = 0; if (p.titles.includes("بداية المغامرة")) bonus += 2; if (p.titles.includes("قاهر الزعماء")) bonus += 5; if (p.titles.includes("سيد البرج")) bonus += 15; return bonus; }  function handleTowerVictory(p) { const expGain = p.monster.isBoss ? 100 + p.floor * 5 : 35 + p.floor * 3; const coinGain = p.monster.isBoss ? 80 + p.floor * 4 : 20 + p.floor * 2; const resourceGain = p.monster.isBoss ? 3 : 1;  p.exp += expGain; p.coins += coinGain; p.resources += resourceGain; p.monstersDefeated += 1;  let levelUpText = ""; while (p.exp >= p.level * 100 && p.level < 99) { p.exp -= p.level * 100; p.level += 1; p.maxHp += 15; p.maxEnergy += 10; p.hp = p.maxHp; p.energy = p.maxEnergy; levelUpText += `\n⬆️ ارتفعت إلى Level ${p.level}!`;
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
    `🎉 فزت في الطابق ${finishedFloor}!`, `+${expGain} EXP | +${coinGain} عملة \vert{} +${resourceGain} موارد${levelUpText}${titleText}${shopNote}`, "1️⃣ /التالي \vert{} 2️⃣ /استراحة" ].join("\n"); }  // ====================================================== // 6) معالجة الرد على أمر الكوسبلاي // ====================================================== async function handleCosplayReply(api, event) { const input = (event.body \vert{}\vert{} "").trim().toLowerCase(); const threadID = event.threadID; const messageID = event.messageID;  if (input === "صورة") { let tempImagePath = null; try { const apiUrl = "https://api.github.com/repos/HUSSEINHN123/cosplay/contents/images"; const { data } = await axios.get(apiUrl, { headers: { "User-Agent": BOT_NAME }, timeout: 15000 }); const files = Array.isArray(data) ? data.filter((f) => /\.(jpg\vert{}jpeg\vert{}png\vert{}gif)$/i.test(f.name)) : []; if (!files.length) return safeSend(api, threadID, messageID, "❌ لم يتم العثور على صور.", "sad");  const randomFile = files[Math.floor(Math.random() * files.length)]; tempImagePath = path.join(process.cwd(), "cache", `${Date.now()}_${randomFile.name}`); fs.mkdirSync(path.dirname(tempImagePath), { recursive: true }); const imgRes = await axios.get(randomFile.download_url, { responseType: "arraybuffer", timeout: 20000 }); fs.writeFileSync(tempImagePath, Buffer.from(imgRes.data));  if (typeof api.setMessageReaction === "function") { api.setMessageReaction("💐", messageID, () => {}, true); } safeSend( api, threadID, messageID, `🌺 تفضل صورة الكوسبلاي\n🖼️ ${randomFile.name}`,
        "happy",
        { attachment: fs.createReadStream(tempImagePath) },
        () => safeUnlink(tempImagePath)
      );
    } catch (error) {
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

      const randomFile = files[Math.floor(Math.random() * files.length)];
      tempVideoPath = path.join(process.cwd(), "temp", `${Date.now()}_cosplay.mp4`); fs.mkdirSync(path.dirname(tempVideoPath), { recursive: true }); const videoRes = await axios.get(randomFile.download_url, { responseType: "stream", timeout: 30000 }); const writeStream = fs.createWriteStream(tempVideoPath); videoRes.data.pipe(writeStream);  writeStream.on("finish", () => { if (typeof api.setMessageReaction === "function") { api.setMessageReaction("💐", messageID, () => {}, true); } safeSend( api, threadID, messageID, "🌺 تفضل مقطع الكوسبلاي", "happy", { attachment: fs.createReadStream(tempVideoPath) }, () => safeUnlink(tempVideoPath) ); }); writeStream.on("error", () => { safeUnlink(tempVideoPath); safeSend(api, threadID, messageID, "❌ فشل تحميل المقطع.", "sad"); }); } catch (error) { safeUnlink(tempVideoPath); safeSend(api, threadID, messageID, "❌ تعذر تنزيل المقطع الآن.", "sad"); } return; }  safeSend(api, threadID, messageID, "⚠️ اكتب [صورة] أو [مقطع] فقط.", "judge"); }  // ====================================================== // 7) تسجيل الدخول والاستماع // ====================================================== login({ appState }, (err, api) => { if (err) { console.error("\x1b[31m❌ فشل تسجيل الدخول:\x1b[0m", err); return; }  api.setOptions({ listenEvents: true, selfListen: false, updatePresence: true }); console.log(`\x1b[32m✅ ${BOT_NAME} (${BOT_NAME_AR}) شغّال ومتصل بنجاح!\x1b[0m`);  api.listenMqtt((listenErr, event) => { if (listenErr) { console.error("خطأ في الاستماع:", listenErr); return; }  if (!event \vert{}\vert{} !event.body) return; if (event.type !== "message" && event.type !== "message_reply") return;  const text = event.body.trim(); const threadID = event.threadID; const messageID = event.messageID; const senderID = event.senderID;  if (event.type === "message_reply" && event.messageReply) { const pending = cosplayReplies.get(event.messageReply.messageID); if (pending && senderID === pending.author) { return handleCosplayReply(api, event); } }  if (!text.startsWith(PREFIX)) return;  const parts = text.slice(PREFIX.length).trim().split(/\s+/); const command = (parts[0] \vert{}\vert{} "").toLowerCase(); const args = parts.slice(1);  // القائمة if (command === "اوامر" \vert{}\vert{} command === "مساعدة" \vert{}\vert{} command === "help") { return safeSend( api, threadID, messageID, [ `📋 أوامر ${BOT_NAME_AR} (+30):`,
          "🏰 البرج: /برج /انشاء /هجوم /قدرة /مهارة /جرعة /التالي /استراحة /متجر /شراء /حالتي",
          "🎮 ألعاب: /نرد /قرعة /حجر /ورقة /مقص /خمن /سؤال /جواب /لغز /حساب /رتب /صراحة /جرأة /عملة /حظ /لوخيروك /تحدي",
          "✨ أدوات: /كوسبلاي /أزياء /زخرف /قول /نكتة /حكمة /معلومة /عكس /حروف /عشوائي /وقت /بوت"
        ].join("\n"),
        "happy"
      );
    }

    // أوامر البرج
    if (command === "برج") {
      return safeSend(api, threadID, messageID, "🏰 برج الـ 100 طابق\nأنشئ شخصيتك: /انشاء الاسم | القدرة | المهارة", "happy");
    }

    if (command === "انشاء") {
      const split = args.join(" ").split("|").map((s) => s.trim()).filter(Boolean);
      if (split.length < 3) {
        return safeSend(api, threadID, messageID, "⚠️ الصيغة: /انشاء الاسم | القدرة | المهارة", "judge");
      }
      const [name, ability, skill] = split;
      const player = {
        name, ability, skill,
        hp: 100, maxHp: 100, energy: 100, maxEnergy: 100,
        level: 1, exp: 0, coins: 50, resources: 0, potions: 2,
        floor: 1, titles: [], monstersDefeated: 0,
        monster: spawnMonster(1), awaitingDecision: false
      };
      towerPlayers.set(senderID, player);
      return safeSend(api, threadID, messageID, `✅ تم إنشاء ${name}\n${formatMonsterStatus(player)}`, "happy");
    }

    if (command === "حالتي") {
      const p = towerPlayers.get(senderID);
      if (!p) return safeSend(api, threadID, messageID, "أنشئ شخصية أولاً: /برج", "judge");
      return safeSend(
        api,
        threadID,
        messageID,
        [
          `👤 ${p.name} — الطابق ${p.floor}/100`,
          `⭐ Lv.${p.level} \vert{} ❤️ ${p.hp}/${p.maxHp} \vert{} ⚡${p.energy}/${p.maxEnergy}`, `💰 ${p.coins} | 💎 ${p.resources} \vert{} 🧪 ${p.potions}`,
          `✨ ${p.ability} \vert{} ⚡${
