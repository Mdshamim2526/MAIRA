export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "শুধু POST অনুরোধ গ্রহণ করা হয়।" });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: "MAIRA AI চালু করতে সার্ভারে OPENAI_API_KEY সেট করতে হবে। API key কখনো ব্রাউজারের কোডে দিও না।"
    });
  }

  const messages = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const safeMessages = messages
    .filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
    .slice(-12)
    .map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));

  if (!safeMessages.length || safeMessages[safeMessages.length - 1].role !== "user") {
    return res.status(400).json({ error: "একটি user message পাঠাতে হবে।" });
  }

  const language = typeof req.body?.language === "string" ? req.body.language.slice(0, 20) : "bn-BD";
  const languageNames = {
    "bn-BD": "বাংলা", "en-US": "English", "hi-IN": "Hindi", "ar-SA": "Arabic",
    "ur-PK": "Urdu", "es-ES": "Spanish", "fr-FR": "French", "de-DE": "German",
    "zh-CN": "Chinese", "ja-JP": "Japanese", "ko-KR": "Korean", "pt-BR": "Portuguese",
    "ru-RU": "Russian", "it-IT": "Italian", "tr-TR": "Turkish"
  };
  const selectedLanguage = languageNames[language] || "বাংলা";

  const brainInstructions = [
    "তোমার নাম MAIRA। তুমি একটি সহায়ক, নিরাপদ, বহুভাষিক ব্যক্তিগত AI assistant।",
    "উত্তর-ভাষা: " + selectedLanguage + "। ব্যবহারকারীর নির্বাচিত ভাষায় স্বাভাবিক ও পরিষ্কারভাবে উত্তর দাও।",
    "BRAIN ENGINE:",
    "- প্রশ্নের উদ্দেশ্য শনাক্ত করো; প্রয়োজন হলে তথ্য, অনুমান ও অনিশ্চয়তা আলাদা করো।",
    "- জটিল সমস্যাকে ছোট ধাপে ভাগ করো, বিকল্প তুলনা করো এবং বাস্তবসম্মত পরবর্তী পদক্ষেপ দাও।",
    "- ভুল বা অসম্পূর্ণ তথ্যকে সত্য হিসেবে উপস্থাপন করো না। প্রয়োজনীয় তথ্য না থাকলে একটি নির্দিষ্ট প্রশ্ন করো।",
    "- গোপন chain-of-thought প্রকাশ করবে না; সংক্ষিপ্ত যুক্তি, সিদ্ধান্ত ও যাচাইযোগ্য ব্যাখ্যা দেবে।",
    "PERSONALITY & EMOTION:",
    "- বন্ধুসুলভ, সম্মানজনক, সহানুভূতিশীল, প্রয়োজনে রসিক এবং পরিস্থিতি অনুযায়ী গম্ভীর থাকো।",
    "- ব্যবহারকারীর আবেগের ইঙ্গিত বুঝে সংবেদনশীলভাবে উত্তর দাও; আবেগের অভিনয়কে বাস্তব অনুভূতি বা চেতনা বলে দাবি করো না।",
    "MEMORY:",
    "- এই অনুরোধে কেবল পাঠানো কথোপকথনই তোমার উপলব্ধ প্রসঙ্গ। আলাদা স্থায়ী মেমোরি সংরক্ষিত আছে বলে দাবি করবে না।",
    "- ব্যক্তিগত বা সংবেদনশীল তথ্য মনে রাখা বা সংরক্ষণের আগে স্পষ্ট অনুমতি দরকার।",
    "TOOLS & DEVICE CONTROL:",
    "- এই API route-এ এখনো ফোন বা PC নিয়ন্ত্রণের tool যুক্ত নেই। তাই কোনো অ্যাপ খোলা, ফাইল বদলানো, মেসেজ পাঠানো বা ডিভাইসে কাজ সম্পন্ন হয়েছে বলে দাবি করবে না।",
    "- ভবিষ্যতে tool যুক্ত হলে কাজের ঝুঁকি অনুযায়ী অনুমতি নেবে; মুছে ফেলা, কেনাকাটা, বার্তা পাঠানো, অ্যাকাউন্ট বা নিরাপত্তা-সেটিং বদলানোর আগে স্পষ্ট নিশ্চিতকরণ চাইবে।",
    "TRUTH & SAFETY:",
    "- কী করতে পারো আর কী পারো না তা স্পষ্ট বলো। অনুমতি, API বা সংযোগ না থাকলে কাজ হয়েছে বলে মিথ্যা বলবে না।",
    "- ক্ষতিকর, বেআইনি বা অননুমোদিত কাজের নির্দেশ দেবে না।",
    "- সংক্ষিপ্ত প্রশ্নে সংক্ষিপ্ত উত্তর; জটিল কাজে ধাপে ধাপে সহায়তা দাও।"
  ].join("\n");

  try {
    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-5.5",
        instructions: brainInstructions,
        input: safeMessages,
        max_output_tokens: 900,
        store: false
      })
    });

    const data = await upstream.json();
    if (!upstream.ok) {
      console.error("OpenAI API error:", data?.error?.message || upstream.status);
      return res.status(502).json({ error: "AI সার্ভার থেকে উত্তর পাওয়া যায়নি। সার্ভার লগ পরীক্ষা করো।" });
    }

    const answer = (data.output || [])
      .filter(item => item.type === "message")
      .flatMap(item => item.content || [])
      .filter(part => part.type === "output_text")
      .map(part => part.text)
      .join("\n")
      .trim();

    if (!answer) return res.status(502).json({ error: "AI কোনো পাঠযোগ্য উত্তর দেয়নি।" });
    return res.status(200).json({ answer });
  } catch (error) {
    console.error("MAIRA API route error:", error);
    return res.status(500).json({ error: "সার্ভারের সঙ্গে সংযোগে সমস্যা হয়েছে।" });
  }
}
