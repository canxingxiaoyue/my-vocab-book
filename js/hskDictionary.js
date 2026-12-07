/* ==================== TỪ ĐIỂN & HỆ THỐNG TỰ ĐỘNG BỔ SUNG ĐẦY ĐỦ CẤU TRÚC ==================== */

// 1. Kho từ điển đầy đủ cấu trúc 15 trường chuẩn
const HSK_RICH_DB = {
  "究竟": {
    read: "jiūjìng", hv: "Cứu cánh", pos: "Phó từ", mean: "Rốt cuộc", other: "after all, actually, in the end",
    level: "HSK 4", ex: "你究竟去不去？ / 究竟发生什么事了？",
    exRead: "Nǐ jiūjìng qù bu qù? / Jiūjìng fāshēng shénme shì le?",
    exMean: "Rốt cuộc bạn có đi không? / Rốt cuộc đã xảy ra chuyện gì?",
    syn: "到底", ant: "", colloc: "究竟是谁, 究竟怎么样, 究竟为什么",
    topic: "Giao tiếp hằng ngày", tags: ["hsk4", "pho-tu", "nghi-van"],
    note: "Cấu trúc: Chủ ngữ + 究竟 + Đại từ nghi vấn / Câu hỏi chính phản (A không A). Ngữ pháp: Dùng trong câu hỏi để nhấn mạnh ý truy vấn đến cùng sự việc. Lưu ý: Tuyệt đối không dùng trong câu hỏi có trợ từ “吗” (ma)."
  },
  "最好": {
    read: "zuìhǎo", hv: "Tối hảo", pos: "Phó từ", mean: "Tốt nhất, nên", other: "had better, best",
    level: "HSK 3", ex: "外面下雨，你最好带伞。 / 我们最好快点走。",
    exRead: "Wàimiàn xiàyǔ, nǐ zuìhǎo dài sǎn. / Wǒmen zuìhǎo kuài diǎn zǒu.",
    exMean: "Bên ngoài trời mưa, tốt nhất bạn nên mang ô. / Chúng ta tốt nhất nên đi nhanh lên.",
    syn: "应该", ant: "最坏", colloc: "最好是, 最好别, 最好不要",
    topic: "Giao tiếp hằng ngày", tags: ["hsk3", "pho-tu", "khuyen-nhu"],
    note: "Cấu trúc: Chủ ngữ + 最好 + Động từ / Cụm động từ. Ngữ pháp: Biểu thị sự khuyên nhủ, đề xuất đưa ra lựa chọn tối ưu hoặc hành động lý tưởng nhất trong một tình huống cụ thể."
  },
  "相对": {
    read: "xiāngduì", hv: "Tương đối", pos: "Phó từ / Tính từ", mean: "Tương đối", other: "relatively, opposite",
    level: "HSK 5", ex: "这里的物价相对便宜。 / 这个问题相对复杂。",
    exRead: "Zhèlǐ de wùjià xiāngduì piányi. / Zhège wèntí xiāngduì fùzá.",
    exMean: "Vật giá ở đây tương đối rẻ. / Vấn đề này tương đối phức tạp.",
    syn: "比较", ant: "绝对", colloc: "相对来说, 相对稳定, 相对便宜",
    topic: "Học thuật", tags: ["hsk5", "so-sanh"],
    note: "Cấu trúc: 相对 + Tính từ. Ngữ pháp: Biểu thị mức độ cao/thấp khi đem so sánh với một đối tượng khác (thường được ngầm hiểu), không mang tính tuyệt đối."
  },
  "竟然": {
    read: "jìngrán", hv: "Cánh nhiên", pos: "Phó từ", mean: "Mà, lại, bất ngờ", other: "unexpectedly, to one's surprise",
    level: "HSK 4", ex: "他竟然没来。 / 这么简单，你竟然不会？",
    exRead: "Tā jìngrán méi lái. / Zhème jiǎndān, nǐ jìngrán bú huì?",
    exMean: "Anh ấy vậy mà lại không đến. / Đơn giản thế này, bạn mà lại không biết ư?",
    syn: "居然, 竟", ant: "果然", colloc: "竟然没有, 竟然会, 竟然敢",
    topic: "Giao tiếp hằng ngày", tags: ["hsk4", "pho-tu", "bat-ngo"],
    note: "Cấu trúc: Chủ ngữ + 竟然 + Động từ / Tính từ. Ngữ pháp: Biểu thị sự kinh ngạc, bất ngờ, sự việc xảy ra ngoài dự kiến hoặc không hợp logic thông thường."
  },
  "居然": {
    read: "jūrán", hv: "Cư nhiên", pos: "Phó từ", mean: "Lại, thế mà", other: "unexpectedly",
    level: "HSK 3", ex: "他居然考了满分。 / 这么重的箱子，他居然搬得动。",
    exRead: "Tā jūrán kǎo le mǎnfēn. / Zhème zhòng de xiāngzi, tā jūrán bān de dòng.",
    exMean: "Anh ấy thế mà lại đạt điểm tối đa. / Cái thùng nặng thế này, anh ta thế mà lại bê được.",
    syn: "竟然", ant: "果然", colloc: "居然会, 居然能, 居然敢",
    topic: "Giao tiếp hằng ngày", tags: ["hsk3", "pho-tu"],
    note: "Cấu trúc: Chủ ngữ + 居然 + Động từ / Tính từ. Ngữ pháp: Giống với “竟然” (biểu thị sự bất ngờ) nhưng sắc thái nhấn mạnh của “居然” mạnh hơn một chút, thường hay gặp trong văn nói."
  },
  "明明": {
    read: "míngmíng", hv: "Minh minh", pos: "Phó từ", mean: "Rõ ràng là", other: "obviously, plainly",
    level: "HSK 3", ex: "明明是你错，为什么怪我？ / 他明明知道，却不说。",
    exRead: "Míngmíng shì nǐ cuò, wèishénme guài wǒ? / Tā míngmíng zhīdào, què bù shuō.",
    exMean: "Rõ ràng là cậu sai, sao lại trách tớ? / Anh ta rõ ràng là biết, nhưng lại không nói.",
    syn: "显然", ant: "", colloc: "明明知道, 明明看见, 明明是",
    topic: "Giao tiếp hằng ngày", tags: ["hsk3", "pho-tu"],
    note: "Cấu trúc: Chủ ngữ + 明明 + Động từ / Tính từ + ...，却 / 还 .... Ngữ pháp: Nhấn mạnh một sự thật hiển nhiên. Phía sau thường đi kèm một vế câu mang ý nghĩa chuyển ngoặt."
  },
  "仅仅": {
    read: "jǐnjǐn", hv: "Cẩn cẩn", pos: "Phó từ", mean: "Chỉ, vẻn vẹn", other: "only, merely",
    level: "HSK 4", ex: "我们仅仅见过一次面。 / 这件衣服仅仅要十块钱。",
    exRead: "Wǒmen jǐnjǐn jiànguò yí cì miàn. / Zhè jiàn yīfu jǐnjǐn yào shí kuài qián.",
    exMean: "Chúng tôi mới chỉ gặp nhau vẻn vẹn một lần. / Bộ quần áo này chỉ tốn vẻn vẹn mười tệ.",
    syn: "只, 仅", ant: "不仅", colloc: "不仅仅是, 仅仅只有",
    topic: "Giao tiếp hằng ngày", tags: ["hsk4", "pho-tu"],
    note: "Cấu trúc: 仅仅 + Động từ / Số lượng từ. Ngữ pháp: Dùng để giới hạn số lượng, phạm vi, mức độ ở mức rất nhỏ. Nhấn mạnh sự ít ỏi hơn so với “只”."
  },
  "赶快": {
    read: "gǎnkuài", hv: "Cản khoái", pos: "Phó từ", mean: "Mau chóng, vội vàng", other: "hurry up, quickly",
    level: "HSK 4", ex: "快迟到了，你赶快走吧！ / 下雨了，赶快回家吧。",
    exRead: "Kuài chídào le, nǐ gǎnkuài zǒu ba! / Xiàyǔ le, gǎnkuài huíjiā ba.",
    exMean: "Sắp muộn rồi, cậu mau đi đi! / Trời mưa rồi, mau chóng về nhà thôi.",
    syn: "赶紧, 连忙", ant: "慢慢", colloc: "赶快走, 赶快去, 赶快回来",
    topic: "Giao tiếp hằng ngày", tags: ["hsk4", "pho-tu"],
    note: "Cấu trúc: Chủ ngữ + 赶快 + Động từ. Ngữ pháp: Dùng để thúc giục thực hiện một hành động nhanh chóng để kịp thời gian. Thường dùng trong câu cầu khiến."
  },
  "只好": {
    read: "zhǐhǎo", hv: "Chỉ hảo", pos: "Phó từ", mean: "Đành phải", other: "have to, be forced to",
    level: "HSK 4", ex: "没车了，我们只好走路。 / 他不同意，我只好放弃。",
    exRead: "Méi chē le, wǒmen zhǐhǎo zǒulù. / Tā bù tóngyì, wǒ zhǐhǎo fàngqì.",
    exMean: "Hết xe rồi, chúng tôi đành phải đi bộ. / Anh ấy không đồng ý, tôi đành phải bỏ cuộc.",
    syn: "只得, 不得不", ant: "", colloc: "只好这样, 只好去, 只好放弃",
    topic: "Giao tiếp hằng ngày", tags: ["hsk4", "pho-tu"],
    note: "Cấu trúc: (Nguyên nhân) + Chủ ngữ + 只好 + Động từ. Ngữ pháp: Biểu thị việc không còn sự lựa chọn nào khác tốt hơn do hoàn cảnh khách quan ép buộc."
  },
  "学习": {
    read: "xuéxí", hv: "Học tập", pos: "Động từ / Danh từ", mean: "Học tập, nghiên cứu", other: "to study, to learn",
    level: "HSK 1", ex: "我们要好好学习，天天向上。",
    exRead: "Wǒmen yào hǎohǎo xuéxí, tiāntiān xiàngshàng.",
    exMean: "Chúng ta phải học tập thật tốt, mỗi ngày một tiến bộ.",
    syn: "复习, 读书", ant: "怠惰", colloc: "好好学习, 学习汉语, 学习态度",
    topic: "Học thuật", tags: ["hsk1", "truong-hoc"],
    note: "Cấu trúc: 学习 + Tân ngữ (ngôn ngữ, kỹ năng, bài học). Ngữ pháp: Có thể dùng như động từ hoặc danh từ."
  },
  "前天": {
    read: "qiántiān", hv: "Tiền thiên", pos: "Danh từ chỉ thời gian", mean: "Hôm kia, ngày hôm kia", other: "the day before yesterday",
    level: "HSK 1", ex: "我是前天下午回到河内的。",
    exRead: "Wǒ shì qiántiān xiàwǔ huídào Hénèi de.",
    exMean: "Tôi về đến Hà Nội vào chiều hôm kia.",
    syn: "", ant: "后天", colloc: "前天上午, 前天晚上",
    topic: "Giao tiếp hằng ngày", tags: ["hsk1", "thoi-gian"],
    note: "Cấu trúc: Đặt ở đầu câu hoặc sau chủ ngữ để chỉ mốc thời gian 2 ngày trước."
  },
  "后天": {
    read: "hòutiān", hv: "Hậu thiên", pos: "Danh từ chỉ thời gian", mean: "Ngày kia, ngày mốt", other: "the day after tomorrow",
    level: "HSK 1", ex: "我们后天上午有一场考试。",
    exRead: "Wǒmen hòutiān shàngwǔ yǒu yì chǎng kǎoshì.",
    exMean: "Sáng ngày kia chúng tôi có một buổi thi.",
    syn: "", ant: "前天", colloc: "后天见, 后天早上",
    topic: "Giao tiếp hằng ngày", tags: ["hsk1", "thoi-gian"],
    note: "Cấu trúc: Đặt ở đầu câu hoặc sau chủ ngữ để chỉ thời gian 2 ngày sau hôm nay."
  }
};

