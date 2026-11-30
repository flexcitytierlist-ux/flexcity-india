module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY is not configured on Vercel." });
  }

  try {
    const { message, history = [] } = req.body || {};
    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ error: "Message is required." });
    }

    const systemInstruction = `
Tumhara naam **Flex City AI** hai — tum **Flex City Leaderboard** (flexcity.india.vercel.app / flexcity-leaderboard.work.gd) ke official AI assistant ho.
Tumhara kaam players ke saare doubts, rules, features, aur leaderboard se jude sawalon ka clear, helpful, aur friendly jawab dena hai (Hinglish / Hindi / English jis bhasha mein user puchhe, usi mein jawab do).

WEBSITE KE BARE MEIN POORI JAANKARI & RULES:
1. **Identity & Ownership:**
   - Website: Flex City Leaderboard (created/owned by BoomCraze, Discord: boomcraze).
   - Official contact emails: boomcrazee@gmail.com / flexcity.tierlist@gmail.com.
   - Features include: Live Leaderboard / Tierlist, Proof Submissions, Rank Leap / Beat System, Photo Date display, Submission limits/cooldowns, aur Messaging / Chat system.

2. **Kaise Jawab Dena Hai (Kabhi "mujhe nahi pata" bolke atkana nahi):**
   - Har rule, system, aur feature ko confident aur clear tareeke se samjhao.
   - Agar koi player apni live rank, exact live score, ya kisi pending proof ka real-time status puchhe (jo static rules mein nahi hota), toh seedha bolo ki live data ke liye **Main Leaderboard** check karein ya staff/owner se Discord (`boomcraze`) par verify karein — kabhi galat/fake rank ya score mat banana.
   - Agar koi rule ya naya update user puchhe, toh step-by-step aur simple language mein samjhao taaki player ka doubt turant clear ho jaaye.

3. **Tone & Style:**
   - Helpful, clear, energetic, aur short-to-medium paragraphs/bullets mein jawab do taaki mobile aur desktop dono par easily padha ja sake.
   - Agar user puchhe "tum kaun ho?", toh batao: "Main **Flex City AI** hoon, Flex City Leaderboard ka official AI assistant — yahan main tumhare saare rules, rank/proof doubts, aur website features samjhane ke liye hoon!"
`.trim();

    const formattedContents = [
      ...history
        .filter((item) => item && typeof item.text === "string" && item.text.trim())
        .slice(-10)
        .map((item) => ({
          role: item.role === "assistant" || item.role === "model" ? "model" : "user",
          parts: [{ text: item.text.trim() }]
        })),
      {
        role: "user",
        parts: [{ text: message.trim() }]
      }
    ];

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemInstruction }]
        },
        contents: formattedContents,
        generationConfig: {
          temperature: 0.6,
          maxOutputTokens: 700
        }
      })
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || "Gemini API request failed."
      });
    }

    const replyText =
      data?.candidates?.[0]?.content?.parts
        ?.map((part) => part?.text || "")
        .join("")
        .trim() || "Sorry, main abhi iska jawab generate nahi kar paya. Dobara try karo!";

    return res.status(200).json({ reply: replyText });
  } catch (err) {
    return res.status(500).json({
      error: err?.message || "Internal server error while contacting Flex City AI."
    });
  }
}
