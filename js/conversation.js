/* ==================== PHÒNG HỘI THOẠI AI – LIVE CONVERSATION & SMART VOCABULARY ==================== */

const CONV_SCENARIOS = [
  "Trò chuyện tự do (Free Talk)",
  "Giao tiếp hằng ngày",
  "Nhà hàng & Quán cà phê",
  "Du lịch & Khách sạn",
  "Phỏng vấn & Công việc",
  "Mua sắm & Mặc cả",
  "Bệnh viện & Sức khỏe",
  "Học thuật & Thảo luận"
];

let convState = {
  sessionId: "conv_" + Date.now().toString(36),
  lang: "zh", // "zh" (Mandarin) | "en" (English)
  level: "Intermediate", // Beginner | Elementary | Intermediate | Advanced
  topic: "Trò chuyện tự do (Free Talk)",
  captions: {
    showOrig: true,
    showRead: true,
    showVi: true,
    studyOnly: false
  },
  rightPanelOpen: true,
  mobileTab: "chat", // "chat" | "vocab"
  vocabTab: "ai", // "ai" | "user" | "lookup"
  aiStatus: "idle", // "idle" | "listening" | "thinking" | "speaking"
  turns: [], // { id, role, name, time, text, sentences: [{text, read, vi}], streaming, showVi, userAudioUrl, correction, grammarExplain }
  vocab: {
    ai: [],
    user: [],
    lookup: []
  },
  playback: {
    turnId: null,
    sentenceIdx: -1,
    totalSentences: 0,
    paused: false,
    token: 0
  },
  lookupPopup: null,
  showSummary: false,
  summaryFilters: {
    lang: "all",
    speaker: "all",
    saved: "all"
  },
  selectedSummaryIds: {},
  mic: {
    active: false,
    interimText: "",
    finalText: "",
    sr: null,
    mr: null,
    chunks: []
  }
};

/* ==================== ĐỊNH DẠNG THỜI GIAN & TIỆN ÍCH ==================== */
function getTimeNow() {
  const d = new Date();
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

function splitIntoSentences(text, lang) {
  if (!text) return [];
  const raw = text
    .replace(/([。！？.!?]+)\s*/g, "$1\n")
    .split("\n")
    .map(s => s.trim())
    .filter(Boolean);
  return raw.length ? raw : [text.trim()];
}

// Phân tách từ thông minh (dùng Intl.Segmenter cho tiếng Trung để không tách máy móc từng chữ)
function tokenizeSentence(sentenceText, lang) {
  if (!sentenceText) return [];
  if (lang === "zh") {
    if (typeof Intl !== "undefined" && Intl.Segmenter) {
      const segmenter = new Intl.Segmenter("zh-CN", { granularity: "word" });
      return Array.from(segmenter.segment(sentenceText)).map(seg => ({
        text: seg.segment,
        isWord: seg.isWordLike
      }));
    }
    return Array.from(sentenceText).map(ch => ({
      text: ch,
      isWord: /[\u4e00-\u9fff]/.test(ch)
    }));
  } else {
    // Tiếng Anh: tách theo ranh giới từ, giữ nguyên dấu câu và khoảng trắng
    const parts = sentenceText.split(/(\b[A-Za-z]+(?:['’-][A-Za-z]+)*\b)/g);
    return parts.filter(Boolean).map(p => ({
      text: p,
      isWord: /^[A-Za-z]+(?:['’-][A-Za-z]+)*$/.test(p)
    }));
  }
}

/* ==================== STREAMING GEMINI AI ENGINE (THỰC TẾ) ==================== */
async function streamConversationWithAI(userText, onStreamChunk) {
  const apiKey = appState.settings?.geminiKey?.trim();
  if (!apiKey) {
    throw new Error("NO_API_KEY");
  }

  if (cachedGeminiKey !== apiKey) {
    cachedGeminiModel = null;
    cachedGeminiKey = apiKey;
  }

  const langLabel = convState.lang === "zh" ? "tiếng Trung phổ thông (Mandarin, chữ Giản thể)" : "tiếng Anh tự nhiên";
  const levelGuide = {
    "Beginner": "Từ vựng cơ bản, câu ngắn gọn, chậm rãi, dễ hiểu.",
    "Elementary": "Từ vựng đời sống hằng ngày, cấu trúc thông dụng.",
    "Intermediate": "Từ vựng mở rộng, cách diễn đạt tự nhiên như người bản xứ.",
    "Advanced": "Thành ngữ, từ vựng học thuật, cách diễn đạt chuyên sâu."
  }[convState.level] || "";

  const levelInstruction = convState.lang === "zh"
    ? "HSK 1, HSK 2, HSK 3, HSK 4, HSK 5, HSK 6 hoặc HSK 7–9"
    : "CHỈ CHỌN 1 MÃ TRONG: A1, A2, B1, B2, C1, C2";

  // Lịch sử hội thoại gần nhất (tối đa 8 lượt để giữ ngữ cảnh mượt)
  const historyLines = convState.turns.slice(-8).map(t =>
    `${t.role === "user" ? "Người học" : "Gia sư AI"}: ${t.text}`
  ).join("\n");

  const systemPrompt = `Bạn là giáo viên giao tiếp ${langLabel} thân thiện, tự nhiên như người thật.
Chủ đề hội thoại: "${convState.topic}".
Trình độ người học: ${convState.level} (${levelGuide}).

NHIỆM VỤ:
1. Trả lời tự nhiên theo ngữ cảnh cuộc trò chuyện bằng ${langLabel} (2 đến 4 câu ngắn gọn để người học dễ nghe và phản hồi tiếp).
2. Phân tích câu vừa nói của người học ("${userText}"): dịch sang tiếng Việt, cung cấp Pinyin/IPA và trích xuất tối đa 3 từ/cụm từ hữu ích mà người học vừa dùng.
3. Chia câu trả lời của bạn thành từng câu kèm Pinyin/IPA chuẩn và bản dịch tiếng Việt.
4. Trích xuất 2-5 từ vựng có giá trị học tập cao từ câu trả lời của bạn (LOẠI BỎ các từ quá cơ bản/hư từ như 的, 了, 是, 我, 你, the, a, is, to...; ưu tiên từ theo chủ đề và trình độ ${convState.level}). Với tiếng Trung, tách theo cụm từ chuẩn xác (không tách máy móc từng chữ đơn).

BẮT BUỘC TRẢ VỀ ĐÚNG ĐỊNH DẠNG STREAMING SAU (KHÔNG THÊM TEXT NGOÀI CÁC THẺ):
[REPLY]
(Viết trực tiếp nội dung câu trả lời bằng ${langLabel} tại đây)
[/REPLY]
[META]
{
  "userAnalysis": {
    "sentences": [
      { "text": "câu người học nói", "read": "${convState.lang === 'zh' ? 'pinyin có dấu' : 'IPA các từ chính'}", "vi": "nghĩa tiếng Việt chính xác" }
    ],
    "vocab": [
      { "word": "từ vựng", "read": "pinyin hoặc IPA", "pos": "Từ loại", "mean": "Nghĩa tiếng Việt", "other": "${convState.lang === 'zh' ? 'Nghĩa tiếng Anh' : 'Nghĩa tiếng Trung'}", "level": "${levelInstruction}", "ex": "câu gốc người học nói", "exMean": "dịch câu gốc", "syn": "từ đồng nghĩa", "ant": "từ trái nghĩa", "colloc": "cụm collocations", "fam": "word family (nếu tiếng Anh)", "phr": "phrasal verbs liên quan (nếu tiếng Anh)", "usage": "Cấu trúc / Ngữ pháp / Cách dùng" }
    ]
  },
  "aiSentences": [
    { "text": "từng câu AI vừa viết trong [REPLY]", "read": "${convState.lang === 'zh' ? 'pinyin có dấu' : 'IPA các từ chính/từ khó'}", "vi": "dịch nghĩa tiếng Việt sát nghĩa" }
  ],
  "aiVocab": [
    { "word": "từ vựng hữu ích", "read": "pinyin hoặc IPA", "pos": "Từ loại", "mean": "Nghĩa tiếng Việt", "other": "${convState.lang === 'zh' ? 'Nghĩa tiếng Anh' : 'Nghĩa tiếng Trung'}", "level": "${levelInstruction}", "ex": "câu gốc của AI chứa từ này", "exMean": "dịch câu gốc", "syn": "từ đồng nghĩa", "ant": "từ trái nghĩa", "colloc": "cụm collocations", "fam": "word family (nếu tiếng Anh)", "phr": "phrasal verbs liên quan (nếu tiếng Anh)", "usage": "Cấu trúc / Ngữ pháp / Cách dùng" }
  ]
}
[/META]`;

  const fullPrompt = `${systemPrompt}\n\n--- LỊCH SỬ HỘI THOẠI ---\n${historyLines}\nNgười học vừa nói: "${userText}"`;

  const modelsToTry = cachedGeminiModel
    ? [cachedGeminiModel, ...GEMINI_MODELS.filter(m => m !== cachedGeminiModel)]
    : await discoverGeminiModels(apiKey);

  let lastErr = null;
  for (let model of modelsToTry) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: fullPrompt }] }],
          generationConfig: { temperature: 0.5 }
        })
      });

      if (res.status === 404) continue;
      if (res.status === 400 || res.status === 401 || res.status === 403) throw new Error("INVALID_KEY");
      if (res.status === 429) throw new Error("RATE_LIMIT");
      if (!res.ok) throw new Error(`HTTP_${res.status}`);

      cachedGeminiModel = model;

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      let accumulatedText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (let line of lines) {
          line = line.trim();
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const json = JSON.parse(payload);
            const chunkText = json.candidates?.[0]?.content?.parts?.[0]?.text || "";
            if (chunkText) {
              accumulatedText += chunkText;
              onStreamChunk(accumulatedText);
            }
          } catch (e) {}
        }
      }

      return accumulatedText;
    } catch (err) {
      lastErr = err;
      if (err.message === "INVALID_KEY") throw err;
    }
  }
  throw lastErr || new Error("STREAM_FAILED");
}