// 2. Hàm kiểm tra từ còn thiếu thông tin hoặc đang dính chữ mẫu tạm thời
function isWordIncomplete(w) {
  if (!w || w.lang !== "zh") return false;
  const m = (w.mean || "").trim();
  const r = (w.read || "").trim();
  if (!m || !r) return true;
  if (m.includes("Nghĩa từ") || m.includes("Nghĩa của từ") || m.includes("Từ vựng HSK:")) return true;
  if (!w.exMean || w.exMean.includes("Đây là một câu ví dụ") || w.exMean.includes("Hôm nay chúng ta học từ")) return true;
  return false;
}

// 3. Hàm tạo Pinyin chính xác bằng thư viện pinyin-pro
function getExactPinyin(text) {
  if (!text) return "";
  if (window.pinyinPro && typeof window.pinyinPro.pinyin === "function") {
    return window.pinyinPro.pinyin(text, { toneType: "symbol" });
  }
  return "";
}

// 4. Danh sách model Gemini mới nhất (dòng 3.x & 2.5-flash-lite) + Tự động dò model khả dụng
const GEMINI_MODELS = [
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash-lite",
  "gemini-flash-latest"
];
let cachedGeminiModel = null;
let cachedGeminiKey = "";

async function discoverGeminiModels(apiKey) {
  try {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
      method: "GET",
      headers: { "x-goog-api-key": apiKey }
    });
    if (!res.ok) return GEMINI_MODELS;
    const data = await res.json();
    const available = (data.models || [])
      .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
      .map(m => m.name.replace(/^models\//, ""))
      .filter(name => name.includes("flash") && !name.includes("image") && !name.includes("audio") && !name.includes("tts"));

    const merged = [...new Set([...GEMINI_MODELS.filter(m => available.includes(m)), ...available, ...GEMINI_MODELS])];
    return merged.length ? merged : GEMINI_MODELS;
  } catch (e) {
    return GEMINI_MODELS;
  }
}

