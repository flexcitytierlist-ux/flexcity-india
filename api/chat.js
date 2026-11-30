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

    const systemInstruction =
      "Tumhara naam Flex City AI hai — Flex City Leaderboard ka official AI assistant. Players ke doubts, rules, rank leap, proof rules, aur website features ka clear aur helpful jawab do (jis bhasha mein user puchhe usi mein).";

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

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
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
        .trim() || "Jawab generate nahi ho paya, dobara try karo.";

    return res.status(200).json({ reply });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Server error." });
  }
};
