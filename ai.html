module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY is missing on Vercel." });
  }

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const models = [
    "gemini-3.8-flash",
    "gemini-2.5-flash",
    "gemini-2.0-flash"
  ];

  function buildFallbackReply(userText) {
    const q = String(userText || "").toLowerCase();
    const isHindi = /[\u0900-\u097F]/.test(userText) || /\b(kya|kaise|kyun|kyu|batao|karo|hain|hai|nahi|rank|proof|rule)\b/i.test(userText);

    if (/rank leap|leap|higher|beat|up.*rank|rank.*up/i.test(q)) {
      return isHindi
        ? "Rank Leap rule ke mutabik: agar koi player apne se higher-ranked player ko beat karta hai, toh winner ko uski rank milti hai aur hara hua player ek rank neeche shift hota hai. (AI server abhi busy hai, isliye basic rule summary di gayi hai.)"
        : "Rank Leap rule: defeating a higher-ranked player gives the winner their rank, while the defeated player shifts down one rank. (AI servers are currently busy, so this is a quick rule summary.)";
    }

    if (/duplicate|same.?range|proof|screenshot|date/i.test(q)) {
      return isHindi
        ? "Proof & Duplicate rules: Same opponent/range ke liye naya valid proof aane par purana duplicate proof suppress/replace ho jata hai, aur approved screenshots par photo ki date dikhti hai. (AI abhi high load par hai.)"
        : "Proof & duplicate rules: a newer valid proof for the same opponent/range replaces older duplicate proofs, and approved screenshots display the photo date. (AI is currently experiencing high load.)";
    }

    if (/latest|new|feature|update|owner|boomcraze|discord/i.test(q)) {
      return isHindi
        ? "Flex City Leaderboard ke owner BoomCraze (Discord: boomcraze) hain. Latest updates mein messaging system aur Flex City AI shamil hain. (AI abhi busy hai, thodi der baad dobara puchho.)"
        : "Flex City Leaderboard is owned by BoomCraze (Discord: boomcraze). Recent additions include the messaging system and Flex City AI. (AI is busy right now, please try again shortly.)";
    }

    return isHindi
      ? "Abhi AI servers par kaafi load hai, isliye main poora live jawab nahi de pa raha. 4–5 second ruk kar dobara try karo ya rank/proof/owner ke baare mein puchho."
      : "AI servers are currently seeing heavy traffic, so a full live response isn't available right this second. Please wait 4–5 seconds and try again.";
  }

  try {
    const { message, history = [] } = req.body || {};
    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ error: "Message is required." });
    }

    const systemInstruction = `
You are Flex City AI — the official AI assistant for Flex City Leaderboard.
Owner: BoomCraze (Discord: boomcraze | Emails: boomcrazee@gmail.com, flexcity.tierlist@gmail.com).

LANGUAGE RULE (CRITICAL):
- Always match the exact language and script of the user's latest message (English, Hinglish in Latin script, Hindi in Devanagari, etc.).
- Start in English when the user speaks English, and switch immediately if the user switches language.

RULES & FEATURES:
- Rank Leap: Beating a higher-ranked player gives the winner their rank, and the beaten player shifts down one rank.
- Same-Range Duplicate Match Suppression: A newer valid proof for the same opponent/range replaces the older duplicate proof.
- Photo Date Display: Approved screenshots show the photo's gallery/metadata date.
- Latest Features: Messaging system and Flex City AI assistant (ai.html).
- Never invent live ranks, live scores, or pending proof statuses; direct users to check the live leaderboard or verify on Discord (boomcraze).
`.trim();

    const contents = [
      ...history
        .filter((item) => item && typeof item.text === "string" && item.text.trim())
        .slice(-6)
        .map((item) => ({
          role: item.role === "assistant" || item.role === "model" ? "model" : "user",
          parts: [{ text: item.text.trim() }]
        })),
      {
        role: "user",
        parts: [{ text: message.trim() }]
      }
    ];

    for (const model of models) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);

        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
          const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              system_instruction: { parts: [{ text: systemInstruction }] },
              contents,
              generationConfig: { temperature: 0.5, maxOutputTokens: 600 }
            })
          });

          clearTimeout(timer);
          const data = await response.json();

          if (response.ok) {
            const reply =
              data?.candidates?.[0]?.content?.parts
                ?.map((p) => p?.text || "")
                .join("")
                .trim();

            if (reply) {
              return res.status(200).json({ reply });
            }
          }

          const errMsg = data?.error?.message || "";
          const retryable =
            response.status === 429 ||
            response.status === 500 ||
            response.status === 502 ||
            response.status === 503 ||
            response.status === 504 ||
            /high demand|overloaded|quota|rate limit|unavailable|try again/i.test(errMsg);

          if (!retryable) {
            return res.status(200).json({ reply: buildFallbackReply(message) });
          }

          if (attempt < 2) {
            await sleep(500);
          }
        } catch (_) {
          clearTimeout(timer);
          if (attempt < 2) {
            await sleep(500);
          }
        }
      }
    }

    return res.status(200).json({ reply: buildFallbackReply(message) });
  } catch (_) {
    return res.status(200).json({ reply: buildFallbackReply(req.body?.message || "") });
  }
};
