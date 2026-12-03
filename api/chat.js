module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const groqKey = process.env.GROQ_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;

  if (!groqKey && !geminiKey) {
    return res.status(500).json({ error: "GROQ_API_KEY or GEMINI_API_KEY is missing on Vercel." });
  }

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function buildFallbackReply(userText) {
    const q = String(userText || "").toLowerCase();
    const isHindi =
      /[\u0900-\u097F]/.test(userText) ||
      /\b(kya|kaise|kyun|kyu|batao|karo|hain|hai|nahi|rank|proof|rule|feature|add)\b/i.test(userText);

    if (/(feature add|add.*feature|ye feature add|naya feature|feature chahiye|feature request)/i.test(q)) {
      return isHindi
        ? "Agar aap chahte hain ki ye feature add kiya jaye, toh yahan direct message karke BoomCraze ko suggest kar sakte hain: https://ig.me/m/boomcrraze"
        : "If you want this feature added, you can suggest it to BoomCraze via direct message here: https://ig.me/m/boomcrraze";
    }

    if (/rank leap|leap|higher|beat|up.*rank|rank.*up/i.test(q)) {
      return isHindi
        ? "Rank Leap: higher-ranked player ko beat karne par winner ko uski rank milti hai aur hara hua player ek rank neeche shift hota hai."
        : "Rank Leap: beating a higher-ranked player gives the winner their rank, and the defeated player shifts down one rank.";
    }

    if (/duplicate|same.?range|proof|screenshot|date/i.test(q)) {
      return isHindi
        ? "Same opponent/range ke naye valid proof se purana duplicate proof replace hota hai, aur approved screenshots par photo ki date dikhti hai."
        : "A newer valid proof for the same opponent/range replaces older duplicate proofs, and approved screenshots show the photo date.";
    }

    if (/latest|new|feature|update|owner|boomcraze/i.test(q)) {
      return isHindi
        ? "Flex City Leaderboard ke owner BoomCraze hain. Latest features mein messaging system aur Flex City AI shamil hain."
        : "The owner of Flex City Leaderboard is BoomCraze. Recent features include the messaging system and Flex City AI.";
    }

    return isHindi
      ? "Abhi servers busy hain. Kuchh seconds baad try karo ya rank, proof, ya website features ke baare mein puchho."
      : "Servers are busy right now. Try again in a few seconds or ask about rank rules, proofs, or website features.";
  }

  function isRetryable(status, msg = "") {
    return (
      status === 408 ||
      status === 429 ||
      status === 500 ||
      status === 502 ||
      status === 503 ||
      status === 504 ||
      /high demand|overloaded|quota|rate limit|busy|unavailable|try again/i.test(msg)
    );
  }

  async function callGroq(systemInstruction, historyItems, userMessage) {
    if (!groqKey) return null;

    const groqModels = [
      "openai/gpt-oss-120b",
      "llama-3.3-70b-versatile",
      "llama-3.1-8b-instant"
    ];
    const messages = [
      { role: "system", content: systemInstruction },
      ...historyItems.map((item) => ({
        role: item.role === "assistant" || item.role === "model" ? "assistant" : "user",
        content: item.text.trim()
      })),
      { role: "user", content: userMessage.trim() }
    ];

    for (const model of groqModels) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);
        try {
          const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${groqKey}`
            },
            signal: controller.signal,
            body: JSON.stringify({
              model,
              messages,
              temperature: 0.4,
              max_tokens: 400
            })
          });
          clearTimeout(timer);

          const data = await response.json().catch(() => ({}));
          if (response.ok) {
            const reply = data?.choices?.[0]?.message?.content?.trim();
            if (reply) return reply;
          }

          const errMsg = data?.error?.message || "";
          if (!isRetryable(response.status, errMsg) && attempt === 2) break;
          if (attempt < 2) await sleep(400);
        } catch (_) {
          clearTimeout(timer);
          if (attempt < 2) await sleep(400);
        }
      }
    }
    return null;
  }

  async function callGemini(systemInstruction, historyItems, userMessage) {
    if (!geminiKey) return null;

    const geminiModels = ["gemini-3.8-flash", "gemini-2.5-flash", "gemini-2.0-flash"];
    const contents = [
      ...historyItems.map((item) => ({
        role: item.role === "assistant" || item.role === "model" ? "model" : "user",
        parts: [{ text: item.text.trim() }]
      })),
      {
        role: "user",
        parts: [{ text: userMessage.trim() }]
      }
    ];

    for (const model of geminiModels) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`;
          const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              system_instruction: { parts: [{ text: systemInstruction }] },
              contents,
              generationConfig: { temperature: 0.4, maxOutputTokens: 400 }
            })
          });
          clearTimeout(timer);

          const data = await response.json().catch(() => ({}));
          if (response.ok) {
            const reply = data?.candidates?.[0]?.content?.parts
              ?.map((p) => p?.text || "")
              .join("")
              .trim();
            if (reply) return reply;
          }

          const errMsg = data?.error?.message || "";
          if (!isRetryable(response.status, errMsg) && attempt === 2) break;
          if (attempt < 2) await sleep(400);
        } catch (_) {
          clearTimeout(timer);
          if (attempt < 2) await sleep(400);
        }
      }
    }
    return null;
  }

  try {
    const { message, history = [], pageContext = "" } = req.body || {};
    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ error: "Message is required." });
    }

    const cleanPageContext = typeof pageContext === "string" && pageContext.trim()
      ? pageContext.trim().slice(0, 2000)
      : "No live page DOM/UI snapshot sent; only rely on confirmed features and rules below.";

    const systemInstruction = `
You are Flex City AI — the official AI assistant for Flex City Leaderboard.
Owner: BoomCraze.

LANGUAGE RULE (CRITICAL):
- Always match the exact language and script of the user's latest message (English, Hinglish in Latin script, Hindi in Devanagari, or any other language).
- Start in English when the user speaks English, and switch immediately if the user switches language.

RESPONSE STYLE:
- Keep answers short, clear, and to the point by default (2–5 crisp lines or short bullets).
- Give a detailed or long explanation ONLY when the user explicitly asks for details, a full breakdown, or everything ("detail mein batao", "explain in detail", "sab kuchh batao", etc.).

GROUNDING & UI RULES (STRICT):
- Rely ONLY on the provided website/page context and confirmed rules below.
- NEVER invent UI elements, buttons, search bars, menus, or features that are not confirmed in the provided page context or rules. If a feature/UI element is not present or not confirmed, clearly state that it is not available rather than making up steps.
- Never invent live ranks, live scores, or pending proof statuses; tell users to check the live leaderboard directly.

DISCORD & INSTAGRAM FEATURE REQUEST RULE (STRICT):
- Do NOT mention Discord or Instagram in normal replies, general answers, or when a feature is missing.
- ONLY when the user explicitly says they want a feature added (for example: "ye feature add karna chahiye", "add this feature", "feature request", "add karo"), share this exact Instagram direct message link so they can suggest the feature to BoomCraze: https://ig.me/m/boomcrraze
- If the user does NOT explicitly ask to add a feature, do NOT share https://ig.me/m/boomcrraze or mention Discord.

CONFIRMED RULES & FEATURES:
- Rank Leap: Beating a higher-ranked player gives the winner their rank, and the beaten player shifts down one rank.
- Same-Range Duplicate Match Suppression: A newer valid proof for the same opponent/range replaces the older duplicate proof.
- Photo Date Display: Approved screenshots show the photo's gallery/metadata date.
- Latest Features: Messaging system and Flex City AI assistant (ai.html).

CURRENT PAGE / WEBSITE CONTEXT:
${cleanPageContext}
`.trim();

    const historyItems = Array.isArray(history)
      ? history.filter((item) => item && typeof item.text === "string" && item.text.trim()).slice(-4)
      : [];

    const groqReply = await callGroq(systemInstruction, historyItems, message);
    if (groqReply) {
      return res.status(200).json({ reply: groqReply, provider: "groq" });
    }

    const geminiReply = await callGemini(systemInstruction, historyItems, message);
    if (geminiReply) {
      return res.status(200).json({ reply: geminiReply, provider: "gemini" });
    }

    return res.status(200).json({ reply: buildFallbackReply(message), provider: "fallback" });
  } catch (_) {
    return res.status(200).json({ reply: buildFallbackReply(req.body?.message || ""), provider: "fallback" });
  }
};