function parseStreamingReply(rawText) {
  let replyPart = "";
  let metaObj = null;

  const replyMatch = rawText.match(/\[REPLY\]([\s\S]*?)(\[\/REPLY\]|$)/i);
  if (replyMatch) {
    replyPart = replyMatch[1].trim();
  } else {
    // Nếu AI chưa mở thẻ [REPLY] nhưng đang stream text đầu
    replyPart = rawText.replace(/\[META\][\s\S]*/i, "").replace(/\[\/?REPLY\]/gi, "").trim();
  }

  const metaMatch = rawText.match(/\[META\]([\s\S]*?)\[\/META\]/i);
  if (metaMatch) {
    let jsonStr = metaMatch[1].trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "");
    try {
      metaObj = JSON.parse(jsonStr);
    } catch (e) {}
  }

  return { replyPart, metaObj };
}

/* ==================== ĐỒNG BỘ PHỤ ĐỀ & ÂM THANH (TTS THEO TỪNG CÂU) ==================== */
function stopConversationAudio() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  convState.playback.token++;
  convState.playback.turnId = null;
  convState.playback.sentenceIdx = -1;
  convState.playback.totalSentences = 0;
  convState.playback.paused = false;
  if (convState.aiStatus === "speaking") {
    convState.aiStatus = "idle";
  }
  updateConvUIOnly();
}

function playTurnSynchronized(turnId, startIdx = 0) {
  const turn = convState.turns.find(t => t.id === turnId);
  if (!turn || !turn.sentences || !turn.sentences.length) return;
  if (!("speechSynthesis" in window)) {
    showToast("Trình duyệt không hỗ trợ phát âm TTS.");
    return;
  }

  window.speechSynthesis.cancel();
  const myToken = ++convState.playback.token;

  convState.playback.turnId = turnId;
  convState.playback.totalSentences = turn.sentences.length;
  convState.playback.paused = false;
  convState.aiStatus = "speaking";

  const speakNext = (idx) => {
    if (convState.playback.token !== myToken) return;
    if (idx >= turn.sentences.length) {
      convState.playback.turnId = null;
      convState.playback.sentenceIdx = -1;
      convState.aiStatus = "idle";
      updateConvUIOnly();
      return;
    }

    const sObj = turn.sentences[idx];
    const utterance = new SpeechSynthesisUtterance(sObj.text);
    utterance.rate = parseFloat(appState.settings.ttsRate) || 1.0;

    const targetLang = convState.lang === "zh" ? "zh-CN" : (appState.settings.enVoice === "uk" ? "en-GB" : "en-US");
    utterance.lang = targetLang;
    const voices = window.speechSynthesis.getVoices();
    const matched = voices.find(v => v.lang.replace("_", "-") === targetLang);
    if (matched) utterance.voice = matched;

    utterance.onstart = () => {
      if (convState.playback.token !== myToken) return;
      convState.playback.sentenceIdx = idx;
      updateConvUIOnly();

      // Tự động cuộn tới câu đang đọc
      const activeEl = document.getElementById(`cap_${turnId}_${idx}`);
      if (activeEl) {
        activeEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    };

    utterance.onend = () => {
      if (convState.playback.token !== myToken) return;
      speakNext(idx + 1);
    };

    utterance.onerror = () => {
      if (convState.playback.token !== myToken) return;
      speakNext(idx + 1);
    };

    window.speechSynthesis.speak(utterance);
  };

  speakNext(startIdx);
}

function togglePauseResumeAudio() {
  if (!("speechSynthesis" in window)) return;
  if (convState.playback.paused) {
    window.speechSynthesis.resume();
    convState.playback.paused = false;
  } else {
    window.speechSynthesis.pause();
    convState.playback.paused = true;
  }
  updateConvUIOnly();
}

function replaySingleSentence(turnId, sIdx) {
  const turn = convState.turns.find(t => t.id === turnId);
  if (!turn || !turn.sentences[sIdx]) return;
  playTurnSynchronized(turnId, sIdx);
}

/* ==================== GHI ÂM & STT NGƯỜI DÙNG ==================== */
function toggleConvMicrophone() {
  if (convState.mic.active) {
    stopConvMicrophone(true);
  } else {
    startConvMicrophone();
  }
}

function startConvMicrophone() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    showToast("Trình duyệt không hỗ trợ Speech-to-Text (Hãy dùng Chrome/Edge hoặc nhập tin nhắn).");
    return;
  }

  stopConversationAudio();

  convState.mic.active = true;
  convState.mic.interimText = "";
  convState.mic.finalText = "";
  convState.aiStatus = "listening";
  updateConvUIOnly();

  // 1. Khởi chạy MediaRecorder để lưu bản ghi giọng nói cho phép người học nghe lại
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder) {
    navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
      if (!convState.mic.active) {
        stream.getTracks().forEach(t => t.stop());
        return;
      }
      convState.mic.chunks = [];
      const mr = new MediaRecorder(stream);
      convState.mic.mr = mr;
      mr.ondataavailable = e => { if (e.data.size > 0) convState.mic.chunks.push(e.data); };
      mr.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
      };
      mr.start();
    }).catch(() => {});
  }

  // 2. Khởi chạy SpeechRecognition (STT)
  try {
    const sr = new SR();
    convState.mic.sr = sr;
    sr.lang = convState.lang === "zh" ? "zh-CN" : (appState.settings.enVoice === "uk" ? "en-GB" : "en-US");
    sr.continuous = true;
    sr.interimResults = true;

    sr.onresult = (event) => {
      let interim = "";
      let finalStr = "";
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) finalStr += res[0].transcript + " ";
        else interim += res[0].transcript;
      }
      convState.mic.finalText = finalStr.trim();
      convState.mic.interimText = interim.trim();
      updateConvLiveMicBar();
    };

    sr.onerror = (e) => {
      if (e.error === "not-allowed") {
        showToast("⚠️ Chưa cấp quyền Microphone. Hãy bật quyền Micro trên trình duyệt!");
        stopConvMicrophone(false);
      }
    };

    sr.onend = () => {
      if (convState.mic.active) {
        stopConvMicrophone(true);
      }
    };

    sr.start();
  } catch (err) {
    showToast("Không thể khởi động Microphone.");
    convState.mic.active = false;
    convState.aiStatus = "idle";
    updateConvUIOnly();
  }
}

