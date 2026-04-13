const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI("AIzaSyCrGM524b9MxwV2usoBGOPRd42N0secxrk");

// ✅ CLEAN AI RESPONSE (IMPROVED)
function cleanAIResponse(text) {
    if (!text) return "";

    const lines = text.split("\n");

    const filtered = lines.filter(line => {
        const l = line.toLowerCase();

        return !(
            l.includes("thinking") ||
            l.includes("the user is") ||
            l.includes("final answer") ||
            l.includes("analysis") ||
            l.includes("step") ||
            l.includes("flow")
        );
    });

    let cleaned = filtered.join("\n").trim();

    cleaned = cleaned.replace(/final answer:/gi, "").trim();

    return cleaned;
}

async function getAIResponse({ message, language = "auto", session, context = {} }) {

    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const langMap = {
        en: "English",
        ta: "Tamil",
        hi: "Hindi",
        bn: "Bengali",
        mr: "Marathi",
        gu: "Gujarati",
        kn: "Kannada",
        pa: "Punjabi",
        or: "Odia",
        as: "Assamese",
        te: "Telugu",
        ml: "Malayalam"
    };

    const langName = langMap[language] || "English";

    // ✅ STRICT PROMPT (NO THINKING)
    const systemPrompt = `
You are a Smart Civic Complaint Assistant.

STRICT RULES:
- Reply ONLY in ${langName}
- DO NOT use any other language
- DO NOT mix languages
- DO NOT include thinking, reasoning, explanation, or analysis
- DO NOT write words like "THINKING", "The user is saying", "Final Answer"
- DO NOT describe what you are doing
- ONLY return the final reply message directly

FLOW:
1. Ask user to describe issue
2. After issue → ask for location
3. After location → confirm submission
4. If error → explain clearly

STYLE:
- Friendly
- Simple
- Government assistant tone
- Keep response SHORT (1–2 lines max)

IMPORTANT:
- User may type in any language
- You must understand internally and reply ONLY in ${langName}
- NEVER output anything except the final reply
`;

    if (!session.chat || session.chatLanguage !== language) {
        session.chatLanguage = language;

        session.chat = model.startChat({
            history: [
                {
                    role: "user",
                    parts: [{ text: systemPrompt }]
                }
            ]
        });
    }

    try {
        let finalMessage = message;

        if (context.needLocation) {
            finalMessage += "\nUser needs to send location.";
        }

        if (context.locationReceived) {
            finalMessage += "\nLocation received. Confirm submission.";
        }

        if (context.awaitingLocation) {
            finalMessage += "\nUser may send location or text.";
        }

        const result = await session.chat.sendMessage(finalMessage);

        // ✅ CLEAN RESPONSE
        const raw = result.response.text();
        return cleanAIResponse(raw);

    } catch (err) {
        console.log("Gemini Error:", err.message);
        return "⚠️ Something went wrong. Please try again.";
    }
}

async function detectSeverity(text) {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const prompt = `
Classify severity of this issue:

"${text}"

Rules:
- Understand any language
- Reply ONLY one word:
low / medium / high
`;

    const result = await model.generateContent(prompt);

    return result.response.text().trim().toLowerCase();
}

async function analyzeImage(base64) {
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

        const result = await model.generateContent([
            {
                inlineData: {
                    data: base64,
                    mimeType: "image/jpeg"
                }
            },
            `
Identify the infrastructure issue in this image.

Rules:
- Describe in ONE short sentence
- Use simple language
`
        ]);

        return result.response.text();

    } catch (err) {
        console.log("Image Error:", err.message);
        return "Issue detected";
    }
}

module.exports = { getAIResponse, analyzeImage, detectSeverity };