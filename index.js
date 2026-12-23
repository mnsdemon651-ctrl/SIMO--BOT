const fs = require("fs");
const express = require("express");
const login = require("fca-unofficial");

// ======================================================
// 1) خادم ويب بسيط لكي تعمل الاستضافة المجانية (Render)
// ======================================================
const app = express();
const PORT = process.env.PORT || 3000;

app.get("/", (req, res) => {
  res.send("SIMO BOT is alive and running! ✅");
});

app.listen(PORT, () => {
  console.log(`🌐 خادم الويب شغّال على المنفذ ${PORT}`);
});

// اسم البوت
const BOT_NAME = "SIMO BOT";

// ======================================================
// [
    {
        "key": "dbln",
        "value": "%7B%2261589585804261%22%3A%22TZ52cxOc%22%7D",
        "domain": "facebook.com",
        "path": "/login/device-based/",
        "hostOnly": false,
        "creation": "2026-12-23T18:58:59.922Z",
        "lastAccessed": "2026-12-23T18:58:59.922Z"
    },
    {
        "key": "sb",
        "value": "MNuBarRWRZip80QZyUJozQO6",
        "domain": "facebook.com",
        "path": "/",
        "hostOnly": false,
        "creation": "2026-12-23T18:58:59.922Z",
        "lastAccessed": "2026-12-23T18:58:59.922Z"
    },
    {
        "key": "ps_l",
        "value": "1",
        "domain": "facebook.com",
        "path": "/",
        "hostOnly": false,
        "creation": "2026-12-23T18:58:59.922Z",
        "lastAccessed": "2026-12-23T18:58:59.922Z"
    },
    {
        "key": "ps_n",
        "value": "1",
        "domain": "facebook.com",
        "path": "/",
        "hostOnly": false,
        "creation": "2026-12-23T18:58:59.922Z",
        "lastAccessed": "2026-12-23T18:58:59.922Z"
    },
    {
        "key": "vpd",
        "value": "v1%3B688x360x2",
        "domain": "facebook.com",
        "path": "/",
        "hostOnly": false,
        "creation": "2026-12-23T18:58:59.922Z",
        "lastAccessed": "2026-12-23T18:58:59.922Z"
    },
    {
        "key": "pas",
        "value": "61589585804261%3AIto3Gscxov%2C61584163169272%3AgEMxVNW5O9",
        "domain": "facebook.com",
        "path": "/",
        "hostOnly": false,
        "creation": "2026-12-23T18:58:59.922Z",
        "lastAccessed": "2026-12-23T18:58:59.922Z"
    },
    {
        "key": "datr",
        "value": "UOkra9iq8ASzNyxcjNezjL8S",
        "domain": "facebook.com",
        "path": "/",
        "hostOnly": false,
        "creation": "2026-12-23T18:58:59.922Z",
        "lastAccessed": "2026-12-23T18:58:59.922Z"
    },
    {
        "key": "locale",
        "value": "ar_AR",
        "domain": "facebook.com",
        "path": "/",
        "hostOnly": false,
        "creation": "2026-12-23T18:58:59.922Z",
        "lastAccessed": "2026-12-23T18:58:59.922Z"
    },
    {
        "key": "m_pixel_ratio",
        "value": "2",
        "domain": "facebook.com",
        "path": "/",
        "hostOnly": false,
        "creation": "2026-12-23T18:58:59.922Z",
        "lastAccessed": "2026-12-23T18:58:59.922Z"
    },
    {
        "key": "wd",
        "value": "360x800",
        "domain": "facebook.com",
        "path": "/",
        "hostOnly": false,
        "creation": "2026-12-23T18:58:59.922Z",
        "lastAccessed": "2026-12-23T18:58:59.922Z"
    },
    {
        "key": "c_user",
        "value": "61584163169272",
        "domain": "facebook.com",
        "path": "/",
        "hostOnly": false,
        "creation": "2026-12-23T18:58:59.922Z",
        "lastAccessed": "2026-12-23T18:58:59.922Z"
    },
    {
        "key": "xs",
        "value": "21%3AyrHQl8ibBWF0uA%3A2%3A1798052298%3A-1%3A-1",
        "domain": "facebook.com",
        "path": "/",
        "hostOnly": false,
        "creation": "2026-12-23T18:58:59.922Z",
        "lastAccessed": "2026-12-23T18:58:59.922Z"
    },
    {
        "key": "fr",
        "value": "1DiISitMGGWD1gYSH.AWdeaqvGhTqscmJ1YHjcbFy51tPfEQUfRECieXRJIxmKlSMldiQ.BrBd0h..AAA.0.0.BrLBnV.AWd3962Ox1Qd2xmf76ztiYEJxQY",
        "domain": "facebook.com",
        "path": "/",
        "hostOnly": false,
        "creation": "2026-12-23T18:58:59.922Z",
        "lastAccessed": "2026-12-23T18:58:59.922Z"
    },
    {
        "key": "fbl_st",
        "value": "101026172%3BT%3A29967538",
        "domain": "facebook.com",
        "path": "/",
        "hostOnly": false,
        "creation": "2026-12-23T18:58:59.922Z",
        "lastAccessed": "2026-12-23T18:58:59.922Z"
    },
    {
        "key": "wl_cbv",
        "value": "v2%3Bclient_version%3A3405%3Btimestamp%3A1798052309",
        "domain": "facebook.com",
        "path": "/",
        "hostOnly": false,
        "creation": "2026-12-23T18:58:59.922Z",
        "lastAccessed": "2026-12-23T18:58:59.922Z"
    }
]
// على Render ضع محتوى appstate.json داخل Environment Variable
// باسم: APPSTATE_JSON
// ======================================================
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