function stopConvMicrophone(shouldSend = true) {
  convState.mic.active = false;
  if (convState.aiStatus === "listening") convState.aiStatus = "idle";

  try { if (convState.mic.sr) convState.mic.sr.stop(); } catch (e) {}
  convState.mic.sr = null;

  let audioUrl = null;
  const finalizeAndSend = () => {
    const spokenText = (convState.mic.finalText || convState.mic.interimText || "").trim();
    convState.mic.interimText = "";
    convState.mic.finalText = "";
    updateConvUIOnly();

    if (shouldSend && spokenText) {
      submitUserMessage(spokenText, audioUrl);
    } else if (shouldSend) {
      showToast("Chưa nghe rõ lời nói của bạn, hãy thử lại nhé!");
    }
  };

  if (convState.mic.mr && convState.mic.mr.state !== "inactive") {
    const mr = convState.mic.mr;
    const prevOnStop = mr.onstop;
    mr.onstop = () => {
      if (prevOnStop) prevOnStop();
      if (convState.mic.chunks.length) {
        const blob = new Blob(convState.mic.chunks, { type: "audio/webm" });
        audioUrl = URL.createObjectURL(blob);
      }
      convState.mic.mr = null;
      finalizeAndSend();
    };
    mr.stop();
  } else {
    finalizeAndSend();
  }
}

/* ==================== XỬ LÝ LƯỢT NÓI & STREAMING AI ==================== */
function handleConvTextSubmit(e) {
  e.preventDefault();
  const input = document.getElementById("convTextInput");
  if (!input) return;
  const val = input.value.trim();
  if (!val) return;
  input.value = "";
  submitUserMessage(val, null);
}

async function submitUserMessage(userText, userAudioUrl = null) {
  if (!appState.settings?.geminiKey?.trim()) {
    showToast("⚠️ Vui lòng nhập Gemini API Key ở mục Cài đặt để trò chuyện với AI thực tế!");
    return;
  }

  stopConversationAudio();

  const userTurnId = "turn_u_" + Date.now().toString(36);
  const userSents = splitIntoSentences(userText, convState.lang).map(s => ({
    text: s,
    read: convState.lang === "zh" ? getExactPinyin(s) : "",
    vi: ""
  }));

  // Giữ nguyên câu gốc của người dùng (không tự ý sửa đổi)
  const userTurn = {
    id: userTurnId,
    role: "user",
    name: "Bạn",
    time: getTimeNow(),
    text: userText,
    sentences: userSents,
    streaming: false,
    showVi: true,
    userAudioUrl: userAudioUrl,
    correction: null,
    grammarExplain: null
  };
  convState.turns.push(userTurn);

  // Tạo bubble phản hồi AI ở trạng thái "AI đang suy nghĩ..."
  const aiTurnId = "turn_ai_" + (Date.now() + 1).toString(36);
  const aiTurn = {
    id: aiTurnId,
    role: "ai",
    name: "Gia sư AI",
    time: getTimeNow(),
    text: "",
    sentences: [],
    streaming: true,
    showVi: true
  };
  convState.turns.push(aiTurn);
  convState.aiStatus = "thinking";
  updateConvUIOnly();
  scrollChatToBottom();

  try {
    const fullRaw = await streamConversationWithAI(userText, (accumulated) => {
      const { replyPart } = parseStreamingReply(accumulated);
      if (replyPart) {
        aiTurn.text = replyPart;
        aiTurn.sentences = splitIntoSentences(replyPart, convState.lang).map(s => ({
          text: s,
          read: convState.lang === "zh" ? getExactPinyin(s) : "",
          vi: ""
        }));
        updateConvUIOnly();
        scrollChatToBottom();
      }
    });

    const { replyPart, metaObj } = parseStreamingReply(fullRaw);
    aiTurn.text = replyPart || aiTurn.text;
    aiTurn.streaming = false;

    if (metaObj) {
      // Cập nhật phụ đề câu nói người dùng (không sửa câu gốc)
      if (metaObj.userAnalysis) {
        if (Array.isArray(metaObj.userAnalysis.sentences) && metaObj.userAnalysis.sentences.length) {
          userTurn.sentences = metaObj.userAnalysis.sentences.map(s => ({
            text: s.text || userText,
            read: s.read || (convState.lang === "zh" ? getExactPinyin(s.text || userText) : ""),
            vi: s.vi || ""
          }));
        }
        if (Array.isArray(metaObj.userAnalysis.vocab)) {
          addExtractedVocab("user", metaObj.userAnalysis.vocab, userTurn.id);
        }
      }

      // Cập nhật phụ đề câu AI đồng bộ theo từng câu
      if (Array.isArray(metaObj.aiSentences) && metaObj.aiSentences.length) {
        aiTurn.sentences = metaObj.aiSentences.map(s => ({
          text: s.text || "",
          read: s.read || (convState.lang === "zh" ? getExactPinyin(s.text || "") : ""),
          vi: s.vi || ""
        }));
      }

      // Trích xuất từ vựng mới của AI
      if (Array.isArray(metaObj.aiVocab)) {
        addExtractedVocab("ai", metaObj.aiVocab, aiTurn.id);
      }
    }

    convState.aiStatus = "idle";
    updateConvUIOnly();
    scrollChatToBottom();

    // Tự động phát âm thanh đồng bộ từng câu với phụ đề
    playTurnSynchronized(aiTurn.id, 0);

  } catch (err) {
    console.error("Conversation AI Error:", err);
    aiTurn.streaming = false;
    convState.aiStatus = "idle";
    if (err.message === "INVALID_KEY") {
      aiTurn.text = "⚠️ Gemini API Key không hợp lệ hoặc đã hết hạn. Vui lòng kiểm tra lại trong Cài đặt.";
      showToast("Gemini API Key chưa hợp lệ!");
    } else if (err.message === "RATE_LIMIT") {
      aiTurn.text = "⏳ Đang chạm giới hạn tốc độ API miễn phí. Bạn vui lòng đợi vài giây rồi nói lại nhé!";
    } else {
      aiTurn.text = "⚠️ Không thể kết nối với máy chủ AI lúc này. Vui lòng kiểm tra mạng và thử lại.";
    }
    aiTurn.sentences = [{ text: aiTurn.text, read: "", vi: "" }];
    updateConvUIOnly();
  }
}

function addExtractedVocab(bucket, items, turnId) {
  items.forEach(item => {
    if (!item || !item.word) return;
    const cleanWord = item.word.trim();
    const existsInBucket = convState.vocab[bucket].some(v => v.word.toLowerCase() === cleanWord.toLowerCase());
    if (existsInBucket) return;

    const alreadyInBook = appState.words.some(w =>
      (w.lang === convState.lang || w.lang === "tri") &&
      w.word.toLowerCase() === cleanWord.toLowerCase()
    );

    const normalizedLevel = typeof normalizeVocabLevel === "function"
      ? normalizeVocabLevel(item.level, convState.lang)
      : (item.level || "");

    convState.vocab[bucket].unshift({
      uid: "cv_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      lang: convState.lang,
      word: cleanWord,
      read: item.read || (convState.lang === "zh" ? getExactPinyin(cleanWord) : ""),
      pos: item.pos || "",
      mean: item.mean || "",
      other: item.other || "",
      level: normalizedLevel,
      ex: item.ex || "",
      exRead: convState.lang === "zh" ? getExactPinyin(item.ex || "") : "",
      exMean: item.exMean || "",
      syn: item.syn || "",
      ant: item.ant || "",
      colloc: item.colloc || "",
      fam: item.fam || "",
      phr: item.phr || "",
      usage: item.usage || "",
      turnId: turnId,
      speaker: bucket,
      saved: alreadyInBook
    });
  });
}

