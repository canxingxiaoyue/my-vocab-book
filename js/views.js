/* ==================== VIEW RENDERERS (HTML TEMPLATES) ==================== */

// VIEW 1: TRANG CHỦ – DASHBOARD
function renderDashboardView() {
  const total = appState.words.length;
  const zhCount = appState.words.filter(w => w.lang === "zh" || w.lang === "tri").length;
  const enCount = appState.words.filter(w => w.lang === "en" || w.lang === "tri").length;
  const mastered = appState.words.filter(w => w.done).length;
  const learning = total - mastered;
  const dueToday = getDueWords();
  const weekStart = getTodayDateString(-7);
  const newThisWeek = appState.words.filter(w => w.createdAt >= weekStart).length;
  const streak = calculateStreak();

  const last7Days = [];
  let maxCount = 1;
  for (let i = 6; i >= 0; i--) {
    const dStr = getTodayDateString(-i);
    const count = appState.logs[dStr] || 0;
    maxCount = Math.max(maxCount, count);
    last7Days.push({ label: dStr.slice(5), count });
  }

  const masteredPct = total > 0 ? Math.round((mastered / total) * 100) : 0;

  const dueListHtml = dueToday.slice(0, 5).map(w => `
    <div class="vocab-item" style="padding: 10px 0;">
      <div>
        <b class="${w.lang}">${escapeHtml(w.word)}</b> 
        <span class="vocab-reading">${escapeHtml(w.read || w.readEn || "")}</span>
        <div style="font-size: 13.5px; color: var(--text-muted);">${escapeHtml(w.mean || "(Chưa có nghĩa)")}</div>
      </div>
      <button class="btn btn-secondary btn-sm" onclick="speakText('${escapeHtml(w.word)}', '${w.lang}')">🔊</button>
    </div>
  `).join("") || '<p style="color: var(--text-muted); font-size: 14px; margin: 12px 0;">🎉 Tuyệt vời! Bạn không còn từ nào cần ôn hôm nay.</p>';

  const recentListHtml = appState.words.slice().sort((a,b) => (b.createdAt || "").localeCompare(a.createdAt || "")).slice(0, 5).map(w => `
    <div class="vocab-item" style="padding: 10px 0;">
      <div>
        <b class="${w.lang}">${escapeHtml(w.word)}</b>
        <span class="vocab-reading">${escapeHtml(w.read || w.readEn || "")}</span>
        <div style="font-size: 13.5px; color: var(--text-muted);">${escapeHtml(w.mean || "(Chưa có nghĩa)")}</div>
      </div>
      <span class="tag-chip">${w.lang === 'zh' ? '🇨🇳 Trung' : (w.lang === 'en' ? '🇬🇧 Anh' : '🌐 Ba ngữ')}</span>
    </div>
  `).join("") || '<p style="color: var(--text-muted); font-size: 14px;">Chưa có từ nào. Hãy nhấn nút thêm từ mới nhé!</p>';

  return `
    <div class="page-title">
      <div>
        <h1>Chào bạn yêu quý! ☁️✨</h1>
        <div class="page-sub">Hôm nay hãy cùng tích lũy thêm những từ vựng thật xinh xắn nhé.</div>
      </div>
      <div style="display: flex; gap: 8px; flex-wrap: wrap;">
        <button class="btn btn-secondary" onclick="navigate('conv')">💬 Phòng hội thoại AI</button>
        <button class="btn btn-primary" onclick="startQuickStudy()">🚀 Ôn tập nhanh (${dueToday.length})</button>
      </div>
    </div>

    <div class="stats-grid">
      <div class="stat-box"><b>${total}</b><span>Tổng số từ</span></div>
      <div class="stat-box"><b>${zhCount}</b><span>Tiếng Trung</span></div>
      <div class="stat-box"><b>${enCount}</b><span>Tiếng Anh</span></div>
      <div class="stat-box"><b style="color: var(--success);">${mastered}</b><span>Đã thuộc</span></div>
      <div class="stat-box"><b style="color: var(--warning);">${learning}</b><span>Chưa thuộc</span></div>
      <div class="stat-box"><b style="color: var(--danger);">${dueToday.length}</b><span>Cần ôn hôm nay</span></div>
      <div class="stat-box"><b>${newThisWeek}</b><span>Mới trong tuần</span></div>
      <div class="stat-box"><b style="color: var(--accent-pink);">🔥 ${streak}</b><span>Ngày liên tiếp</span></div>
    </div>

    <div class="grid-2">
      <div class="cute-card">
        <h3 style="font-size: 17px; font-weight: 800; color: var(--navy-blue);">📈 Tiến độ ôn tập 7 ngày qua</h3>
        <div class="chart-bar-container">
          ${last7Days.map(d => {
            const h = Math.max(8, Math.round((d.count / maxCount) * 90));
            return `
              <div class="chart-bar-col">
                <span class="chart-bar-val">${d.count}</span>
                <div class="chart-bar-fill" style="height: ${h}%;" title="${d.count} lượt ôn"></div>
                <span class="chart-bar-label">${d.label}</span>
              </div>
            `;
          }).join("")}
        </div>
      </div>

      <div class="cute-card" style="text-align: center;">
        <h3 style="font-size: 17px; font-weight: 800; color: var(--navy-blue); margin-bottom: 14px;">🎯 Tỷ lệ ghi nhớ từ vựng</h3>
        <div style="width: 140px; height: 140px; margin: 0 auto; border-radius: 50%; background: conic-gradient(var(--sky-blue) ${masteredPct}%, var(--powder-blue) 0); display: flex; align-items: center; justify-content: center;">
          <div style="width: 100px; height: 100px; background: var(--card-bg); border-radius: 50%; display: flex; flex-direction: column; align-items: center; justify-content: center;">
            <span style="font-size: 26px; font-weight: 900; color: var(--navy-blue);">${masteredPct}%</span>
            <span style="font-size: 11px; color: var(--text-muted); font-weight: 700;">ĐÃ THUỘC</span>
          </div>
        </div>
        <div style="display: flex; justify-content: center; gap: 16px; margin-top: 14px; font-size: 13px; font-weight: 700;">
          <span>🟢 Đã thuộc: <b>${mastered}</b></span>
          <span>🟡 Đang học: <b>${learning}</b></span>
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="cute-card">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <h3 style="font-size: 17px; font-weight: 800; color: var(--navy-blue);">🔔 Từ cần ôn hôm nay</h3>
          <span class="tag-chip danger">${dueToday.length} từ</span>
        </div>
        ${dueListHtml}
      </div>

      <div class="cute-card">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <h3 style="font-size: 17px; font-weight: 800; color: var(--navy-blue);">✨ Mới thêm gần đây</h3>
          <button class="btn btn-secondary btn-sm" onclick="navigate('add')">Thêm từ</button>
        </div>
        ${recentListHtml}
      </div>
    </div>
  `;
}

// VIEW 2: SỔ TỪ VỰNG
let bookFilterLang = "all";
let bookFilterStatus = "all";
let bookFilterTopic = "all";
let bookFilterCol = "all"; // id danh sách đang lọc ("all" = mọi danh sách, "none" = chưa thuộc danh sách nào)

