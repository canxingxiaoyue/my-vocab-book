/* ==================== HỆ THỐNG FLASHCARD TOÀN NĂNG (FLASHCARD PRO) ==================== */

// Trạng thái phiên học Flashcard Pro
let fcProState = {
  active: false,
  setup: {
    lang: "all",           // "all" | "zh" | "en"
    direction: "auto",      // "auto" | "zv" | "vz" | "ev" | "ve" | "zp" | "pz" | "listen_write" | "read_aloud" | "def_guess"
    scope: "due",          // "due" | "all" | "unlearned" | "learning" | "hard" | "done" | "fav" | "topic" | "level" | "conv" | "collection"
    scopeTopic: "all",
    scopeLevel: "all",
    scopeCollections: [],  // id các danh sách (bộ sưu tập) được chọn khi scope = "collection"
    collectionDueOnly: false, // chỉ ôn các từ đến hạn trong danh sách đã chọn
    countType: "30",       // "10" | "20" | "30" | "50" | "100" | "due" | "custom"
    customCount: 30,
    modes: ["flip"],       // ["flip", "write", "listen", "speak", "trans", "quiz"]
    timerEnabled: false,
    timerSeconds: 30
  },
  session: {
    id: null,
    cards: [],             // Danh sách từ vựng trong phiên
    index: 0,
    currentMode: "flip",   // Chế độ thẻ hiện tại
    flipped: false,
    startTime: 0,
    timerRemaining: 0,
    timerInterval: null,
    results: [],           // Lịch sử trả lời trong phiên
    activeSkill: "rec"     // "rec" | "listen" | "write" | "speak" | "trans"
  },
  // Trạng thái Luyện viết
  write: {
    charIndex: 0,          // Đối với từ tiếng Trung nhiều chữ (VD: 究竟 -> char 0: 究, char 1: 竟)
    inputMode: "canvas",   // "canvas" (viết tay) | "ime" (bàn phím) | "scramble"
    strokes: [],           // Mảng các nét đã vẽ: [ [{x,y}, {x,y}], ... ]
    isDrawing: false,
    showModel: false,      // Bật/tắt chữ mẫu mờ đè lên ô
    keyboardAnswer: "",
    scrambleTiles: [],     // Cho tiếng Anh xếp chữ
    scramblePicked: [],
    checked: false,
    isCorrect: false,
    hanziWriter: null
  },
  // Trạng thái Luyện nghe
  listen: {
    subMode: "choice",     // "choice" (4 đáp án) | "write" (chính tả) | "sentence" (điền câu)
    options: [],
    answered: false,
    selectedOption: null,
    dictationInput: "",
    showHint: false
  },
  // Trạng thái Luyện nói
  speak: {
    recognizing: false,
    interimText: "",
    finalText: "",
    score: null,
    recordedAudioUrl: null,
    mediaRecorder: null,
    recognitionInstance: null,
    audioChunks: [],
    errorMsg: ""
  },
  // Trạng thái Dịch
  trans: {
    userInput: "",
    evaluating: false,
    aiFeedback: null,
    checked: false
  },
  // Trạng thái Trắc nghiệm
  quiz: {
    options: [],
    answered: false,
    selectedIndex: null,
    type: "mean"           // "mean" | "pinyin" | "audio" | "context"
  },
  // Cài đặt hiển thị Flashcard
  settings: {
    showPinyin: true,
    showIPA: true,
    showMean: true,
    showHV: true,
    autoTTS: false,
    autoTTSExample: false,
    speed: 1.0
  }
};

function isChineseWord(w) {
  if (!w) return false;
  if (w.lang === "zh") return true;
  if (w.lang === "tri" && /[\u4e00-\u9fff]/.test(w.word || "")) return true;
  return false;
}

/* ==================== 1. KHỞI TẠO & LỌC TỪ THEO PHẠM VI ==================== */
function getFlashcardPool(setup) {
  const today = getTodayDateString(0);
  let pool = appState.words.filter(w => {
    // Lọc ngôn ngữ
    if (setup.lang === "zh" && w.lang !== "zh" && w.lang !== "tri") return false;
    if (setup.lang === "en" && w.lang !== "en" && w.lang !== "tri") return false;

    // Lọc phạm vi
    switch (setup.scope) {
      case "due":
        if (w.due && w.due > today) return false;
        break;
      case "unlearned":
        if (w.done || (w.reviews || 0) > 0) return false;
        break;
      case "learning":
        if (w.done || (w.reviews || 0) === 0) return false;
        break;
      case "hard":
        if (!w.hard && (w.lapses || 0) < 2) return false;
        break;
      case "done":
        if (!w.done) return false;
        break;
      case "fav":
        if (!w.fav) return false;
        break;
      case "topic":
        if (setup.scopeTopic !== "all" && (w.topic || "") !== setup.scopeTopic) return false;
        break;
      case "level":
        if (setup.scopeLevel !== "all" && (w.level || "").replace("HSK 7-9", "HSK 7–9") !== setup.scopeLevel) return false;
        break;
      case "collection": {
        const ids = setup.scopeCollections || [];
        if (!Array.isArray(w.collectionIds) || !w.collectionIds.some(id => ids.includes(id))) return false;
        if (setup.collectionDueOnly && w.due && w.due > today) return false;
        break;
      }
      case "conv": {
        const src = (w.source || "").toLowerCase();
        const tags = (w.tags || []).join(",").toLowerCase();
        if (!src.includes("conversation") && !tags.includes("ai-conversation")) return false;
        break;
      }
    }
    return true;
  });

  // Ưu tiên: từ khó & từ hay sai lên trước
  pool.sort((a, b) => {
    const ha = (a.hard || (a.lapses || 0) >= 2) ? 1 : 0;
    const hb = (b.hard || (b.lapses || 0) >= 2) ? 1 : 0;
    if (hb !== ha) return hb - ha;
    return Math.random() - 0.5;
  });

  // Giới hạn số lượng
  let count = 30;
  if (setup.countType === "due" || setup.countType === "all") count = pool.length;
  else if (setup.countType === "custom") count = parseInt(setup.customCount) || 30;
  else count = parseInt(setup.countType) || 30;

  return pool.slice(0, count);
}

function startFlashcardProSession() {
  if (fcProState.setup.scope === "collection" && !(fcProState.setup.scopeCollections || []).length) {
    showToast("Hãy chọn ít nhất 1 danh sách để ôn!");
    return;
  }
  const cards = getFlashcardPool(fcProState.setup);
  if (!cards.length) {
    showToast("Không tìm thấy từ vựng nào khớp với điều kiện lọc đã chọn!");
    return;
  }

  fcProState.active = true;
  fcProState.session = {
    id: "fc_ses_" + Date.now().toString(36),
    cards: cards,
    index: 0,
    currentMode: fcProState.setup.modes[0] || "flip",
    flipped: false,
    startTime: Date.now(),
    timerRemaining: fcProState.setup.timerSeconds,
    timerInterval: null,
    results: [],
    activeSkill: "rec"
  };

  initCardForCurrentMode();
  saveFlashcardDraft();
  renderApp();
  scheduleWriteCanvasInit();
}

/* ==================== 2. ĐIỀU PHỐI CHẾ ĐỘ THẺ (MODE DISPATCHER) ==================== */
function getCurrentFlashCard() {
  const s = fcProState.session;
  return s.cards[s.index] || null;
}

function switchFlashcardMode(mode) {
  initCardForCurrentMode(mode);
  renderApp();
  scheduleWriteCanvasInit();
}

function scheduleWriteCanvasInit() {
  const s = fcProState.session;
  const word = getCurrentFlashCard();
  if (!fcProState.active || !word || s.currentMode !== "write") return;
  if (!isChineseWord(word) || fcProState.write.inputMode !== "canvas") return;

  setTimeout(() => {
    const cleanWord = (word.word || "").trim();
    const curChar = cleanWord[fcProState.write.charIndex] || cleanWord[0] || "";
    initTianzigeCanvas(curChar);
    loadHanziWriterForChar(curChar);
  }, 0);
}