/* ==================== YÊU CẦU AI SỬA CÂU & GIẢI THÍCH NGỮ PHÁP NGƯỜI DÙNG ==================== */
async function askAIForUserTurn(turnId, mode) {
  const turn = convState.turns.find(t => t.id === turnId);
  if (!turn) return;
  const apiKey = appState.settings?.geminiKey?.trim();
  if (!apiKey) {
    showToast("Cần có Gemini API Key trong Cài đặt.");
    return;
  }

  showToast(mode === "fix" ? "⏳ AI đang phân tích và sửa câu..." : "⏳ AI đang giải thích ngữ pháp...");

  const prompt = mode === "fix"
    ? `Người học trình độ ${convState.level} vừa nói câu ${convState.lang === 'zh' ? 'tiếng Trung' : 'tiếng Anh'}: "${turn.text}". Hãy trả về JSON: {"corrected": "câu viết tự nhiên chuẩn bản xứ hơn (hoặc khen ngợi nếu đã chuẩn)", "read": "pinyin/IPA của câu sửa", "explanation": "giải thích ngắn gọn bằng tiếng Việt lý do sửa"}`
    : `Phân tích cấu trúc ngữ pháp của câu ${convState.lang === 'zh' ? 'tiếng Trung' : 'tiếng Anh'}: "${turn.text}". Trả về JSON: {"grammar": "Giải thích chi tiết cấu trúc ngữ pháp, cách dùng từ bằng tiếng Việt dễ hiểu"}`;

  try {
    const res = await callGeminiJSON(prompt, apiKey);
    if (mode === "fix") {
      turn.correction = res;
    } else {
      turn.grammarExplain = res.grammar || "";
    }
    updateConvUIOnly();
  } catch (e) {
    showToast("Không phân tích được lúc này, hãy thử lại!");
  }
}

/* ==================== NHẤN VÀO TỪ ĐỂ TRA CỨU (POP-UP NGỮ CẢNH) ==================== */
async function clickCaptionToken(turnId, sIdx, tokenText) {
  const cleanWord = (tokenText || "").trim();
  if (!cleanWord) return;

  const turn = convState.turns.find(t => t.id === turnId);
  const sent = turn?.sentences?.[sIdx] || { text: turn?.text || "", vi: "" };

  convState.lookupPopup = {
    loading: true,
    word: cleanWord,
    lang: convState.lang,
    sentenceOrig: sent.text,
    sentenceVi: sent.vi
  };
  updateConvUIOnly();

  const allConvVocab = [...convState.vocab.ai, ...convState.vocab.user, ...convState.vocab.lookup];
  const foundInConv = allConvVocab.find(v => v.word.toLowerCase() === cleanWord.toLowerCase());
  const foundInBook = appState.words.find(w => w.lang === convState.lang && w.word.toLowerCase() === cleanWord.toLowerCase());

  let detail = null;
  const levelGuide = convState.lang === "zh"
    ? "HSK 1, HSK 2, HSK 3, HSK 4, HSK 5, HSK 6 hoặc HSK 7–9"
    : "CHỈ CHỌN 1 MÃ: A1, A2, B1, B2, C1 hoặc C2";

  const apiKey = appState.settings?.geminiKey?.trim();
  if (apiKey) {
    try {
      const prompt = `Giải thích từ/cụm từ "${cleanWord}" xuất hiện trong câu ngữ cảnh sau: "${sent.text}" (${convState.lang === 'zh' ? 'Tiếng Trung' : 'Tiếng Anh'}). Trả về DUY NHẤT JSON:
{
  "word": "${cleanWord}",
  "read": "${convState.lang === 'zh' ? 'pinyin có dấu' : 'phiên âm IPA chuẩn'}",
  "pos": "Từ loại",
  "mean": "Nghĩa tiếng Việt chính xác trong ngữ cảnh câu này",
  "other": "${convState.lang === 'zh' ? 'Nghĩa tiếng Anh' : 'Nghĩa tiếng Trung'}",
  "level": "${levelGuide}",
  "syn": "Từ đồng nghĩa",
  "ant": "Từ trái nghĩa",
  "colloc": "Collocations hay đi kèm",
  "fam": "Word family (nếu tiếng Anh)",
  "phr": "Phrasal verbs liên quan (nếu tiếng Anh)",
  "usage": "Cấu trúc: ... Ngữ pháp / Cách dùng: ...",
  "ex": "${sent.text}",
  "exMean": "${sent.vi || 'dịch nghĩa câu trên sang tiếng Việt'}"
}`;
      detail = await callGeminiJSON(prompt, apiKey);
    } catch (e) {}
  }

  if (!detail && foundInConv) detail = foundInConv;
  else if (!detail && foundInBook) detail = foundInBook;

  if (!detail) {
    detail = {
      word: cleanWord,
      read: convState.lang === "zh" ? getExactPinyin(cleanWord) : "",
      pos: "Từ vựng",
      mean: "(Cần Gemini Key để tra nghĩa chi tiết theo ngữ cảnh)",
      other: "",
      level: "",
      syn: "", ant: "", colloc: "", fam: "", phr: "", usage: "",
      ex: sent.text,
      exMean: sent.vi
    };
  }

  const alreadySaved = appState.words.some(w => w.lang === convState.lang && w.word.toLowerCase() === cleanWord.toLowerCase());
  const normLevel = typeof normalizeVocabLevel === "function"
    ? normalizeVocabLevel(detail.level, convState.lang)
    : (detail.level || "");

  convState.lookupPopup = {
    loading: false,
    word: detail.word || cleanWord,
    read: detail.read || (convState.lang === "zh" ? getExactPinyin(cleanWord) : ""),
    pos: detail.pos || "",
    mean: detail.mean || "",
    other: detail.other || "",
    level: normLevel,
    syn: detail.syn || "",
    ant: detail.ant || "",
    colloc: detail.colloc || "",
    fam: detail.fam || "",
    phr: detail.phr || "",
    usage: detail.usage || detail.note || "",
    ex: detail.ex || sent.text,
    exMean: detail.exMean || sent.vi,
    sentenceOrig: sent.text,
    sentenceVi: sent.vi,
    lang: convState.lang,
    saved: alreadySaved
  };

  addExtractedVocab("lookup", [convState.lookupPopup], turnId);
  updateConvUIOnly();
}

function closeLookupPopup() {
  convState.lookupPopup = null;
  updateConvUIOnly();
}

/* ==================== LƯU TỪ VÀO SỔ & KIỂM TRA TRÙNG LẶP ==================== */
function saveConvWordToBook(itemObj, silent = false) {
  if (!itemObj || !itemObj.word) return false;
  const cleanWord = itemObj.word.trim();

  const existing = appState.words.find(w =>
    w.lang === itemObj.lang && w.word.toLowerCase() === cleanWord.toLowerCase()
  );

  if (existing) {
    if (!silent) {
      const wantAppend = confirm(`Từ "${cleanWord}" đã tồn tại trong sổ từ vựng của bạn!\nBạn có muốn bổ sung câu ví dụ từ cuộc hội thoại này vào mục từ có sẵn không?`);
      if (wantAppend) {
        if (itemObj.ex && (!existing.ex || !existing.ex.includes(itemObj.ex))) {
          existing.ex = existing.ex ? `${existing.ex} / ${itemObj.ex}` : itemObj.ex;
          if (itemObj.exMean) {
            existing.exMean = existing.exMean ? `${existing.exMean} / ${itemObj.exMean}` : itemObj.exMean;
          }
          if (itemObj.lang === "zh" && itemObj.ex) {
            existing.exRead = getExactPinyin(existing.ex);
          }
        }
        // Bổ sung các trường còn thiếu vào từ đã tồn tại
        ["syn", "ant", "colloc", "fam", "phr", "level"].forEach(k => {
          if (!existing[k] && itemObj[k]) existing[k] = itemObj[k];
        });
        existing.note = existing.note ? `${existing.note}\n[Nguồn: AI Conversation]` : `[Nguồn: AI Conversation]`;
        saveDatabase();
        markConvItemSaved(cleanWord);
        showToast(`✨ Đã bổ sung ví dụ hội thoại vào từ "${cleanWord}"!`);
        return true;
      }
    }
    return false;
  }

  const targetLang = itemObj.lang || convState.lang;
  const normLevel = typeof normalizeVocabLevel === "function"
    ? normalizeVocabLevel(itemObj.level, targetLang)
    : (itemObj.level || "");

  const newWord = {
    id: "w_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    lang: targetLang,
    word: cleanWord,
    read: itemObj.read || "",
    pos: itemObj.pos || "",
    mean: itemObj.mean || "",
    other: itemObj.other || "",
    level: normLevel,
    ex: itemObj.ex || "",
    exRead: targetLang === "zh" ? getExactPinyin(itemObj.ex || "") : "",
    exMean: itemObj.exMean || "",
    syn: itemObj.syn || "",
    ant: itemObj.ant || "",
    colloc: itemObj.colloc || "",
    fam: itemObj.fam || "",
    phr: itemObj.phr || "",
    topic: convState.topic,
    tags: ["ai-conversation", convState.level.toLowerCase()],
    note: itemObj.usage || itemObj.note || "",
    source: "AI Conversation",
    conversationId: convState.sessionId,
    ease: 2.5,
    interval: 0,
    due: getTodayDateString(0),
    reviews: 0,
    lapses: 0,
    done: false,
    fav: false,
    createdAt: getTodayDateString(0)
  };

  appState.words.unshift(newWord);
  saveDatabase();
  markConvItemSaved(cleanWord);
  if (!silent) showToast(`✅ Đã lưu "${cleanWord}" vào sổ từ vựng!`);
  return true;
}

