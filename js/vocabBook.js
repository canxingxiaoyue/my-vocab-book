/* ==================== NÂNG CẤP SỔ TỪ VỰNG TOÀN NĂNG – MY VOCAB BOOK ==================== */

const COLLECTION_ICONS = ["📚", "🌸", "⭐", "🔥", "💼", "✈️", "🎓", "📖", "💬", "🧠", "🎯", "🦋"];
const COLLECTION_COLORS = ["#DCEFFD", "#E8F8F0", "#FFF3E0", "#FDF0F2", "#F3E5F5", "#FFF9C4"];

let bookSelectedIds = {};
let bookMultiSelectMode = false;
let bookPageLimit = 50;
let bookSearchSuggestionsOpen = false;
let bookCollectionModal = null; // { mode: 'create'|'rename'|'assign', colId?, wordIds?: [] }
let bookHardModalWordId = null;
let bookImportPreview = null; // { fileName, rows: [...], dupMode: 'skip'|'merge'|'overwrite', missingCount, dupCount }

/* ==================== KHỞI TẠO & LƯU TÙY CHỌN BỘ LỌC / SẮP XẾP ==================== */
function getBookPrefs() {
  if (!appState.bookPrefs) {
    appState.bookPrefs = {
      category: "all",
      lang: "all",
      levels: [],
      status: "all",
      topic: "all",
      pos: "all",
      source: "all",
      dateRange: "all",
      hasExample: "all",
      hasPron: "all",
      collectionId: "all",
      sortBy: "newest",
      sortDir: "desc",
      viewMode: "list",
      showAdvancedFilters: false,
      showStatsChart: true
    };
  }
  return appState.bookPrefs;
}

function getCollections() {
  if (!Array.isArray(appState.collections)) {
    appState.collections = [];
  }
  return appState.collections;
}

function updateBookPref(key, value, resetPage = true) {
  const prefs = getBookPrefs();
  prefs[key] = value;
  if (resetPage) bookPageLimit = 50;
  saveDatabase();
  renderApp();
}

function resetAllBookFilters() {
  const prefs = getBookPrefs();
  prefs.category = "all";
  prefs.lang = "all";
  prefs.levels = [];
  prefs.status = "all";
  prefs.topic = "all";
  prefs.pos = "all";
  prefs.source = "all";
  prefs.dateRange = "all";
  prefs.hasExample = "all";
  prefs.hasPron = "all";
  prefs.collectionId = "all";
  currentSearch = "";
  const gSearch = document.getElementById("globalSearch");
  if (gSearch) gSearch.value = "";
  bookPageLimit = 50;
  saveDatabase();
  renderApp();
  showToast("Đã xóa toàn bộ bộ lọc!");
}

/* ==================== CHUẨN HÓA TÌM KIẾM KHÔNG DẤU THANH & TIẾNG VIỆT ==================== */
function normalizeSearchText(str) {
  if (!str) return "";
  return String(str)
    .toLowerCase()
    .replace(/[āáǎà]/g, "a")
    .replace(/[ēéěè]/g, "e")
    .replace(/[īíǐì]/g, "i")
    .replace(/[ōóǒò]/g, "o")
    .replace(/[ūúǔùǖǘǚǜü]/g, "u")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();
}

function getWordSourceLabel(w) {
  if (w.source && w.source.trim()) return w.source.trim();
  if ((w.tags || []).includes("ai-conversation")) return "AI Conversation";
  return "Thêm thủ công";
}

function getWordLevelKey(w) {
  const lv = String(w.level || "").trim();
  if (!lv) return "unclassified";
  return lv.replace("HSK 7-9", "HSK 7–9");
}

function getLevelSortRank(w) {
  const lv = getWordLevelKey(w);
  const map = {
    "HSK 1": 1, "HSK 2": 2, "HSK 3": 3, "HSK 4": 4, "HSK 5": 5, "HSK 6": 6, "HSK 7–9": 7,
    "A1": 11, "A2": 12, "B1": 13, "B2": 14, "C1": 15, "C2": 16
  };
  return map[lv] || 999;
}

function isWordHard(w) {
  return Boolean(w.hard || (w.lapses || 0) >= 2);
}

function getWordStudyStatus(w) {
  if (w.done) return "done";
  if ((w.reviews || 0) > 0) return "learning";
  return "unlearned";
}

/* ==================== TÍNH TOÁN DANH MỤC NHANH & THỐNG KÊ THỰC TẾ ==================== */
function computeBookAnalytics() {
  const today = getTodayDateString(0);
  const d7 = getTodayDateString(-7);
  const d30 = getTodayDateString(-30);
  const cols = getCollections();

  const counts = {
    all: appState.words.length,
    recent_added: 0,
    recent_today: 0,
    recent_7d: 0,
    recent_30d: 0,
    fav: 0,
    due: 0,
    unlearned: 0,
    learning: 0,
    hard: 0,
    done: 0,
    recent_studied: 0,
    ai_conv: 0,
    collections: 0,
    zhTotal: 0,
    enTotal: 0,
    unclassified: 0
  };

  const levelCounts = {
    "HSK 1": 0, "HSK 2": 0, "HSK 3": 0, "HSK 4": 0, "HSK 5": 0, "HSK 6": 0, "HSK 7–9": 0,
    "A1": 0, "A2": 0, "B1": 0, "B2": 0, "C1": 0, "C2": 0,
    "unclassified": 0
  };

  const allTopics = new Set(DEFAULT_TOPICS);
  const allPos = new Set();
  const allSources = new Set(["Thêm thủ công", "AI Conversation", "Import Excel/CSV", "Import JSON"]);

  appState.words.forEach(w => {
    const created = w.createdAt || "";
    if (created === today) counts.recent_today++;
    if (created >= d7) { counts.recent_7d++; counts.recent_added++; }
    if (created >= d30) counts.recent_30d++;
    if (w.fav) counts.fav++;
    if (!w.due || w.due <= today) counts.due++;

    const st = getWordStudyStatus(w);
    counts[st]++;
    if (isWordHard(w)) counts.hard++;
    if (w.lastStudied && w.lastStudied >= d7) counts.recent_studied++;

    const src = getWordSourceLabel(w);
    allSources.add(src);
    if (src === "AI Conversation") counts.ai_conv++;

    if (Array.isArray(w.collectionIds) && w.collectionIds.some(cid => cols.some(c => c.id === cid))) {
      counts.collections++;
    }

    if (w.lang === "zh" || w.lang === "tri") counts.zhTotal++;
    if (w.lang === "en" || w.lang === "tri") counts.enTotal++;

    const lvKey = getWordLevelKey(w);
    if (lvKey === "unclassified") counts.unclassified++;
    if (levelCounts[lvKey] !== undefined) levelCounts[lvKey]++;

    if (w.topic && w.topic.trim()) allTopics.add(w.topic.trim());
    if (w.pos && w.pos.trim()) allPos.add(w.pos.trim());
  });

  return {
    counts,
    levelCounts,
    topics: Array.from(allTopics),
    posList: Array.from(allPos),
    sources: Array.from(allSources)
  };
}

function matchesSearchQuery(w, rawQuery) {
  if (!rawQuery) return true;
  const q = normalizeSearchText(rawQuery);
  const qNoSpace = q.replace(/\s+/g, "");

  const fields = [
    w.word, w.trad, w.wordEn,
    w.read, w.readEn, w.hv,
    w.mean, w.other,
    w.ex, w.exRead, w.exMean,
    w.topic, w.pos,
    ...(w.tags || [])
  ];

  return fields.some(val => {
    if (!val) return false;
    const norm = normalizeSearchText(val);
    return norm.includes(q) || (qNoSpace && norm.replace(/\s+/g, "").includes(qNoSpace));
  });
}