function renderVocabBookView() {
  const query = normalizeStr(currentSearch);

  // Đếm chính xác số từ còn đang thiếu nghĩa, Pinyin hoặc ví dụ chuẩn
  const emptyCount = appState.words.filter(w =>
    typeof isWordIncomplete === "function" ? isWordIncomplete(w) : (!w.mean || !w.read)
  ).length;

  const running = typeof isBatchEnriching !== "undefined" && isBatchEnriching;
  const progTxt = typeof enrichProgressText !== "undefined" && enrichProgressText ? ` (${enrichProgressText})` : "";

  const cols = getCollections();
  if (bookFilterCol !== "all" && bookFilterCol !== "none" && !cols.some(c => c.id === bookFilterCol)) bookFilterCol = "all";
  const selCount = Object.keys(bookSelectedIds).length;

  const filtered = appState.words.filter(w => {
    if (bookFilterLang !== "all" && w.lang !== bookFilterLang) return false;
    if (bookFilterStatus === "done" && !w.done) return false;
    if (bookFilterStatus === "learning" && w.done) return false;
    if (bookFilterStatus === "fav" && !w.fav) return false;
    if (bookFilterTopic !== "all" && w.topic !== bookFilterTopic) return false;
    if (bookFilterCol === "none") {
      const valid = new Set(getCollections().map(c => c.id));
      if (Array.isArray(w.collectionIds) && w.collectionIds.some(id => valid.has(id))) return false;
    } else if (bookFilterCol !== "all") {
      if (!Array.isArray(w.collectionIds) || !w.collectionIds.includes(bookFilterCol)) return false;
    }

    if (query) {
      const matchWord = normalizeStr(w.word).includes(query);
      const matchMean = normalizeStr(w.mean || "").includes(query);
      const matchRead = normalizeStr(w.read || w.readEn || "").includes(query);
      const matchOther = normalizeStr(w.other || "").includes(query);
      const matchTags = (w.tags || []).some(t => normalizeStr(t).includes(query));
      const matchTopic = normalizeStr(w.topic || "").includes(query);
      const matchHv = normalizeStr(w.hv || "").includes(query);
      return matchWord || matchMean || matchRead || matchOther || matchTags || matchTopic || matchHv;
    }
    return true;
  });

  return `
    <div class="page-title">
      <div>
        <h1>📒 Sổ Từ Vựng Toàn Năng</h1>
        <div class="page-sub">Quản lý tiếng Trung, tiếng Anh và mục ba ngôn ngữ song hành.</div>
      </div>
      <div style="display: flex; gap: 8px; flex-wrap: wrap;">
        <button class="btn ${running ? 'btn-danger' : 'btn-secondary'}" onclick="triggerManualEnrich()">
          ${running ? `⏹ Dừng bổ sung AI${progTxt}` : '✨ Tự động điền HSK'}
        </button>
        <button class="btn btn-primary" onclick="navigate('add')">➕ Thêm từ mới</button>
      </div>
    </div>

    ${emptyCount > 0 ? `
      <div class="cute-card" style="background: var(--powder-blue); border-color: var(--sky-blue); display: flex; justify-content: space-between; align-items: center; padding: 14px 20px; margin-bottom: 16px; flex-wrap: wrap; gap: 10px;">
        <div>
          <b style="color: var(--navy-blue); font-size: 15px;">
            ${running ? `⏳ Đang dùng Gemini AI bổ sung đầy đủ từ điển${progTxt}...` : `💡 Phát hiện có ${emptyCount} từ chưa có đầy đủ Pinyin, Nghĩa hoặc Ví dụ chuẩn!`}
          </b>
          <div style="font-size: 13px; color: var(--text-muted); margin-top: 2px;">
            ${running ? 'Dữ liệu được lưu tự động sau mỗi lô 15 từ. Bạn có thể bấm Dừng bất cứ lúc nào.' : 'Bấm nút bên cạnh để tự động điền toàn bộ qua Gemini AI & Kho từ điển HSK.'}
          </div>
        </div>
        <button class="btn ${running ? 'btn-danger' : 'btn-primary'} btn-sm" onclick="triggerManualEnrich()">
          ${running ? '⏹ Dừng ngay' : '✨ Tự động điền ngay'}
        </button>
      </div>
    ` : ''}

    <div class="filter-tabs">
      <button class="filter-tab ${bookFilterLang === 'all' ? 'active' : ''}" onclick="setBookLang('all')">Tất cả (${appState.words.length})</button>
      <button class="filter-tab ${bookFilterLang === 'zh' ? 'active' : ''}" onclick="setBookLang('zh')">🇨🇳 Tiếng Trung</button>
      <button class="filter-tab ${bookFilterLang === 'en' ? 'active' : ''}" onclick="setBookLang('en')">🇬🇧 Tiếng Anh</button>
      <button class="filter-tab ${bookFilterLang === 'tri' ? 'active' : ''}" onclick="setBookLang('tri')">🌐 Sổ ba ngôn ngữ</button>
    </div>

    ${renderBookListsBar(cols)}

    <div class="cute-card" style="padding: 14px 20px;">
      <div style="display: flex; gap: 12px; flex-wrap: wrap; align-items: center;">
        <select class="form-control" style="width: auto;" onchange="setBookStatus(this.value)">
          <option value="all" ${bookFilterStatus === 'all' ? 'selected' : ''}>Mọi trạng thái</option>
          <option value="learning" ${bookFilterStatus === 'learning' ? 'selected' : ''}>🟡 Chưa thuộc</option>
          <option value="done" ${bookFilterStatus === 'done' ? 'selected' : ''}>🟢 Đã thuộc</option>
          <option value="fav" ${bookFilterStatus === 'fav' ? 'selected' : ''}>⭐ Mục yêu thích</option>
        </select>

        <select class="form-control" style="width: auto;" onchange="setBookTopic(this.value)">
          <option value="all">Mọi chủ đề</option>
          ${DEFAULT_TOPICS.map(t => `<option value="${t}" ${bookFilterTopic === t ? 'selected' : ''}>${t}</option>`).join("")}
        </select>

        <button class="btn ${bookMultiSelectMode ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="toggleBookMultiSelect()">
          ${bookMultiSelectMode ? '✖ Thoát chọn nhiều' : '☑️ Chọn nhiều từ'}
        </button>

        <span style="font-size: 13.5px; color: var(--text-muted); margin-left: auto;">
          Tìm thấy <b>${filtered.length}</b> từ
        </span>
      </div>
      ${bookMultiSelectMode ? `
        <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-top: 12px; padding-top: 12px; border-top: 1px dashed var(--border-line);">
          <button class="btn btn-outline btn-sm" onclick="bookSelectAllShown()">Chọn tất cả ${filtered.length} từ đang hiển thị</button>
          <button class="btn btn-outline btn-sm" onclick="clearAllSelectedWords()">Bỏ chọn</button>
          <b style="font-size: 13.5px;">Đã chọn ${selCount} từ</b>
          <button class="btn btn-primary btn-sm" ${selCount ? '' : 'disabled'} onclick="openBulkCollectionModal()">🗂️ Thêm vào danh sách</button>
        </div>
      ` : ''}
    </div>

    <div class="cute-card">
      ${filtered.length ? filtered.map(w => renderVocabCardItem(w)).join("") : `
        <div style="text-align: center; padding: 40px 10px; color: var(--text-muted);">
          <div style="font-size: 40px; margin-bottom: 10px;">🔍☁️</div>
          <p>Không tìm thấy từ vựng nào khớp với bộ lọc.</p>
        </div>
      `}
    </div>

    ${bookCollectionModal ? renderCollectionModal() : ''}
  `;
}

// Thanh danh sách: lọc theo danh sách, tạo mới, ôn flashcard, đổi tên, xóa
function renderBookListsBar(cols) {
  const chip = (id, label, color, count) => `
    <button class="book-col-chip ${bookFilterCol === id ? 'active' : ''}" ${color ? `style="background:${color};"` : ''} onclick="setBookCol('${id}')">
      ${label} <span style="opacity:.65; font-size:12px;">(${count})</span>
    </button>`;
  const valid = new Set(cols.map(c => c.id));
  const noneCount = appState.words.filter(w => !(Array.isArray(w.collectionIds) && w.collectionIds.some(id => valid.has(id)))).length;
  return `
    <div class="cute-card" style="padding: 14px 18px; background: var(--light-blue);">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
        <b style="color: var(--navy-blue); font-size: 15px;">🗂️ Danh sách của tôi (${cols.length})</b>
        <button class="btn btn-primary btn-sm" onclick="openCreateCollectionModal()">➕ Tạo danh sách</button>
      </div>
      <div style="display: flex; gap: 8px; flex-wrap: wrap; align-items: center;">
        ${chip('all', '📚 Tất cả', '', appState.words.length)}
        ${cols.map(c => {
          const count = appState.words.filter(w => Array.isArray(w.collectionIds) && w.collectionIds.includes(c.id)).length;
          const active = bookFilterCol === c.id;
          return `
            <div class="book-col-chip ${active ? 'active' : ''}" style="background: ${c.color || '#DCEFFD'};">
              <span onclick="setBookCol('${c.id}')" style="cursor: pointer;">${c.icon || '📚'} <b>${escapeHtml(c.name)}</b> (${count})</span>
              <button class="col-mini-btn" onclick="startFlashcardFromCollection('${c.id}')" title="Ôn flashcard danh sách này">🃏</button>
              <button class="col-mini-btn" onclick="openRenameCollectionModal('${c.id}')" title="Đổi tên">✏️</button>
              <button class="col-mini-btn" onclick="deleteCollection('${c.id}')" title="Xóa danh sách (từ vẫn giữ trong sổ)">🗑️</button>
            </div>`;
        }).join("")}
        ${cols.length ? chip('none', '📭 Chưa vào danh sách', '', noneCount) : ''}
      </div>
    </div>`;
}