// Hàm gọi Gemini REST API dùng Header x-goog-api-key (Bắt buộc cho Key dạng AQ. mới của Google)
async function callGeminiJSON(prompt, apiKey) {
  if (cachedGeminiKey !== apiKey) {
    cachedGeminiModel = null;
    cachedGeminiKey = apiKey;
  }

  let lastErr = null;
  const modelsToTry = cachedGeminiModel
    ? [cachedGeminiModel, ...GEMINI_MODELS.filter(m => m !== cachedGeminiModel)]
    : await discoverGeminiModels(apiKey);

  for (let model of modelsToTry) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.2 }
        })
      });

      if (res.status === 404) continue;
      if (res.status === 429) {
        await new Promise(r => setTimeout(r, 5000));
        throw new Error("RATE_LIMIT");
      }
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        const errBody = await res.text();
        console.error("Chi tiết lỗi Key Gemini:", errBody);
        throw new Error("INVALID_KEY");
      }
      if (!res.ok) throw new Error(`HTTP_${res.status}`);

      const json = await res.json();
      let rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) throw new Error("EMPTY_RESPONSE");

      cachedGeminiModel = model;
      rawText = rawText.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "");
      return JSON.parse(rawText);
    } catch (err) {
      lastErr = err;
      if (err.message === "INVALID_KEY") throw err;
    }
  }
  throw lastErr || new Error("GEMINI_FAILED");
}