function getFilteredAndSortedWords() {
  const prefs = getBookPrefs();
  const today = getTodayDateString(0);
  const d7 = getTodayDateString(-7);
  const d30 = getTodayDateString(-30);

  let list = appState.words.filter(w => {
    // 1. Danh mục nhanh
    switch (prefs.category) {
      case "recent_added":
        if (prefs.dateRange === "today" && w.createdAt !== today) return false;
        else if (prefs.dateRange === "30d" && (w.createdAt || "") < d30) return false;
        else if ((prefs.dateRange === "all" || prefs.dateRange === "7d") && (w.createdAt || "") < d7) return false;
        break;
      case "fav": if (!w.fav) return false; break;
      case "due": if (w.due && w.due > today) return false; break;
      case "unlearned": if (getWordStudyStatus(w) !== "unlearned") return false; break;
      case "learning": if (getWordStudyStatus(w) !== "learning") return false; break;
      case "hard": if (!isWordHard(w)) return false; break;
      case "done": if (!w.done) return false; break;
      case "recent_studied": if (!w.lastStudied || w.lastStudied < d7) return false; break;
      case "ai_conv": if (getWordSourceLabel(w) !== "AI Conversation") return false; break;
      case "collections":
        if (prefs.collectionId !== "all") {
          if (!Array.isArray(w.collectionIds) || !w.collectionIds.includes(prefs.collectionId)) return false;
        } else {
          const validColIds = new Set(getCollections().map(c => c.id));
          if (!Array.isArray(w.collectionIds) || !w.collectionIds.some(cid => validColIds.has(cid))) return false;
        }
        break;
    }

    // 2. Bộ lọc nâng cao kết hợp đa tiêu chí
    if (prefs.lang !== "all" && w.lang !== prefs.lang) return false;

    if (Array.isArray(prefs.levels) && prefs.levels.length > 0) {
      const lvKey = getWordLevelKey(w);
      if (!prefs.levels.includes(lvKey)) return false;
    }

    if (prefs.status !== "all") {
      if (prefs.status === "due" && w.due && w.due > today) return false;
      else if (prefs.status === "hard" && !isWordHard(w)) return false;
      else if (prefs.status === "fav" && !w.fav) return false;
      else if (["unlearned", "learning", "done"].includes(prefs.status) && getWordStudyStatus(w) !== prefs.status) return false;
    }

    if (prefs.topic !== "all" && (w.topic || "") !== prefs.topic) return false;
    if (prefs.pos !== "all" && (w.pos || "") !== prefs.pos) return false;
    if (prefs.source !== "all" && getWordSourceLabel(w) !== prefs.source) return false;

    if (prefs.dateRange !== "all" && prefs.category !== "recent_added") {
      if (prefs.dateRange === "today" && w.createdAt !== today) return false;
      if (prefs.dateRange === "7d" && (w.createdAt || "") < d7) return false;
      if (prefs.dateRange === "30d" && (w.createdAt || "") < d30) return false;
    }

    if (prefs.hasExample === "has_ex" && !(w.ex && w.ex.trim())) return false;
    if (prefs.hasExample === "no_ex" && (w.ex && w.ex.trim())) return false;

    const hasPron = Boolean((w.read && w.read.trim()) || (w.readEn && w.readEn.trim()));
    if (prefs.hasPron === "has_pron" && !hasPron) return false;
    if (prefs.hasPron === "no_pron" && hasPron) return false;

    if (prefs.collectionId !== "all" && prefs.category !== "collections") {
      if (!Array.isArray(w.collectionIds) || !w.collectionIds.includes(prefs.collectionId)) return false;
    }

    // 3. Tìm kiếm thông minh (có hỗ trợ không dấu Pinyin & tiếng Việt)
    if (currentSearch && !matchesSearchQuery(w, currentSearch)) return false;

    return true;
  });

  // 4. Sắp xếp (Sort)
  const dir = prefs.sortDir === "asc" ? 1 : -1;
  list.sort((a, b) => {
    switch (prefs.sortBy) {
      case "oldest":
        return (a.createdAt || "").localeCompare(b.createdAt || "") * (prefs.sortDir === "desc" ? 1 : -1);
      case "az":
        return (a.word || "").localeCompare(b.word || "") * (prefs.sortDir === "desc" ? -1 : 1);
      case "za":
        return (b.word || "").localeCompare(a.word || "") * (prefs.sortDir === "desc" ? -1 : 1);
      case "level_asc": {
        const ra = getLevelSortRank(a), rb = getLevelSortRank(b);
        if (ra === 999 && rb !== 999) return 1;
        if (rb === 999 && ra !== 999) return -1;
        return ra - rb;
      }
      case "level_desc": {
        const ra = getLevelSortRank(a), rb = getLevelSortRank(b);
        if (ra === 999 && rb !== 999) return 1;
        if (rb === 999 && ra !== 999) return -1;
        return rb - ra;
      }
      case "difficulty": {
        const da = (isWordHard(a) ? 100 : 0) + (a.lapses || 0) * 5 - (a.ease || 2.5);
        const db = (isWordHard(b) ? 100 : 0) + (b.lapses || 0) * 5 - (b.ease || 2.5);
        return (da - db) * dir;
      }
      case "lapses":
        return ((a.lapses || 0) - (b.lapses || 0)) * dir;
      case "due":
        return (a.due || "9999-99-99").localeCompare(b.due || "9999-99-99") * dir;
      case "frequency":
        return ((a.reviews || 0) - (b.reviews || 0)) * dir;
      case "last_studied":
        return (a.lastStudied || "").localeCompare(b.lastStudied || "") * dir;
      case "newest":
      default:
        return (a.createdAt || "").localeCompare(b.createdAt || "") * dir;
    }
  });

  return list;
}