function setBookCol(id) { bookFilterCol = id; renderApp(); }

function bookSelectAllShown() {
  const query = normalizeStr(currentSearch);
  const valid = new Set(getCollections().map(c => c.id));
  appState.words.forEach(w => {
    if (bookFilterLang !== "all" && w.lang !== bookFilterLang) return;
    if (bookFilterStatus === "done" && !w.done) return;
    if (bookFilterStatus === "learning" && w.done) return;
    if (bookFilterStatus === "fav" && !w.fav) return;
    if (bookFilterTopic !== "all" && w.topic !== bookFilterTopic) return;
    if (bookFilterCol === "none") { if (Array.isArray(w.collectionIds) && w.collectionIds.some(id => valid.has(id))) return; }
    else if (bookFilterCol !== "all" && !(Array.isArray(w.collectionIds) && w.collectionIds.includes(bookFilterCol))) return;
    if (query) {
      const hay = [w.word, w.mean, w.read, w.readEn, w.other, w.topic, w.hv, ...(w.tags || [])].map(x => normalizeStr(x || "")).join(" ");
      if (!hay.includes(query)) return;
    }
    bookSelectedIds[w.id] = true;
  });
  renderApp();
}

function renderVocabCardItem(w) {
  const isZh = w.lang === "zh";
  const isTri = w.lang === "tri";

  const wordCols = getCollections().filter(c => Array.isArray(w.collectionIds) && w.collectionIds.includes(c.id));

  return `
    <article class="vocab-item ${bookSelectedIds[w.id] ? 'is-selected' : ''}" id="item_${w.id}">
      ${bookMultiSelectMode ? `<input type="checkbox" style="width:20px; height:20px; margin-right:10px; flex-shrink:0; align-self:center;" ${bookSelectedIds[w.id] ? 'checked' : ''} onchange="toggleSelectWord('${w.id}', this.checked)">` : ''}
      <div style="flex: 1;">
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          <span class="vocab-main-word ${isZh ? 'zh' : ''}">${escapeHtml(w.word)}</span>
          ${w.trad ? `<span style="color: var(--text-muted); font-size: 16px;">(${escapeHtml(w.trad)})</span>` : ''}
          <span class="vocab-reading">${escapeHtml(w.read || '')}</span>
          ${w.hv ? `<span class="tag-chip" style="background:#FFF3E0; color:#E65100;">Hán Việt: ${escapeHtml(w.hv)}</span>` : ''}

          ${isTri ? `
            <span style="font-size: 15px; color: var(--sky-blue); font-weight: 800;">| EN: ${escapeHtml(w.wordEn)}</span>
            <span style="font-size: 14px; color: var(--text-muted);">${escapeHtml(w.readEn || '')}</span>
          ` : ''}

          ${w.level ? `<span class="tag-chip level">${escapeHtml(w.level)}</span>` : ''}
          ${w.pos ? `<span class="tag-chip">${escapeHtml(w.pos)}</span>` : ''}
          ${w.source ? `<span class="tag-chip" style="background:#E8F5E9; color:#2E7D32;">💬 ${escapeHtml(w.source)}</span>` : ''}
        </div>

        <div class="vocab-meaning">
          <b>Nghĩa TV:</b> ${escapeHtml(w.mean || "(Chưa có nghĩa, bấm Tự động điền HSK hoặc Sửa để bổ sung)")}
          ${w.other ? ` · <span style="color: var(--text-muted);">${isZh ? 'Tiếng Anh: ' : 'Tiếng Trung: '} ${escapeHtml(w.other)}</span>` : ''}
        </div>

        <details style="margin-top: 6px; font-size: 14px;">
          <summary style="cursor: pointer; color: var(--sky-blue); font-weight: 700; user-select: none;">
            Xem chi tiết câu ví dụ, từ đồng nghĩa & ghi chú
          </summary>
          <div style="background: var(--light-blue); padding: 12px 16px; border-radius: var(--radius-sm); margin-top: 8px; display: grid; gap: 6px;">
            ${w.ex ? `
              <div>
                <b>Ví dụ:</b> ${escapeHtml(w.ex)}
                <button class="btn btn-secondary btn-sm" style="padding: 2px 7px; margin-left: 6px;" onclick="speakText('${escapeHtml(w.ex)}', '${w.lang}')">🔊</button>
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
          </div>
        </details>

        <div style="margin-top: 6px;">
          ${wordCols.map(c => `<span class="tag-chip" style="background:${c.color || '#DCEFFD'}; color:var(--navy-blue);">${c.icon || '📚'} ${escapeHtml(c.name)} <button style="border:none; background:none; cursor:pointer; font-size:11px;" onclick="removeWordFromCollection('${w.id}', '${c.id}')" title="Gỡ khỏi danh sách">✕</button></span>`).join(" ")}
          ${(w.tags || []).map(t => `<span class="tag-chip">#${escapeHtml(t)}</span>`).join(" ")}
        </div>
      </div>

      <div class="vocab-actions">
        <button class="btn btn-secondary btn-sm" onclick="speakText('${escapeHtml(w.word)}', '${w.lang}')" title="Nghe phát âm">🔊</button>
        <button class="btn btn-secondary btn-sm" onclick="toggleFavorite('${w.id}')" title="Yêu thích">${w.fav ? '⭐' : '☆'}</button>
        <button class="btn btn-secondary btn-sm" onclick="toggleMastered('${w.id}')">${w.done ? '✅ Đã thuộc' : '📖 Học lại'}</button>
        <button class="btn btn-secondary btn-sm" onclick="openAssignCollectionModal(['${w.id}'])" title="Thêm vào danh sách">🗂️ Danh sách</button>
        <button class="btn btn-secondary btn-sm" onclick="editWord('${w.id}')">✏️ Sửa</button>
        <button class="btn btn-danger btn-sm" onclick="deleteWord('${w.id}')">🗑️</button>
      </div>
    </article>
  `;
}

function setBookLang(l) { bookFilterLang = l; renderApp(); }
function setBookStatus(s) { bookFilterStatus = s; renderApp(); }
function setBookTopic(t) { bookFilterTopic = t; renderApp(); }

// VIEW 3: THÊM & SỬA TỪ VỰNG
function renderAddWordView() {
  const editItem = editingWordId ? appState.words.find(w => w.id === editingWordId) : null;
  const lang = editItem ? editItem.lang : currentAddLang;

  return `
    <div class="page-title">
      <div>
        <h1>${editItem ? '✏️ Chỉnh Sửa Từ Vựng' : '✏️ Thêm Từ Mới Vào Sổ'}</h1>
        <div class="page-sub">Hỗ trợ tự động bổ sung đầy đủ các trường thông tin cho cả Tiếng Trung và Tiếng Anh.</div>
      </div>
    </div>

    ${!editItem ? `
      <div class="filter-tabs">
        <button class="filter-tab ${lang === 'zh' ? 'active' : ''}" onclick="switchAddLang('zh')">🇨🇳 Tiếng Trung</button>
        <button class="filter-tab ${lang === 'en' ? 'active' : ''}" onclick="switchAddLang('en')">🇬🇧 Tiếng Anh</button>
        <button class="filter-tab ${lang === 'tri' ? 'active' : ''}" onclick="switchAddLang('tri')">🌐 Sổ ba ngôn ngữ (Trung - Anh - Việt)</button>
      </div>
    ` : ''}

    <div class="cute-card" id="addColPicker">${renderAddCollectionPicker()}</div>

    <div class="cute-card">
      <form id="vocabForm" onsubmit="handleSaveWord(event)">
        <div class="form-grid">
          ${renderFormFieldsByLang(lang, editItem)}
        </div>

        <div style="margin-top: 24px; display: flex; gap: 12px; align-items: center;">
          <button type="submit" class="btn btn-primary">${editItem ? '💾 Cập nhật từ vựng' : '✨ Lưu vào sổ'}</button>
          ${editItem ? `<button type="button" class="btn btn-outline" onclick="cancelEdit()">Hủy bỏ</button>` : ''}
        </div>
      </form>
    </div>

    ${!editItem ? `
      <div class="cute-card">
        <h3 style="font-size: 17px; font-weight: 800; color: var(--navy-blue); margin-bottom: 8px;">
          📦 Nhập nhanh nhiều từ (Batch Import)
        </h3>
        <p style="font-size: 13.5px; color: var(--text-muted); margin-bottom: 12px;">
          Nhập mỗi dòng một từ: <code>Từ vựng | Phiên âm | Nghĩa tiếng Việt</code>
        </p>
        <textarea id="batchInput" class="form-control" rows="4" placeholder="你好 | nǐ hǎo | xin chào&#10;谢谢 | xiè xie | cảm ơn"></textarea>
        <div style="margin-top: 10px;">
          <button class="btn btn-secondary" onclick="handleBatchImport()">Thêm toàn bộ danh sách</button>
        </div>
      </div>
    ` : ''}
  `;
}

function renderFormFieldsByLang(lang, data) {
  const d = data || {};
  let fields = "";

  if (lang === "zh") {
    fields = `
      <div class="form-group">
        <label>Chữ Hán giản thể*</label>
        <div style="display: flex; gap: 6px; align-items: center; width: 100%; min-width: 0;">
          <input id="zhWordInput" name="word" class="form-control" style="flex: 1; min-width: 0;" value="${escapeHtml(d.word || '')}" required placeholder="VD: 究竟" onblur="autoFillFormIfEmpty('zh')">
          <button type="button" id="btnAutoFillZh" class="btn btn-secondary btn-sm" style="flex-shrink: 0; padding: 9px 12px;" onclick="triggerSingleAutoFill('zh', true)" title="Tự động điền tất cả các trường cho từ này">✨ Điền</button>
        </div>
      </div>
      <div class="form-group">
        <label>Chữ Hán phồn thể (không bắt buộc)</label>
        <input name="trad" class="form-control" value="${escapeHtml(d.trad || '')}" placeholder="VD: 學習">
      </div>
      <div class="form-group">
        <label>Pinyin có dấu thanh điệu*</label>
        <input id="pinyinInput" name="read" class="form-control" value="${escapeHtml(d.read || '')}" required placeholder="VD: jiūjìng">
        <div class="pinyin-helpers">
          ${["ā","á","ǎ","à","ē","é","ě","è","ī","í","ǐ","ì","ō","ó","ǒ","ò","ū","ú","ǔ","ù","ǖ","ǘ","ǚ","ǜ"].map(c => `
            <button type="button" onclick="insertToneChar('${c}')">${c}</button>
          `).join("")}
        </div>
      </div>
      <div class="form-group">
        <label>Hán Việt</label>
        <input name="hv" class="form-control" value="${escapeHtml(d.hv || '')}" placeholder="VD: Cứu cánh">
      </div>
      <div class="form-group">
        <label>Từ loại</label>
        <input name="pos" class="form-control" value="${escapeHtml(d.pos || '')}" placeholder="VD: Phó từ">
      </div>
      <div class="form-group">
        <label>Nghĩa tiếng Việt*</label>
        <input name="mean" class="form-control" value="${escapeHtml(d.mean || '')}" required placeholder="VD: Rốt cuộc">
      </div>
      <div class="form-group">
        <label>Nghĩa tiếng Anh</label>
        <input name="other" class="form-control" value="${escapeHtml(d.other || '')}" placeholder="VD: after all, actually">
      </div>
      <div class="form-group">
        <label>Cấp độ HSK</label>
        <select name="level" class="form-control">
          <option value="">-- Chọn HSK --</option>
          ${HSK_LEVELS.map(h => `<option value="${h}" ${d.level === h ? 'selected' : ''}>${h}</option>`).join("")}
        </select>
      </div>
      <div class="form-group full">
        <label>Ví dụ tiếng Trung</label>
        <input name="ex" class="form-control" value="${escapeHtml(d.ex || '')}" placeholder="VD: 你究竟去不去？ / 究竟发生什么事了？">
      </div>
      <div class="form-group full">
        <label>Pinyin của ví dụ</label>
        <input name="exRead" class="form-control" value="${escapeHtml(d.exRead || '')}" placeholder="VD: Nǐ jiūjìng qù bu qù?">
      </div>
      <div class="form-group full">
        <label>Dịch nghĩa câu ví dụ</label>
        <input name="exMean" class="form-control" value="${escapeHtml(d.exMean || '')}" placeholder="VD: Rốt cuộc bạn có đi không?">
      </div>
      <div class="form-group">
        <label>Từ đồng nghĩa</label>
        <input name="syn" class="form-control" value="${escapeHtml(d.syn || '')}" placeholder="VD: 到底">
      </div>
      <div class="form-group">
        <label>Từ trái nghĩa</label>
        <input name="ant" class="form-control" value="${escapeHtml(d.ant || '')}" placeholder="VD: ...">
      </div>
      <div class="form-group full">
        <label>Cụm từ thường đi kèm (Collocations)</label>
        <input name="colloc" class="form-control" value="${escapeHtml(d.colloc || '')}" placeholder="VD: 究竟是谁, 究竟怎么样">
      </div>
    `;
  } else if (lang === "en") {
    fields = `
      <div class="form-group">
        <label>Vocabulary (Từ vựng)*</label>
        <div style="display: flex; gap: 6px; align-items: center; width: 100%; min-width: 0;">
          <input id="enWordInput" name="word" class="form-control" style="flex: 1; min-width: 0;" value="${escapeHtml(d.word || '')}" required placeholder="VD: figure out" onblur="autoFillFormIfEmpty('en')">
          <button type="button" id="btnAutoFillEn" class="btn btn-secondary btn-sm" style="flex-shrink: 0; padding: 9px 12px;" onclick="triggerSingleAutoFill('en', true)" title="Tự động điền IPA, Đồng nghĩa, Trái nghĩa, Collocations, Word Family, Phrasal Verbs & Ghi chú">✨ Điền</button>
        </div>
      </div>
      <div class="form-group">
        <label>Phát âm IPA*</label>
        <input name="read" class="form-control" value="${escapeHtml(d.read || '')}" placeholder="VD: /rɪˈzɪl.jəns/">
      </div>
      <div class="form-group">
        <label>Part of Speech (Từ loại)</label>
        <input name="pos" class="form-control" value="${escapeHtml(d.pos || '')}" placeholder="VD: Noun, Verb, Adj">
      </div>
      <div class="form-group">
        <label>Nghĩa tiếng Việt*</label>
        <input name="mean" class="form-control" value="${escapeHtml(d.mean || '')}" required placeholder="VD: Sự kiên cường, bền bỉ">
      </div>
      <div class="form-group">
        <label>Nghĩa tiếng Trung</label>
        <input name="other" class="form-control" value="${escapeHtml(d.other || '')}" placeholder="VD: 韧性，复原力">
      </div>
      <div class="form-group">
        <label>Cấp độ CEFR</label>
        <select name="level" class="form-control">
          <option value="">-- Chọn CEFR --</option>
          ${CEFR_LEVELS.map(c => `<option value="${c}" ${d.level === c ? 'selected' : ''}>${c}</option>`).join("")}
        </select>
      </div>
      <div class="form-group full">
        <label>Example Sentence (Câu ví dụ)</label>
        <input name="ex" class="form-control" value="${escapeHtml(d.ex || '')}" placeholder="VD: She showed great resilience.">
      </div>
      <div class="form-group full">
        <label>Dịch nghĩa câu ví dụ</label>
        <input name="exMean" class="form-control" value="${escapeHtml(d.exMean || '')}" placeholder="VD: Cô ấy đã thể hiện sự kiên cường to lớn.">
      </div>
      <div class="form-group">
        <label>Synonyms (Đồng nghĩa)</label>
        <input name="syn" class="form-control" value="${escapeHtml(d.syn || '')}" placeholder="VD: tenacity, toughness">
      </div>
      <div class="form-group">
        <label>Antonyms (Trái nghĩa)</label>
        <input name="ant" class="form-control" value="${escapeHtml(d.ant || '')}" placeholder="VD: fragility, weakness">
      </div>
      <div class="form-group">
        <label>Collocations</label>
        <input name="colloc" class="form-control" value="${escapeHtml(d.colloc || '')}" placeholder="VD: build resilience">
      </div>
      <div class="form-group">
        <label>Word Family</label>
        <input name="fam" class="form-control" value="${escapeHtml(d.fam || '')}" placeholder="VD: resilient (adj), resiliently (adv)">
      </div>
      <div class="form-group full">
        <label>Phrasal Verbs liên quan</label>
        <input name="phr" class="form-control" value="${escapeHtml(d.phr || '')}" placeholder="VD: bounce back">
      </div>
    `;
  } else {
    fields = `
      <div class="form-group">
        <label>Tiếng Trung (Giản thể)*</label>
        <input name="word" class="form-control" value="${escapeHtml(d.word || '')}" required placeholder="VD: 热情">
      </div>
      <div class="form-group">
        <label>Pinyin</label>
        <input name="read" class="form-control" value="${escapeHtml(d.read || '')}" placeholder="VD: rè qíng">
      </div>
      <div class="form-group">
        <label>Tiếng Anh (Vocabulary)*</label>
        <input name="wordEn" class="form-control" value="${escapeHtml(d.wordEn || '')}" required placeholder="VD: Enthusiastic">
      </div>
      <div class="form-group">
        <label>IPA Tiếng Anh</label>
        <input name="readEn" class="form-control" value="${escapeHtml(d.readEn || '')}" placeholder="VD: /ɪnˌθjuː.ziˈæs.tɪk/">
      </div>
      <div class="form-group">
        <label>Hán Việt</label>
        <input name="hv" class="form-control" value="${escapeHtml(d.hv || '')}" placeholder="VD: Nhiệt tình">
      </div>
      <div class="form-group">
        <label>Nghĩa tiếng Việt*</label>
        <input name="mean" class="form-control" value="${escapeHtml(d.mean || '')}" required placeholder="VD: Nhiệt tình, hăng hái">
      </div>
    `;
  }

  fields += `
    <div class="form-group">
      <label>Chủ đề từ vựng</label>
      <input name="topic" class="form-control" list="topicDatalist" value="${escapeHtml(d.topic || '')}" placeholder="Chọn hoặc gõ chủ đề mới">
      <datalist id="topicDatalist">
        ${DEFAULT_TOPICS.map(t => `<option value="${t}">`).join("")}
      </datalist>
    </div>
    <div class="form-group">
      <label>Thẻ Tags (cách nhau bởi dấu phẩy)</label>
      <input name="tags" class="form-control" value="${escapeHtml((d.tags || []).join(", "))}" placeholder="VD: hsk, giao-tiep, quan-trong">
    </div>
    <div class="form-group full">
      <label>Ghi chú cá nhân (Mẹo nhớ, câu chuyện, lưu ý ngữ pháp)</label>
      <textarea name="note" class="form-control" placeholder="Cấu trúc: ... Ngữ pháp: ... Lưu ý: ...">${escapeHtml(d.note || '')}</textarea>
    </div>
  `;

  return fields;
}

// VIEW 4: FLASHCARD THÔNG MINH
function renderFlashcardView() {
  if (!flashcardSession) {
    return renderFlashcardSetup();
  }

  const { list, index, mode, hideReading, flipped } = flashcardSession;
  if (index >= list.length) {
    return `
      <div class="cute-card" style="text-align: center; padding: 40px 20px;">
        <div style="font-size: 50px; margin-bottom: 12px;">🎉🌟☁️</div>
        <h2 style="color: var(--navy-blue); margin-bottom: 8px;">Chúc mừng bạn đã hoàn thành phiên ôn tập!</h2>
        <p style="color: var(--text-muted); margin-bottom: 24px;">Bạn vừa ôn tập xuất sắc ${list.length} thẻ ghi nhớ.</p>
        <button class="btn btn-primary" onclick="endFlashcardSession()">Quay về trang chủ</button>
      </div>
    `;
  }

  const word = list[index];
  const isZh = word.lang === "zh";

  let frontTitle = "";
  let frontSubtitle = "";

  if (mode === "zv" || mode === "ev" || mode === "say" || mode === "random") {
    frontTitle = word.word;
    frontSubtitle = hideReading ? "" : (word.read || word.readEn || "");
  } else if (mode === "vz" || mode === "ve") {
    frontTitle = word.mean;
    frontSubtitle = "(Đoán chữ ngoại ngữ tương ứng)";
  } else if (mode === "listen") {
    frontTitle = "🎧";
    frontSubtitle = "Nghe âm thanh và đoán từ";
  }

  return `
    <div class="page-title">
      <div>
        <h1>🃏 Flashcard Thông Minh · Thẻ ${index + 1} / ${list.length}</h1>
        <div class="page-sub">Nhấn vào thẻ hoặc phím Cách để lật mặt thẻ.</div>
      </div>
      <div style="display: flex; gap: 8px;">
        <button class="btn btn-outline btn-sm" onclick="toggleReadingVisibility()">
          ${hideReading ? '👁️ Hiện Pinyin/IPA' : '🙈 Ẩn Pinyin/IPA'}
        </button>
        <button class="btn btn-danger btn-sm" onclick="endFlashcardSession()">Dừng ôn</button>
      </div>
    </div>

    <div class="flashcard-wrapper">
      <div class="flashcard-3d ${flipped ? 'flipped' : ''}" onclick="toggleFlipFlashcard()">
        <div class="fc-face fc-front">
          <span class="tag-chip" style="position: absolute; top: 16px; left: 16px;">
            ${word.lang === 'zh' ? '🇨🇳 Tiếng Trung' : (word.lang === 'en' ? '🇬🇧 Tiếng Anh' : '🌐 Ba ngữ')}
          </span>
          <div class="fc-word ${isZh ? 'zh' : ''}">${escapeHtml(frontTitle)}</div>
          <div class="fc-reading">${escapeHtml(frontSubtitle)}</div>
          <div style="font-size: 13.5px; color: var(--text-muted);">
            ${mode === 'listen' ? 'Bấm nút loa bên dưới để nghe lại' : 'Chạm để lật thẻ xem nghĩa'}
          </div>
        </div>

        <div class="fc-face fc-back">
          <div class="fc-word ${isZh ? 'zh' : ''}" style="font-size: 32px;">${escapeHtml(word.word)}</div>
          <div class="fc-reading" style="font-size: 18px;">${escapeHtml(word.read || word.readEn || '')}</div>
          <div class="fc-mean">${escapeHtml(word.mean)}</div>
          ${word.hv ? `<div style="color: #E65100; font-weight: 700; margin-bottom: 6px;">Hán Việt: ${escapeHtml(word.hv)}</div>` : ''}

          ${word.ex ? `
            <div class="fc-example">
              <div><b>Ví dụ:</b> ${escapeHtml(word.ex)}</div>
              ${word.exRead ? `<div style="color: var(--text-muted); font-size: 13px;">${escapeHtml(word.exRead)}</div>` : ''}
              ${word.exMean ? `<div style="color: var(--navy-blue);">${escapeHtml(word.exMean)}</div>` : ''}
            </div>
          ` : ''}
        </div>
      </div>
    </div>

    <div style="display: flex; justify-content: center; gap: 10px; margin: 18px 0; flex-wrap: wrap;">
      <button class="btn btn-secondary" onclick="speakText('${escapeHtml(word.word)}', '${word.lang}')">
        🔊 Nghe từ
      </button>
      ${word.ex ? `
        <button class="btn btn-secondary" onclick="speakText('${escapeHtml(word.ex)}', '${word.lang}')">
          📢 Nghe cả câu
        </button>
      ` : ''}
      <button class="btn btn-secondary" onclick="toggleVoiceRecorderModal('${word.id}')">
        🎤 Thu âm luyện đọc
      </button>
    </div>

    <div class="cute-card" style="text-align: center; max-width: 620px; margin: 0 auto; background: var(--light-blue);">
      <div style="font-size: 13.5px; font-weight: 700; color: var(--navy-blue); margin-bottom: 10px;">
        ĐÁNH GIÁ MỨC ĐỘ GHI NHỚ ĐỂ TÍNH LỊCH ÔN:
      </div>
      <div style="display: flex; gap: 8px; justify-content: center; flex-wrap: wrap;">
        <button class="btn btn-danger" onclick="gradeCurrentCard(0)">Chưa nhớ (0 ngày)</button>
        <button class="btn btn-secondary" onclick="gradeCurrentCard(1)">Khó nhớ</button>
        <button class="btn btn-primary" onclick="gradeCurrentCard(2)">Đã nhớ</button>
        <button class="btn btn-secondary" style="background: var(--success); color: #fff;" onclick="gradeCurrentCard(3)">Rất dễ</button>
      </div>
    </div>
  `;
}

function renderFlashcardSetup() {
  return `
    <div class="page-title">
      <div>
        <h1>🃏 Flashcard Thông Minh</h1>
        <div class="page-sub">Luyện trí nhớ dài hạn bằng thuật toán Spaced Repetition (SRS).</div>
      </div>
    </div>

    <div class="cute-card" style="max-width: 600px; margin: 0 auto;">
      <h3 style="font-size: 18px; font-weight: 800; color: var(--navy-blue); margin-bottom: 14px;">
        Thiết lập phiên học Flashcard
      </h3>

      <div class="form-group" style="margin-bottom: 14px;">
        <label>Chế độ học</label>
        <select id="fcModeSelect" class="form-control">
          <option value="zv">Trung → Việt</option>
          <option value="vz">Việt → Trung</option>
          <option value="ev">Anh → Việt</option>
          <option value="ve">Việt → Anh</option>
          <option value="say">Nhìn chữ và đọc thành tiếng</option>
          <option value="listen">Nghe âm thanh và đoán từ</option>
          <option value="random">Flashcard ngẫu nhiên (kết hợp)</option>
        </select>
      </div>

      <div class="form-group" style="margin-bottom: 20px;">
        <label>Phạm vi từ vựng</label>
        <select id="fcScopeSelect" class="form-control">
          <option value="due">Các từ cần ôn hôm nay (${getDueWords().length} từ)</option>
          <option value="all">Toàn bộ kho từ vựng (${appState.words.length} từ)</option>
          <option value="fav">Chỉ các từ yêu thích (⭐)</option>
        </select>
      </div>

      <button class="btn btn-primary" style="width: 100%;" onclick="startFlashcardsFromSetup()">
        ✨ Bắt đầu phiên ôn luyện
      </button>
    </div>
  `;
}

// VIEW 5: LUYỆN PHÁT ÂM
function renderPronunciationView() {
  const currentWord = selectedPronWordId 
    ? appState.words.find(w => w.id === selectedPronWordId) 
    : appState.words[0];

  return `
    <div class="page-title">
      <div>
        <h1>🎤 Phòng Luyện Phát Âm Chuyên Sâu</h1>
        <div class="page-sub">Phân định chuẩn xác giữa Nghe mẫu (TTS), Nhận dạng chữ (STT) và Đánh giá phát âm.</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="cute-card">
        <h3 style="font-size: 17px; font-weight: 800; color: var(--navy-blue); margin-bottom: 12px;">
          Chọn từ vựng để luyện đọc
        </h3>
        <div style="max-height: 400px; overflow-y: auto;">
          ${appState.words.map(w => `
            <div class="vocab-item" style="padding: 10px; cursor: pointer; border-radius: var(--radius-sm); ${w.id === (currentWord ? currentWord.id : '') ? 'background: var(--powder-blue);' : ''}" onclick="selectPronWord('${w.id}')">
              <div>
                <b class="${w.lang}">${escapeHtml(w.word)}</b> 
                <span class="vocab-reading">${escapeHtml(w.read || w.readEn || '')}</span>
                <div style="font-size: 12.5px; color: var(--text-muted);">${escapeHtml(w.mean || '')}</div>
              </div>
              <span class="tag-chip">${w.lang === 'zh' ? '🇨🇳 Trung' : (w.lang === 'en' ? '🇬🇧 Anh' : '🌐 Ba ngữ')}</span>
            </div>
          `).join("")}
        </div>
      </div>

      <div class="cute-card">
        ${currentWord ? renderPronPracticeCard(currentWord) : '<p>Chưa chọn từ vựng.</p>'}
      </div>
    </div>
  `;
}

function renderPronPracticeCard(w) {
  const isZh = w.lang === "zh";

  return `
    <div style="text-align: center;">
      <span class="tag-chip">${w.level || (isZh ? 'HSK' : 'CEFR')}</span>
      <div class="fc-word ${isZh ? 'zh' : ''}" style="margin: 12px 0 4px; font-size: 44px;">
        ${escapeHtml(w.word)}
      </div>
      <div class="fc-reading" style="font-size: 20px; color: var(--sky-blue); margin-bottom: 8px;">
        ${escapeHtml(w.read || w.readEn || '')}
      </div>
      <div style="font-size: 16px; font-weight: 700; color: var(--text-main); margin-bottom: 16px;">
        ${escapeHtml(w.mean)}
      </div>

      <div style="display: flex; gap: 8px; justify-content: center; margin-bottom: 20px; flex-wrap: wrap;">
        <button class="btn btn-secondary" onclick="speakText('${escapeHtml(w.word)}', '${w.lang}')">
          🔊 Nghe đọc mẫu (1x)
        </button>
        <button class="btn btn-secondary" onclick="speakSlowly('${escapeHtml(w.word)}', '${w.lang}')">
          🐢 Nghe chậm (0.75x)
        </button>
      </div>

      <div style="background: var(--light-blue); border: 2px dashed var(--baby-blue); border-radius: var(--radius-md); padding: 20px;">
        <div style="font-weight: 800; color: var(--navy-blue); margin-bottom: 8px;">
          GHI ÂM VÀ ĐỐI CHIẾU GIỌNG ĐỌC
        </div>

        <div style="margin: 14px 0;">
          <button id="recBtn" class="btn btn-primary" onclick="toggleAudioRecording('${w.word}', '${w.lang}')">
            ⏺ Bắt đầu ghi âm
          </button>
        </div>

        <div id="recordingFeedback" style="font-size: 14px; color: var(--text-muted); min-height: 24px;">
          Nhấn nút để bắt đầu đọc mẫu từ này.
        </div>

        <div id="audioPlayerContainer" style="margin-top: 14px; display: none;">
          <audio id="userAudioPlayer" controls style="width: 100%; max-width: 320px;"></audio>
        </div>
      </div>
    </div>
  `;
}

// VIEW 6: KIỂM TRA TỪ VỰNG
let quizState = null;

function renderQuizView() {
  if (quizState && quizState.questions) {
    return renderActiveQuiz();
  }

  return `
    <div class="page-title">
      <div>
        <h1>📝 Đấu Trường Từ Vựng</h1>
        <div class="page-sub">Đa dạng các hình thức kiểm tra giúp khắc sâu phản xạ từ ngữ.</div>
      </div>
    </div>

    <div class="cute-card" style="max-width: 680px; margin: 0 auto;">
      <h3 style="font-size: 18px; font-weight: 800; color: var(--navy-blue); margin-bottom: 16px;">
        Cấu hình bài kiểm tra từ vựng
      </h3>

      <div class="form-group" style="margin-bottom: 14px;">
        <label>Dạng bài tập</label>
        <select id="quizTypeSelect" class="form-control">
          <option value="mc">1. Trắc nghiệm chọn nghĩa đúng</option>
          <option value="write">2. Nhìn nghĩa và viết từ vựng</option>
          <option value="listen">3. Nghe âm thanh và chọn từ</option>
          <option value="dictation">4. Nghe và viết chính tả (Dictation)</option>
          <option value="fill">5. Tự kiểm tra ghi nhớ</option>
        </select>
      </div>

      <div class="form-group" style="margin-bottom: 14px;">
        <label>Ngôn ngữ kiểm tra</label>
        <select id="quizLangSelect" class="form-control">
          <option value="all">Tất cả ngôn ngữ</option>
          <option value="zh">Tiếng Trung</option>
          <option value="en">Tiếng Anh</option>
        </select>
      </div>

      <div class="form-group" style="margin-bottom: 22px;">
        <label>Số lượng câu hỏi</label>
        <select id="quizCountSelect" class="form-control">
          <option value="5">5 câu (Nhanh)</option>
          <option value="10" selected>10 câu (Chuẩn)</option>
          <option value="20">20 câu (Thử thách)</option>
        </select>
      </div>

      <button class="btn btn-primary" style="width: 100%;" onclick="startQuizSession()">
        🚀 Bắt đầu bài kiểm tra ngay
      </button>
    </div>
  `;
}

function renderActiveQuiz() {
  const { type, questions, index, score, wrongList, answered } = quizState;

  if (index >= questions.length) {
    const finalScore = Math.round((score / questions.length) * 100);
    appState.quizHistory.push({ date: getTodayDateString(0), score: finalScore });
    saveDatabase();

    return `
      <div class="cute-card" style="text-align: center; max-width: 640px; margin: 0 auto; padding: 36px 20px;">
        <div style="font-size: 54px; margin-bottom: 12px;">🏆⭐</div>
        <h2 style="color: var(--navy-blue); margin-bottom: 6px;">Hoàn thành bài kiểm tra!</h2>
        <div style="font-size: 38px; font-weight: 900; color: var(--navy-blue); margin: 12px 0;">
          ${finalScore} <span style="font-size: 20px; color: var(--text-muted);">/ 100 Điểm</span>
        </div>
        <p style="color: var(--text-muted); margin-bottom: 20px;">
          Số câu đúng: <b>${score}</b> / ${questions.length} câu.
        </p>

        <div style="display: flex; gap: 10px; justify-content: center;">
          <button class="btn btn-primary" onclick="restartQuiz()">Làm lại bài này</button>
          <button class="btn btn-secondary" onclick="exitQuiz()">Kết thúc</button>
        </div>
      </div>
    `;
  }

  const currentW = questions[index];

  return `
    <div class="page-title">
      <div>
        <h1>📝 Kiểm tra Từ vựng · Câu ${index + 1} / ${questions.length}</h1>
        <div class="page-sub">Điểm số hiện tại: ${score}</div>
      </div>
      <button class="btn btn-danger btn-sm" onclick="exitQuiz()">Thoát</button>
    </div>

    <div class="cute-card" style="max-width: 680px; margin: 0 auto;">
      ${renderQuizQuestionBody(type, currentW, answered)}

      ${answered ? `
        <div style="margin-top: 20px; text-align: right;">
          <button class="btn btn-primary" onclick="nextQuizQuestion()">Câu tiếp theo ➔</button>
        </div>
      ` : ''}
    </div>
  `;
}

function renderQuizQuestionBody(type, w, answered) {
  if (type === "mc") {
    const options = [w.mean];
    const otherMeans = appState.words.filter(x => x.mean && x.mean !== w.mean).map(x => x.mean);
    otherMeans.sort(() => Math.random() - 0.5);
    options.push(...otherMeans.slice(0, 3));
    options.sort(() => Math.random() - 0.5);

    return `
      <div style="text-align: center; margin-bottom: 20px;">
        <span style="font-size: 14px; color: var(--text-muted); font-weight: 700;">Nghĩa của từ này là gì?</span>
        <div class="fc-word ${w.lang}" style="font-size: 38px; margin-top: 8px;">${escapeHtml(w.word)}</div>
        <div class="fc-reading">${escapeHtml(w.read || w.readEn || '')}</div>
      </div>
      <div>
        ${options.map((opt, i) => {
          let btnClass = "quiz-option";
          if (answered) {
            if (opt === w.mean) btnClass += " correct";
            else if (opt === quizState.userAnswer) btnClass += " incorrect";
          }
          return `
            <button class="${btnClass}" onclick="handleAnswerMC('${escapeHtml(opt)}')">
              <span>${i + 1}. ${escapeHtml(opt)}</span>
              ${answered && opt === w.mean ? '<span>✓</span>' : ''}
            </button>
          `;
        }).join("")}
      </div>
    `;
  } else if (type === "write" || type === "dictation") {
    return `
      <div style="text-align: center; margin-bottom: 20px;">
        ${type === 'dictation' ? `
          <button class="btn btn-secondary" onclick="speakText('${escapeHtml(w.word)}', '${w.lang}')" style="font-size: 20px; padding: 12px 24px;">
            🔊 Bấm để nghe từ
          </button>
        ` : `
          <div class="fc-mean" style="margin: 10px 0; font-size: 30px;">${escapeHtml(w.mean)}</div>
        `}
      </div>

      <div style="max-width: 400px; margin: 0 auto;">
        <input id="writeInput" class="form-control" style="font-size: 18px; text-align: center;" placeholder="Gõ từ vào đây..." autocomplete="off" ${answered ? 'disabled' : ''}>
        ${!answered ? `
          <button class="btn btn-primary" style="width: 100%; margin-top: 12px;" onclick="handleAnswerWrite()">
            Kiểm tra đáp án
          </button>
        ` : `
          <div style="margin-top: 14px; text-align: center;">
            Đáp án đúng: <b style="color: var(--success); font-size: 20px;">${escapeHtml(w.word)}</b>
          </div>
        `}
      </div>
    `;
  } else {
    return `
      <div style="text-align: center; padding: 20px 0;">
        <span style="font-size: 14px; color: var(--text-muted);">Nghĩa tiếng Việt:</span>
        <div style="font-size: 26px; font-weight: 800; margin: 10px 0;">${escapeHtml(w.mean)}</div>
        <div style="display: flex; gap: 10px; justify-content: center; margin-top: 16px;">
          <button class="btn btn-danger" onclick="handleSelfCheck(false)">Chưa thuộc</button>
          <button class="btn btn-primary" onclick="handleSelfCheck(true)">Đã thuộc chính xác</button>
        </div>
      </div>
    `;
  }
}

// VIEW 7: LỊCH ÔN TẬP (CALENDAR)
function renderCalendarView() {
  const todayStr = getTodayDateString(0);
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysHeader = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

  let cellsHtml = "";
  for (let i = 0; i < firstDay; i++) {
    cellsHtml += `<div class="cal-cell" style="opacity: 0.3; pointer-events: none;"></div>`;
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const isToday = dStr === todayStr;
    const dueCount = appState.words.filter(w => w.due === dStr).length;
    const reviewsLogged = appState.logs[dStr] || 0;

    cellsHtml += `
      <div class="cal-cell ${isToday ? 'today' : ''} ${reviewsLogged > 0 ? 'has-done' : ''}" onclick="showDayDetail('${dStr}')">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <b>${day}</b>
          ${reviewsLogged > 0 ? '<span title="Đã ôn tập">✅</span>' : ''}
        </div>
        ${dueCount > 0 ? `<div class="cal-due-pill">${dueCount} từ hẹn ôn</div>` : ''}
      </div>
    `;
  }

  const streak = calculateStreak();

  return `
    <div class="page-title">
      <div>
        <h1>📅 Lịch Ôn Tập Thông Minh</h1>
        <div class="page-sub">Theo dõi chuỗi ngày học liên tục và các mốc Spaced Repetition.</div>
      </div>
    </div>

    <div class="stats-grid">
      <div class="stat-box"><b style="color: var(--accent-pink);">🔥 ${streak}</b><span>Ngày liên tiếp</span></div>
      <div class="stat-box"><b style="color: var(--danger);">${getDueWords().length}</b><span>Từ cần ôn hôm nay</span></div>
      <div class="stat-box"><b>${Object.keys(appState.logs).length}</b><span>Tổng ngày đã học</span></div>
    </div>

    <div class="cute-card">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
        <h3 style="font-size: 18px; font-weight: 800; color: var(--navy-blue);">Tháng ${month + 1} / ${year}</h3>
        <span style="font-size: 13px; color: var(--text-muted);">Ô màu xanh đậm là hôm nay</span>
      </div>

      <div class="cal-grid">
        ${daysHeader.map(h => `<div class="cal-header-day">${h}</div>`).join("")}
        ${cellsHtml}
      </div>
    </div>
  `;
}

// VIEW 8: THỐNG KÊ HỌC TẬP
function renderStatsView() {
  const total = appState.words.length;
  const mastered = appState.words.filter(w => w.done).length;
  const lapses = appState.words.filter(w => (w.lapses || 0) > 0).sort((a,b) => b.lapses - a.lapses);
  const totalReviews = Object.values(appState.logs).reduce((a, b) => a + b, 0);

  const avgQuiz = appState.quizHistory.length
    ? Math.round(appState.quizHistory.reduce((a, b) => a + b.score, 0) / appState.quizHistory.length)
    : "–";

  return `
    <div class="page-title">
      <div>
        <h1>📊 Báo Cáo & Thống Kê Học Tập</h1>
        <div class="page-sub">Ghi nhận từng bước tiến bộ trên con đường chinh phục ngoại ngữ.</div>
      </div>
    </div>

    <div class="stats-grid">
      <div class="stat-box"><b>${total}</b><span>Tổng từ đã thêm</span></div>
      <div class="stat-box"><b style="color: var(--success);">${mastered}</b><span>Đã làm chủ</span></div>
      <div class="stat-box"><b>${totalReviews}</b><span>Tổng lượt ôn tập</span></div>
      <div class="stat-box"><b style="color: var(--navy-blue);">${avgQuiz}</b><span>Điểm kiểm tra TB</span></div>
    </div>

    <div class="cute-card">
      <h3 style="font-size: 17px; font-weight: 800; color: var(--navy-blue); margin-bottom: 12px;">
        ⚠️ Những từ thường quên nhất (Cần chú ý)
      </h3>
      ${lapses.length ? lapses.slice(0, 6).map(w => `
        <div class="vocab-item">
          <div>
            <b class="${w.lang}">${escapeHtml(w.word)}</b> 
            <span class="vocab-reading">${escapeHtml(w.read || w.readEn || '')}</span>
            <div style="font-size: 13.5px; color: var(--text-muted);">${escapeHtml(w.mean || '')}</div>
          </div>
          <span class="tag-chip" style="background: var(--danger-bg); color: var(--danger);">
            Đã quên ${w.lapses} lần
          </span>
        </div>
      `).join("") : '<p style="color: var(--text-muted); font-size: 14px;">Chưa có từ nào bị quên nhiều. Rất xuất sắc!</p>'}
    </div>
  `;
}

// VIEW 9: CÀI ĐẶT & SAO LƯU
function renderSettingsView() {
  const running = typeof isBatchEnriching !== "undefined" && isBatchEnriching;
  const progTxt = typeof enrichProgressText !== "undefined" && enrichProgressText ? ` (${enrichProgressText})` : "";

  return `
    <div class="page-title">
      <div>
        <h1>⚙️ Cài Đặt & Quản Trị Hệ Thống</h1>
        <div class="page-sub">Tùy biến trải nghiệm và sao lưu phục hồi dữ liệu an toàn.</div>
      </div>
    </div>

    <div class="cute-card">
      <h3 style="font-size: 18px; font-weight: 800; color: var(--navy-blue); margin-bottom: 16px;">Trải nghiệm & Giọng đọc</h3>
      <div class="form-grid">
        <div class="form-group">
          <label>Chế độ giao diện</label>
          <select class="form-control" onchange="handleSettingChange('theme', this.value)">
            <option value="light" ${appState.settings.theme === 'light' ? 'selected' : ''}>Cute Blue Pastel (Sáng)</option>
            <option value="dark" ${appState.settings.theme === 'dark' ? 'selected' : ''}>Navy Pastel (Tối)</option>
          </select>
        </div>

        <div class="form-group">
          <label>Tốc độ đọc mẫu (TTS Rate)</label>
          <select class="form-control" onchange="handleSettingChange('ttsRate', this.value)">
            <option value="0.5" ${appState.settings.ttsRate == 0.5 ? 'selected' : ''}>0.5x (Rất chậm)</option>
            <option value="0.75" ${appState.settings.ttsRate == 0.75 ? 'selected' : ''}>0.75x (Chậm rõ thanh)</option>
            <option value="1.0" ${appState.settings.ttsRate == 1.0 ? 'selected' : ''}>1.0x (Tự nhiên)</option>
          </select>
        </div>

        <div class="form-group">
          <label>Giọng tiếng Anh ưu tiên</label>
          <select class="form-control" onchange="handleSettingChange('enVoice', this.value)">
            <option value="us" ${appState.settings.enVoice === 'us' ? 'selected' : ''}>Anh-Mỹ (US English)</option>
            <option value="uk" ${appState.settings.enVoice === 'uk' ? 'selected' : ''}>Anh-Anh (UK English)</option>
          </select>
        </div>
      </div>
    </div>

    <div class="cute-card">
      <h3 style="font-size: 18px; font-weight: 800; color: var(--navy-blue); margin-bottom: 8px;">✨ Tự động bổ sung từ điển thông minh (Google Gemini AI)</h3>
      <p style="font-size: 13.5px; color: var(--text-muted); margin-bottom: 12px;">
        Dán API Key miễn phí từ Google AI Studio. Khi có Key, bạn có thể gõ 1 chữ ở mục Thêm từ hoặc bấm "✨ Tự động điền HSK" để hoàn thiện toàn bộ 15 trường cho cả nghìn từ!
      </p>
      <div class="form-group">
        <label>Gemini API Key</label>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <input type="password" class="form-control" style="flex: 1;" value="${escapeHtml(appState.settings.geminiKey || '')}" placeholder="AIzaSy..." oninput="handleSettingChange('geminiKey', this.value, true)" onchange="handleSettingChange('geminiKey', this.value)">
          <button type="button" class="btn btn-secondary" onclick="testGeminiKey()">🧪 Kiểm tra Key</button>
        </div>
      </div>
    </div>

    <div class="cute-card">
      <h3 style="font-size: 18px; font-weight: 800; color: var(--navy-blue); margin-bottom: 12px;">💾 Sao lưu & Bổ sung từ vựng</h3>
      <p style="font-size: 13.5px; color: var(--text-muted); margin-bottom: 16px;">
        Hỗ trợ nhập trực tiếp file JSON dạng mảng <code>[...]</code> và tự động lấp đầy các trường thông tin còn thiếu.
      </p>

      <div style="display: flex; gap: 10px; flex-wrap: wrap;">
        <button class="btn ${running ? 'btn-danger' : 'btn-primary'}" onclick="triggerManualEnrich()">
          ${running ? `⏹ Dừng bổ sung${progTxt}` : '✨ Tự động điền chỗ còn thiếu'}
        </button>
        <button class="btn btn-secondary" onclick="exportDataJSON()">📥 Tải file JSON đã hoàn thiện</button>
        <button class="btn btn-secondary" onclick="exportDataCSV()">📊 Xuất Excel / CSV (Chuẩn UTF-8)</button>
        <button class="btn btn-outline" onclick="triggerImportJSON()">📤 Nhập file JSON của bạn</button>
        <input type="file" id="importJsonInput" accept=".json" style="display: none;" onchange="handleImportJSON(event)">
      </div>
    </div>

    <div class="cute-card" style="border-color: var(--danger-bg);">
      <h3 style="font-size: 17px; font-weight: 800; color: var(--danger); margin-bottom: 8px;">🗑️ Vùng xóa dữ liệu</h3>
      <button class="btn btn-danger" onclick="handleResetDatabase()">Xóa toàn bộ dữ liệu & đặt lại ban đầu</button>
    </div>
  `;
}