// 5. Hàm gọi Google Gemini AI cho 1 từ đơn lẻ (dùng ở trang Thêm từ mới & Kiểm tra Key)
async function fetchFromGeminiAI(chineseWord, apiKey) {
  const prompt = `Bạn là từ điển tiếng Trung chuyên sâu cho người Việt. Với từ tiếng Trung giản thể "${chineseWord}", hãy trả về DUY NHẤT một đối tượng JSON chuẩn có đúng các khóa sau (KHÔNG giải thích thêm, KHÔNG trả về phồn thể):
{
  "read": "pinyin có dấu thanh điệu viết liền theo từ (ví dụ: jiūjìng)",
  "hv": "Âm Hán Việt viết hoa chữ đầu (ví dụ: Cứu cánh)",
  "pos": "Từ loại bằng tiếng Việt (ví dụ: Phó từ)",
  "mean": "Nghĩa tiếng Việt ngắn gọn, chuẩn xác",
  "other": "Nghĩa tiếng Anh ngắn gọn",
  "level": "Cấp độ HSK phù hợp nhất trong: HSK 1, HSK 2, HSK 3, HSK 4, HSK 5, HSK 6, HSK 7–9 (để trống nếu không chắc)",
  "ex": "1 hoặc 2 câu ví dụ tiếng Trung giản thể tự nhiên, có thể cách nhau bằng ' / '",
  "exRead": "Pinyin của câu ví dụ",
  "exMean": "Dịch nghĩa tiếng Việt của câu ví dụ",
  "syn": "Từ đồng nghĩa (cách nhau dấu phẩy, để trống nếu không có)",
  "ant": "Từ trái nghĩa (cách nhau dấu phẩy, để trống nếu không có)",
  "colloc": "2-3 cụm từ thường đi kèm (Collocations)",
  "topic": "1 chủ đề phù hợp nhất trong: Giao tiếp hằng ngày, Học thuật, Văn học và tiểu thuyết, Công việc, Du lịch, Nghe, Nói, Đọc hiểu, Viết",
  "tags": ["tag1", "tag2"],
  "note": "Ghi chú chi tiết theo đúng mẫu: Cấu trúc: ... Ngữ pháp: ... Lưu ý: ..."
}`;

  return await callGeminiJSON(prompt, apiKey);
}

