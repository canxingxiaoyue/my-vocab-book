/* ==================== CONSTANTS & INITIAL DATA ==================== */
const STORAGE_KEY = "MY_VOCAB_BOOK_DATA_V2";

const DEFAULT_TOPICS = [
  "Giao tiếp hằng ngày", "Học thuật", "Văn học và tiểu thuyết",
  "Công việc", "Du lịch", "Nghe", "Nói", "Đọc hiểu", "Viết"
];

const HSK_LEVELS = ["HSK 1", "HSK 2", "HSK 3", "HSK 4", "HSK 5", "HSK 6", "HSK 7–9"];
const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

// Tiện ích xử lý ngày tháng & chuỗi
function getTodayDateString(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().split("T")[0];
}

function escapeHtml(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeStr(str) {
  return String(str || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

// Dữ liệu mẫu phong phú ban đầu
const SAMPLE_DATA = [
  {
    id: "w_zh_001",
    lang: "zh",
    word: "学习",
    trad: "學習",
    read: "xué xí",
    hv: "Học tập",
    pos: "Động từ / Danh từ",
    mean: "Học tập, nghiên cứu kiến thức",
    other: "to study, to learn",
    ex: "我们要好好学习，天天向上。",
    exRead: "Wǒmen yào hǎohǎo xuéxí, tiāntiān xiàngshàng.",
    exMean: "Chúng ta phải học tập thật tốt, mỗi ngày một tiến bộ.",
    syn: "复习, 读书",
    ant: "怠惰",
    colloc: "好好学习, 学习汉语, 学习态度",
    note: "Khẩu ngữ lẫn trang trọng đều dùng nhiều.",
    topic: "Học thuật",
    level: "HSK 1",
    tags: ["cơ bản", "trường học"],
    ease: 2.5,
    interval: 0,
    due: getTodayDateString(0),
    reviews: 2,
    lapses: 0,
    done: false,
    fav: true,
    createdAt: getTodayDateString(-5)
  },
  {
    id: "w_zh_002",
    lang: "zh",
    word: "坚持",
    trad: "堅持",
    read: "jiān chí",
    hv: "Kiên trì",
    pos: "Động từ",
    mean: "Kiên trì, giữ vững quyết tâm đến cùng",
    other: "to persist, to persevere",
    ex: "只要坚持下去，就一定会成功。",
    exRead: "Zhǐyào jiānchí xiàqù, jiù yídìng huì chénggōng.",
    exMean: "Chỉ cần kiên trì tới cùng, nhất định sẽ thành công.",
    syn: "坚定, 执着",
    ant: "放弃",
    colloc: "坚持不懈, 坚持原则, 坚持到底",
    note: "Rất hay gặp trong bài thi HSK 4.",
    topic: "Công việc",
    level: "HSK 4",
    tags: ["động lực", "hsk4"],
    ease: 2.5,
    interval: 1,
    due: getTodayDateString(0),
    reviews: 4,
    lapses: 1,
    done: false,
    fav: true,
    createdAt: getTodayDateString(-8)
  },
  {
    id: "w_en_001",
    lang: "en",
    word: "Resilience",
    read: "/rɪˈzɪl.jəns/",
    pos: "Noun",
    mean: "Khả năng phục hồi, sự kiên cường vượt qua nghịch cảnh",
    other: "韧性，复原力",
    ex: "She showed great resilience in overcoming her personal difficulties.",
    exMean: "Cô ấy đã thể hiện sự kiên cường phi thường khi vượt qua những khó khăn cá nhân.",
    syn: "perseverance, tenacity, toughness",
    ant: "fragility, weakness",
    colloc: "emotional resilience, build resilience",
    fam: "resilient (adj), resiliently (adv)",
    phr: "bounce back",
    note: "Từ vựng học thuật C1 rất ăn điểm IELTS Writing/Speaking.",
    topic: "Học thuật",
    level: "C1",
    tags: ["ielts", "c1", "tích cực"],
    ease: 2.4,
    interval: 3,
    due: getTodayDateString(1),
    reviews: 3,
    lapses: 0,
    done: false,
    fav: true,
    createdAt: getTodayDateString(-6)
  },
  {
    id: "w_en_002",
    lang: "en",
    word: "Serendipity",
    read: "/ˌser.ənˈdɪp.ə.ti/",
    pos: "Noun",
    mean: "Sự tình cờ may mắn tìm thấy điều tốt đẹp bất ngờ",
    other: "意外发现珍宝的运气",
    ex: "Finding this cozy pastel bookshop was pure serendipity.",
    exMean: "Tình cờ tìm thấy hiệu sách pastel xinh xắn này đúng là một cơ duyên may mắn.",
    syn: "fluke, chance, happy coincidence",
    ant: "misfortune",
    colloc: "pure serendipity, serendipity strikes",
    fam: "serendipitous (adj)",
    phr: "stumble upon",
    note: "Một trong những từ đẹp nhất trong tiếng Anh.",
    topic: "Văn học và tiểu thuyết",
    level: "C2",
    tags: ["từ đẹp", "c2"],
    ease: 2.6,
    interval: 5,
    due: getTodayDateString(2),
    reviews: 5,
    lapses: 0,
    done: true,
    fav: true,
    createdAt: getTodayDateString(-12)
  },
  {
    id: "w_tri_001",
    lang: "tri",
    word: "热情",
    trad: "熱情",
    read: "rè qíng",
    hv: "Nhiệt tình",
    wordEn: "Enthusiastic",
    readEn: "/ɪnˌθjuː.ziˈæs.tɪk/",
    pos: "Tính từ",
    mean: "Nhiệt tình, hăng hái, đầy nhiệt huyết",
    other: "nhiệt huyết đối đãi",
    ex: "中国人很热情好客。 / They gave us an enthusiastic welcome.",
    exRead: "Zhōngguó rén hěn rèqíng hàokè.",
    exMean: "Người Trung Quốc rất nhiệt tình và hiếu khách.",
    syn: "热心, 充满活力 / passionate, keen",
    ant: "冷淡 / indifferent",
    colloc: "热情洋溢, 态度热情",
    note: "Mục ba ngôn ngữ Trung - Anh - Việt liên kết song song.",
    topic: "Giao tiếp hằng ngày",
    level: "HSK 3",
    tags: ["3-ngôn-ngữ", "tính-từ"],
    ease: 2.5,
    interval: 0,
    due: getTodayDateString(0),
    reviews: 1,
    lapses: 0,
    done: false,
    fav: false,
    createdAt: getTodayDateString(-2)
  }
];