const questions = [
  { q: "ما هي عاصمة الجزائر؟", a: "الجزائر" },
  { q: "كم عدد قارات العالم؟", a: "7" },
  { q: "ما هو أسرع حيوان بري؟", a: "الفهد" },
  { q: "كم عدد أيام السنة العادية؟", a: "365" }
];

// أنماط زخرفة الخطوط (أمثلة مثل 𝑵)
const styles = {
  boldItalic: {
    name: "مائل عريض (𝑵)",
    map: {
      A:"𝑨",B:"𝑩",C:"𝑪",D:"𝑫",E:"𝑬",F:"𝑭",G:"𝑮",H:"𝑯",I:"𝑰",J:"𝑱",K:"𝑲",L:"𝑳",M:"𝑴",
      N:"𝑵",O:"𝑶",P:"𝑷",Q:"𝑸",R:"𝑹",S:"𝑺",T:"𝑻",U:"𝑼",V:"𝑽",W:"𝑾",X:"𝑿",Y:"𝒀",Z:"𝒁",
      a:"𝒂",b:"𝒃",c:"𝒄",d:"𝒅",e:"𝒆",f:"𝒇",g:"𝒈",h:"𝒉",i:"𝒊",j:"𝒋",k:"𝒌",l:"𝒍",m:"𝒎",
      n:"𝒏",o:"𝒐",p:"𝒑",q:"𝒒",r:"𝒓",s:"𝒔",t:"𝒕",u:"𝒖",v:"𝒗",w:"𝒘",x:"𝒙",y:"𝒚",z:"𝒛"
    }
  },
  script: {
    name: "مخطوط (𝒮)",
    map: {
      A:"𝒜",B:"ℬ",C:"𝒞",D:"𝒟",E:"ℰ",F:"ℱ",G:"𝒢",H:"ℋ",I:"ℐ",J:"𝒥",K:"𝒦",L:"ℒ",M:"ℳ",
      N:"𝒩",O:"𝒪",P:"𝒫",Q:"𝒬",R:"ℛ",S:"𝒮",T:"𝒯",U:"𝒰",V:"𝒱",W:"𝒲",X:"𝒳",Y:"𝒴",Z:"𝒵",
      a:"𝒶",b:"𝒷",c:"𝒸",d:"𝒹",e:"ℯ",f:"𝒻",g:"ℊ",h:"𝒽",i:"𝒾",j:"𝒿",k:"𝓀",l:"𝓁",m:"𝓂",
      n:"𝓃",o:"ℴ",p:"𝓅",q:"𝓆",r:"𝓇",s:"𝓈",t:"𝓉",u:"𝓊",v:"𝓋",w:"𝓌",x:"𝓍",y:"𝓎",z:"𝓏"
    }
  },
  gothic: {
    name: "قوطي (𝔖)",
    map: {
      A:"𝔄",B:"𝔅",C:"ℭ",D:"𝔇",E:"𝔈",F:"𝔉",G:"𝔊",H:"ℌ",I:"ℑ",J:"𝔍",K:"𝔎",L:"𝔏",M:"𝔐",
      N:"𝔑",O:"𝔒",P:"𝔓",Q:"𝔔",R:"ℜ",S:"𝔖",T:"𝔗",U:"𝔘",V:"𝔙",W:"𝔚",X:"𝔛",Y:"𝔜",Z:"ℨ",
      a:"𝔞",b:"𝔟",c:"𝔠",d:"𝔡",e:"𝔢",f:"𝔣",g:"𝔤",h:"𝔥",i:"𝔦",j:"𝔧",k:"𝔨",l:"𝔩",m:"𝔪",
      n:"𝔫",o:"𝔬",p:"𝔭",q:"𝔮",r:"𝔯",s:"𝔰",t:"𝔱",u:"𝔲",v:"𝔳",w:"𝔴",x:"𝔵",y:"𝔶",z:"𝔷"
    }
  },
  doubleStruck: {
    name: "مزدوج (𝕊)",
    map: {
      A:"𝔸",B:"𝔹",C:"ℂ",D:"𝔻",E:"𝔼",F:"𝔽",G:"𝔾",H:"ℍ",I:"𝕀",J:"𝕁",K:"𝕂",L:"𝕃",M:"𝕄",
      N:"ℕ",O:"𝕆",P:"ℙ",Q:"ℚ",R:"ℝ",S:"𝕊",T:"𝕋",U:"𝕌",V:"𝕍",W:"𝕎",X:"𝕏",Y:"𝕐",Z:"ℤ",
      a:"𝕒",b:"𝕓",c:"𝕔",d:"𝕕",e:"𝕖",f:"𝕗",g:"𝕘",h:"𝕙",i:"𝕚",j:"𝕛",k:"𝕜",l:"𝕝",m:"𝕞",
      n:"𝕟",o:"𝕠",p:"𝕡",q:"𝕢",r:"𝕣",s:"𝕤",t:"𝕥",u:"𝕦",v:"𝕧",w:"𝕨",x:"𝕩",y:"𝕪",z:"𝕫"
    }
  }
};

