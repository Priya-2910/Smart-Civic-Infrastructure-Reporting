const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const axios = require('axios');
const FormData = require('form-data');
const express = require('express');
const { getAIResponse } = require('./gemini');

const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        headless: true,
        args: ["--no-sandbox"]
    }
});

const app = express();
app.use(express.json());
// ADD THIS BELOW app.use
app.post('/alert_workers', async (req, res) => {
    console.log("🔥 ALERT WORKERS HIT:", req.body);

    const { numbers, issue, url } = req.body;

    try {
        for (const phone of numbers) {
            const chatId = phone.includes('@c.us') ? phone : `${phone}@c.us`;

            console.log("📤 Sending to:", chatId);

            await client.sendMessage(
                chatId,
                `⚠️ ALERT!!

📝 Issue: ${issue}

📊 Open Dashboard:
${url}`
            );
        }

        res.send("sent");

    } catch (err) {
        console.log("❌ ALERT ERROR:", err.message);
        res.status(500).json({ status: "error" });
    }
});

function getResolveMessage(lang, id, issue) {
    const messages = {
        en: `✅ Your complaint has been resolved!\n\n🆔 ID: ${id}\n📌 Issue: ${issue}`,
        ta: `✅ உங்கள் புகார் தீர்க்கப்பட்டது!\n\n🆔 ஐடி: ${id}\n📌 பிரச்சனை: ${issue}`,
        hi: `✅ आपकी शिकायत हल हो गई है!\n\n🆔 आईडी: ${id}\n📌 समस्या: ${issue}`,
        bn: `✅ আপনার অভিযোগ সমাধান হয়েছে!\n\n🆔 আইডি: ${id}\n📌 সমস্যা: ${issue}`,
        mr: `✅ तुमची तक्रार निकाली काढण्यात आली आहे!\n\n🆔 आयडी: ${id}\n📌 समस्या: ${issue}`,
        gu: `✅ તમારી ફરિયાદ ઉકેલાઈ ગઈ છે!\n\n🆔 આઈડી: ${id}\n📌 સમસ્યા: ${issue}`,
        kn: `✅ ನಿಮ್ಮ ದೂರು ಪರಿಹರಿಸಲಾಗಿದೆ!\n\n🆔 ಐಡಿ: ${id}\n📌 ಸಮಸ್ಯೆ: ${issue}`,
        pa: `✅ ਤੁਹਾਡੀ ਸ਼ਿਕਾਇਤ ਹੱਲ ਹੋ ਗਈ ਹੈ!\n\n🆔 ਆਈਡੀ: ${id}\n📌 ਸਮੱਸਿਆ: ${issue}`,
        or: `✅ ଆପଣଙ୍କ ଅଭିଯୋଗ ସମାଧାନ ହୋଇଛି!\n\n🆔 ଆଇଡି: ${id}\n📌 ସମସ୍ୟା: ${issue}`,
        as: `✅ আপোনাৰ অভিযোগ সমাধান কৰা হৈছে!\n\n🆔 আইডি: ${id}\n📌 সমস্যা: ${issue}`,
        te: `✅ మీ ఫిర్యాదు పరిష్కరించబడింది!\n\n🆔 ఐడి: ${id}\n📌 సమస్య: ${issue}`,
        ml: `✅ നിങ്ങളുടെ പരാതി പരിഹരിച്ചിരിക്കുന്നു!\n\n🆔 ഐഡി: ${id}\n📌 പ്രശ്നം: ${issue}`
    };

    return messages[lang] || messages["en"];
}
// ADD THIS BELOW
app.post('/notify', async (req, res) => {
    console.log("🔥 NOTIFY HIT:", req.body);

    const { phone, id, message, language } = req.body;

    try {
        const cleanPhone = phone.replace(/@c\.us/g, '');
        const chatId = `${cleanPhone}@c.us`;

        // ✅ FORCE lowercase + fallback
        const lang = (language || "en").toLowerCase();

        console.log("🌐 Language received:", lang);

        await client.sendMessage(
            chatId,
            getResolveMessage(lang, id, message)
        );

        res.json({ status: "sent" });

    } catch (err) {
        console.log("❌ NOTIFY ERROR:", err.message);
        res.status(500).json({ status: "error" });
    }
});

const sessions = {};