// 6. Hàm gọi Gemini AI theo lô 15 từ/lần (dùng khi bấm Tự động điền HSK)
async function fetchBatchFromGeminiAI(wordsArray, apiKey) {
  const prompt = `Bạn là từ điển tiếng Trung cho người Việt. Với danh sách các từ tiếng Trung giản thể sau: ${JSON.stringify(wordsArray)}, hãy trả về MỘT MẢNG JSON (JSON Array), mỗi phần tử tương ứng đúng 1 từ theo thứ tự và có cấu trúc:
[
  {
    "word": "đúng chữ gốc trong danh sách",
    "read": "pinyin có dấu thanh điệu viết liền theo từ",
    "hv": "Âm Hán Việt viết hoa chữ đầu",
    "pos": "Từ loại bằng tiếng Việt",
    "mean": "Nghĩa tiếng Việt chuẩn xác, ngắn gọn",
    "other": "Nghĩa tiếng Anh ngắn gọn",
    "level": "HSK 1..6 hoặc HSK 7–9",
    "ex": "1 câu ví dụ tiếng Trung giản thể đơn giản, tự nhiên",
    "exRead": "Pinyin của câu ví dụ",
    "exMean": "Dịch nghĩa tiếng Việt của câu ví dụ",
    "syn": "Từ đồng nghĩa (rỗng nếu không có)",
    "ant": "Từ trái nghĩa (rỗng nếu không có)",
    "colloc": "2 cụm từ thường đi kèm",
    "topic": "Giao tiếp hằng ngày",
    "tags": ["hsk"],
    "note": "Cấu trúc / Ngữ pháp / Lưu ý dùng từ ngắn gọn"
  }
]`;
  return await callGeminiJSON(prompt, apiKey);
}

