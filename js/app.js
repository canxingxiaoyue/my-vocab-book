/* ==================== APP STATE & CONTROLLER ==================== */
let appState = {
  words: [],
  logs: {},
  quizHistory: [],
  collections: [],
  bookPrefs: null,
  settings: {
    theme: "light",
    ttsRate: 1.0,
    enVoice: "us",
    geminiKey: "",
    azureKey: "",
    azureRegion: "eastasia"
  }
};

let currentTab = "home";
let currentSearch = "";
let flashcardSession = null;
let currentAddLang = "zh";
let editingWordId = null;
let selectedPronWordId = null;
let isBatchEnriching = false;
let enrichProgressText = "";

// Quản lý cơ sở dữ liệu LocalStorage
function loadDatabase() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      appState.words = parsed.words || [];
      appState.logs = parsed.logs || {};
      appState.quizHistory = parsed.quizHistory || [];
      appState.collections = parsed.collections || [];
      appState.bookPrefs = parsed.bookPrefs || null;
      appState.lastAddColIds = Array.isArray(parsed.lastAddColIds) ? parsed.lastAddColIds : [];
      appState.settings = Object.assign(appState.settings, parsed.settings || {});
    } else {
      appState.words = typeof SAMPLE_DATA !== "undefined" ? SAMPLE_DATA : [];
      appState.logs[getTodayDateString(0)] = 3;
      appState.logs[getTodayDateString(-1)] = 6;
      saveDatabase();
    }
  } catch (e) {
    console.error("Lỗi nạp database:", e);
    appState.words = typeof SAMPLE_DATA !== "undefined" ? SAMPLE_DATA : [];
  }
}

function saveDatabase() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
    updateBadges();
    return true;
  } catch (e) {
    showToast("⚠️ Bộ nhớ đầy hoặc không thể lưu cục bộ!");
    return false;
  }
}

function applyTheme() {
  document.documentElement.setAttribute("data-theme", appState.settings.theme);
}

function showToast(msg) {
  const t = document.getElementById("toast");
  if (!t) return;
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => t.classList.remove("show"), 2800);
}

function getDueWords() {
  const today = getTodayDateString(0);
  return appState.words.filter(w => !w.due || w.due <= today);
}

function updateBadges() {
  const dueCount = getDueWords().length;
  const dueBadge = document.getElementById("dueBadge");
  const navDueCount = document.getElementById("navDueCount");
  if (dueBadge) dueBadge.textContent = dueCount;
  if (navDueCount) navDueCount.textContent = dueCount;
}

function logReviewAction() {
  const today = getTodayDateString(0);
  appState.logs[today] = (appState.logs[today] || 0) + 1;
  saveDatabase();
}

function calculateStreak() {
  let streak = 0;
  let i = appState.logs[getTodayDateString(0)] ? 0 : 1;
  while (appState.logs[getTodayDateString(-i)]) {
    streak++;
    i++;
  }
  return streak;
}

// Spaced Repetition (SRS) - Ghi nhận ngày học gần nhất & tự đánh dấu Từ khó khi sai nhiều
function applySRS(word, grade) {
  word.ease = word.ease || 2.5;
  word.interval = word.interval || 0;
  word.reviews = (word.reviews || 0) + 1;
  word.lastStudied = getTodayDateString(0);

  if (grade === 0) {
    word.interval = 0;
    word.lapses = (word.lapses || 0) + 1;
    if (word.lapses >= 2 && !word.hardCleared) {
      word.hard = true;
      if (!word.hardReason) word.hardReason = "Trả lời sai nhiều lần khi ôn tập";
    }
    word.ease = Math.max(1.3, word.ease - 0.2);
    word.due = getTodayDateString(0);
  } else {
    let factor = 1.0;
    if (grade === 1) factor = 0.85;
    else if (grade === 3) factor = 1.35;

    if (word.interval === 0) {
      word.interval = grade === 3 ? 3 : 1;
    } else {
      word.interval = Math.max(1, Math.round(word.interval * word.ease * factor));
    }

    word.ease = Math.min(3.0, Math.max(1.3, word.ease + (grade - 2) * 0.1));
    word.due = getTodayDateString(word.interval);
  }

  if (word.interval >= 21) {
    word.done = true;
  }

  logReviewAction();
  saveDatabase();
}