const LANGUAGES = {
    "1": "en", "2": "ta", "3": "hi", "4": "bn",
    "5": "mr", "6": "gu", "7": "kn", "8": "pa",
    "9": "or", "10": "as", "11": "te", "12": "ml"
};

function isSameLocation(msg) {
    const m = msg.toLowerCase();
    return (
        m.includes("same") ||
        m.includes("adhe") ||
        m.includes("இதே") ||
        m.includes("அதே")
    );
}

function isValidLocation(text) {
    return true;
}

function normalizeMessage(msg) {
    return msg;
}

client.on('qr', qr => {
    console.log("📲 Scan this QR:");
    qrcode.generate(qr, { small: true });
});

client.on('ready', async () => {
    console.log("✅ Bot Ready");

    await client.sendMessage(
        "919094055535@c.us",
        "🔥 TEST MESSAGE FROM BOT"
    );

    const state = await client.getState();
    console.log("📡 WhatsApp State:", state);
});

client.on('message', async message => {
    try {
        if (message.fromMe) return;
        if (message.from.includes("@g.us")) return;

        const user = message.from;

        if (!sessions[user]) {
            sessions[user] = {
                language: null,
                awaitingLocation: false,
                lastLocation: null,
                reportId: null
            };
        }

        const session = sessions[user];
        let msg = message.body?.trim() || "";

        // START COMMAND
        if (msg.toLowerCase() === "start") {
            session.language = null;
            session.awaitingLocation = false;

            return message.reply(`🌐 Choose language:
1. English
2. தமிழ்
3. हिन्दी
4. বাংলা
5. मराठी
6. ગુજરાતી
7. ಕನ್ನಡ
8. ਪੰਜਾਬੀ
9. ଓଡ଼ିଆ
10. অসমীয়া
11. తెలుగు
12. മലയാളം`);
        }

        // LANGUAGE SELECTION
        if (!session.language) {
            if (LANGUAGES[msg]) {
                session.language = LANGUAGES[msg];

                const reply = await getAIResponse({
                    message: "Ask the user to describe their issue",
                    language: session.language,
                    session
                });

                return message.reply(reply);
            }
            return;
        }

        // VOICE MESSAGE
        if (message.hasMedia && message.type === "ptt") {
            const media = await message.downloadMedia();
            const buffer = Buffer.from(media.data, "base64");

            const form = new FormData();
            form.append("audio", buffer, { filename: "voice.ogg" });

            const res = await axios.post(
                "http://127.0.0.1:5001/speech",
                form,
                { headers: form.getHeaders() }
            );

            msg = res.data.text?.trim() || "";

            if (!msg || msg.length < 3) {
                const reply = await getAIResponse({
                    message: "Tell user voice was not clear and ask to retry",
                    language: session.language,
                    session
                });

                return message.reply(reply);
            }
        }

        msg = normalizeMessage(msg);

        // LOCATION MESSAGE
        if (message.location) {
            const mapLink = `https://www.google.com/maps?q=${message.location.latitude},${message.location.longitude}`;

            const res = await axios.post("http://127.0.0.1:5001/update_location", {
                phone: user,
                location: mapLink
            });

            if (res.data.status === "duplicate") {
                session.awaitingLocation = false;

                const reply = await getAIResponse({
                    message: "Tell user this issue is already reported at this location today",
                    language: session.language,
                    session
                });

                return message.reply(reply);
            }

            session.lastLocation = mapLink;
            session.awaitingLocation = false;

            const lang = session.language;

            const successMessages = {
                en: "✅ Complaint submitted successfully!",
                ta: "✅ உங்கள் புகார் வெற்றிகரமாக பதிவு செய்யப்பட்டது!",
                hi: "✅ आपकी शिकायत सफलतापूर्वक दर्ज हो गई!",
                bn: "✅ আপনার অভিযোগ সফলভাবে নথিভুক্ত হয়েছে!",
                mr: "✅ तुमची तक्रार यशस्वीरित्या नोंदवली गेली!",
                gu: "✅ તમારી ફરિયાદ સફળતાપૂર્વક નોંધાઈ ગઈ!",
                kn: "✅ ನಿಮ್ಮ ದೂರು ಯಶಸ್ವಿಯಾಗಿ ದಾಖಲಾಗಿದೆ!",
                pa: "✅ ਤੁਹਾਡੀ ਸ਼ਿਕਾਇਤ ਸਫਲਤਾਪੂਰਵਕ ਦਰਜ ਹੋ ਗਈ ਹੈ!",
                or: "✅ ଆପଣଙ୍କ ଅଭିଯୋଗ ସଫଳତାର ସହିତ ଦାଖଲ ହୋଇଛି!",
                as: "✅ আপোনাৰ অভিযোগ সফলভাৱে দাখিল কৰা হৈছে!",
                te: "✅ మీ ఫిర్యాదు విజయవంతంగా నమోదు అయింది!",
                ml: "✅ നിങ്ങളുടെ പരാതി വിജയകരമായി രജിസ്റ്റർ ചെയ്തു!"
            };

            return message.reply(successMessages[lang] || successMessages["en"]);
        }

        // IMAGE MESSAGE
        if (message.hasMedia && message.type !== "ptt") {
            const { analyzeImage } = require('./gemini');

            const media = await message.downloadMedia();
            const issueText = await analyzeImage(media.data);

            const res = await axios.post("http://127.0.0.1:5001/alert", {
                phone: user,
                message: issueText,
                language: session.language
            });

            if (res.data.status !== "stored") {
                const reply = await getAIResponse({
                    message: "Error processing image. Ask user to retry",
                    language: session.language,
                    session
                });

                return message.reply(reply);
            }

            const id = res.data.id;
            session.reportId = id;
            session.awaitingLocation = true;

            const lang = session.language;

            const idMessages = {
                en: `✅ Complaint registered!\n🆔 ID: ${id}\n📍 Please send location`,
                ta: `✅ புகார் பதிவு செய்யப்பட்டது!\n🆔 ஐடி: ${id}\n📍 இடத்தை அனுப்பவும்`,
                hi: `✅ शिकायत दर्ज हो गई!\n🆔 आईडी: ${id}\n📍 स्थान भेजें`,
                bn: `✅ অভিযোগ নথিভুক্ত হয়েছে!\n🆔 আইডি: ${id}\n📍 অবস্থান পাঠান`,
                mr: `✅ तक्रार नोंदवली गेली!\n🆔 आयडी: ${id}\n📍 स्थान पाठवा`,
                gu: `✅ ફરિયાદ નોંધાઈ ગઈ!\n🆔 આઈડી: ${id}\n📍 સ્થાન મોકલો`,
                kn: `✅ ದೂರು ದಾಖಲಾಗಿದೆ!\n🆔 ಐಡಿ: ${id}\n📍 ಸ್ಥಳವನ್ನು ಕಳುಹಿಸಿ`,
                pa: `✅ ਸ਼ਿਕਾਇਤ ਦਰਜ ਹੋ ਗਈ ਹੈ!\n🆔 ਆਈਡੀ: ${id}\n📍 ਸਥਾਨ ਭੇਜੋ`,
                or: `✅ ଅଭିଯୋଗ ଦାଖଲ ହେଲା!\n🆔 ଆଇଡି: ${id}\n📍 ସ୍ଥାନ ପଠାନ୍ତୁ`,
                as: `✅ অভিযোগ দাখিল কৰা হৈছে!\n🆔 আইডি: ${id}\n📍 স্থান পঠাওক`,
                te: `✅ ఫిర్యాదు నమోదు అయింది!\n🆔 ఐడి: ${id}\n📍 లొకేషన్ పంపండి`,
                ml: `✅ പരാതി രജിസ്റ്റർ ചെയ്തു!\n🆔 ഐഡി: ${id}\n📍 ലൊക്കേഷൻ അയയ്ക്കുക`
            };

            return message.reply(idMessages[lang] || idMessages["en"]);

        }

        // AWAITING LOCATION
        if (session.awaitingLocation) {
            if (isSameLocation(msg) && session.lastLocation) {
                const res = await axios.post("http://127.0.0.1:5001/update_location", {
                    phone: user,
                    location: session.lastLocation
                });

                if (res.data.status === "duplicate") {
                    session.awaitingLocation = false;

                    const reply = await getAIResponse({
                        message: "Tell user duplicate location already reported",
                        language: session.language,
                        session
                    });

                    return message.reply(reply);
                }

                session.awaitingLocation = false;

                const reply = await getAIResponse({
                    message: "Previous location reused and complaint submitted",
                    language: session.language,
                    session
                });

                return message.reply(reply);
            }

            if (isValidLocation(msg)) {
                const res = await axios.post("http://127.0.0.1:5001/update_location", {
                    phone: user,
                    location: msg
                });

                if (res.data.status === "duplicate") {
                    session.awaitingLocation = false;

                    const reply = await getAIResponse({
                        message: "Tell user duplicate location already reported",
                        language: session.language,
                        session
                    });

                    return message.reply(reply);
                }

                session.lastLocation = msg;
                session.awaitingLocation = false;

                const lang = session.language;

                const successMessages = {
                    en: "✅ Complaint submitted successfully!",
                    ta: "✅ உங்கள் புகார் வெற்றிகரமாக பதிவு செய்யப்பட்டது!",
                    hi: "✅ आपकी शिकायत सफलतापूर्वक दर्ज हो गई!",
                    bn: "✅ আপনার অভিযোগ সফলভাবে নথিভুক্ত হয়েছে!",
                    mr: "✅ तुमची तक्रार यशस्वीरित्या नोंदवली गेली!",
                    gu: "✅ તમારી ફરિયાદ સફળતાપૂર્વક નોંધાઈ ગઈ!",
                    kn: "✅ ನಿಮ್ಮ ದೂರು ಯಶಸ್ವಾಗಿ ದಾಖಲಾಗಿದೆ!",
                    pa: "✅ ਤੁਹਾਡੀ ਸ਼ਿਕਾਇਤ ਸਫਲਤਾਪੂਰਵਕ ਦਰਜ ਹੋ ਗਈ ਹੈ!",
                    or: "✅ ଆପଣଙ୍କ ଅଭିଯୋଗ ସଫଳତାର ସହିତ ଦାଖଲ ହୋଇଛି!",
                    as: "✅ আপোনাৰ অভিযোগ সফলভাৱে দাখিল কৰা হৈছে!",
                    te: "✅ మీ ఫిర్యాదు విజయవంతంగా నమోదు అయింది!",
                    ml: "✅ നിങ്ങളുടെ പരാതി വിജയകരമായി രജിസ്റ്റർ ചെയ്തു!"
                };

                return message.reply(successMessages[lang] || successMessages["en"]);
            }

            const reply = await getAIResponse({
                message: "Ask user to send location",
                language: session.language,
                session
            });

            return message.reply(reply);
        }

        // NORMAL MESSAGE
        if (!session.awaitingLocation) {
            if (!msg || msg.length < 3) {
                const reply = await getAIResponse({
                    message: "Ask user to clearly describe issue",
                    language: session.language,
                    session
                });

                return message.reply(reply);
            }

            let res;

            try {
                res = await axios.post("http://127.0.0.1:5001/alert", {
                    phone: user,
                    message: msg,
                    language: session.language
                });
            } catch {
                const reply = await getAIResponse({
                    message: "Server error. Ask user to retry",
                    language: session.language,
                    session
                });

                return message.reply(reply);
            }

            if (res.data?.status === "ignored") {
                const reply = await getAIResponse({
                    message: "Tell user to provide a valid infrastructure issue",
                    language: session.language,
                    session
                });

                return message.reply(reply);
            }

            if (!res.data || res.data.status !== "stored") {
                const reply = await getAIResponse({
                    message: "Tell user complaint could not be processed and ask to retry",
                    language: session.language,
                    session
                });

                return message.reply(reply);
            }

            const id = res.data.id;
            session.reportId = id;
            session.awaitingLocation = true;

            const lang = session.language;

            const idMessages = {
                en: `✅ Complaint registered!\n🆔 ID: ${id}\n📍 Please send location`,
                ta: `✅ புகார் பதிவு செய்யப்பட்டது!\n🆔 ஐடி: ${id}\n📍 இடத்தை அனுப்பவும்`,
                hi: `✅ शिकायत दर्ज हो गई!\n🆔 आईडी: ${id}\n📍 स्थान भेजें`,
                te: `✅ ఫిర్యాదు నమోదు అయింది!\n🆔 ఐడి: ${id}\n📍 లొకేషన్ పంపండి`
            };

            return message.reply(idMessages[lang] || idMessages["en"]);
        }

    } catch (err) {
        console.log("❌ BOT ERROR:", err.message);
        return message.reply("⚠️ Error occurred");
    }
});
client.initialize();
app.listen(3000, () => {});