function initCardForCurrentMode(overrideMode = null) {
  const s = fcProState.session;
  const word = getCurrentFlashCard();
  if (!word) return;

  // Nếu có overrideMode (khi bấm nút chuyển chế độ ngay trên thẻ), giữ nguyên mode đó
  if (overrideMode) {
    s.currentMode = overrideMode;
  } else if (fcProState.setup.modes.length > 1) {
    const modeIdx = s.index % fcProState.setup.modes.length;
    s.currentMode = fcProState.setup.modes[modeIdx];
  } else {
    s.currentMode = fcProState.setup.modes[0] || "flip";
  }

  s.flipped = false;
  const isZh = isChineseWord(word);

  // 1. Reset & Khởi tạo Luyện viết
  if (s.currentMode === "write") {
    s.activeSkill = "write";
    fcProState.write.charIndex = 0;
    fcProState.write.strokes = [];
    fcProState.write.isDrawing = false;
    fcProState.write.checked = false;
    fcProState.write.isCorrect = false;
    fcProState.write.keyboardAnswer = "";
    if (!isZh && fcProState.write.inputMode === "canvas") {
      fcProState.write.inputMode = "scramble";
    } else if (isZh && fcProState.write.inputMode === "scramble") {
      fcProState.write.inputMode = "canvas";
    }

    // Tiếng Anh: tạo các mảnh xếp chữ cái (Scramble)
    if (!isZh) {
      const letters = (word.word || "").toUpperCase().replace(/[^A-Z]/g, "").split("");
      fcProState.write.scramblePicked = [];
      fcProState.write.scrambleTiles = letters.map((ch, i) => ({ id: i, ch })).sort(() => Math.random() - 0.5);
    }
  }
  // 2. Reset & Khởi tạo Luyện nghe
  else if (s.currentMode === "listen") {
    s.activeSkill = "listen";
    fcProState.listen.answered = false;
    fcProState.listen.selectedOption = null;
    fcProState.listen.dictationInput = "";
    fcProState.listen.showHint = false;

    const options = [word.mean];
    const otherMeans = appState.words.filter(w => w.mean && w.mean !== word.mean).map(w => w.mean);
    otherMeans.sort(() => Math.random() - 0.5);
    options.push(...otherMeans.slice(0, 3));
    options.sort(() => Math.random() - 0.5);
    fcProState.listen.options = options;

    setTimeout(() => {
      speakTextWithRate(word.word, isZh ? "zh" : "en", fcProState.settings.speed);
    }, 200);
  }
  // 3. Reset & Khởi tạo Luyện nói
  else if (s.currentMode === "speak") {
    s.activeSkill = "speak";
    fcProState.speak.recognizing = false;
    fcProState.speak.interimText = "";
    fcProState.speak.finalText = "";
    fcProState.speak.score = null;
    fcProState.speak.errorMsg = "";
    if (fcProState.speak.recordedAudioUrl) {
      try { URL.revokeObjectURL(fcProState.speak.recordedAudioUrl); } catch (e) {}
    }
    fcProState.speak.recordedAudioUrl = null;
  }
  // 4. Reset & Khởi tạo Dịch
  else if (s.currentMode === "trans") {
    s.activeSkill = "trans";
    fcProState.trans.userInput = "";
    fcProState.trans.evaluating = false;
    fcProState.trans.aiFeedback = null;
    fcProState.trans.checked = false;
  }
  // 5. Reset & Khởi tạo Trắc nghiệm
  else if (s.currentMode === "quiz") {
    s.activeSkill = "rec";
    fcProState.quiz.answered = false;
    fcProState.quiz.selectedIndex = null;

    const correctAns = word.mean;
    const distractors = appState.words
      .filter(w => w.mean && w.mean !== correctAns)
      .map(w => w.mean)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    const opts = [correctAns, ...distractors].sort(() => Math.random() - 0.5);
    fcProState.quiz.options = opts;
  }
  // 6. Nhận diện mặc định (Flip)
  else {
    s.activeSkill = "rec";
    if (fcProState.settings.autoTTS) {
      setTimeout(() => {
        speakTextWithRate(word.word, isZh ? "zh" : "en", fcProState.settings.speed);
      }, 150);
    }
  }

  // Khởi động đồng hồ đếm ngược nếu bật (chỉ reset khi qua thẻ mới)
  if (!overrideMode && fcProState.setup.timerEnabled) {
    clearInterval(s.timerInterval);
    s.timerRemaining = fcProState.setup.timerSeconds;
    s.timerInterval = setInterval(() => {
      s.timerRemaining--;
      const timerEl = document.getElementById("fcTimerBadge");
      if (timerEl) timerEl.textContent = `⏱️ ${s.timerRemaining}s`;
      if (s.timerRemaining <= 0) {
        clearInterval(s.timerInterval);
        handleTimerExpired();
      }
    }, 1000);
  }
}

function handleTimerExpired() {
  showToast("⏰ Hết thời gian suy nghĩ!");
  gradeCardWithSRS(0);
}

/* ==================== 3. THUẬT TOÁN SRS CHUẨN ĐA KỸ NĂNG (FSRS / SM-2 HYBRID) ==================== */
function gradeCardWithSRS(grade) {
  const s = fcProState.session;
  const word = getCurrentFlashCard();
  if (!word) return;

  if (s.timerInterval) clearInterval(s.timerInterval);

  const today = getTodayDateString(0);
  word.lastStudied = today;
  word.reviews = (word.reviews || 0) + 1;
  word.ease = word.ease || 2.5;
  word.interval = word.interval || 0;

  if (!word.skills) {
    word.skills = {
      rec: { c: 0, t: 0 },
      listen: { c: 0, t: 0 },
      write: { c: 0, t: 0 },
      speak: { c: 0, t: 0 },
      trans: { c: 0, t: 0 }
    };
  }

  const sk = s.activeSkill || "rec";
  if (!word.skills[sk]) word.skills[sk] = { c: 0, t: 0 };
  word.skills[sk].t++;

  const isSuccess = grade >= 2;
  if (isSuccess) word.skills[sk].c++;

  if (grade === 0) {
    word.interval = 0;
    word.lapses = (word.lapses || 0) + 1;
    word.ease = Math.max(1.3, word.ease - 0.2);
    word.due = today;
    if (word.lapses >= 2 && !word.hardCleared) {
      word.hard = true;
      if (!word.hardReason) word.hardReason = "Trả lời sai nhiều lần khi ôn tập";
    }
  } else if (grade === 1) {
    word.interval = Math.max(1, Math.round((word.interval || 1) * 1.2));
    word.ease = Math.max(1.3, word.ease - 0.15);
    word.due = getTodayDateString(word.interval);
  } else if (grade === 2) {
    if (word.interval === 0) word.interval = 1;
    else word.interval = Math.max(1, Math.round(word.interval * word.ease));
    word.due = getTodayDateString(word.interval);
  } else if (grade === 3) {
    if (word.interval === 0) word.interval = 3;
    else word.interval = Math.max(2, Math.round(word.interval * word.ease * 1.35));
    word.ease = Math.min(3.2, word.ease + 0.15);
    word.due = getTodayDateString(word.interval);
  }

  if (word.interval >= 21) {
    word.done = true;
  }

  logReviewAction();
  s.results.push({
    wordId: word.id,
    word: word.word,
    grade: grade,
    skill: sk,
    mode: s.currentMode,
    isCorrect: isSuccess
  });

  saveDatabase();
  saveFlashcardDraft();

  s.index++;
  if (s.index >= s.cards.length) {
    finishFlashcardSession();
  } else {
    initCardForCurrentMode();
    renderApp();
    scheduleWriteCanvasInit();
  }
}

function finishFlashcardSession() {
  if (fcProState.session.timerInterval) clearInterval(fcProState.session.timerInterval);
  clearFlashcardDraft();
  renderApp();
}

/* ==================== 4. TIỆN ÍCH LƯU TIẾN ĐỘ DỞ DANG (DRAFT RESUME) ==================== */
const FC_DRAFT_KEY = "MY_VOCAB_FLASH_DRAFT";

function saveFlashcardDraft() {
  try {
    const s = fcProState.session;
    if (!fcProState.active || s.index >= s.cards.length) {
      clearFlashcardDraft();
      return;
    }
    const payload = {
      setup: fcProState.setup,
      cardIds: s.cards.map(c => c.id),
      index: s.index,
      results: s.results,
      startTime: s.startTime
    };
    localStorage.setItem(FC_DRAFT_KEY, JSON.stringify(payload));
  } catch (e) {}
}

function clearFlashcardDraft() {
  localStorage.removeItem(FC_DRAFT_KEY);
}

function checkAndResumeDraft() {
  try {
    const raw = localStorage.getItem(FC_DRAFT_KEY);
    if (!raw) {
      showToast("Không có phiên học dở dang nào được lưu.");
      return false;
    }
    const d = JSON.parse(raw);
    const cardMap = new Map(appState.words.map(w => [w.id, w]));
    const cards = (d.cardIds || []).map(id => cardMap.get(id)).filter(Boolean);
    if (!cards.length || d.index >= cards.length) {
      clearFlashcardDraft();
      showToast("Phiên học trước đã hoàn thành.");
      return false;
    }
    const wantResume = confirm(`Bạn có một phiên học dở dang (${d.index}/${cards.length} từ). Bạn có muốn TIẾP TỤC học không?`);
    if (wantResume) {
      fcProState.active = true;
      fcProState.setup = d.setup;
      fcProState.session = {
        id: "fc_ses_resumed_" + Date.now().toString(36),
        cards: cards,
        index: d.index,
        currentMode: d.setup.modes[0] || "flip",
        flipped: false,
        startTime: d.startTime || Date.now(),
        timerRemaining: d.setup.timerSeconds,
        timerInterval: null,
        results: d.results || [],
        activeSkill: "rec"
      };
      initCardForCurrentMode();
      renderApp();
      scheduleWriteCanvasInit();
      return true;
    } else {
      clearFlashcardDraft();
    }
  } catch (e) {}
  return false;
}