// Điều hướng trang
function navigate(tabId) {
  // Dọn dẹp âm thanh & microphone khi rời khỏi Phòng hội thoại AI
  if (currentTab === "conv" && tabId !== "conv") {
    if (typeof stopConversationAudio === "function") stopConversationAudio();
    if (typeof convState !== "undefined" && convState.mic?.active && typeof stopConvMicrophone === "function") {
      stopConvMicrophone(false);
    }
  }

  // Lưu tiến độ dở dang và dừng âm thanh khi rời khỏi Flashcard Pro
  if (currentTab === "flash" && tabId !== "flash") {
    if (typeof fcProState !== "undefined" && fcProState.active) {
      if (typeof saveFlashcardDraft === "function") saveFlashcardDraft();
      if (fcProState.session.timerInterval) clearInterval(fcProState.session.timerInterval);
    }
    if (typeof stopSpeakingRecognition === "function") stopSpeakingRecognition();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }

  currentTab = tabId;
  document.querySelectorAll(".nav-item").forEach(el => {
    el.classList.toggle("active", el.dataset.nav === tabId);
  });
  renderApp();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderApp() {
  const container = document.getElementById("mainContainer");
  if (!container) return;
  updateBadges();

  switch (currentTab) {
    case "home":
      container.innerHTML = renderDashboardView();
      break;

    case "book":
      container.innerHTML = renderVocabBookView();
      break;

    case "add":
      container.innerHTML = renderAddWordView();
      break;

    case "flash":
      container.innerHTML = typeof renderFlashcardProView === "function"
        ? renderFlashcardProView()
        : renderFlashcardView();

      // Nếu đang mở thẻ Luyện viết, khởi tạo ô kẻ Tianzige và HanziWriter
      if (typeof fcProState !== "undefined" && fcProState.active && fcProState.session.currentMode === "write") {
        setTimeout(() => {
          if (typeof getCurrentFlashCard === "function") {
            const curWord = getCurrentFlashCard();
            if (curWord && curWord.lang === "zh") {
              const ch = curWord.word[fcProState.write.charIndex] || curWord.word[0];
              if (typeof initTianzigeCanvas === "function") initTianzigeCanvas(ch);
              if (typeof loadHanziWriterForChar === "function") loadHanziWriterForChar(ch);
            }
          }
        }, 80);
      }
      break;

    case "pron":
      container.innerHTML = renderPronunciationView();
      break;

    case "conv":
      container.innerHTML = typeof renderConversationView === "function"
        ? renderConversationView()
        : '<div class="cute-card">Chưa nạp được file <code>js/conversation.js</code>. Bạn hãy kiểm tra lại thẻ script trong <code>index.html</code> nhé!</div>';
      break;

    case "quiz":
      container.innerHTML = renderQuizView();
      break;

    case "cal":
      container.innerHTML = renderCalendarView();
      break;

    case "stats":
      container.innerHTML = renderStatsView();
      break;

    case "set":
      container.innerHTML = renderSettingsView();
      break;

    default:
      container.innerHTML = renderDashboardView();
  }
}

// Các hàm hành động (Actions)
function toggleFavorite(id) {
  const w = appState.words.find(x => x.id === id);
  if (w) {
    w.fav = !w.fav;
    saveDatabase();
    renderApp();
    showToast(w.fav ? "Đã thêm vào danh sách yêu thích ⭐" : "Đã bỏ yêu thích");
  }
}

function toggleMastered(id) {
  const w = appState.words.find(x => x.id === id);
  if (w) {
    w.done = !w.done;
    w.interval = w.done ? Math.max(w.interval || 0, 21) : 0;
    w.lastStudied = getTodayDateString(0);
    saveDatabase();
    renderApp();
    showToast(w.done ? "Chúc mừng bạn đã làm chủ từ này! 🌸" : "Đã đưa về danh sách cần ôn luyện.");
  }
}

function deleteWord(id) {
  if (confirm("Bạn có chắc chắn muốn xóa từ vựng này khỏi sổ không?")) {
    appState.words = appState.words.filter(w => w.id !== id);
    saveDatabase();
    renderApp();
    showToast("Đã xóa từ vựng thành công.");
  }
}

function switchAddLang(l) {
  currentAddLang = l;
  renderApp();
}

function insertToneChar(c) {
  const el = document.getElementById("pinyinInput");
  if (!el) return;
  const start = el.selectionStart;
  const end = el.selectionEnd;
  el.value = el.value.substring(0, start) + c + el.value.substring(end);
  el.focus();
  el.selectionStart = el.selectionEnd = start + c.length;
}

function handleSaveWord(e) {
  e.preventDefault();
  const form = e.target;
  const formData = new FormData(form);
  const data = {};

  formData.forEach((val, key) => { data[key] = String(val).trim(); });

  if (!data.word || !data.mean) {
    showToast("Vui lòng điền tối thiểu Từ vựng và Nghĩa tiếng Việt!");
    return;
  }

  data.tags = (data.tags || "").split(",").map(t => t.trim()).filter(Boolean);
  const targetColIds = getAddTargetColIds().slice();

  if (editingWordId) {
    const idx = appState.words.findIndex(w => w.id === editingWordId);
    if (idx !== -1) {
      data.collectionIds = targetColIds;
      appState.words[idx] = Object.assign(appState.words[idx], data);
      resetAddTargetColIds();
      saveDatabase();
      showToast("Cập nhật từ vựng thành công! ✨");
      editingWordId = null;
      navigate("book");
    }
  } else {
    const duplicate = appState.words.find(w => w.lang === currentAddLang && w.word.toLowerCase() === data.word.toLowerCase());
    if (duplicate && !confirm(`Từ "${data.word}" đã có trong sổ. Bạn có muốn tiếp tục thêm không?`)) {
      return;
    }

    const newWord = Object.assign({
      id: "w_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      lang: currentAddLang,
      source: "Thêm thủ công",
      ease: 2.5,
      interval: 0,
      due: getTodayDateString(0),
      reviews: 0,
      lapses: 0,
      done: false,
      fav: false,
      createdAt: getTodayDateString(0),
      collectionIds: targetColIds
    }, data);

    appState.words.unshift(newWord);
    saveDatabase();
    const colNames = targetColIds.map(id => getCollections().find(c => c.id === id)?.name).filter(Boolean);
    showToast(colNames.length
      ? `Đã lưu từ mới vào danh sách: ${colNames.join(", ")} 🌸`
      : "Đã lưu từ mới vào sổ học tập! 🌸");
    form.reset();
    refreshAddCollectionPicker();
  }
}

function editWord(id) { editingWordId = id; resetAddTargetColIds(); navigate("add"); }
function cancelEdit() { editingWordId = null; resetAddTargetColIds(); navigate("book"); }
function quickAddWord() { editingWordId = null; resetAddTargetColIds(); navigate("add"); }

function handleBatchImport() {
  const text = document.getElementById("batchInput").value.trim();
  if (!text) { showToast("Vui lòng nhập danh sách từ!"); return; }
  const lines = text.split("\n");
  const batchColIds = getAddTargetColIds().slice();
  let count = 0;

  lines.forEach(line => {
    const parts = line.split("|").map(s => s.trim());
    if (parts[0] && parts[2]) {
      appState.words.unshift({
        id: "w_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        lang: currentAddLang,
        word: parts[0],
        read: parts[1] || "",
        mean: parts[2],
        source: "Thêm thủ công",
        ease: 2.5,
        interval: 0,
        due: getTodayDateString(0),
        reviews: 0,
        lapses: 0,
        done: false,
        fav: false,
        createdAt: getTodayDateString(0),
        collectionIds: batchColIds.slice()
      });
      count++;
    }
  });

  if (count > 0) {
    saveDatabase();
    showToast(`Đã nhập thành công ${count} từ vựng mới! 🌸`);
    navigate("book");
  } else {
    showToast("Định dạng chưa đúng. Cú pháp: Từ | Phiên âm | Nghĩa");
  }
}

// Flashcard handlers (Tương thích Flashcard Pro & SRS)
function startQuickStudy() {
  if (typeof fcProState !== "undefined" && typeof startFlashcardProSession === "function") {
    fcProState.setup.scope = "due";
    fcProState.setup.countType = "due";
    navigate("flash");
    startFlashcardProSession();
  } else {
    startFlashcards("all", "due");
  }
}

function startFlashcardsFromSetup() {
  if (typeof startFlashcardProSession === "function") {
    startFlashcardProSession();
  } else {
    const mode = document.getElementById("fcModeSelect").value;
    const scope = document.getElementById("fcScopeSelect").value;
    startFlashcards(mode, scope);
  }
}

function startFlashcards(mode, scope) {
  let pool = scope === "due" ? getDueWords() : (scope === "fav" ? appState.words.filter(w => w.fav) : appState.words.slice());
  if (mode === "zv" || mode === "vz") pool = pool.filter(w => w.lang === "zh" || w.lang === "tri");
  if (mode === "ev" || mode === "ve") pool = pool.filter(w => w.lang === "en" || w.lang === "tri");

  if (!pool.length) {
    showToast("Không có từ vựng nào phù hợp với phạm vi đã chọn!");
    return;
  }

  // Ưu tiên từ khó & từ hay sai lên trước
  pool.sort((a, b) => {
    const ha = (a.hard || (a.lapses || 0) >= 2) ? 1 : 0;
    const hb = (b.hard || (b.lapses || 0) >= 2) ? 1 : 0;
    if (hb !== ha) return hb - ha;
    return Math.random() - 0.5;
  });

  flashcardSession = {
    list: pool.slice(0, 30),
    index: 0,
    mode: mode,
    hideReading: false,
    flipped: false
  };

  renderApp();
  if (mode === "listen") speakText(flashcardSession.list[0].word, flashcardSession.list[0].lang);
}

function toggleFlipFlashcard() {
  if (typeof fcProState !== "undefined" && fcProState.active && typeof toggleFlipFlashcardPro === "function") {
    toggleFlipFlashcardPro();
    return;
  }
  if (!flashcardSession) return;
  flashcardSession.flipped = !flashcardSession.flipped;
  renderApp();
}

function toggleReadingVisibility() {
  if (!flashcardSession) return;
  flashcardSession.hideReading = !flashcardSession.hideReading;
  renderApp();
}

function gradeCurrentCard(grade) {
  if (typeof fcProState !== "undefined" && fcProState.active && typeof gradeCardWithSRS === "function") {
    gradeCardWithSRS(grade);
    return;
  }
  if (!flashcardSession) return;
  const word = flashcardSession.list[flashcardSession.index];
  applySRS(word, grade);

  flashcardSession.index++;
  flashcardSession.flipped = false;
  renderApp();

  if (flashcardSession.mode === "listen" && flashcardSession.index < flashcardSession.list.length) {
    speakText(flashcardSession.list[flashcardSession.index].word, flashcardSession.list[flashcardSession.index].lang);
  }
}

function endFlashcardSession() {
  if (typeof fcProState !== "undefined") {
    fcProState.active = false;
  }
  flashcardSession = null;
  renderApp();
}

// Pronunciation handlers
function selectPronWord(id) { selectedPronWordId = id; renderApp(); }
function toggleVoiceRecorderModal(wordId) { selectPronWord(wordId); navigate("pron"); }

// Quiz handlers
function startQuizSession() {
  const type = document.getElementById("quizTypeSelect").value;
  const lang = document.getElementById("quizLangSelect").value;
  const count = parseInt(document.getElementById("quizCountSelect").value) || 10;

  let pool = appState.words.filter(w => lang === "all" || w.lang === lang || w.lang === "tri");
  if (pool.length < 4) {
    showToast("Bạn cần có ít nhất 4 từ vựng trong sổ để tạo bài kiểm tra!");
    return;
  }

  pool.sort(() => Math.random() - 0.5);
  quizState = {
    type: type,
    questions: pool.slice(0, count),
    index: 0,
    score: 0,
    wrongList: [],
    answered: false,
    userAnswer: null
  };
  renderApp();
}

function handleAnswerMC(selected) {
  if (quizState.answered) return;
  quizState.answered = true;
  quizState.userAnswer = selected;
  const currentW = quizState.questions[quizState.index];

  if (selected === currentW.mean) {
    quizState.score++;
    showToast("Chính xác! 🌟");
  } else {
    quizState.wrongList.push(currentW);
    showToast("Chưa đúng rồi! Cố lên nhé ☁️");
  }
  renderApp();
}

function handleAnswerWrite() {
  const input = document.getElementById("writeInput");
  if (!input) return;
  const val = input.value.trim().toLowerCase();
  if (!val) return;

  quizState.answered = true;
  quizState.userAnswer = val;
  const currentW = quizState.questions[quizState.index];

  if (val === currentW.word.toLowerCase()) {
    quizState.score++;
    showToast("Xuất sắc! Bạn viết rất chuẩn ⭐");
  } else {
    quizState.wrongList.push(currentW);
    showToast("Sai chính tả một chút rồi 🌸");
  }
  renderApp();
}

function handleSelfCheck(isCorrect) {
  quizState.answered = true;
  const currentW = quizState.questions[quizState.index];
  if (isCorrect) quizState.score++;
  else quizState.wrongList.push(currentW);
  nextQuizQuestion();
}

function nextQuizQuestion() {
  quizState.index++;
  quizState.answered = false;
  quizState.userAnswer = null;
  renderApp();
}

function restartQuiz() { quizState = null; renderApp(); }
function exitQuiz() { quizState = null; renderApp(); }

// Calendar detail
function showDayDetail(dateStr) {
  const dueOnDay = appState.words.filter(w => w.due === dateStr);
  const logged = appState.logs[dateStr] || 0;
  alert(`Ngày ${dateStr}:\n- Đã thực hiện ${logged} lượt ôn tập.\n- Có ${dueOnDay.length} từ vựng hẹn ngày này.`);
}

// Cài đặt, kiểm tra Gemini Key, xuất nhập JSON / CSV
function handleSettingChange(key, val, silent = false) {
  appState.settings[key] = typeof val === "string" ? val.trim() : val;
  if (key === "theme") applyTheme();
  saveDatabase();
  if (!silent) showToast("Đã lưu thiết lập! ✨");
}

async function testGeminiKey() {
  const key = appState.settings.geminiKey?.trim();
  if (!key) {
    showToast("Vui lòng dán Gemini API Key vào ô trước!");
    return;
  }
  showToast("⏳ Đang kiểm tra kết nối với Gemini AI...");
  try {
    const res = await fetchFromGeminiAI("你好", key);
    if (res && res.mean) {
      showToast(`✅ Kết nối thành công! Đã nhận dữ liệu từ Gemini: "${res.mean}"`);
    } else {
      showToast("⚠️ Key phản hồi nhưng dữ liệu chưa chuẩn.");
    }
  } catch (err) {
    showToast("❌ Kết nối thất bại! Bạn kiểm tra lại API Key xem đã copy đúng hết chưa.");
  }
}

function exportDataJSON() {
  const jsonStr = JSON.stringify(appState, null, 2);
  downloadBlob(new Blob([jsonStr], { type: "application/json" }), `MY_VOCAB_BOOK_${getTodayDateString(0)}.json`);
  showToast("Đã xuất file sao lưu JSON thành công!");
}

function exportDataCSV() {
  if (!appState.words.length) { showToast("Chưa có từ vựng để xuất."); return; }

  const headers = ["ID", "Ngôn ngữ", "Từ vựng", "Phiên âm", "Hán Việt", "Từ loại", "Nghĩa tiếng Việt", "Nghĩa ngoại ngữ", "Ví dụ", "Dịch ví dụ", "Đồng nghĩa", "Trái nghĩa", "Ghi chú", "Chủ đề", "Cấp độ", "Nguồn", "Đã thuộc", "Hẹn ôn"];
  
  const rows = appState.words.map(w => [
    w.id, w.lang,
    `"${(w.word || "").replace(/"/g, '""')}"`,
    `"${(w.read || w.readEn || "").replace(/"/g, '""')}"`,
    `"${(w.hv || "").replace(/"/g, '""')}"`,
    `"${(w.pos || "").replace(/"/g, '""')}"`,
    `"${(w.mean || "").replace(/"/g, '""')}"`,
    `"${(w.other || "").replace(/"/g, '""')}"`,
    `"${(w.ex || "").replace(/"/g, '""')}"`,
    `"${(w.exMean || "").replace(/"/g, '""')}"`,
    `"${(w.syn || "").replace(/"/g, '""')}"`,
    `"${(w.ant || "").replace(/"/g, '""')}"`,
    `"${(w.note || "").replace(/"/g, '""')}"`,
    `"${(w.topic || "").replace(/"/g, '""')}"`,
    `"${(w.level || "").replace(/"/g, '""')}"`,
    `"${(w.source || "Thêm thủ công").replace(/"/g, '""')}"`,
    w.done ? "Có" : "Chưa",
    w.due || ""
  ]);

  const csvContent = "\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
  downloadBlob(new Blob([csvContent], { type: "text/csv;charset=utf-8;" }), `MY_VOCAB_BOOK_${getTodayDateString(0)}.csv`);
  showToast("Đã xuất file CSV chuẩn mở được trên Microsoft Excel!");
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function triggerImportJSON() { 
  const input = document.getElementById("importJsonInput");
  if (input) input.click(); 
}

/* ==================== HỖ TRỢ IMPORT DẠNG MẢNG & TỰ ĐỘNG BỔ SUNG THÔNG TIN ==================== */
function handleImportJSON(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    try {
      let data = JSON.parse(event.target.result);
      let rawList = [];

      // Nhận diện mảng thuần [...] như file tu-vung-import (1).json
      if (Array.isArray(data)) {
        rawList = data;
      } else if (data && Array.isArray(data.words)) {
        rawList = data.words;
        if (data.logs) Object.assign(appState.logs, data.logs);
        if (data.quizHistory) appState.quizHistory = data.quizHistory;
        if (Array.isArray(data.collections)) {
          data.collections.forEach(col => {
            if (!appState.collections.some(c => c.id === col.id)) {
              appState.collections.push(col);
            }
          });
        }
        if (data.settings) Object.assign(appState.settings, data.settings);
      } else {
        showToast("File không đúng cấu trúc danh sách từ vựng JSON.");
        return;
      }

      let imported = 0;
      let updated = 0;
      const today = getTodayDateString(0);

      rawList.forEach(item => {
        if (!item || !item.word) return;

        const existingIdx = appState.words.findIndex(w =>
          (item.id && w.id === item.id) ||
          (w.lang === (item.lang || "zh") && w.word.toLowerCase() === item.word.toLowerCase())
        );

        // Chuẩn hóa dữ liệu (bỏ qua chữ Hán phồn thể theo đúng yêu cầu)
        const normalized = {
          id: item.id || ("w_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
          lang: item.lang || "zh",
          word: item.word.trim(),
          read: item.read || "",
          hv: item.hv || "",
          pos: item.pos || "",
          mean: item.mean || "",
          other: item.other || "",
          ex: item.ex || "",
          exRead: item.exRead || "",
          exMean: item.exMean || "",
          syn: item.syn || "",
          ant: item.ant || "",
          colloc: item.colloc || "",
          fam: item.fam || "",
          phr: item.phr || "",
          topic: item.topic || "Giao tiếp hằng ngày",
          level: item.level || "",
          source: item.source || ((Array.isArray(item.tags) && item.tags.includes("ai-conversation")) ? "AI Conversation" : "Import JSON"),
          tags: Array.isArray(item.tags) ? item.tags : (item.tags ? [item.tags] : []),
          note: item.note || "",
          hard: Boolean(item.hard),
          hardReason: item.hardReason || "",
          collectionIds: Array.isArray(item.collectionIds) ? item.collectionIds : [],
          lastStudied: item.lastStudied || "",
          ease: item.ease || 2.5,
          interval: item.interval || 0,
          due: item.due || today,
          reviews: item.reviews || 0,
          lapses: item.lapses || 0,
          done: item.done || false,
          fav: item.fav || false,
          createdAt: item.at || item.createdAt || today
        };

        if (existingIdx !== -1) {
          appState.words[existingIdx] = Object.assign(appState.words[existingIdx], normalized);
          updated++;
        } else {
          appState.words.push(normalized);
          imported++;
        }
      });

      // TỰ ĐỘNG ĐIỀN CÁC Ô CÒN THIẾU QUA HSK DICTIONARY
      if (typeof autoEnrichMissingVocab === "function") {
        const enriched = autoEnrichMissingVocab(appState.words);
        if (enriched > 0) {
          showToast(`Đã tự động bổ sung thông tin cho ${enriched} từ vựng! 🌸`);
        }
      }

      saveDatabase();
      renderApp();
      showToast(`Đã nạp xong: thêm mới ${imported} từ, cập nhật ${updated} từ! ✨`);
    } catch (err) {
      console.error(err);
      showToast("Lỗi đọc file JSON. Hãy kiểm tra lại file của bạn.");
    }
  };
  reader.readAsText(file);
  e.target.value = "";
}

// Nút "✨ Tự động điền HSK" hoặc "✨ Tự động điền ngay" (kết hợp Offline + Gemini AI theo lô)
async function triggerManualEnrich() {
  if (isBatchEnriching) {
    isBatchEnriching = false;
    enrichProgressText = "";
    renderApp();
    showToast("⏹ Đã tạm dừng quá trình tự động điền.");
    return;
  }

  // 1. Bổ sung offline tức thì trước
  if (typeof autoEnrichMissingVocab === "function") {
    autoEnrichMissingVocab(appState.words);
    saveDatabase();
  }

  // 2. Lọc các từ vẫn đang thiếu nghĩa / thiếu ví dụ chuẩn
  const todoList = appState.words.filter(w => typeof isWordIncomplete === "function" && isWordIncomplete(w));

  if (!todoList.length) {
    renderApp();
    showToast("🎉 Tuyệt vời! Toàn bộ từ vựng trong sổ của bạn đều đã đầy đủ thông tin!");
    return;
  }

  const key = appState.settings?.geminiKey?.trim();
  if (!key) {
    renderApp();
    showToast(`Còn ${todoList.length} từ cần điền. Hãy dán Gemini API Key vào mục Cài đặt để tự động điền toàn bộ nhé!`);
    return;
  }

  // 3. Chạy Gemini AI theo từng lô 15 từ/lần
  isBatchEnriching = true;
  let processed = 0;
  const BATCH_SIZE = 15;

  for (let i = 0; i < todoList.length; i += BATCH_SIZE) {
    if (!isBatchEnriching) break;

    const batch = todoList.slice(i, i + BATCH_SIZE);
    enrichProgressText = `${processed}/${todoList.length}`;
    renderApp();

    try {
      const results = await fetchBatchFromGeminiAI(batch.map(x => x.word), key);
      if (Array.isArray(results)) {
        const mapByWord = {};
        results.forEach(item => {
          if (item && item.word) mapByWord[item.word.trim()] = item;
        });

        batch.forEach((w, idx) => {
          const info = mapByWord[w.word.trim()] || results[idx];
          if (info && info.mean) {
            w.read = info.read || getExactPinyin(w.word);
            w.hv = w.hv || info.hv || "";
            w.pos = (!w.pos || w.pos === "Từ vựng" || w.pos === "Từ vựng HSK") ? (info.pos || "") : w.pos;
            w.mean = info.mean;
            w.other = (!w.other || w.other === "HSK vocabulary" || w.other === "vocabulary word") ? (info.other || "") : w.other;
            if (!w.level && info.level) w.level = info.level.replace("HSK 7-9", "HSK 7–9");
            w.ex = info.ex || "";
            w.exRead = info.exRead || getExactPinyin(info.ex || "");
            w.exMean = info.exMean || "";
            w.syn = w.syn || info.syn || "";
            w.ant = w.ant || info.ant || "";
            w.colloc = w.colloc || info.colloc || "";
            w.topic = w.topic || info.topic || "Giao tiếp hằng ngày";
            w.tags = Array.isArray(info.tags) && info.tags.length ? info.tags : (w.tags || []);
            w.note = w.note || info.note || "";
            delete w.trad;
          }
        });
      }
      processed += batch.length;
      saveDatabase();
      await new Promise(r => setTimeout(r, 1200));
    } catch (err) {
      if (err.message === "INVALID_KEY") {
        showToast("❌ Gemini API Key không hợp lệ! Vui lòng kiểm tra lại trong Cài đặt.");
        isBatchEnriching = false;
        break;
      }
      console.warn("Lỗi ở lô này, đang thử tiếp...", err);
      await new Promise(r => setTimeout(r, 3000));
    }
  }

  isBatchEnriching = false;
  enrichProgressText = "";
  saveDatabase();
  renderApp();
  showToast(`🎉 Đã bổ sung hoàn tất dữ liệu cho ${processed} từ vựng bằng Gemini AI!`);
}

/* ==================== TỰ ĐỘNG BỔ SUNG KHI NHẬP TỪ MỚI / SỬA TỪ (TRUNG & ANH) ==================== */
async function autoFillChineseFormIfEmpty() { return autoFillFormIfEmpty("zh"); }
async function triggerSingleChineseAutoFill(force = false) { return triggerSingleAutoFill("zh", force); }

async function autoFillFormIfEmpty(lang) {
  const form = document.getElementById("vocabForm");
  if (!form) return;
  const wordVal = form.elements.word?.value.trim();
  const meanVal = form.elements.mean?.value.trim();
  const readVal = form.elements.read?.value.trim();

  if (wordVal && !meanVal && !readVal) {
    await triggerSingleAutoFill(lang, false);
  }
}

async function triggerSingleAutoFill(lang, force = false) {
  const form = document.getElementById("vocabForm");
  const btn = document.getElementById(lang === "en" ? "btnAutoFillEn" : "btnAutoFillZh");
  if (!form) return;

  const wordVal = form.elements.word?.value.trim();
  if (!wordVal) {
    showToast("Vui lòng nhập từ vựng trước nhé!");
    return;
  }

  if (btn) {
    btn.disabled = true;
    btn.textContent = "⏳ Đang tra...";
  }

  try {
    if (lang === "en" && typeof lookupSingleEnglishWord !== "function") {
      showToast("Chưa tìm thấy hàm tra cứu Tiếng Anh trong js/hskDictionary.js.");
      return;
    }
    if (lang !== "en" && typeof lookupSingleChineseWord !== "function") {
      showToast("Chưa tìm thấy hàm tra cứu Tiếng Trung trong js/hskDictionary.js.");
      return;
    }

    const info = lang === "en"
      ? await lookupSingleEnglishWord(wordVal)
      : await lookupSingleChineseWord(wordVal, force);

    if (!info) {
      showToast("Không tìm thấy thông tin cho từ này.");
      return;
    }

    const fields = ["read", "hv", "pos", "mean", "other", "level", "ex", "exRead", "exMean", "syn", "ant", "colloc", "fam", "phr", "topic", "note"];
    fields.forEach(key => {
      const el = form.elements[key];
      if (el && info[key]) {
        let val = String(info[key]);
        if (key === "level" && typeof normalizeVocabLevel === "function") {
          val = normalizeVocabLevel(val, lang);
        }
        if (!el.value.trim() || (!editingWordId && force)) {
          if (val) el.value = val;
        }
      }
    });

    if (form.elements.tags && Array.isArray(info.tags) && info.tags.length) {
      if (!form.elements.tags.value.trim()) {
        form.elements.tags.value = info.tags.join(", ");
      }
    }

    showToast(`✨ Đã tự động bổ sung các trường còn thiếu cho "${wordVal}"!`);
  } catch (err) {
    console.error(err);
    showToast("Có lỗi khi tra cứu tự động.");
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "✨ Điền";
    }
  }
}

function handleResetDatabase() {
  if (confirm("CẢNH BÁO: Bạn có thực sự muốn xóa sạch toàn bộ dữ liệu từ vựng không?")) {
    if (confirm("Hành động này không thể hoàn tác. Bạn đã xuất sao lưu chưa?")) {
      appState.words = [];
      appState.logs = {};
      appState.quizHistory = [];
      appState.collections = [];
      appState.bookPrefs = null;
      saveDatabase();
      renderApp();
      showToast("Đã làm mới dữ liệu sổ từ vựng!");
    }
  }
}

// Global search input listener
document.addEventListener("DOMContentLoaded", () => {
  const searchInput = document.getElementById("globalSearch");
  if (searchInput) {
    searchInput.addEventListener("input", function(e) {
      currentSearch = e.target.value;
      if (currentTab !== "book") {
        currentTab = "book";
        document.querySelectorAll(".nav-item").forEach(el => {
          el.classList.toggle("active", el.dataset.nav === "book");
        });
      }
      renderApp();
    });
  }
});

// Phím tắt bàn phím (Hỗ trợ Flashcard Pro: Phím Space để lật thẻ, phím 1, 2, 3, 4 để chấm điểm SRS)
window.addEventListener("keydown", (e) => {
  if (currentTab === "flash") {
    // 1. Nếu đang học phiên Flashcard Pro
    if (typeof fcProState !== "undefined" && fcProState.active) {
      // Bỏ qua phím tắt nếu người dùng đang nhập chữ trong ô input hoặc textarea
      const tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea") return;

      if (e.code === "Space") {
        e.preventDefault();
        if (typeof toggleFlipFlashcardPro === "function") toggleFlipFlashcardPro();
      } else if (e.key === "1") {
        if (typeof gradeCardWithSRS === "function") gradeCardWithSRS(0);
      } else if (e.key === "2") {
        if (typeof gradeCardWithSRS === "function") gradeCardWithSRS(1);
      } else if (e.key === "3") {
        if (typeof gradeCardWithSRS === "function") gradeCardWithSRS(2);
      } else if (e.key === "4") {
        if (typeof gradeCardWithSRS === "function") gradeCardWithSRS(3);
      }
    }
    // 2. Fallback cho phiên Flashcard cơ bản
    else if (flashcardSession) {
      if (e.code === "Space") {
        e.preventDefault();
        toggleFlipFlashcard();
      } else if (e.key === "1") gradeCurrentCard(0);
      else if (e.key === "2") gradeCurrentCard(1);
      else if (e.key === "3") gradeCurrentCard(2);
      else if (e.key === "4") gradeCurrentCard(3);
    }
  }
});

// Khởi chạy ứng dụng
window.addEventListener("DOMContentLoaded", () => {
  loadDatabase();
  applyTheme();
  renderApp();
});