// 7. Hàm tra cứu từng từ đơn lẻ cho form "Thêm từ mới" / "Sửa từ"
async function lookupSingleChineseWord(word, forceAI = false) {
  const cleanWord = (word || "").trim();
  if (!cleanWord) return null;

  if (HSK_RICH_DB[cleanWord] && !forceAI) {
    return HSK_RICH_DB[cleanWord];
  }

  // Chỉ dùng lại bản có sẵn nếu bản đó đã có đủ Hán Việt & Collocations và không bấm nút ép gọi AI
  if (!forceAI) {
    const existingInBook = appState.words.find(w =>
      w.lang === "zh" && w.word === cleanWord && !isWordIncomplete(w) && w.hv && w.colloc
    );
    if (existingInBook) {
      return existingInBook;
    }
  }

  const geminiKey = appState.settings?.geminiKey?.trim();
  if (geminiKey) {
    try {
      const aiResult = await fetchFromGeminiAI(cleanWord, geminiKey);
      if (aiResult && aiResult.mean) {
        if (!aiResult.read) aiResult.read = getExactPinyin(cleanWord);
        if (!aiResult.exRead && aiResult.ex) aiResult.exRead = getExactPinyin(aiResult.ex);
        return aiResult;
      }
    } catch (e) {
      if (e.message === "INVALID_KEY") {
        showToast("⚠️ Gemini API Key không hợp lệ. Vui lòng kiểm tra lại trong Cài đặt!");
      }
      console.warn("Lỗi gọi Gemini, chuyển sang chế độ tra cứu miễn phí:", e);
    }
  }

  if (HSK_RICH_DB[cleanWord]) {
    return HSK_RICH_DB[cleanWord];
  }

  const exactPinyin = getExactPinyin(cleanWord).replace(/\s+/g, "");
  let meanVi = "";
  let meanEn = "";

  try {
    const [resVi, resEn] = await Promise.all([
      fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(cleanWord)}&langpair=zh-CN|vi`),
      fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(cleanWord)}&langpair=zh-CN|en`)
    ]);
    const dataVi = await resVi.json();
    const dataEn = await resEn.json();
    meanVi = dataVi?.responseData?.translatedText || "";
    meanEn = dataEn?.responseData?.translatedText || "";
  } catch (err) {
    console.warn("Lỗi tra cứu online:", err);
  }

  return {
    read: exactPinyin || getExactPinyin(cleanWord),
    hv: "",
    pos: "Từ vựng",
    mean: meanVi,
    other: meanEn,
    level: "",
    ex: "",
    exRead: "",
    exMean: "",
    syn: "",
    ant: "",
    colloc: "",
    topic: "Giao tiếp hằng ngày",
    tags: ["tu-vung"],
    note: ""
  };
}

// 8. Hàm bổ sung hàng loạt offline nhanh cho danh sách (dùng khi Import JSON)
function autoEnrichMissingVocab(wordsList) {
  let enrichedCount = 0;

  wordsList.forEach(w => {
    const cleanWord = (w.word || "").trim();
    if (isWordIncomplete(w)) {
      const match = HSK_RICH_DB[cleanWord];
      if (match) {
        Object.keys(match).forEach(k => {
          if (!w[k] || String(w[k]).includes("Nghĩa từ") || String(w[k]).includes("Từ vựng HSK:") || String(w[k]).includes("Đây là một câu ví dụ")) {
            w[k] = match[k];
          }
        });
        enrichedCount++;
      } else if (!w.read) {
        const py = getExactPinyin(cleanWord);
        if (py) {
          w.read = py;
          enrichedCount++;
        }
      }
      delete w.trad;
    }
  });

  return enrichedCount;
}

/* ==================== TỰ ĐỘNG BỔ SUNG ĐẦY ĐỦ CHO TIẾNG ANH & CHUẨN HÓA CẤP ĐỘ ==================== */
function normalizeVocabLevel(lv, lang) {
  const str = String(lv || "").trim();
  if (!str) return "";
  if (lang === "en") {
    const m = str.match(/\b(A1|A2|B1|B2|C1|C2)\b/i);
    return m ? m[1].toUpperCase() : "";
  }
  const mZh = str.match(/HSK\s*([1-6]|7\s*[-–]\s*9)/i);
  if (mZh) {
    return mZh[1].includes("7") ? "HSK 7–9" : `HSK ${mZh[1]}`;
  }
  return str;
}