/* ==================== 5. PHÁT ÂM AUDIO CÓ ĐIỀU TỐC ==================== */
function speakTextWithRate(text, lang, rate = 1.0) {
  if (!text || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();

  const ut = new SpeechSynthesisUtterance(text);
  ut.rate = parseFloat(rate) || 1.0;
  const targetLang = lang === "zh" ? "zh-CN" : (appState.settings?.enVoice === "uk" ? "en-GB" : "en-US");
  ut.lang = targetLang;

  const voices = window.speechSynthesis.getVoices();
  const matched = voices.find(v => v.lang.replace("_", "-") === targetLang);
  if (matched) ut.voice = matched;

  window.speechSynthesis.speak(ut);
}

function speakCurrentCardWord(rate = fcProState.settings.speed) {
  const w = getCurrentFlashCard();
  if (!w) return;
  speakTextWithRate(w.word, isChineseWord(w) ? "zh" : "en", rate);
}

function speakCurrentCardExample(rate = fcProState.settings.speed) {
  const w = getCurrentFlashCard();
  if (!w || !w.ex) return;
  speakTextWithRate(w.ex, isChineseWord(w) ? "zh" : "en", rate);
}

/* ==================== 6. CHỨC NĂNG LUYỆN VIẾT – TIANZIGE CANVAS & BÀN PHÍM ==================== */
function initTianzigeCanvas(char) {
  const canvas = document.getElementById("tianzigeCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 280;
  const h = canvas.clientHeight || 280;

  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  drawTianzigeGrid(ctx, w, h);

  if (fcProState.write.showModel && char) {
    ctx.save();
    ctx.font = `bold ${Math.round(w * 0.75)}px 'Noto Sans SC', sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(140, 200, 237, 0.28)";
    ctx.fillText(char, w / 2, h / 2 + 8);
    ctx.restore();
  }

  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#355C7D";

  fcProState.write.strokes.forEach(stroke => {
    if (stroke.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(stroke[0].x, stroke[0].y);
    for (let i = 1; i < stroke.length; i++) {
      ctx.lineTo(stroke[i].x, stroke[i].y);
    }
    ctx.stroke();
  });
}

function drawTianzigeGrid(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
  ctx.save();

  ctx.strokeStyle = "#B9DDF5";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = "#D5E6F3";
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  ctx.moveTo(w / 2, 4);
  ctx.lineTo(w / 2, h - 4);
  ctx.moveTo(4, h / 2);
  ctx.lineTo(w - 4, h / 2);

  ctx.moveTo(4, 4);
  ctx.lineTo(w - 4, h - 4);
  ctx.moveTo(w - 4, 4);
  ctx.lineTo(4, h - 4);
  ctx.stroke();

  ctx.restore();
}

function handleCanvasStart(e) {
  e.preventDefault();
  const canvas = document.getElementById("tianzigeCanvas");
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  const x = clientX - rect.left;
  const y = clientY - rect.top;

  fcProState.write.isDrawing = true;
  fcProState.write.strokes.push([{ x, y }]);
}

function handleCanvasMove(e) {
  if (!fcProState.write.isDrawing) return;
  e.preventDefault();
  const canvas = document.getElementById("tianzigeCanvas");
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  const x = clientX - rect.left;
  const y = clientY - rect.top;

  const curStroke = fcProState.write.strokes[fcProState.write.strokes.length - 1];
  if (curStroke) {
    curStroke.push({ x, y });
    const word = getCurrentFlashCard();
    const cleanWord = (word?.word || "").trim();
    const char = cleanWord[fcProState.write.charIndex] || cleanWord[0] || "";
    initTianzigeCanvas(char);
  }
}

function handleCanvasEnd() {
  fcProState.write.isDrawing = false;
}

function undoCanvasStroke() {
  if (fcProState.write.strokes.length) {
    fcProState.write.strokes.pop();
    const word = getCurrentFlashCard();
    const cleanWord = (word?.word || "").trim();
    const char = cleanWord[fcProState.write.charIndex] || cleanWord[0] || "";
    initTianzigeCanvas(char);
  }
}

function clearCanvasStrokes() {
  fcProState.write.strokes = [];
  const word = getCurrentFlashCard();
  const cleanWord = (word?.word || "").trim();
  const char = cleanWord[fcProState.write.charIndex] || cleanWord[0] || "";
  initTianzigeCanvas(char);
}

function toggleCanvasModel() {
  fcProState.write.showModel = !fcProState.write.showModel;
  renderApp();
  scheduleWriteCanvasInit();
}

function selectWriteCharIndex(idx) {
  fcProState.write.charIndex = idx;
  fcProState.write.strokes = [];
  renderApp();
  scheduleWriteCanvasInit();
}

function toggleWriteInputMode() {
  fcProState.write.inputMode = fcProState.write.inputMode === "canvas" ? "ime" : "canvas";
  renderApp();
  scheduleWriteCanvasInit();
}

function loadHanziWriterForChar(char) {
  const target = document.getElementById("hanziWriterTarget");
  if (!target || !char) return;
  target.innerHTML = "";

  if (typeof HanziWriter === "undefined") {
    target.innerHTML = `<div style="font-size: 38px; font-weight: 900; color: var(--navy-blue); line-height: 136px; font-family: 'Noto Sans SC', sans-serif;">${escapeHtml(char)}</div>`;
    return;
  }

  try {
    const writer = HanziWriter.create("hanziWriterTarget", char, {
      width: 140,
      height: 140,
      padding: 6,
      strokeColor: "#355C7D",
      radicalColor: "#1976D2",
      outlineColor: "#B9DDF5",
      showOutline: true,
      showCharacter: false,
      delayBetweenStrokes: 180
    });
    fcProState.write.hanziWriter = writer;
    writer.animateCharacter();
  } catch (err) {
    target.innerHTML = `<p style="font-size: 12px; color: var(--text-muted); padding: 12px;">Chưa có dữ liệu nét cho chữ này.</p>`;
  }
}

function replayHanziAnimation() {
  if (fcProState.write.hanziWriter) {
    fcProState.write.hanziWriter.animateCharacter();
  } else {
    const word = getCurrentFlashCard();
    const cleanWord = (word?.word || "").trim();
    const char = cleanWord[fcProState.write.charIndex] || cleanWord[0] || "";
    loadHanziWriterForChar(char);
  }
}

function verifyWritingAnswer() {
  const word = getCurrentFlashCard();
  if (!word) return;

  const isZh = isChineseWord(word);
  fcProState.write.checked = true;

  if (isZh) {
    if (fcProState.write.inputMode === "ime") {
      const input = document.getElementById("zhImeInput")?.value.trim() || "";
      fcProState.write.keyboardAnswer = input;
      fcProState.write.isCorrect = input === word.word.trim();
    } else {
      fcProState.write.isCorrect = fcProState.write.strokes.length >= 1;
    }
  } else {
    const typed = (document.getElementById("enWriteInput")?.value.trim().toLowerCase() || "");
    const scrambled = fcProState.write.scramblePicked.map(t => t.ch).join("").toLowerCase();
    const ans = typed || scrambled;
    fcProState.write.keyboardAnswer = ans;
    fcProState.write.isCorrect = ans === word.word.trim().toLowerCase();
  }

  renderApp();
  scheduleWriteCanvasInit();
}

/* ==================== 7. CHỨC NĂNG LUYỆN NÓI – THU ÂM & NHẬN DIỆN GIỌNG NÓI ==================== */
function startSpeakingRecognition() {
  const word = getCurrentFlashCard();
  if (!word) return;

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const hasMediaRecorder = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);

  if (!SR && !hasMediaRecorder) {
    showToast("Trình duyệt không hỗ trợ micro hoặc nhận diện giọng nói.");
    fcProState.speak.errorMsg = "Trình duyệt hoặc môi trường hiện tại không hỗ trợ Web Speech API / MediaRecorder.";
    renderApp();
    return;
  }

  fcProState.speak.recognizing = true;
  fcProState.speak.interimText = "";
  fcProState.speak.finalText = "";
  fcProState.speak.score = null;
  fcProState.speak.errorMsg = "";
  fcProState.speak.audioChunks = [];
  if (fcProState.speak.recordedAudioUrl) {
    try { URL.revokeObjectURL(fcProState.speak.recordedAudioUrl); } catch (e) {}
  }
  fcProState.speak.recordedAudioUrl = null;

  if (hasMediaRecorder) {
    navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
      if (!fcProState.speak.recognizing) {
        stream.getTracks().forEach(t => t.stop());
        return;
      }
      const mr = new MediaRecorder(stream);
      fcProState.speak.mediaRecorder = mr;
      mr.ondataavailable = ev => { if (ev.data.size > 0) fcProState.speak.audioChunks.push(ev.data); };
      mr.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        if (fcProState.speak.audioChunks.length) {
          const blob = new Blob(fcProState.speak.audioChunks, { type: "audio/webm" });
          fcProState.speak.recordedAudioUrl = URL.createObjectURL(blob);
          renderApp();
        }
      };
      mr.start();
    }).catch(() => {
      fcProState.speak.errorMsg = "Không truy cập được micro. Hãy cấp quyền Micro cho trình duyệt.";
      fcProState.speak.recognizing = false;
      renderApp();
    });
  }

  if (!SR) {
    fcProState.speak.errorMsg = "Trình duyệt chưa hỗ trợ nhận diện giọng nói (STT), nhưng bạn vẫn có thể thu âm và nghe lại giọng đọc của mình.";
    renderApp();
    return;
  }

  try {
    const sr = new SR();
    fcProState.speak.recognitionInstance = sr;
    sr.lang = isChineseWord(word) ? "zh-CN" : (appState.settings?.enVoice === "uk" ? "en-GB" : "en-US");
    sr.continuous = false;
    sr.interimResults = true;

    sr.onresult = (ev) => {
      let final = "";
      let interim = "";
      for (let i = 0; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) final += ev.results[i][0].transcript;
        else interim += ev.results[i][0].transcript;
      }
      fcProState.speak.finalText = final.trim();
      fcProState.speak.interimText = interim.trim();
      const liveEl = document.getElementById("speakLiveFeedback");
      if (liveEl) liveEl.textContent = `🎙️ ${final || interim}`;
    };

    sr.onerror = (ev) => {
      fcProState.speak.recognizing = false;
      const errMap = {
        "not-allowed": "Bạn chưa cấp quyền sử dụng Micro.",
        "no-speech": "Không nghe thấy giọng nói, hãy thử đọc gần micro hơn.",
        "audio-capture": "Không tìm thấy thiết bị Micro trên máy.",
        "network": "Lỗi kết nối mạng khi nhận diện giọng nói."
      };
      fcProState.speak.errorMsg = errMap[ev.error] || `Lỗi nhận diện giọng nói: ${ev.error}`;
      if (fcProState.speak.mediaRecorder && fcProState.speak.mediaRecorder.state !== "inactive") {
        fcProState.speak.mediaRecorder.stop();
      }
      renderApp();
    };

    sr.onend = () => {
      fcProState.speak.recognizing = false;
      if (fcProState.speak.mediaRecorder && fcProState.speak.mediaRecorder.state !== "inactive") {
        fcProState.speak.mediaRecorder.stop();
      }
      evaluateSpokenResult(word);
    };

    sr.start();
    renderApp();
  } catch (err) {
    fcProState.speak.recognizing = false;
    fcProState.speak.errorMsg = "Không khởi động được nhận diện giọng nói.";
    renderApp();
  }
}

function stopSpeakingRecognition() {
  fcProState.speak.recognizing = false;
  if (fcProState.speak.recognitionInstance) {
    try { fcProState.speak.recognitionInstance.stop(); } catch (e) {}
  }
  if (fcProState.speak.mediaRecorder && fcProState.speak.mediaRecorder.state !== "inactive") {
    fcProState.speak.mediaRecorder.stop();
  }
  renderApp();
}

function evaluateSpokenResult(word) {
  const recognized = (fcProState.speak.finalText || fcProState.speak.interimText || "").trim().toLowerCase();
  const target = (word.word || "").trim().toLowerCase();

  if (!recognized) {
    fcProState.speak.score = null;
    renderApp();
    return;
  }

  let score = 0;
  if (recognized === target) {
    score = 100;
  } else if (recognized.includes(target) || target.includes(recognized)) {
    score = 85;
  } else {
    const longer = Math.max(recognized.length, target.length);
    let matches = 0;
    for (let i = 0; i < Math.min(recognized.length, target.length); i++) {
      if (recognized[i] === target[i]) matches++;
    }
    score = Math.round((matches / Math.max(1, longer)) * 75);
  }

  fcProState.speak.score = score;
  renderApp();
}

/* ==================== 8. CHỨC NĂNG DỊCH – ĐÁNH GIÁ NGỮ NGHĨA AI ==================== */
async function submitTranslationAnswer() {
  const word = getCurrentFlashCard();
  const inputEl = document.getElementById("transInput");
  const val = inputEl ? inputEl.value.trim() : "";
  if (!val) {
    showToast("Vui lòng nhập bản dịch của bạn!");
    return;
  }

  fcProState.trans.userInput = val;
  fcProState.trans.evaluating = true;
  fcProState.trans.checked = true;
  renderApp();

  const apiKey = appState.settings?.geminiKey?.trim();
  if (apiKey && typeof callGeminiJSON === "function") {
    try {
      const prompt = `Bạn là chuyên gia thẩm định dịch thuật ngoại ngữ cho người Việt.
Từ gốc (${isChineseWord(word) ? 'Tiếng Trung' : 'Tiếng Anh'}): "${word.word}".
Nghĩa chuẩn trong sổ: "${word.mean}".
Câu người học vừa dịch: "${val}".
Hãy đánh giá tính chính xác ngữ nghĩa (chấp nhận từ đồng nghĩa, cách diễn đạt tự nhiên tương đương).
Trả về DUY NHẤT một đối tượng JSON:
{
  "score": (điểm số 0 - 100),
  "isCorrect": (true nếu >= 70 điểm, false nếu dịch sai nghĩa),
  "comment": "Nhận xét ngắn gọn bằng tiếng Việt, phân tích điểm chuẩn và gợi ý nếu có"
}`;
      const evalRes = await callGeminiJSON(prompt, apiKey);
      fcProState.trans.aiFeedback = evalRes;
    } catch (e) {
      fallbackTranslationCheck(word, val);
    }
  } else {
    fallbackTranslationCheck(word, val);
  }

  fcProState.trans.evaluating = false;
  renderApp();
}

function fallbackTranslationCheck(word, userVal) {
  const normUser = typeof normalizeSearchText === "function" ? normalizeSearchText(userVal) : userVal.toLowerCase().trim();
  const normMean = typeof normalizeSearchText === "function" ? normalizeSearchText(word.mean) : (word.mean || "").toLowerCase().trim();
  const match = normMean.includes(normUser) || normUser.includes(normMean);
  fcProState.trans.aiFeedback = {
    score: match ? 95 : 50,
    isCorrect: match,
    comment: match ? "Bản dịch sát nghĩa!" : "Chưa hoàn toàn khớp nghĩa chuẩn trong sổ từ vựng."
  };
}

/* ==================== 9. RENDER GIAO DIỆN PHÒNG FLASHCARD ==================== */
function renderFlashcardProView() {
  if (!fcProState.active) {
    return renderFlashcardSetupView();
  }

  const s = fcProState.session;
  if (s.index >= s.cards.length) {
    return renderFlashcardSummaryView();
  }

  const word = getCurrentFlashCard();

  return `
    <!-- THANH TIẾN ĐỘ & ĐIỀU HƯỚNG PHIÊN HỌC -->
    <div class="fc-top-bar">
      <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
        <button class="btn btn-outline btn-sm" onclick="confirmExitFlashcard()">✕ Thoát</button>
        <span class="tag-chip">Thẻ <b>${s.index + 1}</b> / ${s.cards.length}</span>
        <span class="tag-chip level">${getModeBadgeLabel(s.currentMode)}</span>
      </div>

      <div style="display: flex; align-items: center; gap: 8px;">
        ${fcProState.setup.timerEnabled ? `
          <span id="fcTimerBadge" class="tag-chip danger">⏱️ ${s.timerRemaining}s</span>
        ` : ''}
        <button class="btn btn-secondary btn-sm" onclick="toggleFavorite('${word.id}')">${word.fav ? '⭐' : '☆'}</button>
        <button class="btn btn-secondary btn-sm" onclick="openHardReasonModal('${word.id}')">${word.hard ? '🔥 Khó' : '🌡️'}</button>
        <button class="btn btn-outline btn-sm" onclick="openFlashcardSettingsModal()">⚙️ Cài đặt</button>
      </div>
    </div>

    <div class="fc-progress-rail">
      <div class="fc-progress-bar" style="width: ${Math.round(((s.index + 1) / s.cards.length) * 100)}%;"></div>
    </div>

    <!-- KHU VỰC CHÍNH CỦA THẺ THEO CHẾ ĐỘ -->
    <div class="fc-active-container">
      ${renderActiveCardBody(word, s.currentMode)}
    </div>

    <!-- KHU VỰC ĐÁNH GIÁ SRS DƯỚI CÙNG -->
    <div class="cute-card fc-srs-dock">
      <div style="font-size: 13px; font-weight: 800; color: var(--navy-blue); margin-bottom: 8px;">
        ĐÁNH GIÁ MỨC ĐỘ GHI NHỚ (THUẬT TOÁN SRS TỰ TÍNH LỊCH ÔN TIẾP THEO):
      </div>
      <div class="fc-srs-buttons">
        <button class="btn btn-danger" onclick="gradeCardWithSRS(0)">
          <span>1. Chưa nhớ</span>
          <small>Hôm nay (0 ngày)</small>
        </button>
        <button class="btn btn-secondary" onclick="gradeCardWithSRS(1)">
          <span>2. Khó nhớ</span>
          <small>+1.2x ngày</small>
        </button>
        <button class="btn btn-primary" onclick="gradeCardWithSRS(2)">
          <span>3. Đã nhớ</span>
          <small>Chuẩn SRS</small>
        </button>
        <button class="btn btn-secondary" style="background: var(--success); color: #fff;" onclick="gradeCardWithSRS(3)">
          <span>4. Rất dễ</span>
          <small>+${Math.max(3, Math.round((word.interval || 0) * (word.ease || 2.5) * 1.35))} ngày</small>
        </button>
      </div>
    </div>
  `;
}

function getModeBadgeLabel(mode) {
  const map = {
    flip: "🃏 Nhận diện (3D Flip)",
    write: "✍️ Luyện viết",
    listen: "🎧 Luyện nghe",
    speak: "🎤 Luyện nói",
    trans: "🌐 Luyện dịch",
    quiz: "📝 Trắc nghiệm"
  };
  return map[mode] || mode;
}

/* ==================== 10. RENDER NỘI DUNG TỪNG CHẾ ĐỘ THẺ ==================== */
function renderActiveCardBody(w, mode) {
  const isZh = isChineseWord(w);

  // 1. CHẾ ĐỘ LUYỆN VIẾT
  if (mode === "write") {
    const cleanWord = (w.word || "").trim();

    return `
      <div class="cute-card fc-card-write" style="width: 100%; max-width: 680px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
          <div>
            <span class="tag-chip">${w.level || (isZh ? 'HSK' : 'CEFR')}</span>
            <span style="font-size: 15px; font-weight: 800; color: var(--navy-blue); margin-left: 6px;">${escapeHtml(w.mean)}</span>
          </div>
          <div style="display: flex; gap: 6px; flex-wrap: wrap;">
            <button class="btn btn-outline btn-sm" onclick="switchFlashcardMode('flip')">🃏 Về thẻ lật</button>
            <button class="btn btn-secondary btn-sm" onclick="speakCurrentCardWord()">🔊 Nghe phát âm</button>
            ${isZh ? `
              <button class="btn btn-outline btn-sm" onclick="toggleWriteInputMode()">
                ${fcProState.write.inputMode === 'canvas' ? '⌨️ Gõ bàn phím' : '🖌️ Viết bằng tay'}
              </button>
            ` : ''}
          </div>
        </div>

        ${isZh ? `
          ${cleanWord.length > 1 ? `
            <div style="display: flex; gap: 6px; margin-bottom: 12px; justify-content: center; flex-wrap: wrap;">
              ${Array.from(cleanWord).map((ch, idx) => `
                <button class="filter-tab ${fcProState.write.charIndex === idx ? 'active' : ''}" onclick="selectWriteCharIndex(${idx})">
                  Chữ ${idx + 1}: ${fcProState.write.checked ? escapeHtml(ch) : '?'}
                </button>
              `).join("")}
            </div>
          ` : ''}

          ${fcProState.write.inputMode === 'canvas' ? `
            <div class="tianzige-wrapper">
              <div class="tianzige-box">
                <canvas id="tianzigeCanvas" class="tianzige-canvas"
                  onmousedown="handleCanvasStart(event)" onmousemove="handleCanvasMove(event)" onmouseup="handleCanvasEnd(event)" onmouseleave="handleCanvasEnd(event)"
                  ontouchstart="handleCanvasStart(event)" ontouchmove="handleCanvasMove(event)" ontouchend="handleCanvasEnd(event)"></canvas>
              </div>

              <div class="tianzige-hanzi-side">
                <div style="font-size: 12px; font-weight: 800; color: var(--navy-blue); margin-bottom: 4px;">THỨ TỰ NÉT CHỮ:</div>
                <div id="hanziWriterTarget" class="hanzi-target-box"></div>
                <button class="btn btn-outline btn-sm" style="margin-top: 6px;" onclick="replayHanziAnimation()">🔁 Phát lại nét</button>
              </div>
            </div>

            <div class="tianzige-tools">
              <button class="btn btn-outline btn-sm" onclick="undoCanvasStroke()">↩ Hoàn tác nét</button>
              <button class="btn btn-outline btn-sm" onclick="clearCanvasStrokes()">🗑️ Xóa hết</button>
              <button class="btn btn-outline btn-sm" onclick="toggleCanvasModel()">${fcProState.write.showModel ? '🙈 Ẩn chữ mẫu' : '👁️ Xem chữ mẫu'}</button>
              <button class="btn btn-primary btn-sm" onclick="verifyWritingAnswer()">✅ Kiểm tra chữ</button>
            </div>
          ` : `
            <div style="max-width: 440px; margin: 24px auto; text-align: center;">
              <p style="font-size: 14px; color: var(--text-muted); margin-bottom: 10px;">
                Gõ chữ Hán vào ô bên dưới (Pinyin gợi ý: <b>${escapeHtml(w.read || '')}</b>):
              </p>
              <input id="zhImeInput" type="text" class="form-control" style="font-size: 26px; text-align: center; height: 56px;" placeholder="Gõ chữ Hán..." value="${escapeHtml(fcProState.write.keyboardAnswer)}">
              <button class="btn btn-primary" style="margin-top: 14px; width: 100%;" onclick="verifyWritingAnswer()">Kiểm tra đáp án</button>
            </div>
          `}
        ` : `
          <div style="max-width: 480px; margin: 20px auto; text-align: center;">
            <div style="font-size: 15px; color: var(--sky-blue); font-weight: 700; margin-bottom: 12px;">
              ${escapeHtml(w.read || w.readEn || '')}
            </div>

            <div style="margin-bottom: 16px;">
              <div class="scramble-dropzone">
                ${fcProState.write.scramblePicked.map((t, idx) => `
                  <button class="scramble-tile picked" onclick="unpickScrambleTile(${idx})">${escapeHtml(t.ch)}</button>
                `).join("") || '<span style="color:var(--text-muted); font-size:13.5px;">Bấm chọn các chữ cái bên dưới:</span>'}
              </div>

              <div class="scramble-pool">
                ${fcProState.write.scrambleTiles.map((t) => {
                  const isPicked = fcProState.write.scramblePicked.some(p => p.id === t.id);
                  return `
                    <button class="scramble-tile ${isPicked ? 'disabled' : ''}" onclick="pickScrambleTile(${t.id})">${escapeHtml(t.ch)}</button>
                  `;
                }).join("")}
              </div>
            </div>

            <input id="enWriteInput" type="text" class="form-control" style="font-size: 20px; text-align: center;" placeholder="Hoặc gõ từ tiếng Anh vào đây..." value="${escapeHtml(fcProState.write.keyboardAnswer)}">
            <button class="btn btn-primary" style="margin-top: 14px; width: 100%;" onclick="verifyWritingAnswer()">Kiểm tra chính tả</button>
          </div>
        `}

        ${fcProState.write.checked ? `
          <div class="fc-feedback-box ${fcProState.write.isCorrect ? 'correct' : 'incorrect'}">
            <b>${fcProState.write.isCorrect ? '🎉 Xuất sắc! Bạn đã hoàn thành phần luyện viết.' : '❌ Chưa chính xác rồi!'}</b>
            <div style="font-size: 18px; margin-top: 6px;">
              Đáp án đúng: <b style="color: var(--navy-blue);">${escapeHtml(w.word)}</b>
              <span style="color: var(--sky-blue); font-size: 14px; margin-left: 6px;">${escapeHtml(w.read || w.readEn || '')}</span>
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  // 2. CHẾ ĐỘ LUYỆN NGHE
  if (mode === "listen") {
    return `
      <div class="cute-card fc-card-listen" style="width: 100%; max-width: 680px;">
        <div style="display: flex; justify-content: flex-end; margin-bottom: 6px;">
          <button class="btn btn-outline btn-sm" onclick="switchFlashcardMode('flip')">🃏 Về thẻ lật</button>
        </div>
        <div style="text-align: center; padding: 14px 10px 24px;">
          <button class="fc-audio-huge-btn" onclick="speakCurrentCardWord()">
            🔊
          </button>
          <div style="font-size: 14px; color: var(--text-muted); margin-top: 8px;">Bấm loa để nghe lại từ vựng</div>

          <div style="display: flex; justify-content: center; gap: 8px; margin: 14px 0; flex-wrap: wrap;">
            <button class="btn btn-outline btn-sm" onclick="speakCurrentCardWord(0.75)">🐢 Nghe chậm (0.75x)</button>
            ${w.ex ? `<button class="btn btn-outline btn-sm" onclick="speakCurrentCardExample()">📢 Nghe cả câu ví dụ</button>` : ''}
          </div>

          <div style="max-width: 480px; margin: 20px auto 0; text-align: left;">
            ${fcProState.listen.options.map((opt, i) => {
              let btnClass = "quiz-option";
              if (fcProState.listen.answered) {
                if (opt === w.mean) btnClass += " correct";
                else if (opt === fcProState.listen.selectedOption) btnClass += " incorrect";
              }
              return `
                <button class="${btnClass}" onclick="handleListenOptionSelect(${i})">
                  <span><b>${String.fromCharCode(65 + i)}.</b> ${escapeHtml(opt)}</span>
                  ${fcProState.listen.answered && opt === w.mean ? '<span>✓ Đúng</span>' : ''}
                </button>
              `;
            }).join("")}
          </div>

          ${fcProState.listen.answered ? `
            <div class="fc-feedback-box correct" style="max-width: 480px; margin: 16px auto 0; text-align: left;">
              <div style="font-size: 20px; font-weight: 900; color: var(--navy-blue);">${escapeHtml(w.word)}</div>
              <div style="color: var(--sky-blue); font-weight: 700;">${escapeHtml(w.read || w.readEn || '')}</div>
              <div><b>Nghĩa:</b> ${escapeHtml(w.mean)}</div>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  // 3. CHẾ ĐỘ LUYỆN NÓI
  if (mode === "speak") {
    return `
      <div class="cute-card fc-card-speak" style="width: 100%; max-width: 680px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
          <span class="tag-chip">${w.level || (isZh ? 'HSK' : 'CEFR')}</span>
          <button class="btn btn-outline btn-sm" onclick="switchFlashcardMode('flip')">🃏 Về thẻ lật</button>
        </div>

        <div style="text-align: center; padding: 10px;">
          <div class="fc-word ${isZh ? 'zh' : ''}" style="margin: 6px 0 4px; font-size: 44px;">${escapeHtml(w.word)}</div>
          <div class="fc-reading" style="font-size: 20px; margin-bottom: 6px;">${escapeHtml(w.read || w.readEn || '')}</div>
          <div style="font-size: 15px; font-weight: 700; color: var(--text-muted); margin-bottom: 16px;">${escapeHtml(w.mean)}</div>

          <button class="btn btn-secondary btn-sm" onclick="speakCurrentCardWord()">
            🔊 Nghe đọc mẫu chuẩn
          </button>

          <div class="fc-pron-guide">
            ${isZh ? `
              <b>🇨🇳 Hướng dẫn thanh điệu & phát âm tiếng Trung:</b>
              <div style="font-size: 13px; margin-top: 4px;">
                Pinyin: <code>${escapeHtml(w.read || '')}</code> · Giữ đúng độ cao thanh điệu (Thanh 1: cao bằng 55, Thanh 2: lên 35, Thanh 3: xuống rồi lên 214, Thanh 4: rơi dứt khoát 51).
              </div>
            ` : `
              <b>🇬🇧 Hướng dẫn trọng âm & phát âm tiếng Anh:</b>
              <div style="font-size: 13px; margin-top: 4px;">
                IPA: <code>${escapeHtml(w.read || w.readEn || '')}</code> · Chú ý dấu nhấn trọng âm (ˈ), phát âm rõ âm cuối (ending sounds).
              </div>
            `}
          </div>

          <div style="margin: 20px 0;">
            <button class="btn-mic-main ${fcProState.speak.recognizing ? 'recording' : ''}" onclick="toggleSpeakingRecognition()">
              ${fcProState.speak.recognizing ? '⏹ Đang thu âm... Bấm dừng' : '🎤 Bắt đầu đọc từ này'}
            </button>
          </div>

          <div id="speakLiveFeedback" style="font-size: 15px; color: var(--text-muted); min-height: 26px;">
            ${fcProState.speak.recognizing ? '🔴 Đang lắng nghe giọng của bạn...' : 'Nhấn nút để đọc thành tiếng.'}
          </div>

          ${fcProState.speak.errorMsg ? `
            <div class="fc-feedback-box incorrect" style="max-width: 460px; margin: 12px auto 0; font-size: 13.5px;">
              ⚠️ ${escapeHtml(fcProState.speak.errorMsg)}
            </div>
          ` : ''}

          ${fcProState.speak.recordedAudioUrl ? `
            <div style="margin-top: 16px; background: var(--light-blue); padding: 12px; border-radius: 12px; display: inline-flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: center;">
              <span style="font-size: 13px; font-weight: 700;">Giọng bạn vừa đọc:</span>
              <audio controls src="${fcProState.speak.recordedAudioUrl}" style="height: 32px;"></audio>
            </div>
          ` : ''}

          ${fcProState.speak.score !== null ? `
            <div class="fc-feedback-box ${fcProState.speak.score >= 70 ? 'correct' : 'incorrect'}" style="max-width: 460px; margin: 18px auto 0;">
              <div style="font-size: 22px; font-weight: 900;">Độ khớp nhận diện (STT): ${fcProState.speak.score} / 100</div>
              <div style="font-size: 14px; margin-top: 4px;">
                Nhận diện được: “<b>${escapeHtml(fcProState.speak.finalText || fcProState.speak.interimText)}</b>”
              </div>
              <div style="font-size: 12px; opacity: 0.8; margin-top: 6px;">
                Lưu ý: Đây là điểm đối chiếu văn bản từ nhận diện giọng nói (STT); để chấm điểm chi tiết thanh điệu/âm vị cần tích hợp API Pronunciation Assessment chuyên dụng.
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  // 4. CHẾ ĐỘ DỊCH (TRANSLATION MODE)
  if (mode === "trans") {
    return `
      <div class="cute-card fc-card-trans" style="width: 100%; max-width: 680px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
          <span class="tag-chip">🌐 Kiểm tra dịch nghĩa</span>
          <button class="btn btn-outline btn-sm" onclick="switchFlashcardMode('flip')">🃏 Về thẻ lật</button>
        </div>
        <div style="text-align: center; padding: 12px 10px 20px; max-width: 560px; margin: 0 auto;">
          <div class="fc-word ${isZh ? 'zh' : ''}" style="margin: 10px 0 6px; font-size: 40px;">${escapeHtml(w.word)}</div>
          <div class="fc-reading" style="margin-bottom: 16px;">${escapeHtml(w.read || w.readEn || '')}</div>

          <div class="form-group" style="text-align: left;">
            <label>Dịch từ này (hoặc ngữ cảnh dùng) sang tiếng Việt:</label>
            <input id="transInput" type="text" class="form-control" style="font-size: 17px;" placeholder="Gõ nghĩa tiếng Việt..." value="${escapeHtml(fcProState.trans.userInput)}">
          </div>

          <button class="btn btn-primary" style="margin-top: 12px; width: 100%;" onclick="submitTranslationAnswer()">
            ${fcProState.trans.evaluating ? '⏳ AI đang thẩm định nghĩa...' : 'Kiểm tra bản dịch'}
          </button>

          ${fcProState.trans.aiFeedback ? `
            <div class="fc-feedback-box ${fcProState.trans.aiFeedback.isCorrect ? 'correct' : 'incorrect'}" style="text-align: left; margin-top: 16px;">
              <b>Điểm ngữ nghĩa: ${fcProState.trans.aiFeedback.score} / 100</b>
              <div style="font-size: 14px; margin: 4px 0;">${escapeHtml(fcProState.trans.aiFeedback.comment || '')}</div>
              <div style="font-size: 13.5px; color: var(--navy-blue);">Nghĩa chuẩn trong sổ: <b>${escapeHtml(w.mean)}</b></div>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  // 5. CHẾ ĐỘ TRẮC NGHIỆM (QUIZ)
  if (mode === "quiz") {
    return `
      <div class="cute-card fc-card-quiz" style="width: 100%; max-width: 680px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
          <span class="tag-chip">📝 Trắc nghiệm 4 đáp án</span>
          <button class="btn btn-outline btn-sm" onclick="switchFlashcardMode('flip')">🃏 Về thẻ lật</button>
        </div>
        <div style="text-align: center; padding: 12px 10px 20px; max-width: 540px; margin: 0 auto;">
          <div class="fc-word ${isZh ? 'zh' : ''}" style="margin: 10px 0 4px; font-size: 42px;">${escapeHtml(w.word)}</div>
          <div class="fc-reading" style="margin-bottom: 18px;">${escapeHtml(w.read || w.readEn || '')}</div>

          <div style="text-align: left;">
            ${fcProState.quiz.options.map((opt, i) => {
              let btnClass = "quiz-option";
              if (fcProState.quiz.answered) {
                if (opt === w.mean) btnClass += " correct";
                else if (i === fcProState.quiz.selectedIndex) btnClass += " incorrect";
              }
              return `
                <button class="${btnClass}" onclick="handleQuizOptionSelect(${i})">
                  <span><b>${String.fromCharCode(65 + i)}.</b> ${escapeHtml(opt)}</span>
                  ${fcProState.quiz.answered && opt === w.mean ? '<span>✓ Đúng</span>' : ''}
                </button>
              `;
            }).join("")}
          </div>
        </div>
      </div>
    `;
  }

  // 6. CHẾ ĐỘ FLIP 3D MẶC ĐỊNH
  return `
    <div class="flashcard-wrapper">
      <div class="flashcard-3d ${fcProState.session.flipped ? 'flipped' : ''}" onclick="toggleFlipFlashcardPro()">
        <div class="fc-face fc-front">
          <span class="tag-chip" style="position: absolute; top: 16px; left: 16px;">
            ${w.lang === 'zh' ? '🇨🇳 Tiếng Trung' : (w.lang === 'en' ? '🇬🇧 Tiếng Anh' : '🌐 Ba ngữ')}
          </span>
          <span class="tag-chip level" style="position: absolute; top: 16px; right: 16px;">
            ${w.level || (isZh ? 'HSK' : 'CEFR')}
          </span>

          <div class="fc-word ${isZh ? 'zh' : ''}">${escapeHtml(w.word)}</div>
          ${fcProState.settings.showPinyin && (w.read || w.readEn) ? `
            <div class="fc-reading">${escapeHtml(w.read || w.readEn)}</div>
          ` : ''}

          <div style="font-size: 13.5px; color: var(--text-muted); margin-top: 10px;">
            Chạm vào thẻ hoặc bấm phím Cách để lật xem nghĩa
          </div>
        </div>

        <div class="fc-face fc-back">
          <div class="fc-word ${isZh ? 'zh' : ''}" style="font-size: 32px;">${escapeHtml(w.word)}</div>
          <div class="fc-reading" style="font-size: 17px;">${escapeHtml(w.read || w.readEn || '')}</div>
          <div class="fc-mean">${escapeHtml(w.mean)}</div>
          ${w.hv ? `<div style="color: #E65100; font-weight: 700; font-size: 14px;">Hán Việt: ${escapeHtml(w.hv)}</div>` : ''}

          ${w.ex ? `
            <div class="fc-example">
              <div><b>Ví dụ:</b> ${escapeHtml(w.ex)}</div>
              ${w.exRead ? `<div style="color: var(--text-muted); font-size: 13px;">${escapeHtml(w.exRead)}</div>` : ''}
              ${w.exMean ? `<div style="color: var(--navy-blue);">${escapeHtml(w.exMean)}</div>` : ''}
            </div>
          ` : ''}

          ${w.syn || w.ant || w.colloc ? `
            <div style="font-size: 12.5px; text-align: left; width: 100%; margin-top: 6px; color: var(--text-muted);">
              ${w.syn ? `<div><b>Đồng nghĩa:</b> ${escapeHtml(w.syn)}</div>` : ''}
              ${w.ant ? `<div><b>Trái nghĩa:</b> ${escapeHtml(w.ant)}</div>` : ''}
              ${w.colloc ? `<div><b>Collocations:</b> ${escapeHtml(w.colloc)}</div>` : ''}
            </div>
          ` : ''}
        </div>
      </div>
    </div>

    <div style="display: flex; justify-content: center; gap: 8px; margin: 16px 0; flex-wrap: wrap;">
      <button class="btn btn-secondary btn-sm" onclick="speakCurrentCardWord()">🔊 Nghe từ</button>
      ${w.ex ? `<button class="btn btn-secondary btn-sm" onclick="speakCurrentCardExample()">📢 Nghe câu</button>` : ''}
      <button class="btn btn-secondary btn-sm" onclick="switchFlashcardMode('write')">✍️ Luyện viết</button>
      <button class="btn btn-secondary btn-sm" onclick="switchFlashcardMode('speak')">🎤 Luyện nói</button>
    </div>
  `;
}

function toggleFlipFlashcardPro() {
  fcProState.session.flipped = !fcProState.session.flipped;
  renderApp();
}

/* ==================== 11. XỬ LÝ SỰ KIỆN TRẮC NGHIỆM & XẾP CHỮ ==================== */
function handleListenOptionSelect(idx) {
  if (fcProState.listen.answered) return;
  const opt = fcProState.listen.options[idx];
  if (opt === undefined) return;
  fcProState.listen.answered = true;
  fcProState.listen.selectedOption = opt;
  const word = getCurrentFlashCard();
  const isCorrect = opt === word.mean;
  showToast(isCorrect ? "Chính xác! 🌟" : "Chưa đúng rồi! 🌸");
  renderApp();
}

function handleQuizOptionSelect(idx) {
  if (fcProState.quiz.answered) return;
  const opt = fcProState.quiz.options[idx];
  if (opt === undefined) return;
  fcProState.quiz.answered = true;
  fcProState.quiz.selectedIndex = idx;
  const word = getCurrentFlashCard();
  const isCorrect = opt === word.mean;
  showToast(isCorrect ? "Xuất sắc! 🌟" : "Chưa chính xác! 🌸");
  renderApp();
}

function pickScrambleTile(tileId) {
  if (fcProState.write.scramblePicked.some(p => p.id === tileId)) return;
  const tile = fcProState.write.scrambleTiles.find(t => t.id === tileId);
  if (tile) {
    fcProState.write.scramblePicked.push(tile);
    renderApp();
  }
}

function unpickScrambleTile(index) {
  fcProState.write.scramblePicked.splice(index, 1);
  renderApp();
}

function toggleSpeakingRecognition() {
  if (fcProState.speak.recognizing) {
    stopSpeakingRecognition();
  } else {
    startSpeakingRecognition();
  }
}

/* ==================== 12. GIAO DIỆN THIẾT LẬP PHIÊN HỌC (SETUP VIEW) ==================== */
function renderFlashcardSetupView() {
  const setup = fcProState.setup;
  const dueCount = getDueWords().length;

  return `
    <div class="page-title">
      <div>
        <h1>🃏 Thiết Lập Phiên Học Flashcard Toàn Năng</h1>
        <div class="page-sub">Kết hợp Nhận diện · Viết chữ Hán/Spelling · Nghe phát âm · Luyện nói · Dịch thuật · SRS.</div>
      </div>
      <div>
        <button class="btn btn-secondary btn-sm" onclick="checkAndResumeDraft()">🔄 Tiếp tục phiên dở dang</button>
      </div>
    </div>

    <div class="cute-card" style="max-width: 680px; margin: 0 auto;">
      <!-- 1. CHỌN NGÔN NGỮ -->
      <div class="form-group" style="margin-bottom: 14px;">
        <label>1. Ngôn ngữ học</label>
        <select class="form-control" onchange="fcProState.setup.lang=this.value; renderApp();">
          <option value="all" ${setup.lang === 'all' ? 'selected' : ''}>🌐 Tất cả từ vựng (Trung & Anh)</option>
          <option value="zh" ${setup.lang === 'zh' ? 'selected' : ''}>🇨🇳 Tiếng Trung</option>
          <option value="en" ${setup.lang === 'en' ? 'selected' : ''}>🇬🇧 Tiếng Anh</option>
        </select>
      </div>

      <!-- 2. PHẠM VI TỪ VỰNG -->
      <div class="form-group" style="margin-bottom: 14px;">
        <label>2. Phạm vi từ vựng</label>
        <select class="form-control" onchange="fcProState.setup.scope=this.value; renderApp();">
          <option value="due" ${setup.scope === 'due' ? 'selected' : ''}>🔔 Các từ cần ôn hôm nay (${dueCount} từ)</option>
          <option value="all" ${setup.scope === 'all' ? 'selected' : ''}>📚 Toàn bộ kho từ vựng (${appState.words.length} từ)</option>
          <option value="hard" ${setup.scope === 'hard' ? 'selected' : ''}>🔥 Từ khó & thường xuyên sai</option>
          <option value="fav" ${setup.scope === 'fav' ? 'selected' : ''}>⭐ Các từ yêu thích</option>
          <option value="unlearned" ${setup.scope === 'unlearned' ? 'selected' : ''}>🌱 Từ mới chưa học</option>
          <option value="learning" ${setup.scope === 'learning' ? 'selected' : ''}>📖 Từ đang học</option>
          <option value="conv" ${setup.scope === 'conv' ? 'selected' : ''}>💬 Từ lưu từ phòng hội thoại AI</option>
          <option value="collection" ${setup.scope === 'collection' ? 'selected' : ''}>🗂️ Theo danh sách của tôi (HSK1, ...)</option>
        </select>
        ${setup.scope === 'collection' ? renderFlashcardCollectionPicker(setup) : ''}
      </div>

      <!-- 3. SỐ LƯỢNG THẺ -->
      <div class="form-group" style="margin-bottom: 14px;">
        <label>3. Số lượng thẻ trong phiên</label>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          ${["10", "20", "30", "50", "all", "due"].map(n => `
            <button type="button" class="btn btn-sm ${setup.countType === n ? 'btn-primary' : 'btn-outline'}" onclick="fcProState.setup.countType='${n}'; renderApp();">
              ${n === 'due' ? `Tất cả cần ôn (${dueCount})` : n === 'all' ? 'Tất cả trong phạm vi' : `${n} từ`}
            </button>
          `).join("")}
        </div>
      </div>

      <!-- 4. CHỌN CÁC PHƯƠNG PHÁP HỌC (CHỌN NHIỀU) -->
      <div class="form-group" style="margin-bottom: 16px;">
        <label>4. Phương pháp học (Có thể chọn nhiều để luân phiên)</label>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 8px;">
          <label class="toggle-pill"><input type="checkbox" ${setup.modes.includes('flip') ? 'checked' : ''} onchange="toggleSetupMode('flip')"> 🃏 1. Nhận diện (Flip 3D)</label>
          <label class="toggle-pill"><input type="checkbox" ${setup.modes.includes('write') ? 'checked' : ''} onchange="toggleSetupMode('write')"> ✍️ 2. Luyện viết (Tianzige/Spelling)</label>
          <label class="toggle-pill"><input type="checkbox" ${setup.modes.includes('listen') ? 'checked' : ''} onchange="toggleSetupMode('listen')"> 🎧 3. Luyện nghe phản xạ</label>
          <label class="toggle-pill"><input type="checkbox" ${setup.modes.includes('speak') ? 'checked' : ''} onchange="toggleSetupMode('speak')"> 🎤 4. Luyện nói & phát âm</label>
          <label class="toggle-pill"><input type="checkbox" ${setup.modes.includes('trans') ? 'checked' : ''} onchange="toggleSetupMode('trans')"> 🌐 5. Luyện dịch (AI Check)</label>
          <label class="toggle-pill"><input type="checkbox" ${setup.modes.includes('quiz') ? 'checked' : ''} onchange="toggleSetupMode('quiz')"> 📝 6. Trắc nghiệm 4 đáp án</label>
        </div>
      </div>

      <!-- TÙY CHỌN TÍNH GIỜ -->
      <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 20px;">
        <label style="display: flex; align-items: center; gap: 6px; font-weight: 700; cursor: pointer;">
          <input type="checkbox" ${setup.timerEnabled ? 'checked' : ''} onchange="fcProState.setup.timerEnabled=this.checked; renderApp();">
          ⏱️ Bật giới hạn thời gian (30 giây/thẻ)
        </label>
      </div>

      <button class="btn btn-primary" style="width: 100%; padding: 12px; font-size: 16px;" onclick="startFlashcardProSession()">
        🚀 Bắt Đầu Phiên Học Ngay
      </button>
    </div>
  `;
}

function toggleSetupMode(m) {
  const modes = fcProState.setup.modes;
  const idx = modes.indexOf(m);
  if (idx === -1) modes.push(m);
  else if (modes.length > 1) modes.splice(idx, 1);
  else showToast("Vui lòng chọn ít nhất 1 phương pháp học!");
  renderApp();
}

/* ==================== 13. TỔNG KẾT PHIÊN HỌC (SUMMARY DASHBOARD) ==================== */
function renderFlashcardSummaryView() {
  const s = fcProState.session;
  const total = s.results.length;
  const correct = s.results.filter(r => r.isCorrect).length;
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
  const elapsedSec = Math.round((Date.now() - s.startTime) / 1000);
  const elapsedMin = Math.floor(elapsedSec / 60);

  const skillStats = {
    rec: { c: 0, t: 0, label: "Nhận diện" },
    listen: { c: 0, t: 0, label: "Nghe" },
    write: { c: 0, t: 0, label: "Viết" },
    speak: { c: 0, t: 0, label: "Nói" },
    trans: { c: 0, t: 0, label: "Dịch" }
  };
  s.results.forEach(r => {
    if (skillStats[r.skill]) {
      skillStats[r.skill].t++;
      if (r.isCorrect) skillStats[r.skill].c++;
    }
  });

  const wrongCards = s.results.filter(r => !r.isCorrect);

  return `
    <div class="page-title">
      <div>
        <h1>🎉 Chúc Mừng Bạn Đã Hoàn Thành Phiên Học!</h1>
        <div class="page-sub">Hệ thống đã tự động tính toán và cập nhật lịch ôn Spaced Repetition (SRS).</div>
      </div>
    </div>

    <div class="stats-grid">
      <div class="stat-box"><b>${total}</b><span>Thẻ đã ôn</span></div>
      <div class="stat-box"><b style="color: var(--success);">${correct}</b><span>Số câu đúng</span></div>
      <div class="stat-box"><b style="color: var(--danger);">${total - correct}</b><span>Cần học lại</span></div>
      <div class="stat-box"><b>${accuracy}%</b><span>Độ chính xác</span></div>
      <div class="stat-box"><b>${elapsedMin}p ${elapsedSec % 60}s</b><span>Thời gian học</span></div>
    </div>

    <!-- BIỂU ĐỒ NĂNG LỰC TỪNG KỸ NĂNG TRONG PHIÊN -->
    <div class="cute-card">
      <h3 style="color: var(--navy-blue); margin-bottom: 12px;">📊 Năng Lực Theo Từng Kỹ Năng Trong Phiên</h3>
      <div style="display: grid; gap: 10px;">
        ${Object.keys(skillStats).filter(k => skillStats[k].t > 0).map(k => {
          const st = skillStats[k];
          const pct = Math.round((st.c / st.t) * 100);
          return `
            <div>
              <div style="display: flex; justify-content: space-between; font-size: 13.5px; font-weight: 700; margin-bottom: 4px;">
                <span>${st.label} (${st.c}/${st.t})</span>
                <span>${pct}%</span>
              </div>
              <div class="conv-audio-progress" style="height: 8px;">
                <div class="conv-audio-progress-fill" style="width: ${pct}%; background: ${pct >= 70 ? 'var(--success)' : 'var(--danger)'};"></div>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    </div>

    <!-- DANH SÁCH TỪ CẦN ÔN LẠI -->
    ${wrongCards.length ? `
      <div class="cute-card">
        <h3 style="color: var(--danger); margin-bottom: 10px;">⚠️ Các từ chưa thuộc trong phiên này (${wrongCards.length})</h3>
        <div style="display: grid; gap: 8px;">
          ${wrongCards.map(r => `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 0; border-bottom: 1px dashed var(--border-line);">
              <b>${escapeHtml(r.word)}</b>
              <span class="tag-chip danger">Kỹ năng: ${skillStats[r.skill]?.label || r.skill}</span>
            </div>
          `).join("")}
        </div>
      </div>
    ` : ''}

    <div style="display: flex; gap: 10px; justify-content: center; margin-top: 20px; flex-wrap: wrap;">
      <button class="btn btn-primary" onclick="fcProState.active=false; renderApp();">Quay về Thiết lập</button>
      <button class="btn btn-secondary" onclick="startQuickStudy()">🚀 Ôn tập nhanh các từ đến hạn</button>
      <button class="btn btn-outline" onclick="navigate('book')">📒 Xem Sổ từ vựng</button>
    </div>
  `;
}

function confirmExitFlashcard() {
  if (confirm("Lưu tiến độ và tạm dừng phiên học Flashcard?")) {
    if (fcProState.session.timerInterval) clearInterval(fcProState.session.timerInterval);
    saveFlashcardDraft();
    fcProState.active = false;
    renderApp();
  }
}

function openFlashcardSettingsModal() {
  const p = fcProState.settings;

  const modalHtml = `
    <div class="conv-modal-backdrop" onclick="if(event.target===this) this.remove();">
      <div class="conv-popup-card">
        <h3 style="color: var(--navy-blue); margin-bottom: 12px;">⚙️ Tùy Chỉnh Flashcard</h3>
        <div style="display: grid; gap: 8px; margin-bottom: 14px;">
          <label class="toggle-pill"><input type="checkbox" ${p.showPinyin ? 'checked' : ''} onchange="fcProState.settings.showPinyin=this.checked;"> Hiện Pinyin/IPA</label>
          <label class="toggle-pill"><input type="checkbox" ${p.showMean ? 'checked' : ''} onchange="fcProState.settings.showMean=this.checked;"> Hiện nghĩa tiếng Việt</label>
          <label class="toggle-pill"><input type="checkbox" ${p.autoTTS ? 'checked' : ''} onchange="fcProState.settings.autoTTS=this.checked;"> Tự động phát âm thanh khi mở thẻ</label>
        </div>
        <div class="form-group" style="margin-bottom: 14px;">
          <label>Tốc độ đọc mẫu</label>
          <select class="form-control" onchange="fcProState.settings.speed=parseFloat(this.value);">
            <option value="0.75" ${p.speed == 0.75 ? 'selected' : ''}>0.75x (Chậm rõ)</option>
            <option value="1.0" ${p.speed == 1.0 ? 'selected' : ''}>1.0x (Chuẩn bản xứ)</option>
            <option value="1.25" ${p.speed == 1.25 ? 'selected' : ''}>1.25x (Nhanh)</option>
          </select>
        </div>
        <button class="btn btn-primary" style="width: 100%;" onclick="this.closest('.conv-modal-backdrop').remove(); renderApp();">Lưu cài đặt</button>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML("beforeend", modalHtml);
}

/* ==================== ÔN FLASHCARD THEO DANH SÁCH ==================== */
function renderFlashcardCollectionPicker(setup) {
  const cols = getCollections();
  if (!cols.length) {
    return `<div style="margin-top:10px; font-size:13px; color:var(--text-muted);">
      Bạn chưa có danh sách nào. Hãy tạo ở mục <b>✏️ Thêm từ mới</b> hoặc <b>📒 Sổ từ vựng → Bộ sưu tập</b>.
    </div>`;
  }
  const today = getTodayDateString(0);
  const sel = new Set(setup.scopeCollections || []);
  const chips = cols.map(c => {
    const words = appState.words.filter(w => Array.isArray(w.collectionIds) && w.collectionIds.includes(c.id));
    const due = words.filter(w => !w.due || w.due <= today).length;
    return `
      <label class="book-col-chip ${sel.has(c.id) ? 'active' : ''}" style="background:${c.color || '#DCEFFD'}; cursor:pointer;">
        <input type="checkbox" ${sel.has(c.id) ? 'checked' : ''} onchange="toggleFlashcardCollection('${c.id}')">
        ${c.icon || '📚'} ${escapeHtml(c.name)} <span style="opacity:.65; font-size:12px;">(${words.length} từ · ${due} cần ôn)</span>
      </label>`;
  }).join("");
  const poolSize = sel.size ? getFlashcardPool(Object.assign({}, setup, { countType: "all" })).length : 0;
  return `
    <div style="margin-top:10px; display:flex; gap:8px; flex-wrap:wrap;">${chips}</div>
    <label style="display:flex; align-items:center; gap:6px; margin-top:10px; font-weight:600; cursor:pointer;">
      <input type="checkbox" ${setup.collectionDueOnly ? 'checked' : ''} onchange="fcProState.setup.collectionDueOnly=this.checked; renderApp();">
      Chỉ ôn các từ đến hạn trong danh sách đã chọn
    </label>
    <div style="margin-top:6px; font-size:13px; color:var(--text-muted);">
      ${sel.size ? `Đã chọn ${sel.size} danh sách · ${poolSize} từ khớp điều kiện` : 'Tick ít nhất 1 danh sách để bắt đầu.'}
    </div>`;
}

function toggleFlashcardCollection(colId) {
  const arr = fcProState.setup.scopeCollections || (fcProState.setup.scopeCollections = []);
  const i = arr.indexOf(colId);
  if (i === -1) arr.push(colId); else arr.splice(i, 1);
  renderApp();
}