/* ==================== RENDER TRANG SỔ TỪ VỰNG TOÀN NĂNG ==================== */
function renderVocabBookView() {
  const prefs = getBookPrefs();
  const cols = getCollections();
  const { counts, levelCounts, topics, posList, sources } = computeBookAnalytics();
  const filtered = getFilteredAndSortedWords();
  const visibleItems = filtered.slice(0, bookPageLimit);

  const emptyCount = appState.words.filter(w =>
    typeof isWordIncomplete === "function" ? isWordIncomplete(w) : (!w.mean || !w.read)
  ).length;
  const running = typeof isBatchEnriching !== "undefined" && isBatchEnriching;
  const progTxt = typeof enrichProgressText !== "undefined" && enrichProgressText ? ` (${enrichProgressText})` : "";

  const categories = [
    { id: "all", label: "📚 Tất cả", count: counts.all },
    { id: "recent_added", label: "🆕 Mới thêm", count: counts.recent_added },
    { id: "fav", label: "⭐ Yêu thích", count: counts.fav },
    { id: "due", label: "🔔 Đến hạn ôn", count: counts.due },
    { id: "unlearned", label: "🌱 Chưa học", count: counts.unlearned },
    { id: "learning", label: "📖 Đang học", count: counts.learning },
    { id: "hard", label: "🔥 Từ khó", count: counts.hard },
    { id: "done", label: "✅ Đã thuộc", count: counts.done },
    { id: "recent_studied", label: "🕒 Học gần đây", count: counts.recent_studied },
    { id: "ai_conv", label: "💬 AI Conversation", count: counts.ai_conv },
    { id: "collections", label: "🗂️ Bộ sưu tập", count: counts.collections }
  ];

  const zhLevels = ["HSK 1", "HSK 2", "HSK 3", "HSK 4", "HSK 5", "HSK 6", "HSK 7–9"];
  const enLevels = ["A1", "A2", "B1", "B2", "C1", "C2"];
  const selectedCount = Object.keys(bookSelectedIds).filter(id => bookSelectedIds[id]).length;

  return `
    <!-- PHẦN ĐẦU -->
    <div class="page-title">
      <div>
        <h1>📒 Sổ Từ Vựng Toàn Năng <span class="tag-chip level" style="font-size: 14px;">${counts.all} từ</span></h1>
        <div class="page-sub">Quản lý thông minh Tiếng Trung, Tiếng Anh, Ba ngôn ngữ & Bộ sưu tập cá nhân.</div>
      </div>
      <div style="display: flex; gap: 8px; flex-wrap: wrap;">
        <button class="btn ${running ? 'btn-danger' : 'btn-secondary'}" onclick="triggerManualEnrich()">
          ${running ? `⏹ Dừng bổ sung AI${progTxt}` : '✨ Tự động điền HSK'}
        </button>
        <button class="btn btn-secondary" onclick="triggerImportSpreadsheet()">📥 Nhập Excel/CSV</button>
        <input type="file" id="importExcelCsvInput" accept=".xlsx,.xls,.csv" style="display: none;" onchange="handleSpreadsheetFileSelect(event)">
        <button class="btn btn-primary" onclick="navigate('add')">➕ Thêm từ mới</button>
      </div>
    </div>

    ${emptyCount > 0 ? `
      <div class="cute-card" style="background: var(--powder-blue); border-color: var(--sky-blue); display: flex; justify-content: space-between; align-items: center; padding: 12px 18px; margin-bottom: 14px; flex-wrap: wrap; gap: 10px;">
        <div>
          <b style="color: var(--navy-blue); font-size: 14.5px;">
            ${running ? `⏳ Đang dùng Gemini AI bổ sung đầy đủ từ điển${progTxt}...` : `💡 Có ${emptyCount} từ chưa có đầy đủ Pinyin, Nghĩa hoặc Ví dụ chuẩn!`}
          </b>
        </div>
        <button class="btn ${running ? 'btn-danger' : 'btn-primary'} btn-sm" onclick="triggerManualEnrich()">
          ${running ? '⏹ Dừng ngay' : '✨ Tự động điền ngay'}
        </button>
      </div>
    ` : ''}

    <!-- KHU VỰC THỐNG KÊ NHỎ & BIỂU ĐỒ THEO CẤP ĐỘ -->
    <div class="cute-card" style="padding: 14px 18px; margin-bottom: 14px;">
      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
        <div style="display: flex; gap: 12px; flex-wrap: wrap; font-size: 13px; font-weight: 700;">
          <span>🇨🇳 Trung: <b>${counts.zhTotal}</b></span>
          <span>🇬🇧 Anh: <b>${counts.enTotal}</b></span>
          <span>❔ Chưa phân cấp: <b>${counts.unclassified}</b></span>
          <span style="color: var(--success);">✅ Đã thuộc: <b>${counts.done}</b></span>
          <span style="color: var(--warning);">🔔 Cần ôn: <b>${counts.due}</b></span>
          <span style="color: var(--danger);">🔥 Từ khó: <b>${counts.hard}</b></span>
        </div>
        <button class="btn btn-outline btn-sm" onclick="updateBookPref('showStatsChart', !getBookPrefs().showStatsChart, false)">
          ${prefs.showStatsChart ? '🔼 Ẩn biểu đồ cấp độ' : '📊 Xem biểu đồ cấp độ'}
        </button>
      </div>

      ${prefs.showStatsChart ? renderLevelStatsChart(levelCounts) : ''}
    </div>

    <!-- THANH DANH MỤC NHANH (11 DANH MỤC) -->
    <div class="book-category-strip">
      ${categories.map(c => `
        <button class="book-cat-pill ${prefs.category === c.id ? 'active' : ''}" onclick="selectBookCategory('${c.id}')">
          <span>${c.label}</span>
          <span class="book-cat-badge">${c.count}</span>
        </button>
      `).join("")}
    </div>

    <!-- SUB-BAR KHI ĐANG XEM MỤC "MỚI THÊM" -->
    ${prefs.category === "recent_added" ? `
      <div class="cute-card" style="padding: 12px 16px; margin-bottom: 12px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; background: var(--light-blue);">
        <b style="font-size: 13px; color: var(--navy-blue);">🕒 Thống kê từ mới:</b>
        <button class="filter-tab ${prefs.dateRange === 'today' ? 'active' : ''}" onclick="updateBookPref('dateRange', 'today')">Hôm nay (${counts.recent_today})</button>
        <button class="filter-tab ${prefs.dateRange === '7d' || prefs.dateRange === 'all' ? 'active' : ''}" onclick="updateBookPref('dateRange', '7d')">7 ngày gần nhất (${counts.recent_7d})</button>
        <button class="filter-tab ${prefs.dateRange === '30d' ? 'active' : ''}" onclick="updateBookPref('dateRange', '30d')">Trong tháng (${counts.recent_30d})</button>
      </div>
    ` : ''}

    <!-- KHU VỰC QUẢN LÝ BỘ SƯU TẬP CÁ NHÂN KHI CHỌN TAB BỘ SƯU TẬP -->
    ${prefs.category === "collections" ? renderCollectionsBar(cols) : ''}

    <!-- TÌM KIẾM THÔNG MINH TRONG SỔ + GỢI Ý TỪ -->
    <div class="cute-card" style="padding: 14px 18px; margin-bottom: 14px; position: relative;">
      <div style="display: flex; gap: 10px; flex-wrap: wrap; align-items: center;">
        <div style="position: relative; flex: 1; min-width: 240px;">
          <input id="bookLocalSearch" type="text" class="form-control" value="${escapeHtml(currentSearch)}"
            placeholder="🔍 Tìm chữ Hán, Pinyin (không dấu thanh cũng được), IPA, tiếng Anh, nghĩa Việt, ví dụ, tag..."
            oninput="handleBookSearchInput(this.value)"
            onfocus="bookSearchSuggestionsOpen=true; renderBookSuggestions();"
            onblur="setTimeout(()=>{bookSearchSuggestionsOpen=false; renderBookSuggestions();}, 200)">
          <div id="bookSearchSuggestions" class="book-search-suggestions"></div>
        </div>

        <button class="btn btn-secondary btn-sm" onclick="updateBookPref('showAdvancedFilters', !getBookPrefs().showAdvancedFilters, false)">
          🎛️ Bộ lọc nâng cao ${prefs.showAdvancedFilters ? '▲' : '▼'}
        </button>

        <button class="btn btn-outline btn-sm" onclick="resetAllBookFilters()">🧹 Xóa tất cả bộ lọc</button>
      </div>

      <!-- BỘ LỌC THEO CẤP ĐỘ (CHỌN NHIỀU CẤP ĐỘ) -->
      <div style="margin-top: 12px; display: flex; flex-direction: column; gap: 8px;">
        ${prefs.lang !== "en" ? `
          <div class="book-level-row">
            <span class="book-level-label">🇨🇳 HSK:</span>
            ${zhLevels.map(lv => `
              <button class="book-level-chip ${prefs.levels.includes(lv) ? 'active' : ''}" onclick="toggleBookLevelFilter('${lv}')">
                ${lv} <span>(${levelCounts[lv] || 0})</span>
              </button>
            `).join("")}
            <button class="book-level-chip ${prefs.levels.includes('unclassified') ? 'active' : ''}" onclick="toggleBookLevelFilter('unclassified')">
              Chưa phân cấp <span>(${levelCounts['unclassified'] || 0})</span>
            </button>
          </div>
        ` : ''}

        ${prefs.lang !== "zh" ? `
          <div class="book-level-row">
            <span class="book-level-label">🇬🇧 CEFR:</span>
            ${enLevels.map(lv => `
              <button class="book-level-chip ${prefs.levels.includes(lv) ? 'active' : ''}" onclick="toggleBookLevelFilter('${lv}')">
                ${lv} <span>(${levelCounts[lv] || 0})</span>
              </button>
            `).join("")}
            ${prefs.lang === "en" ? `
              <button class="book-level-chip ${prefs.levels.includes('unclassified') ? 'active' : ''}" onclick="toggleBookLevelFilter('unclassified')">
                Chưa phân cấp <span>(${levelCounts['unclassified'] || 0})</span>
              </button>
            ` : ''}
          </div>
        ` : ''}
      </div>

      <!-- BỘ LỌC NÂNG CAO (THU GỌN ĐƯỢC TRÊN MOBILE) -->
      <div class="book-adv-filters ${prefs.showAdvancedFilters ? 'open' : ''}">
        <select class="form-control btn-sm" onchange="updateBookPref('lang', this.value)">
          <option value="all" ${prefs.lang === 'all' ? 'selected' : ''}>🌐 Mọi ngôn ngữ</option>
          <option value="zh" ${prefs.lang === 'zh' ? 'selected' : ''}>🇨🇳 Tiếng Trung</option>
          <option value="en" ${prefs.lang === 'en' ? 'selected' : ''}>🇬🇧 Tiếng Anh</option>
          <option value="tri" ${prefs.lang === 'tri' ? 'selected' : ''}>🧩 Ba ngôn ngữ</option>
        </select>

        <select class="form-control btn-sm" onchange="updateBookPref('status', this.value)">
          <option value="all" ${prefs.status === 'all' ? 'selected' : ''}>📌 Mọi trạng thái</option>
          <option value="unlearned" ${prefs.status === 'unlearned' ? 'selected' : ''}>🌱 Chưa học</option>
          <option value="learning" ${prefs.status === 'learning' ? 'selected' : ''}>📖 Đang học</option>
          <option value="done" ${prefs.status === 'done' ? 'selected' : ''}>✅ Đã thuộc</option>
          <option value="due" ${prefs.status === 'due' ? 'selected' : ''}>🔔 Đến hạn ôn</option>
          <option value="hard" ${prefs.status === 'hard' ? 'selected' : ''}>🔥 Từ khó</option>
          <option value="fav" ${prefs.status === 'fav' ? 'selected' : ''}>⭐ Yêu thích</option>
        </select>

        <select class="form-control btn-sm" onchange="updateBookPref('topic', this.value)">
          <option value="all">🏷️ Mọi chủ đề</option>
          ${topics.map(t => `<option value="${escapeHtml(t)}" ${prefs.topic === t ? 'selected' : ''}>${escapeHtml(t)}</option>`).join("")}
        </select>

        <select class="form-control btn-sm" onchange="updateBookPref('pos', this.value)">
          <option value="all">🔤 Mọi từ loại</option>
          ${posList.map(p => `<option value="${escapeHtml(p)}" ${prefs.pos === p ? 'selected' : ''}>${escapeHtml(p)}</option>`).join("")}
        </select>

        <select class="form-control btn-sm" onchange="updateBookPref('source', this.value)">
          <option value="all">📥 Mọi nguồn</option>
          ${sources.map(s => `<option value="${escapeHtml(s)}" ${prefs.source === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join("")}
        </select>

        <select class="form-control btn-sm" onchange="updateBookPref('dateRange', this.value)">
          <option value="all" ${prefs.dateRange === 'all' ? 'selected' : ''}>📅 Mọi ngày thêm</option>
          <option value="today" ${prefs.dateRange === 'today' ? 'selected' : ''}>Hôm nay</option>
          <option value="7d" ${prefs.dateRange === '7d' ? 'selected' : ''}>7 ngày gần nhất</option>
          <option value="30d" ${prefs.dateRange === '30d' ? 'selected' : ''}>30 ngày gần nhất</option>
        </select>

        <select class="form-control btn-sm" onchange="updateBookPref('hasExample', this.value)">
          <option value="all" ${prefs.hasExample === 'all' ? 'selected' : ''}>📝 Ví dụ: Tất cả</option>
          <option value="has_ex" ${prefs.hasExample === 'has_ex' ? 'selected' : ''}>Đã có ví dụ</option>
          <option value="no_ex" ${prefs.hasExample === 'no_ex' ? 'selected' : ''}>Chưa có ví dụ</option>
        </select>

        <select class="form-control btn-sm" onchange="updateBookPref('hasPron', this.value)">
          <option value="all" ${prefs.hasPron === 'all' ? 'selected' : ''}>🔊 Phiên âm: Tất cả</option>
          <option value="has_pron" ${prefs.hasPron === 'has_pron' ? 'selected' : ''}>Đã có phát âm/phiên âm</option>
          <option value="no_pron" ${prefs.hasPron === 'no_pron' ? 'selected' : ''}>Chưa có phát âm</option>
        </select>

        <select class="form-control btn-sm" onchange="updateBookPref('collectionId', this.value)">
          <option value="all">🗂️ Mọi bộ sưu tập</option>
          ${cols.map(c => `<option value="${c.id}" ${prefs.collectionId === c.id ? 'selected' : ''}>${c.icon} ${escapeHtml(c.name)}</option>`).join("")}
        </select>
      </div>
    </div>

    <!-- THANH SẮP XẾP, DẠNG XEM & THAO TÁC HÀNG LOẠT -->
    <div class="cute-card" style="padding: 12px 18px; margin-bottom: 14px;">
      <div style="display: flex; gap: 10px; flex-wrap: wrap; align-items: center; justify-content: space-between;">
        <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
          <span style="font-size: 13.5px; font-weight: 800; color: var(--navy-blue);">Tìm thấy <b>${filtered.length}</b> từ</span>

          <select class="form-control btn-sm" style="width: auto;" onchange="updateBookPref('sortBy', this.value, false)">
            <option value="newest" ${prefs.sortBy === 'newest' ? 'selected' : ''}>🕒 Mới thêm nhất</option>
            <option value="oldest" ${prefs.sortBy === 'oldest' ? 'selected' : ''}>🕰️ Cũ nhất</option>
            <option value="az" ${prefs.sortBy === 'az' ? 'selected' : ''}>🔤 A → Z</option>
            <option value="za" ${prefs.sortBy === 'za' ? 'selected' : ''}>🔤 Z → A</option>
            <option value="level_asc" ${prefs.sortBy === 'level_asc' ? 'selected' : ''}>📶 Cấp độ tăng dần</option>
            <option value="level_desc" ${prefs.sortBy === 'level_desc' ? 'selected' : ''}>📶 Cấp độ giảm dần</option>
            <option value="difficulty" ${prefs.sortBy === 'difficulty' ? 'selected' : ''}>🔥 Độ khó</option>
            <option value="lapses" ${prefs.sortBy === 'lapses' ? 'selected' : ''}>❌ Số lần trả lời sai</option>
            <option value="due" ${prefs.sortBy === 'due' ? 'selected' : ''}>📅 Ngày ôn tiếp theo</option>
            <option value="frequency" ${prefs.sortBy === 'frequency' ? 'selected' : ''}>🔁 Tần suất ôn tập</option>
            <option value="last_studied" ${prefs.sortBy === 'last_studied' ? 'selected' : ''}>📖 Ngày học gần nhất</option>
          </select>

          <button class="btn btn-outline btn-sm" onclick="updateBookPref('sortDir', getBookPrefs().sortDir === 'asc' ? 'desc' : 'asc', false)" title="Đảo chiều sắp xếp">
            ${prefs.sortDir === 'asc' ? '↑ Tăng dần' : '↓ Giảm dần'}
          </button>
        </div>

        <div style="display: flex; gap: 6px; flex-wrap: wrap; align-items: center;">
          <button class="btn ${bookMultiSelectMode ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="toggleBookMultiSelect()">
            ☑️ Chọn nhiều (${selectedCount})
          </button>
          <button class="btn btn-outline btn-sm" onclick="updateBookPref('viewMode', getBookPrefs().viewMode === 'list' ? 'grid' : 'list', false)">
            ${prefs.viewMode === 'list' ? '⊞ Dạng lưới' : '☰ Dạng danh sách'}
          </button>
          <button class="btn btn-secondary btn-sm" onclick="exportBookToExcel()">📊 Xuất Excel</button>
          <button class="btn btn-secondary btn-sm" onclick="exportDataCSV()">📄 Xuất CSV</button>
        </div>
      </div>

      <!-- THANH THAO TÁC HÀNG LOẠT -->
      ${bookMultiSelectMode ? `
        <div class="book-bulk-bar">
          <button class="btn btn-outline btn-sm" onclick="selectAllFilteredWords()">✅ Chọn tất cả (${filtered.length})</button>
          <button class="btn btn-outline btn-sm" onclick="clearAllSelectedWords()">⬜ Bỏ chọn</button>
          <button class="btn btn-secondary btn-sm" onclick="bulkToggleFavorite(true)">⭐ Yêu thích</button>
          <button class="btn btn-secondary btn-sm" onclick="bulkToggleFavorite(false)">☆ Bỏ thích</button>
          <button class="btn btn-secondary btn-sm" onclick="openBulkCollectionModal()">🗂️ Chuyển Bộ sưu tập</button>
          <button class="btn btn-secondary btn-sm" onclick="bulkChangeLevel()">📶 Đổi cấp độ</button>
          <button class="btn btn-secondary btn-sm" onclick="bulkChangeTopic()">🏷️ Đổi chủ đề</button>
          <button class="btn btn-primary btn-sm" onclick="bulkCreateFlashcards()">🃏 Tạo Flashcard</button>
          <button class="btn btn-secondary btn-sm" onclick="bulkExportSelected()">📊 Xuất Excel/CSV</button>
          <button class="btn btn-danger btn-sm" onclick="bulkDeleteSelectedWords()">🗑️ Xóa (${selectedCount})</button>
        </div>
      ` : ''}
    </div>

    <!-- NỘI DUNG DANH SÁCH / LƯỚI TỪ VỰNG -->
    <div class="cute-card">
      ${visibleItems.length ? `
        <div class="${prefs.viewMode === 'grid' ? 'vocab-grid-layout' : ''}">
          ${visibleItems.map(w => renderUpgradedVocabCard(w, prefs.viewMode)).join("")}
        </div>
        ${filtered.length > visibleItems.length ? `
          <div style="text-align: center; margin-top: 18px;">
            <button class="btn btn-secondary" onclick="bookPageLimit += 50; renderApp();">
              📄 Xem thêm 50 từ (Đang hiện ${visibleItems.length} / ${filtered.length})
            </button>
          </div>
        ` : ''}
      ` : `
        <div style="text-align: center; padding: 42px 12px; color: var(--text-muted);">
          <div style="font-size: 42px; margin-bottom: 10px;">🔍☁️</div>
          <p>Không có từ vựng nào khớp với điều kiện lọc hiện tại.</p>
          <button class="btn btn-outline btn-sm" style="margin-top: 10px;" onclick="resetAllBookFilters()">Quay lại Tất cả từ vựng</button>
        </div>
      `}
    </div>

    ${bookCollectionModal ? renderCollectionModal() : ''}
    ${bookHardModalWordId ? renderHardReasonModal() : ''}
    ${bookImportPreview ? renderSpreadsheetImportModal() : ''}
  `;
}

/* ==================== RENDER BIỂU ĐỒ THỐNG KÊ THEO CẤP ĐỘ (BẤM VÀO ĐỂ LỌC) ==================== */
function renderLevelStatsChart(levelCounts) {
  const prefs = getBookPrefs();
  const keys = ["HSK 1", "HSK 2", "HSK 3", "HSK 4", "HSK 5", "HSK 6", "HSK 7–9", "A1", "A2", "B1", "B2", "C1", "C2", "unclassified"];
  const maxVal = Math.max(1, ...keys.map(k => levelCounts[k] || 0));

  return `
    <div class="book-level-chart">
      ${keys.map(k => {
        const val = levelCounts[k] || 0;
        const pct = val > 0 ? Math.max(10, Math.round((val / maxVal) * 100)) : 4;
        const isSelected = prefs.levels.includes(k);
        const label = k === "unclassified" ? "Chưa cấp" : k;
        return `
          <div class="book-chart-col ${isSelected ? 'active' : ''}" onclick="toggleBookLevelFilter('${k}')" title="Nhấn để lọc ${label}: ${val} từ">
            <span class="book-chart-val">${val}</span>
            <div class="book-chart-bar" style="height: ${pct}%;"></div>
            <span class="book-chart-lbl">${label}</span>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

/* ==================== RENDER THANH BỘ SƯU TẬP CÁ NHÂN ==================== */
function renderCollectionsBar(cols) {
  const prefs = getBookPrefs();
  return `
    <div class="cute-card" style="padding: 14px 18px; margin-bottom: 14px; background: var(--light-blue);">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
        <b style="color: var(--navy-blue); font-size: 15px;">🗂️ Bộ Sưu Tập Của Tôi (${cols.length})</b>
        <button class="btn btn-primary btn-sm" onclick="openCreateCollectionModal()">➕ Tạo bộ sưu tập mới</button>
      </div>

      <div style="display: flex; gap: 8px; flex-wrap: wrap;">
        <button class="book-col-chip ${prefs.collectionId === 'all' ? 'active' : ''}" onclick="updateBookPref('collectionId', 'all')">
          📚 Tất cả bộ sưu tập
        </button>
        ${cols.map(c => {
          const count = appState.words.filter(w => Array.isArray(w.collectionIds) && w.collectionIds.includes(c.id)).length;
          return `
            <div class="book-col-chip ${prefs.collectionId === c.id ? 'active' : ''}" style="background: ${c.color || '#DCEFFD'};">
              <span onclick="updateBookPref('collectionId', '${c.id}')" style="cursor: pointer;">
                ${c.icon || '📚'} <b>${escapeHtml(c.name)}</b> (${count})
              </span>
              <button class="col-mini-btn" onclick="startFlashcardFromCollection('${c.id}')" title="Tạo Flashcard từ bộ này">🃏</button>
              <button class="col-mini-btn" onclick="openRenameCollectionModal('${c.id}')" title="Đổi tên">✏️</button>
              <button class="col-mini-btn" onclick="deleteCollection('${c.id}')" title="Xóa bộ sưu tập">🗑️</button>
            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;
}

/* ==================== RENDER THẺ TỪ VỰNG NÂNG CẤP ==================== */
function renderUpgradedVocabCard(w, viewMode) {
  const isZh = w.lang === "zh";
  const isTri = w.lang === "tri";
  const hard = isWordHard(w);
  const src = getWordSourceLabel(w);
  const cols = getCollections().filter(c => Array.isArray(w.collectionIds) && w.collectionIds.includes(c.id));
  const prefs = getBookPrefs();
  const checked = Boolean(bookSelectedIds[w.id]);

  const lvOptions = isZh || isTri ? HSK_LEVELS : CEFR_LEVELS;

  return `
    <article class="vocab-item ${viewMode === 'grid' ? 'vocab-grid-card' : ''} ${checked ? 'is-selected' : ''}" id="item_${w.id}">
      ${bookMultiSelectMode ? `
        <div style="padding-top: 4px;">
          <input type="checkbox" style="width: 18px; height: 18px; cursor: pointer;" ${checked ? 'checked' : ''} onchange="toggleSelectWord('${w.id}', this.checked)">
        </div>
      ` : ''}

      <div style="flex: 1; min-width: 0;">
        <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
          <span class="vocab-main-word ${isZh ? 'zh' : ''}">${escapeHtml(w.word)}</span>
          ${w.trad ? `<span style="color: var(--text-muted); font-size: 15px;">(${escapeHtml(w.trad)})</span>` : ''}
          <span class="vocab-reading">${escapeHtml(w.read || '')}</span>
          ${w.hv ? `<span class="tag-chip" style="background:#FFF3E0; color:#E65100;">Hán Việt: ${escapeHtml(w.hv)}</span>` : ''}

          ${isTri ? `
            <span style="font-size: 14.5px; color: var(--sky-blue); font-weight: 800;">| EN: ${escapeHtml(w.wordEn)}</span>
            <span style="font-size: 13.5px; color: var(--text-muted);">${escapeHtml(w.readEn || '')}</span>
          ` : ''}

          <!-- CHỈNH SỬA CẤP ĐỘ THỦ CÔNG TRỰC TIẾP -->
          <select class="inline-level-select" onchange="changeWordLevelManual('${w.id}', this.value)" title="Chỉnh sửa cấp độ thủ công">
            <option value="">-- Chưa cấp --</option>
            ${lvOptions.map(lv => `<option value="${lv}" ${getWordLevelKey(w) === lv ? 'selected' : ''}>${lv}</option>`).join("")}
          </select>

          ${w.pos ? `<span class="tag-chip">${escapeHtml(w.pos)}</span>` : ''}
          ${hard ? `<span class="tag-chip" style="background: var(--danger-bg); color: var(--danger);" title="${escapeHtml(w.hardReason || 'Từ khó')}">🔥 Từ khó</span>` : ''}
          <span class="tag-chip" style="background:#E8F5E9; color:#2E7D32;">📥 ${escapeHtml(src)}</span>
          ${w.createdAt ? `<span style="font-size: 11.5px; color: var(--text-muted);">📅 ${w.createdAt}</span>` : ''}
        </div>

        <div class="vocab-meaning">
          <b>Nghĩa TV:</b> ${escapeHtml(w.mean || "(Chưa có nghĩa)")}
          ${w.other ? ` · <span style="color: var(--text-muted);">${isZh ? 'Tiếng Anh: ' : 'Tiếng Trung: '} ${escapeHtml(w.other)}</span>` : ''}
        </div>

        ${w.hardReason ? `<div style="font-size: 12.5px; color: var(--danger); margin-bottom: 4px;">📝 Lý do khó: <i>${escapeHtml(w.hardReason)}</i></div>` : ''}

        <!-- BỘ SƯU TẬP CỦA TỪ -->
        ${cols.length ? `
          <div style="display: flex; gap: 4px; flex-wrap: wrap; margin-bottom: 4px;">
            ${cols.map(c => `
              <span class="tag-chip" style="background: ${c.color || '#DCEFFD'};">
                ${c.icon || '📚'} ${escapeHtml(c.name)}
                <button style="border:none; background:none; cursor:pointer; font-size:11px; margin-left:2px;" onclick="removeWordFromCollection('${w.id}', '${c.id}')" title="Gỡ khỏi bộ sưu tập">✕</button>
              </span>
            `).join("")}
          </div>
        ` : ''}

        <details style="margin-top: 6px; font-size: 14px;">
          <summary style="cursor: pointer; color: var(--sky-blue); font-weight: 700; user-select: none;">
            Xem chi tiết câu ví dụ, từ đồng nghĩa & ghi chú
          </summary>
          <div style="background: var(--light-blue); padding: 12px 16px; border-radius: var(--radius-sm); margin-top: 8px; display: grid; gap: 6px;">
            ${w.ex ? `
              <div>
                <b>Ví dụ:</b> ${escapeHtml(w.ex)}
                <button class="btn btn-secondary btn-sm" style="padding: 2px 7px; margin-left: 6px;" data-text="${escapeHtml(w.ex)}" onclick="speakText(this.dataset.text, '${w.lang}')">🔊</button>
              </div>
            ` : ''}
            ${w.exRead ? `<div style="color: var(--text-muted);"><b>Pinyin ví dụ:</b> ${escapeHtml(w.exRead)}</div>` : ''}
            ${w.exMean ? `<div><b>Dịch ví dụ:</b> ${escapeHtml(w.exMean)}</div>` : ''}
            ${w.syn ? `<div><b>Đồng nghĩa:</b> ${escapeHtml(w.syn)}</div>` : ''}
            ${w.ant ? `<div><b>Trái nghĩa:</b> ${escapeHtml(w.ant)}</div>` : ''}
            ${w.colloc ? `<div><b>Cụm từ (Collocations):</b> ${escapeHtml(w.colloc)}</div>` : ''}
            ${w.fam ? `<div><b>Word Family:</b> ${escapeHtml(w.fam)}</div>` : ''}
            ${w.phr ? `<div><b>Phrasal Verbs:</b> ${escapeHtml(w.phr)}</div>` : ''}
            ${w.note ? `<div><b>Ghi chú:</b> <i>${escapeHtml(w.note)}</i></div>` : ''}
            <div style="font-size: 12px; color: var(--text-muted);">
              Số lần sai: <b>${w.lapses || 0}</b> · Số lượt ôn: <b>${w.reviews || 0}</b> · Hẹn ôn tiếp: <b>${w.due || 'Hôm nay'}</b>
            </div>
          </div>
        </details>

        <div style="margin-top: 6px;">
          ${(w.tags || []).map(t => `<span class="tag-chip">#${escapeHtml(t)}</span>`).join(" ")}
        </div>
      </div>

      <div class="vocab-actions">
        <button class="btn btn-secondary btn-sm" data-word="${escapeHtml(w.word)}" onclick="speakText(this.dataset.word, '${w.lang}')" title="Nghe phát âm">🔊</button>
        <button class="btn btn-secondary btn-sm" onclick="toggleFavorite('${w.id}')" title="Yêu thích">${w.fav ? '⭐' : '☆'}</button>
        <button class="btn btn-secondary btn-sm" onclick="openHardReasonModal('${w.id}')" title="Đánh dấu / Bỏ từ khó">${hard ? '🔥 Khó' : '🌡️'}</button>
        <button class="btn btn-secondary btn-sm" onclick="openAssignCollectionModal(['${w.id}'])" title="Thêm vào bộ sưu tập">🗂️</button>
        <button class="btn btn-secondary btn-sm" onclick="toggleMastered('${w.id}')">${w.done ? '✅ Đã thuộc' : '📖 Học lại'}</button>
        <button class="btn btn-secondary btn-sm" onclick="editWord('${w.id}')">✏️ Sửa</button>
        <button class="btn btn-danger btn-sm" onclick="deleteWord('${w.id}')">🗑️</button>
      </div>
    </article>
  `;
}

/* ==================== CÁC HÀM TƯƠNG TÁC DANH MỤC, CẤP ĐỘ & TÌM KIẾM ==================== */
function selectBookCategory(catId) {
  const prefs = getBookPrefs();
  prefs.category = catId;
  if (catId !== "collections") prefs.collectionId = "all";
  bookPageLimit = 50;
  saveDatabase();
  renderApp();
}

function toggleBookLevelFilter(lv) {
  const prefs = getBookPrefs();
  if (!Array.isArray(prefs.levels)) prefs.levels = [];
  const idx = prefs.levels.indexOf(lv);
  if (idx === -1) prefs.levels.push(lv);
  else prefs.levels.splice(idx, 1);
  bookPageLimit = 50;
  saveDatabase();
  renderApp();
}

function changeWordLevelManual(wordId, newLevel) {
  const w = appState.words.find(x => x.id === wordId);
  if (w) {
    w.level = newLevel;
    saveDatabase();
    renderApp();
    showToast(newLevel ? `Đã đổi cấp độ thành ${newLevel}` : "Đã chuyển về Chưa phân cấp");
  }
}

function handleBookSearchInput(val) {
  currentSearch = val;
  bookSearchSuggestionsOpen = true;
  bookPageLimit = 50;
  const gSearch = document.getElementById("globalSearch");
  if (gSearch && gSearch.value !== val) gSearch.value = val;
  renderBookSuggestions();
  // Cập nhật danh sách ngay mà không làm mất con trỏ đang gõ
  const listWrap = document.querySelector(".content-area");
  if (listWrap) {
    const inputEl = document.getElementById("bookLocalSearch");
    const pos = inputEl ? inputEl.selectionStart : 0;
    renderApp();
    const newInput = document.getElementById("bookLocalSearch");
    if (newInput) {
      newInput.focus();
      newInput.setSelectionRange(pos, pos);
      bookSearchSuggestionsOpen = true;
      renderBookSuggestions();
    }
  }
}

function renderBookSuggestions() {
  const box = document.getElementById("bookSearchSuggestions");
  if (!box) return;
  if (!bookSearchSuggestionsOpen || !currentSearch.trim()) {
    box.style.display = "none";
    return;
  }
  const matches = appState.words.filter(w => matchesSearchQuery(w, currentSearch)).slice(0, 6);
  if (!matches.length) {
    box.style.display = "none";
    return;
  }
  box.style.display = "block";
  box.innerHTML = matches.map(w => `
    <div class="book-sug-item" onmousedown="pickSearchSuggestion('${escapeHtml(w.word)}')">
      <b>${escapeHtml(w.word)}</b>
      <span style="color: var(--sky-blue); margin-left: 6px;">${escapeHtml(w.read || w.readEn || '')}</span>
      <span style="color: var(--text-muted); margin-left: 8px;">${escapeHtml(w.mean || '')}</span>
    </div>
  `).join("");
}

function pickSearchSuggestion(wordText) {
  currentSearch = wordText;
  bookSearchSuggestionsOpen = false;
  renderApp();
}

/* ==================== QUẢN LÝ TỪ KHÓ ==================== */
function openHardReasonModal(wordId) {
  bookHardModalWordId = wordId;
  renderApp();
}

function renderHardReasonModal() {
  const w = appState.words.find(x => x.id === bookHardModalWordId);
  if (!w) return "";
  const isHard = Boolean(w.hard);

  return `
    <div class="conv-modal-backdrop" onclick="if(event.target===this){bookHardModalWordId=null; renderApp();}">
      <div class="conv-popup-card">
        <h3 style="color: var(--navy-blue); margin-bottom: 10px;">🔥 Quản lý trạng thái Từ khó: ${escapeHtml(w.word)}</h3>
        <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 12px;">
          Số lần trả lời sai đã ghi nhận: <b>${w.lapses || 0}</b> (lịch sử sai luôn được giữ lại). Từ khó sẽ được ưu tiên xuất hiện trong phiên Flashcard.
        </p>
        <div class="form-group" style="margin-bottom: 14px;">
          <label>Lý do khó nhớ (tùy chọn)</label>
          <input id="hardReasonInput" class="form-control" value="${escapeHtml(w.hardReason || '')}" placeholder="VD: Hay nhầm thanh điệu / Khó nhớ cách viết / Dễ lẫn nghĩa...">
        </div>
        <div style="display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap;">
          ${isHard || isWordHard(w) ? `
            <button class="btn btn-outline" onclick="saveHardState('${w.id}', false)">✅ Đã nhớ tốt (Bỏ từ khó)</button>
          ` : ''}
          <button class="btn btn-primary" onclick="saveHardState('${w.id}', true)">🔥 Đánh dấu Từ khó</button>
          <button class="btn btn-outline" onclick="bookHardModalWordId=null; renderApp();">Đóng</button>
        </div>
      </div>
    </div>
  `;
}

function saveHardState(wordId, markHard) {
  const w = appState.words.find(x => x.id === wordId);
  const input = document.getElementById("hardReasonInput");
  if (w) {
    w.hard = markHard;
    if (markHard) {
      w.hardReason = input ? input.value.trim() : w.hardReason;
    } else {
      w.hardCleared = true;
      w.hard = false;
    }
    saveDatabase();
    showToast(markHard ? "🔥 Đã đưa từ vào danh sách Từ khó!" : "✅ Đã bỏ trạng thái Từ khó (vẫn giữ lịch sử sai).");
  }
  bookHardModalWordId = null;
  renderApp();
}

/* ==================== QUẢN LÝ BỘ SƯU TẬP CÁ NHÂN ==================== */
function openCreateCollectionModal() {
  bookCollectionModal = { mode: "create", icon: "📚", color: "#DCEFFD" };
  renderApp();
}

function openRenameCollectionModal(colId) {
  const col = getCollections().find(c => c.id === colId);
  if (!col) return;
  bookCollectionModal = { mode: "rename", colId, name: col.name, icon: col.icon || "📚", color: col.color || "#DCEFFD" };
  renderApp();
}

function openAssignCollectionModal(wordIds) {
  bookCollectionModal = { mode: "assign", wordIds };
  renderApp();
}

function openBulkCollectionModal() {
  const ids = Object.keys(bookSelectedIds).filter(id => bookSelectedIds[id]);
  if (!ids.length) { showToast("Hãy chọn ít nhất 1 từ trước!"); return; }
  openAssignCollectionModal(ids);
}

function renderCollectionModal() {
  const m = bookCollectionModal;
  const cols = getCollections();

  if (m.mode === "assign") {
    const singleWord = m.wordIds.length === 1 ? appState.words.find(w => w.id === m.wordIds[0]) : null;
    return `
      <div class="conv-modal-backdrop" onclick="if(event.target===this){bookCollectionModal=null; renderApp();}">
        <div class="conv-popup-card">
          <h3 style="color: var(--navy-blue); margin-bottom: 10px;">
            🗂️ Gắn vào Bộ sưu tập (${m.wordIds.length} từ)
          </h3>
          ${cols.length ? `
            <div style="display: grid; gap: 8px; max-height: 260px; overflow-y: auto; margin-bottom: 14px;">
              ${cols.map(c => {
                const hasIt = (singleWord && Array.isArray(singleWord.collectionIds) && singleWord.collectionIds.includes(c.id)) || (m.preChecked || []).includes(c.id);
                return `
                  <label style="display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 10px; background: ${c.color || '#DCEFFD'}; cursor: pointer;">
                    <input type="checkbox" class="assign-col-cb" value="${c.id}" ${hasIt ? 'checked' : ''}>
                    <span>${c.icon || '📚'} <b>${escapeHtml(c.name)}</b></span>
                  </label>
                `;
              }).join("")}
            </div>
            <div style="display: flex; gap: 8px; margin-bottom: 14px;">
              <input id="assignNewColName" class="form-control" placeholder="Tạo danh sách mới, VD: HSK1" onkeydown="if(event.key==='Enter'){event.preventDefault(); createCollectionInAssignModal();}">
              <button class="btn btn-secondary btn-sm" onclick="createCollectionInAssignModal()">➕ Tạo & tick</button>
            </div>
            <div style="display: flex; gap: 8px; justify-content: flex-end;">
              <button class="btn btn-primary" onclick="confirmAssignCollections()">Lưu vào bộ sưu tập</button>
              <button class="btn btn-outline" onclick="bookCollectionModal=null; renderApp();">Đóng</button>
            </div>
          ` : `
            <p style="font-size: 14px; color: var(--text-muted); margin-bottom: 10px;">Bạn chưa có danh sách nào. Tạo danh sách đầu tiên:</p>
            <div style="display: flex; gap: 8px; margin-bottom: 14px;">
              <input id="assignNewColName" class="form-control" placeholder="VD: HSK1" onkeydown="if(event.key==='Enter'){event.preventDefault(); createCollectionInAssignModal();}">
              <button class="btn btn-primary btn-sm" onclick="createCollectionInAssignModal()">➕ Tạo & tick</button>
            </div>
            <button class="btn btn-outline" onclick="bookCollectionModal=null; renderApp();">Đóng</button>
          `}
        </div>
      </div>
    `;
  }

  return `
    <div class="conv-modal-backdrop" onclick="if(event.target===this){bookCollectionModal=null; renderApp();}">
      <div class="conv-popup-card">
        <h3 style="color: var(--navy-blue); margin-bottom: 12px;">
          ${m.mode === 'create' ? '➕ Tạo Bộ Sưu Tập Mới' : '✏️ Chỉnh Sửa Bộ Sưu Tập'}
        </h3>
        <div class="form-group" style="margin-bottom: 12px;">
          <label>Tên bộ sưu tập*</label>
          <input id="colNameInput" class="form-control" value="${escapeHtml(m.name || '')}" placeholder="VD: Từ vựng IELTS, HSK 5, Tiểu thuyết...">
        </div>
        <div class="form-group" style="margin-bottom: 12px;">
          <label>Chọn biểu tượng</label>
          <div style="display: flex; gap: 6px; flex-wrap: wrap;">
            ${COLLECTION_ICONS.map(ic => `
              <button type="button" class="btn btn-sm ${m.icon === ic ? 'btn-primary' : 'btn-outline'}" onclick="bookCollectionModal.icon='${ic}'; renderApp();">${ic}</button>
            `).join("")}
          </div>
        </div>
        <div class="form-group" style="margin-bottom: 16px;">
          <label>Chọn màu thẻ</label>
          <div style="display: flex; gap: 8px;">
            ${COLLECTION_COLORS.map(cl => `
              <button type="button" style="width: 30px; height: 30px; border-radius: 50%; background: ${cl}; border: 2.5px solid ${m.color === cl ? 'var(--navy-blue)' : 'var(--border-line)'}; cursor: pointer;" onclick="bookCollectionModal.color='${cl}'; renderApp();"></button>
            `).join("")}
          </div>
        </div>
        <div style="display: flex; gap: 8px; justify-content: flex-end;">
          <button class="btn btn-primary" onclick="saveCollectionModal()">💾 Lưu bộ sưu tập</button>
          <button class="btn btn-outline" onclick="bookCollectionModal=null; renderApp();">Hủy</button>
        </div>
      </div>
    </div>
  `;
}

function saveCollectionModal() {
  const name = document.getElementById("colNameInput")?.value.trim();
  if (!name) { showToast("Vui lòng nhập tên bộ sưu tập!"); return; }
  const cols = getCollections();

  if (bookCollectionModal.mode === "create") {
    cols.push({
      id: "col_" + Date.now().toString(36),
      name,
      icon: bookCollectionModal.icon || "📚",
      color: bookCollectionModal.color || "#DCEFFD"
    });
    showToast(`✨ Đã tạo bộ sưu tập "${name}"!`);
  } else {
    const col = cols.find(c => c.id === bookCollectionModal.colId);
    if (col) {
      col.name = name;
      col.icon = bookCollectionModal.icon;
      col.color = bookCollectionModal.color;
      showToast("Đã cập nhật bộ sưu tập!");
    }
  }
  bookCollectionModal = null;
  saveDatabase();
  renderApp();
}

function confirmAssignCollections() {
  const checkedCols = Array.from(document.querySelectorAll(".assign-col-cb:checked")).map(el => el.value);
  const allShownCols = Array.from(document.querySelectorAll(".assign-col-cb")).map(el => el.value);
  const isSingle = bookCollectionModal.wordIds.length === 1;

  bookCollectionModal.wordIds.forEach(wid => {
    const w = appState.words.find(x => x.id === wid);
    if (!w) return;
    if (!Array.isArray(w.collectionIds)) w.collectionIds = [];
    if (isSingle) {
      w.collectionIds = w.collectionIds.filter(id => !allShownCols.includes(id));
    }
    checkedCols.forEach(cid => {
      if (!w.collectionIds.includes(cid)) w.collectionIds.push(cid);
    });
  });

  bookCollectionModal = null;
  saveDatabase();
  renderApp();
  showToast("✅ Đã cập nhật Bộ sưu tập cho từ vựng!");
}

function removeWordFromCollection(wordId, colId) {
  const w = appState.words.find(x => x.id === wordId);
  if (w && Array.isArray(w.collectionIds)) {
    w.collectionIds = w.collectionIds.filter(id => id !== colId);
    saveDatabase();
    renderApp();
    showToast("Đã gỡ từ khỏi bộ sưu tập (từ vẫn giữ nguyên trong sổ chính).");
  }
}

function deleteCollection(colId) {
  if (!confirm("Xóa bộ sưu tập này? (Các từ vựng bên trong VẪN ĐƯỢC GIỮ NGUYÊN trong sổ chính!)")) return;
  appState.collections = getCollections().filter(c => c.id !== colId);
  appState.words.forEach(w => {
    if (Array.isArray(w.collectionIds)) {
      w.collectionIds = w.collectionIds.filter(id => id !== colId);
    }
  });
  if (getBookPrefs().collectionId === colId) getBookPrefs().collectionId = "all";
  saveDatabase();
  renderApp();
  showToast("Đã xóa bộ sưu tập!");
}

function startFlashcardFromCollection(colId) {
  const pool = appState.words.filter(w => Array.isArray(w.collectionIds) && w.collectionIds.includes(colId));
  if (!pool.length) { showToast("Bộ sưu tập này chưa có từ nào!"); return; }
  // Chuyển sang màn thiết lập Flashcard Pro với danh sách đã được chọn sẵn
  Object.assign(fcProState.setup, { scope: "collection", scopeCollections: [colId], collectionDueOnly: false, countType: "all", lang: "all" });
  fcProState.active = false;
  navigate("flash");
}

/* ==================== THAO TÁC HÀNG LOẠT (CHỌN NHIỀU TỪ) ==================== */
function toggleBookMultiSelect() {
  bookMultiSelectMode = !bookMultiSelectMode;
  if (!bookMultiSelectMode) bookSelectedIds = {};
  renderApp();
}

function toggleSelectWord(id, checked) {
  if (checked) bookSelectedIds[id] = true;
  else delete bookSelectedIds[id];
  renderApp();
}

function selectAllFilteredWords() {
  getFilteredAndSortedWords().forEach(w => { bookSelectedIds[w.id] = true; });
  renderApp();
}

function clearAllSelectedWords() {
  bookSelectedIds = {};
  renderApp();
}

function getSelectedWordsList() {
  return appState.words.filter(w => bookSelectedIds[w.id]);
}

function bulkToggleFavorite(state) {
  const list = getSelectedWordsList();
  if (!list.length) { showToast("Chưa chọn từ nào!"); return; }
  list.forEach(w => { w.fav = state; });
  saveDatabase();
  renderApp();
  showToast(state ? `⭐ Đã đánh dấu yêu thích ${list.length} từ!` : `Đã bỏ yêu thích ${list.length} từ!`);
}

function bulkChangeLevel() {
  const list = getSelectedWordsList();
  if (!list.length) { showToast("Chưa chọn từ nào!"); return; }
  const lv = prompt("Nhập cấp độ mới cho các từ đã chọn (VD: HSK 4, HSK 5, B2, C1 hoặc để trống để bỏ cấp độ):");
  if (lv === null) return;
  list.forEach(w => { w.level = lv.trim(); });
  saveDatabase();
  renderApp();
  showToast(`Đã cập nhật cấp độ cho ${list.length} từ!`);
}

function bulkChangeTopic() {
  const list = getSelectedWordsList();
  if (!list.length) { showToast("Chưa chọn từ nào!"); return; }
  const tp = prompt("Nhập tên chủ đề mới cho các từ đã chọn:", "Giao tiếp hằng ngày");
  if (!tp) return;
  list.forEach(w => { w.topic = tp.trim(); });
  saveDatabase();
  renderApp();
  showToast(`Đã đổi chủ đề cho ${list.length} từ!`);
}

function bulkCreateFlashcards() {
  const list = getSelectedWordsList();
  if (!list.length) { showToast("Chưa chọn từ nào!"); return; }
  flashcardSession = { list: list.slice(), index: 0, mode: "random", hideReading: false, flipped: false };
  navigate("flash");
}

function bulkExportSelected() {
  const list = getSelectedWordsList();
  if (!list.length) { showToast("Chưa chọn từ nào!"); return; }
  exportWordsToExcelOrCSV(list, window.XLSX ? "xlsx" : "csv");
}

function bulkDeleteSelectedWords() {
  const list = getSelectedWordsList();
  if (!list.length) { showToast("Chưa chọn từ nào!"); return; }
  if (!confirm(`CẢNH BÁO: Bạn có chắc chắn muốn XÓA VĨNH VIỄN ${list.length} từ đã chọn khỏi sổ không?`)) return;
  const delSet = new Set(list.map(w => w.id));
  appState.words = appState.words.filter(w => !delSet.has(w.id));
  bookSelectedIds = {};
  saveDatabase();
  renderApp();
  showToast(`🗑️ Đã xóa ${list.length} từ vựng!`);
}

/* ==================== NHẬP / XUẤT EXCEL (.XLSX) & CSV CÓ XEM TRƯỚC ==================== */
function exportBookToExcel() {
  const list = getFilteredAndSortedWords();
  if (!list.length) { showToast("Không có từ vựng để xuất!"); return; }
  exportWordsToExcelOrCSV(list, "xlsx");
}

function exportWordsToExcelOrCSV(list, format = "xlsx") {
  const cols = getCollections();
  const rowsData = list.map(w => ({
    "Từ vựng": w.word || "",
    "Phồn thể": w.trad || "",
    "Tiếng Anh (Ba ngữ)": w.wordEn || "",
    "Ngôn ngữ": w.lang || "zh",
    "Pinyin / IPA": w.read || w.readEn || "",
    "Hán Việt": w.hv || "",
    "Từ loại": w.pos || "",
    "Nghĩa tiếng Việt": w.mean || "",
    "Nghĩa ngoại ngữ": w.other || "",
    "Ví dụ": w.ex || "",
    "Pinyin ví dụ": w.exRead || "",
    "Dịch ví dụ": w.exMean || "",
    "Đồng nghĩa": w.syn || "",
    "Trái nghĩa": w.ant || "",
    "Collocations": w.colloc || "",
    "Chủ đề": w.topic || "",
    "Cấp độ": w.level || "",
    "Nguồn": getWordSourceLabel(w),
    "Ngày thêm": w.createdAt || "",
    "Ghi chú": w.note || "",
    "Bộ sưu tập": (w.collectionIds || []).map(id => cols.find(c => c.id === id)?.name).filter(Boolean).join(", ")
  }));

  if (format === "xlsx" && window.XLSX) {
    const ws = XLSX.utils.json_to_sheet(rowsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "SoTuVung");
    XLSX.writeFile(wb, `MY_VOCAB_BOOK_${getTodayDateString(0)}.xlsx`);
    showToast(`📊 Đã xuất ${list.length} từ ra file Excel (.xlsx)!`);
  } else {
    const headers = Object.keys(rowsData[0]);
    const csvRows = rowsData.map(r => headers.map(h => `"${String(r[h] || "").replace(/"/g, '""')}"`).join(","));
    const csvContent = "\uFEFF" + [headers.join(","), ...csvRows].join("\n");
    downloadBlob(new Blob([csvContent], { type: "text/csv;charset=utf-8;" }), `MY_VOCAB_BOOK_${getTodayDateString(0)}.csv`);
    showToast(`📄 Đã xuất ${list.length} từ ra file CSV (Chuẩn UTF-8)!`);
  }
}

function triggerImportSpreadsheet() {
  const input = document.getElementById("importExcelCsvInput");
  if (input) input.click();
}

function parseCSVRaw(text) {
  const rows = [];
  let row = [], cell = "", inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cell += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ",") { row.push(cell.trim()); cell = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(cell.trim());
        if (row.some(Boolean)) rows.push(row);
        row = []; cell = "";
      } else cell += ch;
    }
  }
  if (cell.length || row.length) {
    row.push(cell.trim());
    if (row.some(Boolean)) rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0];
  return rows.slice(1).map(r => {
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = r[idx] || ""; });
    return obj;
  });
}