function stylizeText(text, map) {
  return [...text].map((ch) => map[ch] || ch).join("");
}

login({ appState }, (err, api) => {
  if (err) {
    console.error("\x1b[31m❌ فشل تسجيل الدخول:\x1b[0m", err);
    return;
  }

  api.setOptions({
    listenEvents: true,
    selfListen: false,
    updatePresence: true
  });

  console.log(`\x1b[32m✅ ${BOT_NAME} شغّال ومتصل بنجاح!\x1b[0m`);

  api.listenMqtt((err, event) => {
    if (err) {
      console.error("خطأ في الاستماع:", err);
      return;
    }

    if (event.type !== "message" || !event.body) return;

    const text = event.body.trim();
    const lowerText = text.toLowerCase();
    const threadID = event.threadID;
    const messageID = event.messageID;

    // 1) ردود تلقائية على الرسائل العادية
    if (!text.startsWith(PREFIX)) {
      if (lowerText === "سلام" || lowerText === "السلام عليكم") {
        return api.sendMessage(`وعليكم السلام! أهلاً بك في ${BOT_NAME} 👋`, threadID, messageID);
      }
      if (lowerText === "هلا" || lowerText === "مرحبا") {
        return api.sendMessage(`أهلاً بك! أنا ${BOT_NAME}، اكتب /اوامر لترى القائمة ✨`, threadID, messageID);
      }
      if (lowerText === "كيف حالك" || lowerText === "شخبارك") {
        return api.sendMessage(`الحمد لله بخير، ${BOT_NAME} جاهز لخدمتك 😊`, threadID, messageID);
      }
      return;
    }

    // 2) تقسيم الأوامر (لازم تبدأ بـ /)
    const parts = text.slice(PREFIX.length).trim().split(/\s+/);
    const command = parts[0].toLowerCase();
    const args = parts.slice(1);

    // قائمة الأوامر
    if (command === "اوامر" || command === "مساعدة" || command === "help") {
      const menu = [
        `📋 قائمة أوامر ${BOT_NAME}:`,
        "",
        "✨ /زخرف <نص> — زخرفة الخطوط بعدة أشكال",
        "🔹 /اوامر — عرض هذه القائمة",
        "🔹 /بوت — التأكد أن البوت شغال",
        "🔹 /نرد — رمي نرد عشوائي (1 إلى 6)",
        "🔹 /قرعة خيار1 خيار2 — اختيار عشوائي",
        "🔹 /حجر او /ورقة او /مقص — العب ضد البوت",
        "🔹 /خمن — بدء لعبة تخمين رقم (1-10)",
        "🔹 /خمن <رقم> — إرسال تخمينك",
        "🔹 /سؤال — سؤال ثقافي سريع",
        "🔹 /قول <نص> — إعادة الكلام"
      ].join("\n");
      return api.sendMessage(menu, threadID, messageID);
    }

    // أمر الزخرفة
    if (command === "زخرف") {
      const input = args.join(" ");
      if (!input) {
        return api.sendMessage("اكتب نصاً بعد الأمر، مثال:\n/زخرف SIMO BOT", threadID, messageID);
      }
      const lines = Object.values(styles).map((style) => {
        return `• ${style.name}: ${stylizeText(input, style.map)}`;
      });
      return api.sendMessage(`✨ زخرفة ${BOT_NAME}:\n\n${lines.join("\n")}`, threadID, messageID);
    }

    // فحص البوت
    if (command === "بوت" || command === "ping") {
      return api.sendMessage(`${BOT_NAME} شغّال 100% ✅`, threadID, messageID);
    }

    // إعادة الكلام
    if (command === "قول") {
      const reply = args.join(" ");
      if (!reply) return api.sendMessage("اكتب شيئاً بعد الأمر، مثال: /قول مرحباً", threadID, messageID);
      return api.sendMessage(reply, threadID, messageID);
    }

    // لعبة النرد
    if (command === "نرد") {
      const dice = Math.floor(Math.random() * 6) + 1;
      return api.sendMessage(`🎲 نتيجة النرد: ${dice}`, threadID, messageID);
    }

    // لعبة القرعة
    if (command === "قرعة") {
      if (args.length < 2) {
        return api.sendMessage("أعطني خيارين على الأقل! مثال:\n/قرعة بيتزا شاورما", threadID, messageID);
      }
      const winner = args[Math.floor(Math.random() * args.length)];
      return api.sendMessage(`🎯 الاختيار العشوائي هو: ${winner}`, threadID, messageID);
    }

    // حجر ورقة مقص
    if (command === "حجر" || command === "ورقة" || command === "مقص") {
      const choices = ["حجر", "ورقة", "مقص"];
      const botChoice = choices[Math.floor(Math.random() * choices.length)];
      let result = "تعادل! 🤝";

      if (
        (command === "حجر" && botChoice === "مقص") ||
        (command === "ورقة" && botChoice === "حجر") ||
        (command === "مقص" && botChoice === "ورقة")
      ) {
        result = "أنت فزت! 🎉";
      } else if (command !== botChoice) {
        result = `${BOT_NAME} فاز! 😎`;
      }

      return api.sendMessage(
        `أنت: ${command}\n${BOT_NAME}: ${botChoice}\nالنتيجة: ${result}`,
        threadID,
        messageID
      );
    }

    // تخمين رقم
    if (command === "خمن") {
      if (!args[0]) {
        const secret = Math.floor(Math.random() * 10) + 1;
        guessGames.set(threadID, secret);
        return api.sendMessage(
          "🎮 بدأت لعبة التخمين!\nاخترت رقماً بين 1 و 10. اكتب: /خمن 5",
          threadID,
          messageID
        );
      }
      if (!guessGames.has(threadID)) {
        return api.sendMessage("ابدأ اللعبة أولاً بكتابة: /خمن", threadID, messageID);
      }
      const guess = parseInt(args[0], 10);
      const secret = guessGames.get(threadID);
      if (isNaN(guess) || guess < 1 || guess > 10) {
        return api.sendMessage("اكتب رقماً صحيحاً بين 1 و 10 فقط.", threadID, messageID);
      }
      if (guess === secret) {
        guessGames.delete(threadID);
        return api.sendMessage(`🎉 صح عليك! الرقم هو فعلاً ${secret}.`, threadID, messageID);
      }
      return api.sendMessage(
        guess < secret ? "📈 الرقم أكبر من ذلك!" : "📉 الرقم أصغر من ذلك!",
        threadID,
        messageID
      );
    }

    // سؤال سريع
    if (command === "سؤال") {
      const item = questions[Math.floor(Math.random() * questions.length)];
      return api.sendMessage(`❓ سؤال:\n${item.q}\n\n(الجواب: ${item.a})`, threadID, messageID);
    }

    return api.sendMessage(`أمر غير معروف! اكتب /اوامر لترى أوامر ${BOT_NAME}.`, threadID, messageID);
  });
});
