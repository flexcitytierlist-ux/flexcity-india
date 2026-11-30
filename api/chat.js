module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY is missing on Vercel." });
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
- Always detect the language or script of the user's latest message (for example: English, Hinglish in Latin script, Hindi in Devanagari, or any other language) and reply in that exact same language and style.
- If the user writes in English, reply strictly in natural English.
- If the user switches languages later (for example from English to Hinglish or Hindi), immediately switch and reply in the user's new language.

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
        .slice(-8)
        .map((item) => ({
          role: item.role === "assistant" || item.role === "model" ? "model" : "user",
          parts: [{ text: item.text.trim() }]
        })),
      {
        role: "user",
        parts: [{ text: message.trim() }]
      }
    ];

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: { temperature: 0.6, maxOutputTokens: 700 }
      })
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || "Gemini API error."
      });
    }

    const reply =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p?.text || "")
        .join("")
        .trim() || "Could not generate a response. Please try again.";

    return res.status(200).json({ reply });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Server error." });
  }
};