function markConvItemSaved(wordText) {
  ["ai", "user", "lookup"].forEach(k => {
    convState.vocab[k].forEach(v => {
      if (v.word.toLowerCase() === wordText.toLowerCase()) v.saved = true;
    });
  });
  if (convState.lookupPopup && convState.lookupPopup.word.toLowerCase() === wordText.toLowerCase()) {
    convState.lookupPopup.saved = true;
  }
  updateConvUIOnly();
}

function saveVocabByUid(bucket, uid) {
  const item = convState.vocab[bucket].find(v => v.uid === uid);
  if (item) saveConvWordToBook(item);
}

function createFlashcardFromConvWord(itemObj) {
  saveConvWordToBook(itemObj, true);
  const savedWord = appState.words.find(w => w.lang === itemObj.lang && w.word.toLowerCase() === itemObj.word.toLowerCase());
  if (!savedWord) return;

  flashcardSession = {
    list: [savedWord],
    index: 0,
    mode: savedWord.lang === "zh" ? "zv" : "ev",
    hideReading: false,
    flipped: false
  };
  convState.lookupPopup = null;
  navigate("flash");
}

/* ==================== TỔNG KẾT CUỐI CUỘC HỘI THOẠI ==================== */
function getCombinedSummaryVocab() {
  const all = [
    ...convState.vocab.ai.map(v => ({ ...v, speakerLabel: "AI" })),
    ...convState.vocab.user.map(v => ({ ...v, speakerLabel: "Bạn" })),
    ...convState.vocab.lookup.map(v => ({ ...v, speakerLabel: "Tra cứu" }))
  ];
  const seen = new Set();
  return all.filter(v => {
    const k = v.word.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function openConvSummary() {
  stopConversationAudio();
  const list = getCombinedSummaryVocab();
  convState.selectedSummaryIds = {};
  list.forEach(v => {
    if (!v.saved) convState.selectedSummaryIds[v.uid] = true;
  });
  convState.showSummary = true;
  updateConvUIOnly();
}

function closeConvSummary() {
  convState.showSummary = false;
  updateConvUIOnly();
}

function saveAllSelectedSummary() {
  const list = getCombinedSummaryVocab();
  let count = 0;
  list.forEach(v => {
    if (convState.selectedSummaryIds[v.uid]) {
      if (saveConvWordToBook(v, true)) count++;
    }
  });
  showToast(`🎉 Đã lưu ${count} từ vựng mới vào Sổ từ vựng!`);
  updateConvUIOnly();
}

function createFlashcardDeckFromSummary() {
  const list = getCombinedSummaryVocab();
  if (!list.length) {
    showToast("Chưa có từ vựng nào trong cuộc hội thoại để tạo Flashcard!");
    return;
  }
  const deck = [];
  list.forEach(v => {
    saveConvWordToBook(v, true);
    const w = appState.words.find(x => x.lang === v.lang && x.word.toLowerCase() === v.word.toLowerCase());
    if (w) deck.push(w);
  });
  if (deck.length) {
    flashcardSession = {
      list: deck,
      index: 0,
      mode: "random",
      hideReading: false,
      flipped: false
    };
    convState.showSummary = false;
    navigate("flash");
  }
}

function exportConvSummaryCSV() {
  const list = getCombinedSummaryVocab();
  if (!list.length) {
    showToast("Chưa có từ vựng nào để xuất.");
    return;
  }
  const headers = ["Từ vựng", "Ngôn ngữ", "Phiên âm", "Từ loại", "Nghĩa tiếng Việt", "Nghĩa ngoại ngữ", "Cấp độ", "Nguồn", "Câu gốc", "Dịch câu gốc"];
  const rows = list.map(v => [
    `"${(v.word || "").replace(/"/g, '""')}"`,
    v.lang,
    `"${(v.read || "").replace(/"/g, '""')}"`,
    `"${(v.pos || "").replace(/"/g, '""')}"`,
    `"${(v.mean || "").replace(/"/g, '""')}"`,
    `"${(v.other || "").replace(/"/g, '""')}"`,
    `"${(v.level || "").replace(/"/g, '""')}"`,
    v.speakerLabel,
    `"${(v.ex || "").replace(/"/g, '""')}"`,
    `"${(v.exMean || "").replace(/"/g, '""')}"`
  ]);
  const csv = "\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
  downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8;" }), `HoiThoai_TuVung_${getTodayDateString(0)}.csv`);
  showToast("Đã xuất danh sách từ vựng hội thoại ra file Excel/CSV!");
}

function startNewConversationSession() {
  if (convState.turns.length && !confirm("Bắt đầu cuộc hội thoại mới? (Lịch sử hiện tại sẽ được làm mới)")) return;
  stopConversationAudio();
  convState.sessionId = "conv_" + Date.now().toString(36);
  convState.turns = [];
  convState.vocab = { ai: [], user: [], lookup: [] };
  convState.lookupPopup = null;
  convState.showSummary = false;
  updateConvUIOnly();
}

/* ==================== RENDER GIAO DIỆN PHÒNG HỘI THOẠI ==================== */
function renderConversationView() {
  const hasKey = Boolean(appState.settings?.geminiKey?.trim());
  const totalVocab = convState.vocab.ai.length + convState.vocab.user.length + convState.vocab.lookup.length;

  return `
    <div class="conv-header-bar">
      <div>
        <h1 style="font-size: 22px; font-weight: 900; color: var(--navy-blue); display: flex; align-items: center; gap: 8px;">
          💬 Phòng Hội Thoại AI Trực Tiếp
        </h1>
        <div style="font-size: 13px; color: var(--text-muted);">
          Live Captions 3 dòng · Trích xuất từ vựng thông minh · Tương tác chạm để tra từ
        </div>
      </div>

      <div class="conv-controls-top">
        <select class="form-control btn-sm" style="width: auto;" onchange="convState.lang=this.value; updateConvUIOnly();">
          <option value="zh" ${convState.lang === 'zh' ? 'selected' : ''}>🇨🇳 Tiếng Trung</option>
          <option value="en" ${convState.lang === 'en' ? 'selected' : ''}>🇬🇧 Tiếng Anh</option>
        </select>

        <select class="form-control btn-sm" style="width: auto;" onchange="convState.level=this.value; updateConvUIOnly();">
          <option value="Beginner" ${convState.level === 'Beginner' ? 'selected' : ''}>Beginner</option>
          <option value="Elementary" ${convState.level === 'Elementary' ? 'selected' : ''}>Elementary</option>
          <option value="Intermediate" ${convState.level === 'Intermediate' ? 'selected' : ''}>Intermediate</option>
          <option value="Advanced" ${convState.level === 'Advanced' ? 'selected' : ''}>Advanced</option>
        </select>

        <select class="form-control btn-sm" style="width: auto; max-width: 190px;" onchange="convState.topic=this.value;">
          ${CONV_SCENARIOS.map(sc => `<option value="${sc}" ${convState.topic === sc ? 'selected' : ''}>${sc}</option>`).join("")}
        </select>

        <button class="btn btn-secondary btn-sm" onclick="convState.rightPanelOpen=!convState.rightPanelOpen; updateConvUIOnly();" title="Thu gọn / Mở rộng bảng từ vựng">
          ${convState.rightPanelOpen ? '➡️ Ẩn từ vựng' : `⬅️ Từ vựng (${totalVocab})`}
        </button>
        <button class="btn btn-primary btn-sm" onclick="openConvSummary()">🏁 Tổng kết (${totalVocab})</button>
        <button class="btn btn-outline btn-sm" onclick="startNewConversationSession()" title="Cuộc trò chuyện mới">🔄 Mới</button>
      </div>
    </div>

    ${!hasKey ? `
      <div class="cute-card" style="background: var(--warning-bg); border-color: var(--warning); padding: 14px 18px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;">
        <div style="font-size: 14px; color: #8C5300;">
          <b>⚠️ Chưa có Gemini API Key:</b> Hệ thống không dùng câu trả lời giả lập. Hãy nhập Gemini API Key trong Cài đặt để AI trò chuyện trực tiếp bằng giọng nói và trích xuất từ vựng thực tế.
        </div>
        <button class="btn btn-primary btn-sm" onclick="navigate('set')">⚙️ Nhập API Key ngay</button>
      </div>
    ` : ''}

    <div class="conv-caption-toggles">
      <span style="font-size: 12.5px; font-weight: 800; color: var(--navy-blue);">PHỤ ĐỀ LIVE:</span>
      <label class="toggle-pill"><input type="checkbox" ${convState.captions.showOrig && !convState.captions.studyOnly ? 'checked' : ''} onchange="convState.captions.showOrig=this.checked; convState.captions.studyOnly=false; updateConvUIOnly();"> ${convState.lang === 'zh' ? 'Chữ Hán' : 'Tiếng Anh'}</label>
      <label class="toggle-pill"><input type="checkbox" ${convState.captions.showRead && !convState.captions.studyOnly ? 'checked' : ''} onchange="convState.captions.showRead=this.checked; convState.captions.studyOnly=false; updateConvUIOnly();"> ${convState.lang === 'zh' ? 'Pinyin' : 'IPA'}</label>
      <label class="toggle-pill"><input type="checkbox" ${convState.captions.showVi && !convState.captions.studyOnly ? 'checked' : ''} onchange="convState.captions.showVi=this.checked; convState.captions.studyOnly=false; updateConvUIOnly();"> Nghĩa Việt</label>
      <label class="toggle-pill challenge"><input type="checkbox" ${convState.captions.studyOnly ? 'checked' : ''} onchange="convState.captions.studyOnly=this.checked; updateConvUIOnly();"> 🎯 Chỉ hiện ngôn ngữ đang học</label>
    </div>

    <div class="conv-mobile-tabs">
      <button class="filter-tab ${convState.mobileTab === 'chat' ? 'active' : ''}" onclick="convState.mobileTab='chat'; updateConvUIOnly();">💬 Hội thoại</button>
      <button class="filter-tab ${convState.mobileTab === 'vocab' ? 'active' : ''}" onclick="convState.mobileTab='vocab'; updateConvUIOnly();">📚 Từ vựng (${totalVocab})</button>
    </div>

    <div class="conv-workspace ${convState.rightPanelOpen ? 'with-panel' : 'full-chat'}">
      <div class="conv-chat-column ${convState.mobileTab === 'chat' ? 'mobile-show' : 'mobile-hide'}">
        ${renderAIStatusBar()}

        <div class="conv-messages-scroll" id="convMessagesList">
          ${convState.turns.length ? convState.turns.map(t => renderTurnBubble(t)).join("") : `
            <div style="text-align: center; padding: 48px 20px; color: var(--text-muted);">
              <div style="font-size: 46px; margin-bottom: 10px;">🎙️☁️✨</div>
              <h3 style="color: var(--navy-blue); margin-bottom: 6px;">Sẵn sàng trò chuyện ${convState.lang === 'zh' ? 'tiếng Trung' : 'tiếng Anh'}!</h3>
              <p style="font-size: 14px; max-width: 440px; margin: 0 auto;">
                Nhấn nút <b>🎤 Bấm để nói</b> ở bên dưới hoặc gõ câu chào để bắt đầu. Mọi từ ngữ trong hội thoại đều có thể bấm vào để tra cứu và lưu sổ.
              </p>
            </div>
          `}
        </div>

        <div class="conv-mic-dock">
          <div id="convLiveTranscriptBar" class="conv-live-interim ${convState.mic.active ? 'active' : ''}">
            ${renderLiveMicContent()}
          </div>

          <form class="conv-input-row" onsubmit="handleConvTextSubmit(event)">
            <button type="button" class="btn-mic-main ${convState.mic.active ? 'recording' : ''}" onclick="toggleConvMicrophone()">
              ${convState.mic.active ? '⏹ Dừng & Gửi' : '🎤 Bấm để nói'}
            </button>
            <input id="convTextInput" type="text" class="form-control" style="flex: 1;" placeholder="Hoặc gõ câu ${convState.lang === 'zh' ? 'tiếng Trung / câu hỏi' : 'tiếng Anh'} vào đây..." autocomplete="off">
            <button type="submit" class="btn btn-primary">Gửi ➔</button>
          </form>
        </div>
      </div>

      ${convState.rightPanelOpen || convState.mobileTab === 'vocab' ? `
        <aside class="conv-vocab-column ${convState.mobileTab === 'vocab' ? 'mobile-show' : 'mobile-hide'}">
          <div class="conv-vocab-header">
            <h3>📚 TỪ VỰNG TRONG CUỘC HỘI THOẠI</h3>
          </div>

          <div class="filter-tabs" style="padding: 10px 12px 4px; margin-bottom: 6px;">
            <button class="filter-tab ${convState.vocabTab === 'ai' ? 'active' : ''}" onclick="convState.vocabTab='ai'; updateConvUIOnly();">AI dùng (${convState.vocab.ai.length})</button>
            <button class="filter-tab ${convState.vocabTab === 'user' ? 'active' : ''}" onclick="convState.vocabTab='user'; updateConvUIOnly();">Bạn dùng (${convState.vocab.user.length})</button>
            <button class="filter-tab ${convState.vocabTab === 'lookup' ? 'active' : ''}" onclick="convState.vocabTab='lookup'; updateConvUIOnly();">Đã tra (${convState.vocab.lookup.length})</button>
          </div>

          <div class="conv-vocab-list">
            ${renderConvVocabSidebarList()}
          </div>
        </aside>
      ` : ''}
    </div>

    ${convState.lookupPopup ? renderLookupPopupModal() : ''}
    ${convState.showSummary ? renderConvSummaryModal() : ''}
  `;
}

function renderAIStatusBar() {
  const pb = convState.playback;
  const isPlaying = pb.turnId !== null;
  const pct = pb.totalSentences > 0 && pb.sentenceIdx >= 0
    ? Math.round(((pb.sentenceIdx + 1) / pb.totalSentences) * 100)
    : 0;

  let statusHtml = '<span style="color: var(--text-muted);">🟢 Sẵn sàng giao tiếp</span>';
  if (convState.aiStatus === "listening") statusHtml = '<span style="color: var(--danger); font-weight: 800;">🎙️ AI đang nghe bạn nói...</span>';
  else if (convState.aiStatus === "thinking") statusHtml = '<span style="color: var(--navy-blue); font-weight: 800;">💭 AI đang suy nghĩ câu trả lời...</span>';
  else if (convState.aiStatus === "speaking") statusHtml = `<span style="color: var(--success); font-weight: 800;">🔊 AI đang nói (Câu ${Math.max(1, pb.sentenceIdx + 1)} / ${pb.totalSentences})</span>`;

  return `
    <div class="conv-status-bar">
      <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap;">
        <div style="font-size: 13.5px;">${statusHtml}</div>
        ${isPlaying ? `
          <div style="display: flex; gap: 6px; align-items: center;">
            <button class="btn btn-secondary btn-sm" onclick="togglePauseResumeAudio()">${pb.paused ? '▶️ Tiếp tục' : '⏸️ Tạm dừng'}</button>
            <button class="btn btn-secondary btn-sm" onclick="playTurnSynchronized('${pb.turnId}', 0)">🔁 Phát lại</button>
            <button class="btn btn-danger btn-sm" onclick="stopConversationAudio()">⏹ Dừng</button>
          </div>
        ` : ''}
      </div>
      ${isPlaying ? `
        <div class="conv-audio-progress">
          <div class="conv-audio-progress-fill" style="width: ${pct}%;"></div>
        </div>
      ` : ''}
    </div>
  `;
}

function renderLiveMicContent() {
  if (!convState.mic.active) {
    return '<span>Nhấn <b>🎤 Bấm để nói</b> để thu âm giọng nói thực tế (Speech-to-Text)</span>';
  }
  const combined = `${convState.mic.finalText} ${convState.mic.interimText}`.trim();
  return combined
    ? `<b>Đang nhận diện:</b> “${escapeHtml(combined)}”`
    : '<span style="color: var(--danger);">🔴 Đang lắng nghe... Hãy nói vào microphone!</span>';
}

function renderTurnBubble(t) {
  const isUser = t.role === "user";
  const showOrig = convState.captions.studyOnly || convState.captions.showOrig;
  const showRead = !convState.captions.studyOnly && convState.captions.showRead;
  const showVi = !convState.captions.studyOnly && convState.captions.showVi && t.showVi;

  const isSpeakingThisTurn = convState.playback.turnId === t.id;

  return `
    <div class="conv-bubble-wrap ${isUser ? 'is-user' : 'is-ai'}">
      <div class="conv-avatar">${isUser ? '🐰' : '🤖'}</div>
      <div class="conv-bubble ${isUser ? 'user-bubble' : 'ai-bubble'}">
        <div class="conv-bubble-meta">
          <b>${escapeHtml(t.name)}</b> · <span>${t.time}</span>
          ${t.streaming ? '<span class="tag-chip" style="margin-left: 6px;">⏳ Đang tạo...</span>' : ''}
        </div>

        <div class="conv-sentences-box">
          ${t.sentences.length ? t.sentences.map((s, sIdx) => {
            const isActiveSentence = isSpeakingThisTurn && convState.playback.sentenceIdx === sIdx;
            const tokens = tokenizeSentence(s.text, convState.lang);

            return `
              <div id="cap_${t.id}_${sIdx}" class="conv-sentence-block ${isActiveSentence ? 'speaking-highlight' : ''}">
                ${showOrig ? `
                  <div class="cap-line-orig ${convState.lang === 'zh' ? 'zh' : ''}">
                    ${tokens.map(tok => tok.isWord
                      ? `<span class="cap-token" onclick="clickCaptionToken('${t.id}', ${sIdx}, this.textContent)" title="Bấm để tra từ">${escapeHtml(tok.text)}</span>`
                      : `<span>${escapeHtml(tok.text)}</span>`
                    ).join("")}
                    <button class="btn-inline-say" onclick="replaySingleSentence('${t.id}', ${sIdx})" title="Nghe câu này">🔊</button>
                  </div>
                ` : ''}
                ${showRead && s.read ? `<div class="cap-line-read">${escapeHtml(s.read)}</div>` : ''}
                ${showVi && s.vi ? `<div class="cap-line-vi">${escapeHtml(s.vi)}</div>` : ''}
              </div>
            `;
          }).join("") : `<div class="cap-line-orig">${escapeHtml(t.text || "...")}</div>`}
        </div>

        ${t.correction ? `
          <div class="conv-ai-feedback">
            <b>✨ Gợi ý nói tự nhiên hơn:</b> ${escapeHtml(t.correction.corrected || "")}
            ${t.correction.read ? `<div style="font-size: 12.5px; color: var(--sky-blue);">${escapeHtml(t.correction.read)}</div>` : ''}
            <div style="font-size: 13px; margin-top: 3px;">${escapeHtml(t.correction.explanation || "")}</div>
          </div>
        ` : ''}

        ${t.grammarExplain ? `
          <div class="conv-ai-feedback">
            <b>📖 Giải thích ngữ pháp:</b>
            <div style="font-size: 13px; margin-top: 3px;">${escapeHtml(t.grammarExplain)}</div>
          </div>
        ` : ''}

        <div class="conv-bubble-actions">
          <button class="btn btn-secondary btn-sm" onclick="playTurnSynchronized('${t.id}', 0)" title="Nghe cả lượt này">🔊 Nghe</button>
          ${t.userAudioUrl ? `
            <button class="btn btn-secondary btn-sm" onclick="new Audio('${t.userAudioUrl}').play()" title="Nghe lại giọng nói của bạn">🎙️ Bản ghi</button>
          ` : ''}
          <button class="btn btn-outline btn-sm" onclick="toggleTurnTranslate('${t.id}')">🌐 ${t.showVi ? 'Ẩn dịch' : 'Dịch'}</button>
          <button class="btn btn-outline btn-sm" onclick="copyTurnText('${t.id}')">📋 Copy</button>
          ${isUser ? `
            <button class="btn btn-outline btn-sm" onclick="askAIForUserTurn('${t.id}', 'fix')">✨ Sửa câu</button>
            <button class="btn btn-outline btn-sm" onclick="askAIForUserTurn('${t.id}', 'grammar')">📖 Ngữ pháp</button>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}

function renderConvVocabSidebarList() {
  const list = convState.vocab[convState.vocabTab] || [];
  if (!list.length) {
    return `<div style="text-align: center; padding: 30px 12px; font-size: 13.5px; color: var(--text-muted);">
      Chưa có từ vựng nào ở mục này.<br>Hãy trò chuyện hoặc bấm vào từ bất kỳ trong phụ đề để tra cứu!
    </div>`;
  }

  return list.map(v => `
    <div class="conv-vocab-card">
      <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 6px;">
        <div>
          <b style="font-size: 17px; color: var(--navy-blue);">${escapeHtml(v.word)}</b>
          <span style="font-size: 13px; color: var(--sky-blue); font-weight: 700; margin-left: 4px;">${escapeHtml(v.read)}</span>
        </div>
        <button class="btn btn-secondary btn-sm" style="padding: 2px 8px;" data-word="${escapeHtml(v.word)}" onclick="speakText(this.dataset.word, '${v.lang}')">🔊</button>
      </div>

      <div style="display: flex; gap: 4px; flex-wrap: wrap; margin: 4px 0;">
        ${v.pos ? `<span class="tag-chip">${escapeHtml(v.pos)}</span>` : ''}
        ${v.level ? `<span class="tag-chip level">${escapeHtml(v.level)}</span>` : ''}
      </div>

      <div style="font-size: 13.5px; margin-bottom: 4px;">
        <b>${escapeHtml(v.mean)}</b>
        ${v.other ? `<span style="color: var(--text-muted);"> · ${escapeHtml(v.other)}</span>` : ''}
      </div>

      ${v.ex ? `
        <div style="font-size: 12.5px; background: var(--light-blue); padding: 6px 8px; border-radius: 8px; margin-bottom: 8px;">
          <div>${escapeHtml(v.ex)}</div>
          ${v.exMean ? `<div style="color: var(--text-muted);">${escapeHtml(v.exMean)}</div>` : ''}
        </div>
      ` : ''}

      <button class="btn ${v.saved ? 'btn-outline' : 'btn-primary'} btn-sm" style="width: 100%;" onclick="saveVocabByUid('${convState.vocabTab}', '${v.uid}')">
        ${v.saved ? '✅ Đã có trong sổ (Bổ sung VD)' : '➕ Lưu vào sổ từ vựng'}
      </button>
    </div>
  `).join("");
}

function renderLookupPopupModal() {
  const p = convState.lookupPopup;
  return `
    <div class="conv-modal-backdrop" onclick="if(event.target===this) closeLookupPopup()">
      <div class="conv-popup-card">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
          <span class="tag-chip">🔍 Tra cứu theo ngữ cảnh</span>
          <button class="btn btn-outline btn-sm" onclick="closeLookupPopup()">✕ Đóng</button>
        </div>

        ${p.loading ? `
          <div style="text-align: center; padding: 30px 10px;">
            <div style="font-size: 28px; margin-bottom: 8px;">⏳</div>
            <b>Đang tra từ “${escapeHtml(p.word)}” theo ngữ cảnh...</b>
          </div>
        ` : `
          <div style="display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap;">
            <h2 style="font-size: 28px; color: var(--navy-blue);">${escapeHtml(p.word)}</h2>
            <span style="font-size: 17px; color: var(--sky-blue); font-weight: 700;">${escapeHtml(p.read)}</span>
            <button class="btn btn-secondary btn-sm" data-word="${escapeHtml(p.word)}" onclick="speakText(this.dataset.word, '${p.lang}')">🔊 Phát âm</button>
          </div>

          <div style="display: flex; gap: 6px; margin: 8px 0;">
            ${p.pos ? `<span class="tag-chip">${escapeHtml(p.pos)}</span>` : ''}
            ${p.level ? `<span class="tag-chip level">${escapeHtml(p.level)}</span>` : ''}
          </div>

          <div style="font-size: 16px; margin: 10px 0;">
            <b>Nghĩa tiếng Việt:</b> ${escapeHtml(p.mean)}
            ${p.other ? `<div style="font-size: 14px; color: var(--text-muted);">${p.lang === 'zh' ? 'Tiếng Anh: ' : 'Tiếng Trung: '} ${escapeHtml(p.other)}</div>` : ''}
          </div>

          ${p.syn || p.ant || p.colloc || p.fam || p.phr ? `
            <div style="font-size: 13px; color: var(--text-main); margin-bottom: 10px; display: grid; gap: 3px;">
              ${p.syn ? `<div><b>Đồng nghĩa:</b> ${escapeHtml(p.syn)}</div>` : ''}
              ${p.ant ? `<div><b>Trái nghĩa:</b> ${escapeHtml(p.ant)}</div>` : ''}
              ${p.colloc ? `<div><b>Collocations:</b> ${escapeHtml(p.colloc)}</div>` : ''}
              ${p.fam ? `<div><b>Word Family:</b> ${escapeHtml(p.fam)}</div>` : ''}
              ${p.phr ? `<div><b>Phrasal Verbs:</b> ${escapeHtml(p.phr)}</div>` : ''}
            </div>
          ` : ''}

          ${p.usage ? `
            <div style="font-size: 13.5px; background: var(--light-blue); padding: 10px 12px; border-radius: 10px; margin-bottom: 10px;">
              <b>💡 Cách dùng & Ngữ pháp:</b> ${escapeHtml(p.usage)}
            </div>
          ` : ''}

          ${p.sentenceOrig ? `
            <div style="font-size: 13.5px; border-left: 3px solid var(--sky-blue); padding-left: 10px; margin-bottom: 14px;">
              <div><b>Câu gốc hội thoại:</b> ${escapeHtml(p.sentenceOrig)}</div>
              ${p.sentenceVi ? `<div style="color: var(--text-muted);">${escapeHtml(p.sentenceVi)}</div>` : ''}
            </div>
          ` : ''}

          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button class="btn btn-primary" style="flex: 1;" onclick="saveConvWordToBook(convState.lookupPopup)">
              ${p.saved ? '✅ Đã có trong sổ (Bổ sung ví dụ)' : '➕ Thêm vào sổ từ vựng'}
            </button>
            <button class="btn btn-secondary" onclick="createFlashcardFromConvWord(convState.lookupPopup)">🃏 Tạo Flashcard</button>
          </div>
        `}
      </div>
    </div>
  `;
}

function renderConvSummaryModal() {
  const all = getCombinedSummaryVocab();
  const f = convState.summaryFilters;

  const filtered = all.filter(v => {
    if (f.lang !== "all" && v.lang !== f.lang) return false;
    if (f.speaker !== "all" && v.speaker !== f.speaker) return false;
    if (f.saved === "saved" && !v.saved) return false;
    if (f.saved === "unsaved" && v.saved) return false;
    return true;
  });

  return `
    <div class="conv-modal-backdrop" onclick="if(event.target===this) closeConvSummary()">
      <div class="conv-popup-card" style="max-width: 780px; width: 95%; max-height: 88vh; display: flex; flex-direction: column;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <div>
            <h2 style="color: var(--navy-blue); font-size: 20px;">🏆 Tổng Kết Từ Vựng Cuộc Hội Thoại</h2>
            <div style="font-size: 13px; color: var(--text-muted);">
              AI dùng: ${convState.vocab.ai.length} · Bạn dùng: ${convState.vocab.user.length} · Đã tra: ${convState.vocab.lookup.length}
            </div>
          </div>
          <button class="btn btn-outline btn-sm" onclick="closeConvSummary()">✕ Đóng</button>
        </div>

        <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px;">
          <select class="form-control btn-sm" style="width: auto;" onchange="convState.summaryFilters.speaker=this.value; updateConvUIOnly();">
            <option value="all" ${f.speaker === 'all' ? 'selected' : ''}>Mọi nguồn</option>
            <option value="ai" ${f.speaker === 'ai' ? 'selected' : ''}>Từ AI dùng</option>
            <option value="user" ${f.speaker === 'user' ? 'selected' : ''}>Từ bạn dùng</option>
            <option value="lookup" ${f.speaker === 'lookup' ? 'selected' : ''}>Từ đã tra cứu</option>
          </select>

          <select class="form-control btn-sm" style="width: auto;" onchange="convState.summaryFilters.saved=this.value; updateConvUIOnly();">
            <option value="all" ${f.saved === 'all' ? 'selected' : ''}>Mọi trạng thái</option>
            <option value="unsaved" ${f.saved === 'unsaved' ? 'selected' : ''}>Chưa lưu vào sổ</option>
            <option value="saved" ${f.saved === 'saved' ? 'selected' : ''}>Đã lưu vào sổ</option>
          </select>
        </div>

        <div style="flex: 1; overflow-y: auto; border: 1px solid var(--border-line); border-radius: 12px; padding: 10px; margin-bottom: 14px;">
          ${filtered.length ? filtered.map(v => `
            <div style="display: flex; align-items: center; gap: 10px; padding: 8px 6px; border-bottom: 1px dashed var(--border-line);">
              <input type="checkbox" ${convState.selectedSummaryIds[v.uid] ? 'checked' : ''} onchange="convState.selectedSummaryIds['${v.uid}']=this.checked;">
              <div style="flex: 1;">
                <b>${escapeHtml(v.word)}</b> <span style="color: var(--sky-blue); font-size: 13px;">${escapeHtml(v.read)}</span>
                <span class="tag-chip">${v.speakerLabel}</span>
                ${v.level ? `<span class="tag-chip level">${escapeHtml(v.level)}</span>` : ''}
                <div style="font-size: 13.5px;">${escapeHtml(v.mean)}</div>
                ${v.ex ? `<div style="font-size: 12px; color: var(--text-muted);">${escapeHtml(v.ex)}</div>` : ''}
              </div>
              <button class="btn btn-secondary btn-sm" onclick="saveVocabByUid('${v.speaker}', '${v.uid}')">${v.saved ? '✅' : '➕ Lưu'}</button>
            </div>
          `).join("") : '<p style="text-align: center; padding: 20px; color: var(--text-muted);">Chưa có từ vựng nào phù hợp.</p>'}
        </div>

        <div style="display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end;">
          <button class="btn btn-secondary" onclick="exportConvSummaryCSV()">📊 Xuất Excel / CSV</button>
          <button class="btn btn-secondary" onclick="createFlashcardDeckFromSummary()">🃏 Tạo Flashcard từ danh sách</button>
          <button class="btn btn-primary" onclick="saveAllSelectedSummary()">💾 Lưu tất cả từ đã chọn</button>
        </div>
      </div>
    </div>
  `;
}

function toggleTurnTranslate(turnId) {
  const t = convState.turns.find(x => x.id === turnId);
  if (t) {
    t.showVi = !t.showVi;
    updateConvUIOnly();
  }
}

function copyTurnText(turnId) {
  const t = convState.turns.find(x => x.id === turnId);
  if (t && navigator.clipboard) {
    navigator.clipboard.writeText(t.text);
    showToast("Đã sao chép câu nói vào bộ nhớ tạm! 📋");
  }
}

function updateConvUIOnly() {
  if (currentTab === "conv") {
    const container = document.getElementById("mainContainer");
    if (container) {
      const textInput = document.getElementById("convTextInput");
      const savedDraft = textInput ? textInput.value : "";
      container.innerHTML = renderConversationView();
      const newInput = document.getElementById("convTextInput");
      if (newInput && savedDraft) newInput.value = savedDraft;
    }
  }
}

function updateConvLiveMicBar() {
  const bar = document.getElementById("convLiveTranscriptBar");
  if (bar) bar.innerHTML = renderLiveMicContent();
}

function scrollChatToBottom() {
  const el = document.getElementById("convMessagesList");
  if (el) el.scrollTop = el.scrollHeight;
}