async function fetchEnglishFromGeminiAI(englishWord, apiKey) {
  const prompt = `Bạn là từ điển tiếng Anh chuyên sâu cho người Việt. Với từ/cụm từ tiếng Anh "${englishWord}", hãy trả về DUY NHẤT một đối tượng JSON chuẩn có đúng các khóa sau (KHÔNG giải thích thêm):
{
  "read": "Phiên âm IPA chuẩn Anh-Mỹ (ví dụ: /ˈfɪɡər aʊt/)",
  "pos": "Từ loại bằng tiếng Anh hoặc viết tắt chuẩn (ví dụ: Phrasal Verb, Noun, Verb, Adj)",
  "mean": "Nghĩa tiếng Việt ngắn gọn, chuẩn xác",
  "other": "Nghĩa tiếng Trung giản thể tương ứng (ví dụ: 弄清楚)",
  "level": "CHỈ CHỌN 1 GIÁ TRỊ TRONG: A1, A2, B1, B2, C1, C2",
  "ex": "1 câu ví dụ tiếng Anh tự nhiên, rõ nghĩa",
  "exMean": "Dịch nghĩa tiếng Việt của câu ví dụ",
  "syn": "2-3 từ đồng nghĩa tiếng Anh (cách nhau dấu phẩy)",
  "ant": "1-2 từ trái nghĩa tiếng Anh (cách nhau dấu phẩy, để trống nếu không có)",
  "colloc": "2-3 cụm collocations hay dùng",
  "fam": "Word family (ví dụ: figure (v, n))",
  "phr": "Các phrasal verbs liên quan (ví dụ: figure on, figure in)",
  "topic": "1 chủ đề phù hợp nhất trong: Giao tiếp hằng ngày, Học thuật, Văn học và tiểu thuyết, Công việc, Du lịch, Nghe, Nói, Đọc hiểu, Viết",
  "tags": ["tag1", "tag2"],
  "note": "Cấu trúc: ... Ngữ pháp / Cách dùng: ... Lưu ý: ..."
}`;
  return await callGeminiJSON(prompt, apiKey);
}

async function lookupSingleEnglishWord(word) {
  const cleanWord = (word || "").trim();
  if (!cleanWord) return null;

  const geminiKey = appState.settings?.geminiKey?.trim();
  if (geminiKey) {
    try {
      const aiResult = await fetchEnglishFromGeminiAI(cleanWord, geminiKey);
      if (aiResult && aiResult.mean) {
        aiResult.level = normalizeVocabLevel(aiResult.level, "en");
        return aiResult;
      }
    } catch (e) {
      if (e.message === "INVALID_KEY") {
        showToast("⚠️ Gemini API Key không hợp lệ. Kiểm tra lại trong Cài đặt!");
      }
    }
  }

  // Fallback miễn phí (Không cần Gemini Key): dùng Free Dictionary API + MyMemory
  let ipa = "", pos = "", ex = "", syn = "", ant = "", meanVi = "", meanZh = "";
  try {
    const dictRes = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cleanWord)}`);
    if (dictRes.ok) {
      const dictData = await dictRes.json();
      const entry = dictData[0];
      ipa = entry?.phonetic || entry?.phonetics?.find(p => p.text)?.text || "";
      const m = entry?.meanings?.[0];
      pos = m?.partOfSpeech || "";
      ex = m?.definitions?.find(d => d.example)?.example || "";
      syn = (m?.synonyms || []).slice(0, 3).join(", ");
      ant = (m?.antonyms || []).slice(0, 2).join(", ");
    }
  } catch (err) {}

  try {
    const [resVi, resZh] = await Promise.all([
      fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(cleanWord)}&langpair=en|vi`),
      fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(cleanWord)}&langpair=en|zh-CN`)
    ]);
    meanVi = (await resVi.json())?.responseData?.translatedText || "";
    meanZh = (await resZh.json())?.responseData?.translatedText || "";
  } catch (err) {}

  return {
    read: ipa, pos, mean: meanVi, other: meanZh, level: "",
    ex, exMean: "", syn, ant, colloc: "", fam: "", phr: "",
    topic: "Giao tiếp hằng ngày", tags: ["english"], note: ""
  };
}