function handleSpreadsheetFileSelect(e) {
  const file = e.target.files[0];
  if (!file) return;
  const ext = file.name.split(".").pop().toLowerCase();

  const processObjects = (rawRows) => {
    if (!rawRows.length) { showToast("File không có dữ liệu hợp lệ!"); return; }

    let missingCount = 0;
    let dupCount = 0;

    const mapped = rawRows.map(r => {
      const pick = (keys) => {
        for (let k of Object.keys(r)) {
          if (keys.some(alias => k.toLowerCase().includes(alias))) return String(r[k] || "").trim();
        }
        return "";
      };

      const word = pick(["từ vựng", "tu vung", "word", "chữ hán", "vocabulary"]);
      const read = pick(["pinyin", "ipa", "phiên âm", "phien am", "reading"]);
      const mean = pick(["nghĩa tiếng việt", "nghia", "meaning", "mean", "dịch"]);
      const other = pick(["nghĩa ngoại ngữ", "nghĩa tiếng anh", "nghĩa tiếng trung", "other"]);
      const langRaw = pick(["ngôn ngữ", "ngon ngu", "lang"]).toLowerCase();
      const lang = langRaw === "en" || langRaw.includes("anh") ? "en" : (langRaw === "tri" ? "tri" : (/^[A-Za-z\s'-]+$/.test(word) ? "en" : "zh"));
      const ex = pick(["ví dụ", "vi du", "example"]);
      const exMean = pick(["dịch ví dụ", "dich vi du", "dịch nghĩa câu"]);
      const topic = pick(["chủ đề", "chu de", "topic"]) || "Giao tiếp hằng ngày";
      const level = pick(["cấp độ", "cap do", "hsk", "cefr", "level"]);
      const hv = pick(["hán việt", "han viet"]);
      const pos = pick(["từ loại", "tu loai", "part of speech", "pos"]);
      const note = pick(["ghi chú", "ghi chu", "note"]);

      const isDup = word && appState.words.some(w => w.lang === lang && w.word.toLowerCase() === word.toLowerCase());
      const missingFields = [];
      if (!read) missingFields.push("Pinyin/IPA");
      if (!mean) missingFields.push("Nghĩa");
      if (isDup) dupCount++;
      if (missingFields.length) missingCount++;

      return { word, lang, read, mean, other, ex, exMean, topic, level, hv, pos, note, isDup, missingFields };
    }).filter(r => r.word);

    bookImportPreview = {
      fileName: file.name,
      rows: mapped,
      dupMode: "skip",
      missingCount,
      dupCount
    };
    renderApp();
  };

  if (ext === "csv") {
    const reader = new FileReader();
    reader.onload = ev => processObjects(parseCSVRaw(ev.target.result));
    reader.readAsText(file, "UTF-8");
  } else if (window.XLSX) {
    const reader = new FileReader();
    reader.onload = ev => {
      const wb = XLSX.read(new Uint8Array(ev.target.result), { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      processObjects(XLSX.utils.sheet_to_json(ws, { defval: "" }));
    };
    reader.readAsArrayBuffer(file);
  } else {
    showToast("Chưa tải được thư viện Excel (XLSX). Hãy kiểm tra kết nối mạng hoặc dùng file .CSV!");
  }
  e.target.value = "";
}

function renderSpreadsheetImportModal() {
  const pv = bookImportPreview;
  return `
    <div class="conv-modal-backdrop" onclick="if(event.target===this){bookImportPreview=null; renderApp();}">
      <div class="conv-popup-card" style="max-width: 780px; width: 95%; max-height: 88vh; display: flex; flex-direction: column;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
          <div>
            <h2 style="color: var(--navy-blue); font-size: 19px;">📥 Xem Trước Nhập Dữ Liệu: ${escapeHtml(pv.fileName)}</h2>
            <div style="font-size: 13px; color: var(--text-muted);">
              Tổng: <b>${pv.rows.length}</b> dòng · Trùng lặp: <b style="color: var(--warning);">${pv.dupCount}</b> · Thiếu trường: <b style="color: var(--danger);">${pv.missingCount}</b>
            </div>
          </div>
          <button class="btn btn-outline btn-sm" onclick="bookImportPreview=null; renderApp();">✕ Đóng</button>
        </div>

        <div style="background: var(--light-blue); padding: 10px 14px; border-radius: 12px; margin-bottom: 12px; font-size: 13.5px;">
          <b>Cách xử lý từ trùng lặp:</b>
          <label style="margin-left: 10px;"><input type="radio" name="dupMode" value="skip" ${pv.dupMode === 'skip' ? 'checked' : ''} onchange="bookImportPreview.dupMode=this.value;"> Bỏ qua từ trùng (An toàn)</label>
          <label style="margin-left: 10px;"><input type="radio" name="dupMode" value="merge" ${pv.dupMode === 'merge' ? 'checked' : ''} onchange="bookImportPreview.dupMode=this.value;"> Chỉ điền thêm trường thiếu</label>
          <label style="margin-left: 10px;"><input type="radio" name="dupMode" value="overwrite" ${pv.dupMode === 'overwrite' ? 'checked' : ''} onchange="bookImportPreview.dupMode=this.value;"> Ghi đè từ cũ</label>
        </div>

        <div style="flex: 1; overflow-y: auto; border: 1px solid var(--border-line); border-radius: 10px; margin-bottom: 14px;">
          <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
            <thead style="background: var(--powder-blue); position: sticky; top: 0;">
              <tr>
                <th style="padding: 8px; text-align: left;">Từ vựng</th>
                <th style="padding: 8px; text-align: left;">Pinyin / IPA</th>
                <th style="padding: 8px; text-align: left;">Nghĩa</th>
                <th style="padding: 8px; text-align: left;">Cấp độ</th>
                <th style="padding: 8px; text-align: left;">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              ${pv.rows.slice(0, 100).map(r => `
                <tr style="border-bottom: 1px solid var(--border-line);">
                  <td style="padding: 6px 8px;"><b>${escapeHtml(r.word)}</b></td>
                  <td style="padding: 6px 8px;">${escapeHtml(r.read)}</td>
                  <td style="padding: 6px 8px;">${escapeHtml(r.mean)}</td>
                  <td style="padding: 6px 8px;">${escapeHtml(r.level)}</td>
                  <td style="padding: 6px 8px;">
                    ${r.isDup ? '<span class="tag-chip" style="background:var(--warning-bg); color:#B26A00;">Trùng</span>' : '<span class="tag-chip" style="background:var(--success-bg); color:var(--success);">Mới</span>'}
                    ${r.missingFields.length ? `<span class="tag-chip" style="background:var(--danger-bg); color:var(--danger);">Thiếu ${r.missingFields.join(", ")}</span>` : ''}
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>

        <div style="display: flex; gap: 8px; justify-content: flex-end;">
          <button class="btn btn-outline" onclick="bookImportPreview=null; renderApp();">Hủy</button>
          <button class="btn btn-primary" onclick="confirmSpreadsheetImport()">✅ Xác nhận nhập vào sổ</button>
        </div>
      </div>
    </div>
  `;
}

function confirmSpreadsheetImport() {
  const pv = bookImportPreview;
  if (!pv) return;

  if (pv.dupMode === "overwrite" && pv.dupCount > 0) {
    if (!confirm(`Bạn đã chọn GHI ĐÈ ${pv.dupCount} từ trùng lặp. Dữ liệu cũ của các từ trùng sẽ bị thay thế. Tiếp tục?`)) return;
  }

  const today = getTodayDateString(0);
  let added = 0, merged = 0, overwritten = 0;

  pv.rows.forEach(r => {
    const existing = appState.words.find(w => w.lang === r.lang && w.word.toLowerCase() === r.word.toLowerCase());
    if (existing) {
      if (pv.dupMode === "skip") return;
      if (pv.dupMode === "merge") {
        ["read", "mean", "other", "ex", "exMean", "topic", "level", "hv", "pos", "note"].forEach(k => {
          if (!existing[k] && r[k]) existing[k] = r[k];
        });
        merged++;
      } else if (pv.dupMode === "overwrite") {
        Object.assign(existing, {
          read: r.read, mean: r.mean, other: r.other, ex: r.ex, exMean: r.exMean,
          topic: r.topic, level: r.level, hv: r.hv, pos: r.pos, note: r.note,
          source: "Import Excel/CSV"
        });
        overwritten++;
      }
    } else {
      appState.words.unshift({
        id: "w_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        lang: r.lang, word: r.word, read: r.read, mean: r.mean, other: r.other,
        ex: r.ex, exMean: r.exMean, topic: r.topic, level: r.level, hv: r.hv,
        pos: r.pos, note: r.note,
        source: "Import Excel/CSV",
        ease: 2.5, interval: 0, due: today, reviews: 0, lapses: 0,
        done: false, fav: false, createdAt: today
      });
      added++;
    }
  });

  bookImportPreview = null;
  saveDatabase();
  renderApp();
  showToast(`🎉 Nhập hoàn tất: +${added} từ mới, ${merged} bổ sung, ${overwritten} ghi đè!`);
}

/* ==================== CHỌN DANH SÁCH KHI THÊM / SỬA TỪ ==================== */
// Danh sách (bộ sưu tập) đang được chọn ở màn "Thêm từ mới".
// Nhớ lựa chọn lần trước để thêm liên tiếp nhiều từ vào cùng một danh sách (VD: HSK1).
let addTargetColIds = null;

function getAddTargetColIds() {
  const valid = new Set(getCollections().map(c => c.id));
  if (!Array.isArray(addTargetColIds)) {
    if (editingWordId) {
      const w = appState.words.find(x => x.id === editingWordId);
      addTargetColIds = Array.isArray(w && w.collectionIds) ? w.collectionIds.slice() : [];
    } else {
      addTargetColIds = Array.isArray(appState.lastAddColIds) ? appState.lastAddColIds.slice() : [];
    }
  }
  addTargetColIds = addTargetColIds.filter(id => valid.has(id));
  return addTargetColIds;
}

function resetAddTargetColIds() { addTargetColIds = null; }

function renderAddCollectionPicker() {
  const cols = getCollections();
  const selected = new Set(getAddTargetColIds());
  const chips = cols.map(c => {
    const count = appState.words.filter(w => Array.isArray(w.collectionIds) && w.collectionIds.includes(c.id)).length;
    return `
      <label class="book-col-chip ${selected.has(c.id) ? 'active' : ''}" style="background:${c.color || '#DCEFFD'}; cursor:pointer;">
        <input type="checkbox" ${selected.has(c.id) ? 'checked' : ''} onchange="toggleAddTargetCol('${c.id}', this.checked)">
        ${c.icon || '📚'} ${escapeHtml(c.name)} <span style="opacity:.6; font-size:12px;">(${count})</span>
      </label>`;
  }).join("");

  return `
    <div style="font-weight:800; color:var(--navy-blue); margin-bottom:8px;">🗂️ Lưu vào danh sách</div>
    <div style="font-size:13px; color:var(--text-muted); margin-bottom:10px;">
      Từ mới (kể cả nhập nhanh nhiều từ) sẽ tự động nằm trong các danh sách được tick. Có thể tick nhiều danh sách hoặc để trống.
    </div>
    <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
      ${chips || '<span style="font-size:13px; color:var(--text-muted);">Chưa có danh sách nào — hãy tạo ở ô bên dưới.</span>'}
    </div>
    <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
      <input id="addNewColName" class="form-control" style="flex:1; min-width:160px; max-width:260px;" placeholder="Tên danh sách mới, VD: HSK1"
        onkeydown="if(event.key==='Enter'){event.preventDefault(); createCollectionInline();}">
      <button type="button" class="btn btn-secondary btn-sm" onclick="createCollectionInline()">➕ Tạo danh sách</button>
    </div>`;
}

function refreshAddCollectionPicker() {
  const box = document.getElementById("addColPicker");
  if (box) box.innerHTML = renderAddCollectionPicker();
}

function toggleAddTargetCol(colId, checked) {
  const ids = getAddTargetColIds();
  const i = ids.indexOf(colId);
  if (checked && i === -1) ids.push(colId);
  if (!checked && i !== -1) ids.splice(i, 1);
  if (!editingWordId) { appState.lastAddColIds = ids.slice(); saveDatabase(); }
  refreshAddCollectionPicker();
}

// Tạo danh sách ngay tại màn thêm từ, không làm mất dữ liệu đang gõ trong form.
function createCollectionInline() {
  const input = document.getElementById("addNewColName");
  const name = (input && input.value || "").trim();
  if (!name) { showToast("Vui lòng nhập tên danh sách!"); return; }
  const cols = getCollections();
  let col = cols.find(c => c.name.toLowerCase() === name.toLowerCase());
  if (!col) {
    col = {
      id: "col_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4),
      name,
      icon: COLLECTION_ICONS[cols.length % COLLECTION_ICONS.length],
      color: COLLECTION_COLORS[cols.length % COLLECTION_COLORS.length]
    };
    cols.push(col);
    showToast(`✨ Đã tạo danh sách "${name}"!`);
  }
  const ids = getAddTargetColIds();
  if (!ids.includes(col.id)) ids.push(col.id);
  if (!editingWordId) appState.lastAddColIds = ids.slice();
  saveDatabase();
  refreshAddCollectionPicker();
}


// Tạo danh sách ngay trong hộp thoại "Thêm vào danh sách" và tự tick danh sách vừa tạo
function createCollectionInAssignModal() {
  const name = (document.getElementById("assignNewColName")?.value || "").trim();
  if (!name) { showToast("Vui lòng nhập tên danh sách!"); return; }
  const checked = Array.from(document.querySelectorAll(".assign-col-cb:checked")).map(el => el.value);
  const cols = getCollections();
  let col = cols.find(c => c.name.toLowerCase() === name.toLowerCase());
  if (!col) {
    col = {
      id: "col_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4),
      name,
      icon: COLLECTION_ICONS[cols.length % COLLECTION_ICONS.length],
      color: COLLECTION_COLORS[cols.length % COLLECTION_COLORS.length]
    };
    cols.push(col);
  }
  if (!checked.includes(col.id)) checked.push(col.id);
  bookCollectionModal.preChecked = checked;
  saveDatabase();
  renderApp();
}
