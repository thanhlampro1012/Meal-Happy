"use strict";

const core = window.HappyMealCore || globalThis.HappyMealCore;
const AREAS = core.AREAS;
const KEY = "meal-happy-pages-v1";
const THEME_KEY = "happy-meal-theme";
const POLL_VOTES_KEY = "happy-meal-poll-votes";
const MENU = [
  ["explore", "🧭 Khám phá"],
  ["saved", "🔖 Đã lưu"],
  ["favorites", "💗 Món yêu thích"],
  ["wheel", "🎡 Vòng quay"],
  ["plans", "🗓️ Lịch hẹn"],
  ["cloud", "☁ Đồng bộ"],
  ["settings", "⚙ Cài đặt"],
];
const CUISINES = core.CUISINES;
const KIND_CUISINES = core.KIND_CUISINES;
const ALL_POPULAR = core.ALL_POPULAR;
const kinds = core.KINDS;
const kindEmoji = core.KIND_EMOJI;

const empty = () => ({
  customPlaces: [],
  saved: [],
  favorites: [],
  plans: [],
  notes: {},
  placePrefs: {},
});

let themePref = "system";
let chipsExpanded = false;
let data = empty();
let catalog = [];
let tab = "explore";
let filters = { q: "", area: "", kind: "", cuisine: "", cuisines: [], budget: "", people: 1, sort: "recommended" };
let favFilters = { q: "", category: "" };
let pageSize = 24;
let selectedPlace = "";
let isSpinning = false;
let spins = 0;
let spinTimeout = null;
let spinToken = 0;
let activeSpinWinnerId = "";
let isComposingInput = false;
let recentPicks = [];
let pickerExcludeRecent = true;
let pickerFavorStarred = false;
let smartPickedId = "";
let activePoll = null;
let pollVotes = Object.create(null);
const compareIds = new Set();

const $ = s => document.querySelector(s);
const esc = core.esc;
const money = core.money;
const norm = core.norm;
const mapUrl = core.mapUrl;
const randomIndex = core.randomIndex;
const validPhotos = core.validPhotos;
const validNotebook = core.validNotebook;
const uid = () => crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now() + "-" + Math.random().toString(36).slice(2);
const all = () => [...data.customPlaces, ...catalog];
const find = id => all().find(x => x.id === id);

function persist(options = {}) {
  const warning = $("#storageWarning");
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    if (warning) {
      warning.textContent = "Thay đổi mới chỉ có trong tab này. Hãy xuất bản sao lưu trước khi đóng trang.";
      warning.hidden = false;
    }
    return false;
  }
  if (warning) warning.hidden = true;
  if (options.sync !== false) window.HappyMealCloud?.changed?.();
  return true;
}

const toast = s => {
  const a = $("#toastHost");
  if (!a) return;
  a.innerHTML = '<div class="toast">' + esc(s) + "</div>";
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { a.innerHTML = ""; }, 3600);
};

/* ── Theme (strictly local per device, never synced to Firestore) ── */

function loadTheme() {
  try {
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (["system", "light", "dark"].includes(savedTheme)) {
      themePref = savedTheme;
      return;
    }
  } catch { /* ignore storage errors */ }
  themePref = "system";
}

function saveTheme(next) {
  if (!["system", "light", "dark"].includes(next)) return;
  themePref = next;
  try { localStorage.setItem(THEME_KEY, themePref); } catch { /* ignore */ }
  theme();
}

function isDark() {
  return themePref === "dark" || (themePref === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
}

function theme() {
  const dark = isDark();
  document.documentElement.classList.toggle("dark", dark);
  const btn = $("#themeToggle");
  if (btn) {
    btn.textContent = dark ? "☀️ Sáng" : "🌙 Tối";
    btn.title = dark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối";
  }
}

/* ── Comparison & Static Poll Sharing (#poll=...) ── */

function compareBar() {
  const selected = [...compareIds].map(find).filter(Boolean);
  if (!selected.length) return "";
  return '<div class="compareBar"><span><b>⚖ ' + selected.length + '/3 quán</b> đang so sánh</span><div>' +
    '<button class="btn primary small" data-action="showComparison" ' + (selected.length < 2 ? "disabled" : "") + '>Xem so sánh</button> ' +
    '<button class="btn tonal small" data-action="sharePoll" ' + (selected.length < 2 ? "disabled" : "") + '>🗳️ Tạo phiếu bình chọn</button> ' +
    '<button class="btn small" data-action="clearComparison">Bỏ chọn</button></div></div>';
}

function pollUrlFor(selected, title) {
  const token = core.encodePollPayload(selected, title);
  if (!token) return "";
  const origin = typeof location !== "undefined" && location.origin && location.origin !== "null"
    ? location.origin + location.pathname
    : "./";
  return origin + "#poll=" + token;
}

function comparison(showPollBuilder = false) {
  const selected = [...compareIds].map(find).filter(Boolean);
  if (selected.length < 2) return toast("Chọn ít nhất 2 quán để so sánh.");
  const defaultTitle = "Hôm nay đi quán nào?";
  const initialUrl = pollUrlFor(selected, defaultTitle);
  const shareHtml = showPollBuilder
    ? '<div class="pollShareBox" id="pollShareBox">' +
      '<h3>🗳️ Chia sẻ phiếu bình chọn ' + selected.length + ' quán</h3>' +
      '<p class="sub">Gửi link này qua Zalo/Messenger để bạn bè xem nhanh và chọn quán — không cần tài khoản hay máy chủ.</p>' +
      '<label class="field"><span>Tiêu đề phiếu</span><input class="input" id="pollTitleInput" maxlength="100" value="' + esc(defaultTitle) + '"></label>' +
      '<label class="field"><span>Đường dẫn tĩnh</span><input class="input" id="pollShareUrl" readonly value="' + esc(initialUrl) + '"></label>' +
      '<div class="sectionControls"><button class="btn primary small" type="button" id="copyPollUrlBtn">📋 Sao chép link</button>' +
      '<button class="btn tonal small" type="button" id="previewPollBtn">👀 Xem thử phiếu</button></div></div>'
    : "";

  showModal(
    "So sánh " + selected.length + " địa điểm",
    '<p class="muted">So sánh món, địa chỉ và mức chi dự trù; giá thực tế có thể thay đổi.</p>' +
    '<div class="comparisonGrid">' + selected.map(p =>
      '<div class="comparisonCard"><b>' + esc(p.name) + '</b><span class="sub">📍 ' + esc(p.area) + '</span>' +
      '<p class="sub">' + esc(p.address) + '</p><p><b>Món:</b> ' + esc((p.dishes || []).slice(0, 5).join(" · ")) + '</p>' +
      '<p class="price">' + (p.budgetMax ? money(p.budgetMin) + " – " + money(p.budgetMax) + "/người" : "Chưa có giá") + '</p>' +
      '<p><a target="_blank" rel="noopener noreferrer" href="' + esc(mapUrl(p)) + '">Google Maps ↗</a></p></div>'
    ).join("") + '</div>' +
    '<p class="center" style="margin-top:14px"><button class="btn primary" data-action="compareToPlan">＋ Tạo lịch hẹn từ các quán này</button> ' +
    (!showPollBuilder ? '<button class="btn tonal" data-action="sharePoll">🗳️ Tạo link bình chọn</button>' : "") + '</p>' +
    shareHtml
  );

  if (showPollBuilder) {
    const titleInput = $("#pollTitleInput");
    const urlInput = $("#pollShareUrl");
    if (titleInput && urlInput) {
      titleInput.oninput = () => {
        urlInput.value = pollUrlFor(selected, titleInput.value);
      };
    }
    if ($("#copyPollUrlBtn")) {
      $("#copyPollUrlBtn").onclick = () => copyText(urlInput?.value || initialUrl, "Đã sao chép link phiếu bình chọn!");
    }
    if ($("#previewPollBtn")) {
      $("#previewPollBtn").onclick = () => {
        const token = core.encodePollPayload(selected, titleInput?.value || defaultTitle);
        activePoll = core.decodePollPayload("#poll=" + token);
        closeModal();
        tab = "explore";
        render();
      };
    }
  }
}

function copyText(text, okMsg) {
  if (!text) return;
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(() => toast(okMsg)).catch(() => fallbackCopy(text, okMsg));
  } else {
    fallbackCopy(text, okMsg);
  }
}

function fallbackCopy(text, okMsg) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body?.appendChild?.(ta);
    ta.select?.();
    document.execCommand?.("copy");
    ta.remove?.();
    toast(okMsg);
  } catch {
    toast("Hãy bôi đen đường dẫn và sao chép thủ công.");
  }
}

function loadPollVotes() {
  try {
    const raw = JSON.parse(localStorage.getItem(POLL_VOTES_KEY) || "{}");
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      pollVotes = Object.assign(Object.create(null), raw);
    }
  } catch { /* ignore */ }
}

function savePollVote(token, placeId) {
  pollVotes[token] = placeId;
  try { localStorage.setItem(POLL_VOTES_KEY, JSON.stringify(pollVotes)); } catch { /* ignore */ }
}

function readPollFromHash() {
  if (typeof location === "undefined") return;
  const hash = String(location.hash || "");
  if (hash.startsWith("#poll=")) {
    activePoll = core.decodePollPayload(hash);
  } else {
    activePoll = null;
  }
}

function clearPollHash() {
  activePoll = null;
  try {
    if (typeof history !== "undefined" && typeof location !== "undefined" && location.hash.startsWith("#poll=")) {
      history.replaceState(null, "", location.pathname + location.search);
    }
  } catch { /* ignore */ }
}

function pollBannerHtml() {
  if (!activePoll) return "";
  const candidates = core.resolvePollPlaces(activePoll, all());
  if (candidates.length < 2) return "";
  const votedId = pollVotes[activePoll.token] || "";
  const votedPlace = candidates.find(p => p.id === votedId) || null;
  return '<section class="pollBanner" id="pollBanner" aria-label="Phiếu bình chọn quán">' +
    '<div class="sectionHead"><div><span class="pickerBadge">🗳️ PHIẾU BÌNH CHỌN TĨNH (' + candidates.length + ' QUÁN)</span>' +
    '<h2 style="margin:2px 0 4px">' + esc(activePoll.title) + '</h2>' +
    '<p class="sub" style="margin:0">Chọn 1 quán bên dưới rồi bấm sao chép tin nhắn gửi lại cho nhóm bạn.</p></div>' +
    '<button class="btn small" data-action="closePoll">✕ Đóng phiếu</button></div>' +
    '<div class="pollGrid">' + candidates.map(p => {
      const isVoted = votedId === p.id;
      const isSaved = data.saved.includes(p.id);
      return '<article class="pollOption' + (isVoted ? " voted" : "") + '">' +
        '<b>' + esc(p.name) + '</b>' +
        '<span class="sub">📍 ' + esc(p.area) + (p.address ? " · " + esc(p.address) : "") + '</span>' +
        (p.dishes?.length ? '<span class="sub">Món: ' + esc(p.dishes.slice(0, 3).join(" · ")) + '</span>' : "") +
        '<span class="price">' + (p.budgetMax ? money(p.budgetMin) + " – " + money(p.budgetMax) + " / người" : "Chưa có giá") + '</span>' +
        '<div class="placeActions">' +
        '<button class="btn small ' + (isVoted ? "primary" : "tonal") + '" data-action="votePoll" data-id="' + esc(p.id) + '">' + (isVoted ? "✓ Bạn đã chọn" : "Chọn quán này") + '</button>' +
        '<a class="btn small" href="' + esc(mapUrl(p)) + '" target="_blank" rel="noopener noreferrer">Maps ↗</a>' +
        (find(p.id) ? '<button class="btn small" data-action="save" data-id="' + esc(p.id) + '">' + (isSaved ? "✓ Đã lưu" : "♡ Lưu") + '</button>' : "") +
        '</div></article>';
    }).join("") + '</div>' +
    (votedPlace
      ? '<div class="sectionHead" style="gap:8px"><span class="sub">Lựa chọn của bạn: <strong>' + esc(votedPlace.name) + '</strong></span>' +
        '<button class="btn primary small" data-action="copyPollVote">📋 Copy tin nhắn chốt kèo</button></div>'
      : "") +
    '</section>';
}

/* ── IndexedDB Personal Photos ── */

const PHOTO_DATABASE = "happy-meal-local-venue-photos";
let photosReady = false;
let photoStoreFailed = false;
let photoDB = null;
let personalPhotos = Object.create(null);

function initPhotoStore() {
  if (!("indexedDB" in window)) return;
  try {
    const request = indexedDB.open(PHOTO_DATABASE, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("photos")) {
        request.result.createObjectStore("photos", { keyPath: "id" });
      }
    };
    request.onerror = () => { photoStoreFailed = true; };
    request.onsuccess = () => {
      photoDB = request.result;
      const q = photoDB.transaction("photos", "readonly").objectStore("photos").getAll();
      q.onerror = () => { photoStoreFailed = true; };
      q.onsuccess = () => {
        photosReady = true;
        personalPhotos = Object.create(null);
        for (const p of q.result || []) {
          if (typeof p.id === "string" && /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(p.src || "")) {
            personalPhotos[p.id] = p.src;
          }
        }
        render();
      };
    };
  } catch {
    photoStoreFailed = true;
    toast("Trình duyệt không hỗ trợ lưu ảnh cá nhân.");
  }
}

function photoStorage(id, src, done) {
  if (!photoDB) return toast("Không thể lưu ảnh trên trình duyệt này. Vui lòng cấp quyền lưu trữ.");
  const tx = photoDB.transaction("photos", "readwrite");
  if (src) tx.objectStore("photos").put({ id, src });
  else tx.objectStore("photos").delete(id);
  tx.oncomplete = () => {
    if (src) personalPhotos[id] = src;
    else delete personalPhotos[id];
    render();
    if (done) done();
    toast(src ? "Đã lưu ảnh riêng trên thiết bị. Hãy sao lưu JSON để giữ ảnh." : "Đã gỡ ảnh cá nhân.");
  };
  tx.onerror = () => toast("Không lưu được ảnh. Thiết bị có thể hết dung lượng.");
}

function removePhotoSilently(id) {
  delete personalPhotos[id];
  if (!photoDB) return;
  try {
    const tx = photoDB.transaction("photos", "readwrite");
    tx.objectStore("photos").delete(id);
  } catch { /* ignore cleanup error */ }
}

async function photoUpload(file, id) {
  if (!file) return;
  if (!["image/png", "image/webp", "image/jpeg"].includes(file.type) || file.size > 8 * 1024 * 1024) {
    return toast("Chọn ảnh JPG, PNG hoặc WebP tối đa 8 MB.");
  }
  if (!photoDB) return toast("Bộ nhớ ảnh chưa sẵn sàng. Kiểm tra quyền lưu trữ của trình duyệt.");
  try {
    const img = await createImageBitmap(file);
    const scale = Math.min(1, 1000 / img.width, 720 / img.height);
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.width * scale));
    c.height = Math.max(1, Math.round(img.height * scale));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    img.close?.();
    const src = c.toDataURL("image/jpeg", 0.69);
    if (src.length > 650000) return toast("Ảnh vẫn quá lớn sau khi nén. Hãy chọn ảnh nhỏ hơn.");
    photoStorage(id, src, () => detail(id));
  } catch {
    return toast("Không đọc được ảnh này. Hãy thử ảnh JPG khác.");
  }
}

async function restoreBackup(book, images) {
  const incomingTheme = book.theme;
  const cleanBook = { ...empty(), ...book, notes: book.notes || {}, placePrefs: book.placePrefs || {} };
  delete cleanBook.theme;
  const raw = JSON.stringify(cleanBook);
  if (images === undefined || (!("indexedDB" in window) && Object.keys(images).length === 0)) {
    localStorage.setItem(KEY, raw);
  } else {
    if (!photosReady || !photoDB) throw Error("Bộ nhớ ảnh chưa sẵn sàng. Hãy thử lại.");
    const previous = localStorage.getItem(KEY);
    await new Promise((resolve, reject) => {
      const tx = photoDB.transaction("photos", "readwrite");
      const store = tx.objectStore("photos");
      let wroteBook = false;
      tx.onabort = () => {
        if (wroteBook && localStorage.getItem(KEY) === raw) {
          if (previous === null) localStorage.removeItem(KEY);
          else localStorage.setItem(KEY, previous);
        }
        reject(Error("Không thể lưu bản sao. Hãy kiểm tra dung lượng trên thiết bị."));
      };
      tx.oncomplete = resolve;
      store.clear();
      for (const [id, src] of Object.entries(images)) store.put({ id, src });
      store.count().onsuccess = () => {
        try { localStorage.setItem(KEY, raw); wroteBook = true; } catch { tx.abort(); }
      };
    });
    personalPhotos = Object.assign(Object.create(null), images);
  }
  data = cleanBook;
  if (["system", "light", "dark"].includes(incomingTheme)) {
    saveTheme(incomingTheme);
  }
  const warning = $("#storageWarning");
  if (warning) warning.hidden = true;
  window.HappyMealCloud?.changed?.();
  theme();
  render();
}

/* ── Place Imagery & Cards ── */

function venueImage(place) {
  const stored = personalPhotos[place.id];
  const path = typeof place.image === "string" && /^\/venues\/[a-z0-9_-]+\.(?:jpe?g|png|webp)$/i.test(place.image)
    ? "." + place.image
    : "";
  const src = typeof stored === "string" && /^data:image\/(?:jpeg|webp|png);base64,/i.test(stored) ? stored : path;
  if (!src) {
    return '<div class="placeArt compact"><span class="area">' + esc(place.area) +
      '</span><a class="photoMapLink" href="' + esc(mapUrl(place)) + '" target="_blank" rel="noopener noreferrer">Xem trên Maps ↗</a></div>';
  }
  const label = stored ? "Ảnh bạn thêm" : "Ảnh đúng địa điểm";
  return '<div class="placeArt withPhoto"><img class="venuePhoto" loading="lazy" decoding="async" src="' + esc(src) +
    '" alt="Ảnh ' + esc(place.name) + '"><span class="photoCaption">' + label + '</span><small>' + esc(place.area) +
    '</small><a class="photoMapLink" href="' + esc(mapUrl(place)) + '" target="_blank" rel="noopener noreferrer">📷 Google Maps</a></div>';
}

document.addEventListener("error", e => {
  if (e.target?.matches?.("img.venuePhoto")) {
    const parent = e.target.parentElement;
    if (!parent) return;
    parent.classList.add("photoUnavailable");
    e.target.remove();
    parent.insertAdjacentHTML("afterbegin", '<span class="placeholderPhoto" aria-hidden="true">📍</span>');
    const cap = parent.querySelector(".photoCaption");
    if (cap) cap.textContent = "Không tải được ảnh";
  }
}, true);

const option = (values, value) => values.map(([v, t]) =>
  '<option value="' + esc(v) + '"' + (String(v) === String(value) ? " selected" : "") + ">" + esc(t) + "</option>"
).join("");

function load() {
  loadTheme();
  loadPollVotes();
  readPollFromHash();
  try {
    const x = JSON.parse(localStorage.getItem(KEY));
    if (x && typeof x === "object") {
      if (["system", "light", "dark"].includes(x.theme) && !localStorage.getItem(THEME_KEY)) {
        saveTheme(x.theme);
      }
      data = { ...empty(), ...x };
      delete data.theme;
    }
  } catch { /* ignore */ }
  if (!Array.isArray(data.customPlaces)) data.customPlaces = [];
  if (!Array.isArray(data.saved)) data.saved = [];
  if (!Array.isArray(data.favorites)) data.favorites = [];
  if (!Array.isArray(data.plans)) data.plans = [];
  if (!data.notes || typeof data.notes !== "object") data.notes = {};
  if (!data.placePrefs || typeof data.placePrefs !== "object") data.placePrefs = {};
  theme();
}

function updateSyncButton() {
  const sync = window.HappyMealCloud?.view?.();
  const button = $("#syncTopButton");
  if (button) {
    button.textContent = sync?.phase === "synced"
      ? "☁ Đã lưu"
      : sync?.phase === "offline"
        ? "☁ Ngoại tuyến"
        : sync?.configured && !sync.user
          ? "☁ Đăng nhập"
          : "☁ Đồng bộ";
  }
}

function render() {
  const intro = $("#homeIntro");
  const stats = $("#stats");
  if (intro) intro.hidden = tab !== "explore";
  if (stats) stats.hidden = tab !== "explore";
  const list = all();
  const tabsEl = $("#tabs");
  if (tabsEl) {
    tabsEl.innerHTML = MENU.map(([id, label]) =>
      '<button class="tab ' + (tab === id ? "on" : "") + '" data-tab="' + id + '" aria-current="' + (tab === id ? "page" : "false") + '">' + label + "</button>"
    ).join("");
  }
  if (stats) {
    stats.innerHTML =
      "<span><strong>" + list.length + "</strong> địa điểm</span>" +
      "<span><strong>5</strong> khu vực</span>" +
      "<span><strong>" + data.saved.length + "</strong> quán đã lưu</span>" +
      "<span><strong>" + data.favorites.length + "</strong> món yêu thích</span>";
  }
  const appEl = $("#app");
  if (appEl) {
    const viewHtml = tab === "explore" || tab === "saved"
      ? explore(tab === "saved")
      : tab === "favorites"
        ? favorites()
        : tab === "wheel"
          ? wheel()
          : tab === "plans"
            ? plans()
            : tab === "cloud"
              ? cloudPanel()
              : settings();
    appEl.innerHTML = (tab === "explore" ? pollBannerHtml() : "") + viewHtml;
  }
  updateSyncButton();
}

/* ── Discovery & Saved (IME-safe #catalogRegion + Smart Discovery + Smart Picker) ── */

function currentFilteredPlaces(saved = false) {
  return core.filterPlaces(all(), filters, {
    saved,
    savedIds: data.saved,
    placePrefs: data.placePrefs,
  });
}

function activeCuisineList() {
  if (Array.isArray(filters.cuisines) && filters.cuisines.length) return filters.cuisines;
  return filters.cuisine ? [filters.cuisine] : [];
}

function smartPickerHtml(list) {
  if (!list.length) return "";
  const picked = smartPickedId ? list.find(p => p.id === smartPickedId) : null;
  const pickedPref = picked ? data.placePrefs[picked.id] : null;
  const pickedAvg = core.personalRatingAvg(pickedPref);
  const resultCard = picked
    ? '<div class="pickerResult" id="smartPickerResult" role="status" aria-live="polite">' +
      '<div class="pickerResultMain"><span class="pickerBadge">🎯 CHỐT KÈO NHANH TỪ ' + list.length + ' QUÁN ĐANG LỌC</span>' +
      '<h3>' + esc(picked.name) + '</h3>' +
      '<div class="sub">📍 ' + esc(picked.area) + ' · ' + esc(picked.address) + '</div>' +
      '<div class="price">' + (picked.budgetMax ? money(picked.budgetMin) + " – " + money(picked.budgetMax) + " / người" : "Chưa có giá") +
      (pickedAvg > 0 ? ' · ★ ' + pickedAvg : "") + '</div></div>' +
      '<div class="sectionControls">' +
      '<button class="btn small primary" data-action="details" data-id="' + esc(picked.id) + '">Chi tiết</button>' +
      '<a class="btn small tonal" href="' + esc(mapUrl(picked)) + '" target="_blank" rel="noopener noreferrer">Maps ↗</a>' +
      '<button class="btn small" data-action="planadd" data-id="' + esc(picked.id) + '">＋ Lịch hẹn</button>' +
      '<button class="btn small" id="smartPickAgain">🔄 Đổi quán</button>' +
      '<button class="btn small" id="smartPickClose" aria-label="Đóng gợi ý">✕</button></div></div>'
    : "";

  return '<div class="pickerBar">' +
    '<button class="btn primary small" id="smartPickBtn">🎯 Chốt kèo nhanh (' + list.length + ' quán)</button>' +
    '<div class="pickerOptions">' +
    '<label><input type="checkbox" id="pickerExcludeRecent" ' + (pickerExcludeRecent ? "checked" : "") + '> Tránh quán vừa chọn' +
    (recentPicks.length ? " (" + recentPicks.length + ")" : "") + '</label>' +
    '<label><input type="checkbox" id="pickerFavorStarred" ' + (pickerFavorStarred ? "checked" : "") + '> Ưu tiên quán ruột / ≥4★</label>' +
    '</div></div>' + resultCard;
}

function catalogRegionHtml(saved = false) {
  const list = currentFilteredPlaces(saved);
  const selectedCuisines = activeCuisineList();
  const candidatePlaces = all().filter(p =>
    (saved || AREAS.includes(p.area)) &&
    (!saved || data.saved.includes(p.id)) &&
    (!filters.area || p.area === filters.area) &&
    (!filters.kind || p.kind === filters.kind)
  );
  const available = new Set(candidatePlaces.flatMap(p => core.getCuisineIds(p)));
  const choices = filters.kind
    ? KIND_CUISINES[filters.kind]
    : ALL_POPULAR.concat(Object.values(KIND_CUISINES).flat());
  const cuisines = [...new Set(choices)].filter(id => CUISINES[id] && (available.has(id) || selectedCuisines.includes(id)));
  const title = filters.kind === "dessert"
    ? "Hôm nay muốn ăn món ngọt gì?"
    : filters.kind === "coffee"
      ? "Hôm nay uống cà phê gì?"
      : filters.kind === "drinks"
        ? "Hôm nay muốn uống gì?"
        : "Hôm nay muốn ăn món gì?";

  return '<div class="sectionHead"><span class="muted">' + list.length + " địa điểm phù hợp · Mức chi dự trù" +
    (selectedCuisines.length > 1 ? " · Đang chọn " + selectedCuisines.length + " nhóm món" : "") +
    '</span><div class="sectionControls"><button class="btn small" id="people" title="Đổi số người">👫 ' + filters.people + ' người</button> ' +
    '<button class="btn small" id="resetFilters">Xóa lọc</button></div></div>' +
    '<div class="cuisine-title">' + esc(title) + '</div>' +
    '<div class="chips' + (chipsExpanded ? " expanded" : "") + '">' +
    '<button class="chip ' + (!selectedCuisines.length ? "on" : "") + '" data-cuisine="" aria-pressed="' + (!selectedCuisines.length) + '">' +
    (filters.kind === "dessert" ? "Mọi món ngọt" : filters.kind === "drinks" ? "Mọi đồ uống" : "Mọi món") + "</button>" +
    cuisines.map(id => {
      const on = selectedCuisines.includes(id);
      return '<button class="chip ' + (on ? "on" : "") + '" data-cuisine="' + id + '" aria-pressed="' + on + '">' + esc(CUISINES[id]) + "</button>";
    }).join("") +
    (cuisines.length > 6 ? '<button class="chip moreChips" id="moreChips" aria-expanded="' + chipsExpanded + '">' + (chipsExpanded ? "Thu gọn" : "Thêm nhóm món") + "</button>" : "") +
    "</div>" +
    smartPickerHtml(list) +
    compareBar() +
    (list.length
      ? '<div class="catalog">' + list.slice(0, pageSize).map(placeCard).join("") + "</div>" +
        (pageSize < list.length ? '<p class="center"><button class="btn tonal" id="more">Xem thêm địa điểm (' + (list.length - pageSize) + " còn lại)</button></p>" : "")
      : '<div class="empty">Chưa có quán phù hợp. Thử bỏ bớt điều kiện hoặc thêm quán bạn thích.</div>');
}

function renderCatalogRegion() {
  const region = $("#catalogRegion");
  if (region) {
    region.innerHTML = catalogRegionHtml(tab === "saved");
  }
}

function explore(saved = false) {
  const headingTag = saved ? '<h1 class="pageTitle">Quán đã lưu</h1>' : "<h2>Khám phá quán ăn</h2>";
  const sortOptions = [
    ["recommended", "Gợi ý"],
    ["budget", "Giá thấp → cao"],
    ["rating", "Đánh giá cao"],
    ["name", "Tên A → Z"],
  ];
  return '<div class="sectionHead">' + headingTag + '<button class="btn tonal" data-action="newplace">＋ Tự thêm quán</button></div>' +
    '<div class="filters">' +
    '<label class="field"><span>Tìm tên quán, món hoặc quận (vd: phở q3)</span><input class="input" id="search" autocomplete="off" placeholder="Cơm tấm, phở q3, bún bò..." value="' + esc(filters.q) + '"></label>' +
    '<label class="field"><span>Khu vực</span><select class="input" id="area">' + option([["", "Cả 5 khu vực"], ...AREAS.map(a => [a, a])], filters.area) + "</select></label>" +
    '<label class="field"><span>Loại địa điểm</span><select class="input" id="kind">' + option([["", "Tất cả"], ...Object.entries(kinds)], filters.kind) + "</select></label>" +
    '<label class="field"><span>Ngân sách tối đa</span><select class="input" id="budget">' + option([["", "Mọi mức"], ...core.BUDGET_OPTIONS.map(n => [n, money(n)])], filters.budget) + "</select></label>" +
    '<label class="field"><span>Sắp xếp</span><select class="input" id="sort">' + option(sortOptions, filters.sort || "recommended") + "</select></label>" +
    '</div><div id="catalogRegion">' + catalogRegionHtml(saved) + "</div>";
}

function prefBadgesHtml(place) {
  const pref = data.placePrefs[place.id];
  const avg = core.personalRatingAvg(pref);
  const tags = Array.isArray(pref?.tags) ? pref.tags : [];
  const community = place.community?.score;
  const parts = [];
  if (avg > 0) {
    const detailTxt = pref.myRating && pref.partnerRating
      ? "Bạn " + pref.myRating + " · Người ấy " + pref.partnerRating
      : pref.myRating ? "Bạn " + pref.myRating : "Người ấy " + pref.partnerRating;
    parts.push('<span class="tag warm">★ ' + avg + " (" + detailTxt + ")</span>");
  } else if (typeof community === "number" && community > 0) {
    parts.push('<span class="tag">★ ' + community + "</span>");
  }
  for (const t of tags.slice(0, 2)) {
    parts.push('<span class="tag warm">' + esc(t) + "</span>");
  }
  return parts.length ? '<div class="prefBadges">' + parts.join("") + "</div>" : "";
}

function placeCard(p) {
  const isSaved = data.saved.includes(p.id);
  return '<article class="place">' + venueImage(p) +
    '<div class="placeBody"><div class="placeName">' + esc(p.name) + '</div>' +
    '<div class="sub">📍 ' + esc(p.address) + '</div>' +
    '<div class="tags">' + (p.cuisineTags || []).slice(0, 3).map(x => '<span class="tag">' + esc(CUISINES[x] || x) + "</span>").join("") + "</div>" +
    prefBadgesHtml(p) +
    '<div class="sub">' + esc((p.dishes || []).slice(0, 3).join(" · ")) + '</div>' +
    '<div class="price">' + (p.budgetMax ? money(p.budgetMin) + " – " + money(p.budgetMax) + " / người" : "Chưa có giá") + '</div>' +
    '<div class="placeActions">' +
    '<button class="btn small tonal" data-action="details" data-id="' + esc(p.id) + '">Chi tiết</button>' +
    '<button class="btn small" data-action="save" data-id="' + esc(p.id) + '">' + (isSaved ? "✓ Đã lưu" : "♡ Lưu quán") + "</button>" +
    '<button class="btn small" aria-pressed="' + compareIds.has(p.id) + '" data-action="compare" data-id="' + esc(p.id) + '">' + (compareIds.has(p.id) ? "✓ So sánh" : "⚖ So sánh") + "</button>" +
    '<button class="btn small" data-action="planadd" data-id="' + esc(p.id) + '">＋ Lịch hẹn</button>' +
    "</div></div></article>";
}

/* ── Favorites Tab (IME-safe search + category filter + select all) ── */

function filteredFavorites() {
  const q = norm(favFilters.q || "").trim();
  const cat = favFilters.category || "";
  return data.favorites.filter(f => {
    if (cat && (f.category || "Món chính") !== cat) return false;
    if (q) {
      const placeName = f.placeId ? (find(f.placeId)?.name || "") : "";
      const hay = norm([f.title, f.category || "", f.note || "", placeName].join(" "));
      if (!q.split(/\s+/).every(term => hay.includes(term))) return false;
    }
    return true;
  });
}

function favoritesRegionHtml() {
  const list = filteredFavorites();
  const enabledCount = data.favorites.filter(f => f.enabled).length;
  const summary = '<p class="sub" style="margin:6px 0 10px">Hiển thị <strong>' + list.length + "/" + data.favorites.length +
    '</strong> món · <strong>' + enabledCount + "</strong> món đang tham gia vòng quay.</p>";
  if (!data.favorites.length) {
    return summary + '<div class="card"><p class="muted">Chưa có món yêu thích. Hãy thêm món đầu tiên!</p></div>';
  }
  if (!list.length) {
    return summary + '<div class="empty">Không có món yêu thích nào khớp bộ lọc.</div>';
  }
  return summary + '<div class="card">' + list.map(f =>
    '<div class="itemRow"><div><b>' + esc(f.title) + "</b><small>" +
    esc(f.category || "Món chính") + " · " + esc(find(f.placeId)?.name || "Không gắn quán") +
    (f.often ? " · Hay ăn" : "") + '</small><div class="sub">' + esc(f.note || "") + "</div></div>" +
    '<div class="itemActions"><label class="sub"><input type="checkbox" data-enabled="' + esc(f.id) + '" ' + (f.enabled ? "checked" : "") + '> Quay</label>' +
    '<button class="btn small" data-action="editfavorite" data-id="' + esc(f.id) + '">Sửa</button>' +
    '<button class="btn small" data-action="removefavorite" data-id="' + esc(f.id) + '">Xóa</button></div></div>'
  ).join("") + "</div>";
}

function renderFavoritesRegion() {
  const region = $("#favoritesRegion");
  if (region) region.innerHTML = favoritesRegionHtml();
}

function favorites() {
  return '<div class="sectionHead"><h1 class="pageTitle">Món mình thích 💗</h1><button class="btn primary" data-action="newfavorite">＋ Thêm món</button></div>' +
    '<p class="muted">Thêm món hay ăn, kể cả món tự nấu. Bật “Quay” để đưa vào vòng quay.</p>' +
    '<div class="favToolbar">' +
    '<label class="field"><span>Tìm món yêu thích</span><input class="input" id="favSearch" autocomplete="off" placeholder="Tìm theo tên món, ghi chú, tên quán..." value="' + esc(favFilters.q) + '"></label>' +
    '<label class="field"><span>Phân loại</span><select class="input" id="favCategory">' + option([["", "Tất cả nhóm"], ...core.FAVORITE_CATEGORIES.map(c => [c, c])], favFilters.category) + "</select></label>" +
    '<div class="favBulkActions"><button class="btn small tonal" data-action="favEnableAll">✓ Chọn tất cả</button>' +
    '<button class="btn small" data-action="favDisableAll">Bỏ chọn</button></div></div>' +
    '<div id="favoritesRegion">' + favoritesRegionHtml() + "</div>";
}

/* ── SVG Wheel (Readable Labels + Smart Non-Adjacent Colors + Race-Safe) ── */

function cancelActiveSpin(message) {
  if (!isSpinning) return;
  clearTimeout(spinTimeout);
  spinTimeout = null;
  spinToken++;
  isSpinning = false;
  activeSpinWinnerId = "";
  if (message) toast(message);
}

function wheel() {
  const active = data.favorites.filter(f => f.enabled);
  const res = data.lastWinner ? data.favorites.find(f => f.id === data.lastWinner) : null;
  const count = active.length;
  const colors = core.wheelColorsForCount(count);
  const svg = core.buildWheelSvg(active);

  return '<div class="two"><div class="card center"><h1 class="pageTitle">Hôm nay ăn món gì? 🎡</h1><p class="muted">' + count + " món đang tham gia quay</p>" +
    '<div class="wheelArea"><span class="wheelPointer" aria-hidden="true">▼</span>' +
    '<div class="wheel" id="wheelDisk" style="transform:rotate(' + spins + 'deg)">' + svg + "</div>" +
    '<div class="wheelCenter" aria-hidden="true">🍴</div></div>' +
    '<button class="btn primary" id="spin" ' + (isSpinning || !count ? "disabled" : "") + ">" + (isSpinning ? "Đang quay…" : "🎲 Quay chọn món") + "</button>" +
    '<div id="wheelResult" role="status" aria-live="polite" class="card" style="margin-top:16px">' +
    (isSpinning
      ? "Đang chọn món…"
      : res
        ? "Kết quả gần nhất: <b>" + esc(res.title) + "</b>" + (res.placeId && find(res.placeId) ? " · " + esc(find(res.placeId).name) : "")
        : "Bấm quay để chọn ngẫu nhiên. Mỗi món có cơ hội như nhau.") +
    "</div></div>" +
    '<div class="card"><h2>Danh sách tham gia</h2><p class="muted">Mỗi phần màu ứng với một món, kim ▼ chỉ món được chọn. Bỏ món đã ăn để không quay lại món đó.</p>' +
    '<div class="wheelLegend">' + active.map((item, i) =>
      '<div class="wheelLegendItem"><span class="wheelLegendDot" style="background:' + colors[i].fill + '"></span>' +
      "<span>" + (count > 14 ? "<b>" + (i + 1) + ".</b> " : "") + esc(item.title) + "</span>" +
      '<button class="btn small" data-action="disable" data-id="' + esc(item.id) + '">Bỏ</button></div>'
    ).join("") + "</div>" +
    (!count ? "<p>Chưa có món bật tham gia. Vào Món yêu thích để thêm món.</p>" : "") +
    '<p><button class="btn tonal" data-action="switchtab" data-id="favorites">Quản lý món yêu thích</button></p></div></div>';
}

/* ── Plans Tab (Configurable Party Size + Vietnam TZ + Chronological Validation + .ics) ── */

function plans() {
  return '<div class="sectionHead"><h1 class="pageTitle">Lịch hẹn 🗓️</h1><button class="btn primary" data-action="newplan">＋ Tạo buổi hẹn</button></div>' +
    '<p class="muted">Mỗi kế hoạch gồm tối đa 5 địa điểm theo giờ Việt Nam. Chi phí dự trù tính theo số người bạn chọn.</p><div class="two">' +
    (data.plans.length
      ? data.plans.map(plan => {
          const people = Number.isInteger(plan.people) && plan.people >= 1 ? plan.people : 2;
          const total = core.planBudgetTotal(plan, find);
          return '<div class="card"><h2>' + esc(plan.title) + "</h2>" +
            '<div class="sub">🗓 ' + esc(core.formatSaigonDate(plan.date)) + (plan.time ? " · " + esc(plan.time) : "") + " · 👥 " + people + " người</div>" +
            '<div class="stack">' + (plan.stops?.length
              ? plan.stops.map(st => "<p>📍 " + esc(st.time || "") + " · " + esc(find(st.placeId)?.name || "Quán không còn trong danh mục") + "</p>").join("")
              : '<p class="sub">Chưa có điểm dừng nào (các quán tự thêm cũ có thể đã bị xóa).</p>') + "</div>" +
            '<div class="price">Tổng dự trù (' + people + " người): " + money(total) + "</div>" +
            '<div class="placeActions">' +
            '<button class="btn small tonal" data-action="route" data-id="' + esc(plan.id) + '">Google Maps</button>' +
            '<button class="btn small tonal" data-action="exportics" data-id="' + esc(plan.id) + '">📅 Xuất lịch (.ics)</button>' +
            '<button class="btn small" data-action="editplan" data-id="' + esc(plan.id) + '">Sửa</button>' +
            '<button class="btn small" data-action="removeplan" data-id="' + esc(plan.id) + '">Xóa</button>' +
            "</div></div>";
        }).join("")
      : '<div class="empty">Chưa có lịch hẹn. Chọn quán và bấm “＋ Lịch hẹn” nhé!</div>') + "</div>";
}

function exportPlanIcs(plan) {
  if (!plan) return;
  const ics = core.calendarFile(plan, all());
  const file = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "happy-meal-lich-hen-" + (plan.date || core.saigonDate()) + ".ics";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  toast("Đã tải tệp lịch (.ics) giờ Việt Nam.");
}

/* ── Cloud Sync & Settings ── */

function cloudPanel() {
  const s = window.HappyMealCloud?.view?.() || { phase: "checking", configured: false, message: "Đang kiểm tra cấu hình…" };
  const status = {
    synced: "✓ Đã lưu an toàn",
    loading: "⏳ Đang đọc dữ liệu",
    "signing-in": "Đang đăng nhập Google",
    "signed-out": "Đang lưu cục bộ",
    checking: "Đang kiểm tra",
    "no-config": "Chưa kết nối Firebase",
    connecting: "Đang kết nối",
    sending: "Đang lưu…",
    pending: "Có dữ liệu cần đồng bộ",
    offline: "Ngoại tuyến",
    conflict: "Cần bạn chọn phiên bản",
    error: "Cần kiểm tra cấu hình",
  }[s.phase] || "Đang kiểm tra";

  const setup = '<details class="card"><summary>Cấu hình Firebase cho chủ ứng dụng</summary><p class="muted">Bản web vẫn lưu dữ liệu bình thường khi chưa kết nối. Để đồng bộ giữa điện thoại và máy tính, trước tiên cần tạo dự án Firebase của bạn, bật Google Authentication và Firestore với quy tắc bảo vệ từng tài khoản.</p><form id="firebaseSetup" class="formgrid"><label class="field"><span>Firebase API key (khóa web công khai)</span><input class="input" name="apiKey" autocomplete="off" required placeholder="AIza…" maxlength="250"></label><label class="field"><span>Project ID</span><input class="input" name="projectId" autocomplete="off" required placeholder="happy-meal-..." maxlength="100"></label><label class="field"><span>Auth domain</span><input class="input" name="authDomain" autocomplete="off" required placeholder="ten-du-an.firebaseapp.com" maxlength="250"></label><label class="field"><span>App ID</span><input class="input" name="appId" autocomplete="off" required placeholder="1:…:web:…" maxlength="250"></label><div class="wide"><button class="btn primary" type="submit">Lưu cấu hình và bật đăng nhập</button></div></form><p class="sub">Cấu hình ứng dụng web Firebase là thông tin công khai theo thiết kế; bảo mật dữ liệu dựa trên <strong>Firestore Rules</strong> và đăng nhập Google. Không nhập mật khẩu Gmail hoặc khóa tài khoản dịch vụ.</p><p><a class="btn tonal" href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer">Mở Firebase Console ↗</a> <a class="btn" href="https://github.com/thanhlampro1012/Meal-Happy/blob/main/firebase/SETUP.md" target="_blank" rel="noopener noreferrer">Xem hướng dẫn từng bước</a></p></details>';

  return '<section class="section"><h1 class="pageTitle">Đồng bộ và sao lưu</h1>' +
    '<div class="card"><div class="sectionHead"><h2>' + esc(status) + '</h2><span class="sub">' + esc(s.projectId || "Dữ liệu trên thiết bị") + "</span></div><p>" + esc(s.message || "") + "</p>" +
    (s.user
      ? "<p><strong>👤 " + esc(s.account) + '</strong> <span class="sub">' + esc(s.email || "") + '</span></p><div class="placeActions"><button class="btn tonal" data-action="cloudRetry">Đồng bộ ngay</button><button class="btn" data-action="cloudSignOut">Đăng xuất Google</button></div>'
      : s.phase === "signed-out"
        ? '<button class="btn primary" data-action="cloudSignIn">Đăng nhập bằng Google</button>'
        : s.configured
          ? (["offline", "error"].includes(s.phase) ? '<button class="btn tonal" data-action="cloudRetry">Thử kết nối lại</button>' : "")
          : '<p class="note">Chưa kết nối máy chủ: mọi thay đổi hiện lưu trên thiết bị này. Sao lưu JSON để tránh mất dữ liệu.</p>') +
    (s.conflict ? '<div class="syncConflict"><h3>Hai phiên bản dữ liệu khác nhau</h3><p>Bản trong máy và bản Google có thay đổi riêng. Để tránh ghi đè mất dữ liệu, hãy tải bản sao lưu JSON trước khi chọn.</p><button class="btn tonal" data-action="cloudUseCloud">Dùng dữ liệu trên Google</button> <button class="btn" data-action="cloudUseDevice">Dùng dữ liệu trên máy này</button></div>' : "") +
    "</div>" + transferPanel() +
    (!s.configured
      ? setup
      : '<div class="card"><h2>Cách sử dụng</h2><p>Đăng nhập cùng Gmail trên điện thoại và máy tính. Khi kết nối, những thay đổi được đồng bộ lên Firestore. Nếu hai thiết bị sửa cùng lúc hoặc máy bị mất mạng, ứng dụng sẽ giữ dữ liệu cục bộ và yêu cầu bạn giải quyết xung đột thay vì âm thầm ghi đè.</p><p class="sub">Ảnh cá nhân và chế độ sáng/tối được giữ riêng theo từng thiết bị, không đồng bộ qua Firebase.</p></div>') +
    "</section>";
}

function transferPanel() {
  return '<div class="card"><h2>Chuyển sổ sang thiết bị khác</h2><p>Tải tệp sao lưu rồi gửi sang máy mới. Mở Happy Meal trên máy đó và chọn “Nhập tệp”. Tệp chứa cả ảnh riêng bạn đã thêm.</p><div class="placeActions"><button class="btn tonal" id="export">Tải bản sao lưu</button><button class="btn" data-action="pickBackup">Nhập tệp</button><input id="importFile" type="file" accept=".json,application/json" hidden></div></div>';
}

function settings() {
  return '<h1 class="pageTitle">Cài đặt & dữ liệu</h1><div class="two">' +
    '<div class="card"><h2>💾 Sao lưu dữ liệu</h2><p class="muted">Dữ liệu luôn lưu trên trình duyệt này. Nếu bạn đã cấu hình Firebase trong tab Đồng bộ, ứng dụng còn lưu dữ liệu cá nhân lên tài khoản Google; ảnh riêng vẫn chỉ lưu trên thiết bị. Nếu xóa dữ liệu website, bạn có thể mất ghi chú nếu chưa sao lưu.</p>' +
    '<div class="placeActions"><button class="btn tonal" id="export">Xuất JSON</button><label class="btn" for="importFile" style="cursor:pointer">Nhập JSON</label><input id="importFile" class="hidden" type="file" accept=".json,application/json"></div></div>' +
    '<div class="card"><h2>🌗 Giao diện</h2><p class="muted">Chọn chế độ sáng, tối hoặc theo thiết bị (chỉ áp dụng cho máy này).</p>' +
    '<select id="themeSelect" class="input">' + option([["system", "Theo thiết bị"], ["light", "Sáng"], ["dark", "Tối"]], themePref) + "</select>" +
    '<p class="note">Địa điểm được tìm kiếm theo tên và địa chỉ trên Google Maps; app không có quyền đọc số sao Google mới nhất. Không nhập dữ liệu riêng tư vào GitHub repository công khai.</p></div></div>';
}

/* ── Modals & Place Details (with 2-Person Ratings + Quick Tags) ── */

let modalReturnFocus = null;
function showModal(title, body) {
  modalReturnFocus = document.activeElement;
  $("#modalHost").innerHTML =
    '<div class="modalWrap" id="modalWrap"><div class="modal" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
    '<div class="modalHead"><h2>' + esc(title) + '</h2><button class="btn small" id="closeModal" aria-label="Đóng">✕</button></div>' +
    body + "</div></div>";
  $("#closeModal").onclick = closeModal;
  $("#modalWrap").addEventListener("click", e => { if (e.target.id === "modalWrap") closeModal(); });
  $("#closeModal").focus();
}

function closeModal() {
  $("#modalHost").innerHTML = "";
  if (modalReturnFocus?.isConnected) modalReturnFocus.focus();
  modalReturnFocus = null;
}

document.addEventListener("keydown", e => {
  if (!$("#modalWrap")) return;
  if (e.key === "Escape") { e.preventDefault(); closeModal(); return; }
  if (e.key !== "Tab") return;
  const focusable = [...$("#modalWrap").querySelectorAll(
    'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
  )].filter(el => el.getClientRects().length);
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});

function renderPrefBoxHtml(id) {
  const pref = data.placePrefs[id] || { myRating: 0, partnerRating: 0, tags: [] };
  const avg = core.personalRatingAvg(pref);
  const starButtons = (who, current) => [1, 2, 3, 4, 5].map(n =>
    '<button type="button" class="starBtn' + (n <= current ? " on" : "") + '" data-rate-place="' + esc(id) +
    '" data-rate-who="' + who + '" data-rate-val="' + n + '" aria-label="' + (who === "my" ? "Bạn" : "Người ấy") + " chấm " + n + ' sao" aria-pressed="' + (n === current) + '">' +
    (n <= current ? "★" : "☆") + "</button>"
  ).join("");
  const tagButtons = core.QUICK_PLACE_TAGS.map(t => {
    const on = (pref.tags || []).includes(t);
    return '<button type="button" class="chip' + (on ? " on" : "") + '" data-tag-place="' + esc(id) + '" data-quick-tag="' + esc(t) + '" aria-pressed="' + on + '">' +
      (on ? "✓ " : "＋ ") + esc(t) + "</button>";
  }).join("");

  return '<h3>⭐ Chấm điểm 2 người & Tag quán ruột' + (avg > 0 ? ' <span class="tag warm">TB: ' + avg + " ★</span>" : "") + "</h3>" +
    '<div class="ratingGrid">' +
    '<div class="ratingRow"><span class="sub"><b>Bạn</b> (' + (pref.myRating ? pref.myRating + "/5" : "Chưa chấm") + ')</span><div class="starGroup">' + starButtons("my", pref.myRating || 0) + "</div></div>" +
    '<div class="ratingRow"><span class="sub"><b>Người ấy</b> (' + (pref.partnerRating ? pref.partnerRating + "/5" : "Chưa chấm") + ')</span><div class="starGroup">' + starButtons("partner", pref.partnerRating || 0) + "</div></div>" +
    '</div><div class="quickTags">' + tagButtons + "</div>";
}

function updatePlacePref(id, mutator) {
  const current = data.placePrefs[id]
    ? { myRating: data.placePrefs[id].myRating || 0, partnerRating: data.placePrefs[id].partnerRating || 0, tags: [...(data.placePrefs[id].tags || [])] }
    : { myRating: 0, partnerRating: 0, tags: [] };
  mutator(current);
  const cleaned = core.prunePlacePref(current);
  if (cleaned) data.placePrefs[id] = cleaned;
  else delete data.placePrefs[id];
  persist();
  const box = $("#detailPrefBox");
  if (box) box.innerHTML = renderPrefBoxHtml(id);
  if (tab === "explore" || tab === "saved") renderCatalogRegion();
}

function detail(id) {
  const p = find(id);
  if (!p) return;
  selectedPlace = id;
  showModal(
    p.name,
    venueImage(p) +
    '<p class="sub">📍 ' + esc(p.address) + " · " + esc(p.area) + "</p>" +
    "<p>" + esc(p.description || "") + "</p>" +
    "<p><b>Món gợi ý:</b> " + esc((p.dishes || []).join(", ")) + "</p>" +
    '<div class="quickDishes"><span class="sub">♡ Lưu món yêu thích:</span>' +
    (p.dishes || []).slice(0, 8).map((dish, i) =>
      '<button class="chip" data-action="favoriteFromPlace" data-id="' + esc(p.id) + '" data-index="' + i + '">＋ ' + esc(dish) + "</button>"
    ).join("") + "</div>" +
    "<p><b>Dự trù:</b> " + money(p.budgetMin) + " – " + money(p.budgetMax) + " / người</p>" +
    '<p class="note">Nguồn địa chỉ: ' + esc(p.addressSource) + ". " + esc(p.budgetNote || "Hãy xác minh giá và giờ hoạt động trước khi đi.") + "</p>" +
    '<p><a class="btn primary" href="' + esc(mapUrl(p)) + '" target="_blank" rel="noopener noreferrer">📍 Mở Google Maps</a></p>' +
    '<p class="muted">Nguồn tham khảo: ' + (p.sources || []).filter(s => core.isSafeHttpsUrl(s?.url)).map(s =>
      '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.label) + "</a>"
    ).join(" · ") + "</p>" +
    '<div class="prefBox" id="detailPrefBox">' + renderPrefBoxHtml(id) + "</div>" +
    '<label class="field"><span>Ghi chú riêng của bạn</span><textarea class="input" id="placeNote" maxlength="5000">' + esc(data.notes[id] || "") + "</textarea></label>" +
    '<div class="photoTools"><label class="btn tonal" for="customPhotoInput">📷 Thêm hoặc đổi ảnh quán</label><input id="customPhotoInput" class="hidden" type="file" accept="image/jpeg,image/png,image/webp"> ' +
    (personalPhotos[id] ? '<button class="btn small" id="removeCustomPhoto">Gỡ ảnh của tôi</button>' : "") + "</div>" +
    '<p class="sub">Chỉ dùng ảnh bạn chụp hoặc được phép sử dụng. Ảnh lưu riêng trên thiết bị và có trong sao lưu JSON, không tự đồng bộ qua Firebase.</p>' +
    '<p><button class="btn tonal" id="saveNote">Lưu ghi chú</button> <button class="btn" id="addPlanFromDetail">＋ Thêm vào lịch</button> ' +
    (id.startsWith("local-") ? '<button class="btn" id="editLocalPlace">Sửa quán</button>' : "") + "</p>"
  );
  $("#saveNote").onclick = () => {
    const val = String($("#placeNote").value || "").slice(0, 5000);
    if (val.trim()) data.notes[id] = val;
    else delete data.notes[id];
    if (persist()) toast("Đã lưu ghi chú");
    closeModal();
  };
  $("#addPlanFromDetail").onclick = () => { closeModal(); planForm(null, id); };
  if ($("#editLocalPlace")) $("#editLocalPlace").onclick = () => placeForm(p);
  $("#customPhotoInput").addEventListener("change", e => photoUpload(e.target.files?.[0], id));
  if ($("#removeCustomPhoto")) {
    $("#removeCustomPhoto").onclick = () => {
      if (confirm("Gỡ ảnh bạn đã thêm vào quán này?")) photoStorage(id, null, () => detail(id));
    };
  }
}

/* ── Forms: Custom Place, Favorite Dish, Plan ── */

function deleteCustomPlace(placeId) {
  data = core.removeCustomPlaceRefs(data, placeId);
  compareIds.delete(placeId);
  recentPicks = recentPicks.filter(id => id !== placeId);
  if (smartPickedId === placeId) smartPickedId = "";
  removePhotoSilently(placeId);
  persist();
}

function placeForm(p) {
  showModal(
    p ? "Sửa quán tự thêm" : "Thêm quán của bạn",
    '<form id="placeForm" class="formgrid">' +
    '<label class="field"><span>Tên quán *</span><input name="name" class="input" maxlength="150" required value="' + esc(p?.name || "") + '"></label>' +
    '<label class="field"><span>Quận *</span><select name="area" class="input" required>' + option(AREAS.map(x => [x, x]), p?.area || AREAS[0]) + "</select></label>" +
    '<label class="field wide"><span>Địa chỉ *</span><input name="address" class="input" maxlength="250" required value="' + esc(p?.address || "") + '"></label>' +
    '<label class="field"><span>Loại</span><select name="kind" class="input">' + option(Object.entries(kinds), p?.kind || "food") + "</select></label>" +
    '<label class="field"><span>Nhóm món</span><select name="cuisine" class="input">' + option(Object.entries(CUISINES), p?.cuisineTags?.[0] || "com") + "</select></label>" +
    '<label class="field"><span>Giá từ / người (đ)</span><input name="min" class="input" type="number" min="0" max="100000000" step="1" value="' + esc(p?.budgetMin ?? 30000) + '"></label>' +
    '<label class="field"><span>Giá đến / người (đ)</span><input name="max" class="input" type="number" min="0" max="100000000" step="1" value="' + esc(p?.budgetMax ?? 70000) + '"></label>' +
    '<label class="field wide"><span>Link Google Maps (không bắt buộc)</span><input name="maps" class="input" type="url" value="' + esc(p?.mapUrl || "") + '"></label>' +
    '<label class="field wide"><span>Món gợi ý (cách nhau bằng dấu phẩy)</span><input name="dishes" class="input" value="' + esc(p?.dishes?.join(", ") || "") + '"></label>' +
    '<div class="wide"><button class="btn primary" type="submit">Lưu quán</button> ' +
    (p ? '<button class="btn" type="button" id="deleteLocal">Xóa quán</button>' : "") + "</div></form>"
  );
  $("#placeForm").onsubmit = e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const url = String(f.get("maps") || "").trim();
    if (url && !core.isSafeMapsUrl(url)) { toast("Chỉ dùng liên kết HTTPS Google Maps"); return; }
    const name = String(f.get("name")).trim().slice(0, 180);
    const address = String(f.get("address")).trim().slice(0, 500);
    if (!name || !address) return toast("Nhập tên và địa chỉ quán.");
    if (!p && data.customPlaces.length >= 500) { toast("Đã đạt giới hạn 500 quán tự thêm."); return; }
    const min = Number(f.get("min"));
    const max = Number(f.get("max"));
    if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < min || max > 100000000) {
      toast("Hãy kiểm tra khoảng giá (tối đa 100.000.000 đ)");
      return;
    }
    const place = {
      id: p?.id || "local-" + uid(),
      name,
      address,
      area: String(f.get("area")),
      kind: String(f.get("kind")),
      cuisineTags: [String(f.get("cuisine"))],
      budgetMin: min,
      budgetMax: max,
      mapUrl: url,
      dishes: String(f.get("dishes") || "").split(",").map(s => s.trim().slice(0, 160)).filter(Boolean).slice(0, 40),
      tags: [],
      sources: [],
      addressSource: "Do bạn tự thêm",
      description: "Địa điểm do bạn tự ghi",
      curated: false,
      checkedAt: core.saigonDate(),
    };
    data.customPlaces = p ? data.customPlaces.map(x => x.id === p.id ? place : x) : [place, ...data.customPlaces];
    const saved = persist();
    closeModal();
    render();
    if (saved) toast("Đã lưu quán");
  };
  if (p) {
    $("#deleteLocal").onclick = () => {
      if (!confirm("Xóa địa điểm này khỏi danh sách cá nhân? Ghi chú, ảnh riêng và các liên kết cũ cũng sẽ được dọn sạch.")) return;
      deleteCustomPlace(p.id);
      closeModal();
      render();
      toast("Đã xóa quán và dọn sạch liên kết.");
    };
  }
}

function favoriteForm(f = null, seed = null) {
  showModal(
    f ? "Sửa món yêu thích" : "Thêm món yêu thích",
    '<form id="favForm" class="formgrid">' +
    '<label class="field"><span>Tên món *</span><input name="title" class="input" required maxlength="180" value="' + esc(f?.title || seed?.title || "") + '"></label>' +
    '<label class="field"><span>Phân loại</span><select class="input" name="category">' + option(core.FAVORITE_CATEGORIES.map(x => [x, x]), f?.category || seed?.category || "Món chính") + "</select></label>" +
    '<label class="field wide"><span>Quán (không bắt buộc)</span><select class="input" name="placeId">' + option([["", "Không gắn quán"], ...all().map(p => [p.id, p.name + " — " + p.area])], f?.placeId || seed?.placeId || "") + "</select></label>" +
    '<label class="field wide"><span>Ghi chú</span><textarea class="input" name="note" maxlength="3000">' + esc(f?.note || "") + "</textarea></label>" +
    '<label><input name="often" type="checkbox" ' + (f?.often ? "checked" : "") + '> Hay ăn</label>' +
    '<label><input name="enabled" type="checkbox" ' + (!f || f.enabled ? "checked" : "") + '> Tham gia vòng quay</label>' +
    '<div class="wide"><button class="btn primary" type="submit">Lưu món</button></div></form>'
  );
  $("#favForm").onsubmit = e => {
    e.preventDefault();
    const a = new FormData(e.target);
    const title = String(a.get("title")).trim().slice(0, 180);
    if (!title) return toast("Nhập tên món trước khi lưu.");
    if (!f && data.favorites.length >= 500) return toast("Đã đạt giới hạn 500 món yêu thích.");
    if (data.favorites.some(x => x.id !== f?.id && norm(x.title).replace(/\s+/g, " ") === norm(title).replace(/\s+/g, " "))) {
      toast("Món đã có trong danh sách");
      return;
    }
    const item = {
      id: f?.id || uid(),
      title,
      category: String(a.get("category")),
      placeId: String(a.get("placeId")),
      note: String(a.get("note") || "").slice(0, 3000),
      often: !!a.get("often"),
      enabled: !!a.get("enabled"),
    };
    if (isSpinning) {
      cancelActiveSpin("Đã hủy lượt quay vì danh sách món vừa thay đổi.");
    }
    data.favorites = f ? data.favorites.map(x => x.id === f.id ? item : x) : [item, ...data.favorites];
    const saved = persist();
    closeModal();
    render();
    if (saved) toast("Đã lưu món yêu thích");
  };
}

function planForm(p, addPlace, chosen = []) {
  const defaultTime = p?.time || "18:00";
  const validPlaceIds = new Set(all().map(x => x.id));
  const stops = p?.stops?.filter(x => validPlaceIds.has(x.placeId)).map(x => ({ ...x })) ||
    chosen.filter(id => validPlaceIds.has(id)).slice(0, 5).map((placeId, i) => {
      const mins = Math.min(23 * 60 + 59, 18 * 60 + i * 60);
      return {
        placeId,
        time: String(Math.floor(mins / 60)).padStart(2, "0") + ":" + String(mins % 60).padStart(2, "0"),
      };
    });
  if (addPlace && stops.length < 5 && !stops.some(x => x.placeId === addPlace)) {
    const suggested = stops.length ? (core.nextStopTime(stops, defaultTime) || "23:59") : defaultTime;
    stops.push({ placeId: addPlace, time: suggested });
  }
  const defaultDate = p?.date || core.saigonDate();
  const defaultPeople = Number.isInteger(p?.people) && p.people >= 1 && p.people <= 20 ? p.people : 2;

  showModal(
    p ? "Chỉnh lịch hẹn" : "Lên lịch hẹn",
    '<form id="planForm"><div class="formgrid">' +
    '<label class="field"><span>Tên lịch hẹn</span><input class="input" name="title" maxlength="120" required value="' + esc(p?.title || "Một tối của hai đứa") + '"></label>' +
    '<label class="field"><span>Số người</span><input class="input" type="number" name="people" min="1" max="20" required value="' + esc(defaultPeople) + '"></label>' +
    '<label class="field"><span>Ngày đi (giờ Việt Nam)</span><input class="input" type="date" name="date" required value="' + esc(defaultDate) + '"></label>' +
    '<label class="field"><span>Giờ bắt đầu</span><input class="input" type="time" name="time" required value="' + esc(defaultTime) + '"></label>' +
    '</div><div id="stopsEditor" class="card"></div>' +
    '<p class="sectionControls"><button type="button" class="btn tonal" id="addStop">＋ Thêm điểm dừng</button>' +
    '<button type="button" class="btn small" id="sortStops">⏱ Sắp xếp theo giờ</button></p>' +
    '<button type="submit" class="btn primary">Lưu lịch hẹn</button></form>'
  );

  function drawStops() {
    const options = all().map(x => [x.id, x.name + " — " + x.area]);
    $("#stopsEditor").innerHTML = "<h3>Các điểm dừng (tối đa 5)</h3>" +
      (stops.length
        ? stops.map((s, i) =>
            '<div class="itemRow"><div style="flex:1"><label class="field"><span>Điểm ' + (i + 1) + '</span><select class="input" data-stop="' + i + '">' + option(options, s.placeId) + '</select></label>' +
            '<input class="input" type="time" data-time="' + i + '" value="' + esc(s.time || defaultTime) + '"></div>' +
            '<button type="button" class="btn small" data-remove="' + i + '">Xóa</button></div>'
          ).join("")
        : '<p class="sub">Bấm “＋ Thêm điểm dừng” để chọn quán.</p>');
  }

  drawStops();
  $("#addStop").onclick = () => {
    if (stops.length >= 5) return toast("Tối đa 5 điểm dừng");
    if (!all().length) return toast("Chưa có địa điểm");
    const startVal = $("#planForm")?.elements?.time?.value || defaultTime;
    const nextTime = stops.length ? core.nextStopTime(stops, startVal) : startVal;
    if (!nextTime) return toast("Điểm cuối đã gần hết ngày (23:59). Hãy điều chỉnh giờ các điểm trước.");
    const unused = all().find(x => !stops.some(s => s.placeId === x.id)) || all()[0];
    stops.push({ placeId: unused.id, time: nextTime });
    drawStops();
  };
  $("#sortStops").onclick = () => {
    const sorted = core.sortStopsChronologically(stops);
    stops.splice(0, stops.length, ...sorted);
    drawStops();
    toast("Đã sắp xếp điểm dừng theo thứ tự giờ.");
  };
  $("#stopsEditor").onchange = e => {
    const t = e.target;
    if (t.matches("[data-stop]")) stops[+t.dataset.stop].placeId = t.value;
    if (t.matches("[data-time]")) stops[+t.dataset.time].time = t.value;
  };
  $("#stopsEditor").onclick = e => {
    const b = e.target.closest("[data-remove]");
    if (!b) return;
    stops.splice(+b.dataset.remove, 1);
    drawStops();
  };
  $("#planForm").onsubmit = e => {
    e.preventDefault();
    if (!stops.length) return toast("Cần ít nhất một địa điểm");
    if (new Set(stops.map(x => x.placeId)).size !== stops.length) {
      return toast("Mỗi điểm dừng chỉ được xuất hiện một lần");
    }
    const form = new FormData(e.target);
    const startTime = String(form.get("time") || "18:00");
    if (!core.validPlanTimes(startTime, stops)) {
      return toast("Giờ dừng chân cần theo thứ tự tăng dần và từ giờ bắt đầu trở đi (bấm “Sắp xếp theo giờ” nếu cần).");
    }
    const people = Math.min(20, Math.max(1, parseInt(String(form.get("people") || "2"), 10) || 2));
    const plan = {
      id: p?.id || uid(),
      title: String(form.get("title")).trim() || "Lịch hẹn",
      date: String(form.get("date")),
      time: startTime,
      people,
      stops: stops.map(x => ({ ...x })),
      status: p?.status || "planned",
    };
    data.plans = p ? data.plans.map(x => x.id === p.id ? plan : x) : [plan, ...data.plans];
    const saved = persist();
    closeModal();
    render();
    if (saved) toast("Đã lưu lịch hẹn");
  };
}

/* ── Backup & Directions ── */

function exportBackup() {
  let images = personalPhotos;
  if ("indexedDB" in window && !photosReady) {
    if (!photoStoreFailed) { toast("Đang đọc ảnh trên thiết bị. Vui lòng thử lại sau."); return false; }
    if (!confirm("Không đọc được bộ nhớ ảnh. Tải bản sao chỉ gồm dữ liệu sổ?")) return false;
    images = undefined;
  }
  const file = new Blob(
    [JSON.stringify({ schema: KEY, exportedAt: new Date().toISOString(), data: { ...data, theme: themePref }, images })],
    { type: "application/json" }
  );
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "happy-meal-backup-" + core.saigonDate() + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  return true;
}

async function importBackup(file) {
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (parsed?.schema !== KEY || !validNotebook(parsed.data) || (parsed.images !== undefined && !validPhotos(parsed.images))) {
      toast("Tệp không phải bản sao lưu Happy Meal hợp lệ.");
      return;
    }
    const book = parsed.data;
    const cloud = window.HappyMealCloud?.view?.();
    const summary = book.saved.length + " quán đã lưu, " + book.favorites.length + " món yêu thích và " + book.plans.length + " lịch hẹn.";
    if (!confirm(
      "Thay sổ trên thiết bị này bằng bản sao gồm " + summary +
      (parsed.images !== undefined ? " Ảnh riêng cũng sẽ được khôi phục." : "") +
      (cloud?.user ? " Sổ mới sẽ được đồng bộ lên tài khoản đang đăng nhập." : "")
    )) return;
    await restoreBackup(book, parsed.images);
    toast("Đã khôi phục sổ Happy Meal.");
  } catch (error) {
    toast(error instanceof SyntaxError ? "Tệp không đúng định dạng JSON." : (error.message || "Không thể khôi phục bản sao."));
  }
}

function route(plan) {
  const stops = (plan?.stops || []).map(x => find(x.placeId)).filter(Boolean);
  if (!stops.length) return toast("Lịch không có quán hợp lệ");
  const q = p => p.name + ", " + p.address;
  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");
  url.searchParams.set("destination", q(stops[stops.length - 1]));
  if (stops.length > 1) url.searchParams.set("origin", q(stops[0]));
  if (stops.length > 2) url.searchParams.set("waypoints", stops.slice(1, -1).map(q).join("|"));
  window.open(url.toString(), "_blank", "noopener,noreferrer");
}

function triggerSmartPick() {
  const list = currentFilteredPlaces(tab === "saved");
  if (!list.length) return toast("Không có quán nào trong bộ lọc hiện tại.");
  const res = core.pickSmartPlace(list, {
    excludeIds: pickerExcludeRecent ? recentPicks : [],
    preferStarred: pickerFavorStarred,
    placePrefs: data.placePrefs,
  });
  if (!res.place) return;
  if (res.resetRecent) {
    recentPicks = [];
    toast("Đã đi qua hết các quán trong bộ lọc này, bắt đầu vòng mới!");
  }
  smartPickedId = res.place.id;
  recentPicks = [res.place.id, ...recentPicks.filter(id => id !== res.place.id)].slice(0, 10);
  renderCatalogRegion();
}

/* ── Global Event Delegation ── */

document.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;

  if (b.dataset.ratePlace) {
    const pid = b.dataset.ratePlace;
    const who = b.dataset.rateWho;
    const val = Number(b.dataset.rateVal);
    updatePlacePref(pid, pref => {
      if (who === "my") pref.myRating = pref.myRating === val ? 0 : val;
      if (who === "partner") pref.partnerRating = pref.partnerRating === val ? 0 : val;
    });
    return;
  }

  if (b.dataset.tagPlace) {
    const pid = b.dataset.tagPlace;
    const tag = b.dataset.quickTag;
    updatePlacePref(pid, pref => {
      if (pref.tags.includes(tag)) pref.tags = pref.tags.filter(t => t !== tag);
      else pref.tags.push(tag);
    });
    return;
  }

  if (b.dataset.tab) { isComposingInput = false; tab = b.dataset.tab; pageSize = 24; render(); return; }
  if (b.id === "syncTopButton") { tab = "cloud"; render(); return; }

  if (b.dataset.cuisine !== undefined) {
    const c = b.dataset.cuisine;
    if (!c) {
      filters.cuisines = [];
      filters.cuisine = "";
    } else {
      const current = new Set(activeCuisineList());
      if (current.has(c)) current.delete(c);
      else current.add(c);
      filters.cuisines = [...current];
      filters.cuisine = "";
    }
    pageSize = 24;
    renderCatalogRegion();
    return;
  }

  if (b.id === "themeToggle") {
    saveTheme(isDark() ? "light" : "dark");
    if (tab === "settings") render();
    return;
  }
  if (b.id === "backupBtn" || b.id === "export") { exportBackup(); return; }
  if (b.id === "moreChips") { chipsExpanded = !chipsExpanded; renderCatalogRegion(); $("#moreChips")?.focus(); return; }
  if (b.id === "people") { filters.people = filters.people === 1 ? 2 : 1; renderCatalogRegion(); return; }
  if (b.id === "resetFilters") {
    filters = { q: "", area: "", kind: "", cuisine: "", cuisines: [], budget: "", people: 1, sort: "recommended" };
    smartPickedId = "";
    pageSize = 24;
    render();
    return;
  }
  if (b.id === "more") { pageSize += 24; renderCatalogRegion(); return; }
  if (b.id === "smartPickBtn" || b.id === "smartPickAgain") { triggerSmartPick(); return; }
  if (b.id === "smartPickClose") { smartPickedId = ""; renderCatalogRegion(); return; }

  if (b.id === "spin") {
    if (isSpinning) return;
    const active = data.favorites.filter(x => x.enabled);
    if (!active.length) return;
    const index = randomIndex(active.length);
    const winner = { id: active[index].id, title: active[index].title };
    const token = ++spinToken;
    isSpinning = true;
    activeSpinWinnerId = winner.id;
    b.disabled = true;
    const resBox = $("#wheelResult");
    if (resBox) resBox.textContent = "Đang chọn món…";
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    spins = core.landingRotation(spins, active.length, index, reduced || active.length === 1 ? 0 : 4);
    const disk = $("#wheelDisk");
    if (disk) disk.style.transform = "rotate(" + spins + "deg)";
    const finish = () => {
      if (token !== spinToken) return;
      spinTimeout = null;
      isSpinning = false;
      activeSpinWinnerId = "";
      const stillActive = data.favorites.find(x => x.id === winner.id && x.enabled);
      if (!stillActive) {
        if (tab === "wheel") render();
        toast("Món đang quay đã bị gỡ khỏi vòng quay.");
        return;
      }
      data.lastWinner = winner.id;
      persist();
      if (tab === "wheel") render();
      else toast("Vòng quay đã chọn " + winner.title);
    };
    if (reduced) finish();
    else spinTimeout = setTimeout(finish, 1800);
    return;
  }

  const id = b.dataset.id;
  switch (b.dataset.action) {
    case "pickBackup": $("#importFile")?.click(); break;
    case "cloudSignIn": window.HappyMealCloud?.signIn?.(); break;
    case "cloudSignOut": window.HappyMealCloud?.signOut?.(); break;
    case "cloudRetry": window.HappyMealCloud?.retry?.(); break;
    case "cloudUseCloud":
      if (confirm("Dùng dữ liệu trên Google sẽ thay bản hiện tại của thiết bị. Trình duyệt sẽ tải sao lưu trước khi thay. Tiếp tục?")) {
        if (exportBackup()) window.HappyMealCloud?.useCloud?.();
      }
      break;
    case "cloudUseDevice":
      if (confirm("Ghi đè bản Google bằng dữ liệu trên thiết bị này? Nếu một thiết bị khác vừa thay đổi, dữ liệu trên đó có thể bị thay. Tiếp tục?")) {
        if (exportBackup()) window.HappyMealCloud?.useDevice?.();
      }
      break;
    case "compare":
      if (compareIds.has(id)) compareIds.delete(id);
      else if (compareIds.size >= 3) toast("Bạn chỉ so sánh tối đa ba quán. Hãy bỏ chọn một quán trước.");
      else compareIds.add(id);
      if (tab === "explore" || tab === "saved") renderCatalogRegion();
      else render();
      break;
    case "showComparison": comparison(false); break;
    case "sharePoll": comparison(true); break;
    case "clearComparison":
      compareIds.clear();
      if (tab === "explore" || tab === "saved") renderCatalogRegion();
      else render();
      break;
    case "compareToPlan": {
      const chosen = [...compareIds].filter(x => !!find(x));
      closeModal();
      planForm(null, null, chosen);
      break;
    }
    case "closePoll": clearPollHash(); render(); break;
    case "votePoll":
      if (activePoll && id) {
        savePollVote(activePoll.token, id);
        render();
        toast("Đã ghi nhận lựa chọn của bạn trên phiếu!");
      }
      break;
    case "copyPollVote":
      if (activePoll) {
        const candidates = core.resolvePollPlaces(activePoll, all());
        const picked = candidates.find(p => p.id === pollVotes[activePoll.token]);
        if (picked) copyText(core.buildPollVoteMessage(activePoll.title, picked), "Đã sao chép tin nhắn chốt kèo!");
      }
      break;
    case "favoriteFromPlace": {
      const place = find(id);
      const index = Number(b.dataset.index);
      const dish = place?.dishes?.[index];
      if (!dish) return;
      closeModal();
      favoriteForm(null, {
        title: dish,
        placeId: id,
        category: place.kind === "dessert" ? "Tráng miệng" : place.kind === "food" ? "Món chính" : "Đồ uống",
      });
      break;
    }
    case "details": detail(id); break;
    case "newplace": placeForm(); break;
    case "save":
      data.saved = data.saved.includes(id) ? data.saved.filter(x => x !== id) : [...data.saved, id];
      persist();
      render();
      break;
    case "planadd": planForm(null, id); break;
    case "newfavorite": favoriteForm(); break;
    case "editfavorite": favoriteForm(data.favorites.find(x => x.id === id)); break;
    case "removefavorite":
      if (confirm("Xóa món yêu thích này?")) {
        if (isSpinning) {
          cancelActiveSpin("Đã hủy lượt quay vì danh sách món vừa thay đổi.");
        }
        data.favorites = data.favorites.filter(x => x.id !== id);
        if (data.lastWinner === id) delete data.lastWinner;
        persist();
        render();
      }
      break;
    case "favEnableAll": {
      if (isSpinning) {
        cancelActiveSpin("Đã hủy lượt quay vì danh sách món vừa thay đổi.");
      }
      const subset = new Set(filteredFavorites().map(f => f.id));
      data.favorites.forEach(f => { if (subset.has(f.id)) f.enabled = true; });
      persist();
      renderFavoritesRegion();
      toast("Đã bật quay cho " + subset.size + " món đang hiển thị.");
      break;
    }
    case "favDisableAll": {
      const subset = new Set(filteredFavorites().map(f => f.id));
      if (isSpinning) {
        cancelActiveSpin("Đã hủy lượt quay vì danh sách vừa bị bỏ chọn.");
      }
      data.favorites.forEach(f => { if (subset.has(f.id)) f.enabled = false; });
      persist();
      renderFavoritesRegion();
      toast("Đã tắt quay cho " + subset.size + " món đang hiển thị.");
      break;
    }
    case "disable": {
      if (isSpinning) {
        cancelActiveSpin("Đã hủy lượt quay vì danh sách món vừa thay đổi.");
      }
      const f = data.favorites.find(x => x.id === id);
      if (f) f.enabled = false;
      persist();
      render();
      break;
    }
    case "switchtab": tab = id; render(); break;
    case "newplan": planForm(); break;
    case "editplan": planForm(data.plans.find(x => x.id === id)); break;
    case "removeplan":
      if (confirm("Xóa lịch hẹn này?")) {
        data.plans = data.plans.filter(x => x.id !== id);
        persist();
        render();
      }
      break;
    case "route": route(data.plans.find(x => x.id === id)); break;
    case "exportics": exportPlanIcs(data.plans.find(x => x.id === id)); break;
  }
});

document.addEventListener("change", e => {
  const t = e.target;
  if (t.dataset?.enabled) {
    const f = data.favorites.find(x => x.id === t.dataset.enabled);
    if (f) {
      f.enabled = t.checked;
      if (isSpinning) {
        cancelActiveSpin("Đã hủy lượt quay vì danh sách món vừa thay đổi.");
      }
      persist();
      renderFavoritesRegion();
    }
    return;
  }
  if (t.id === "pickerExcludeRecent") {
    pickerExcludeRecent = !!t.checked;
    return;
  }
  if (t.id === "pickerFavorStarred") {
    pickerFavorStarred = !!t.checked;
    return;
  }
  if (t.id === "favCategory") {
    favFilters.category = t.value;
    renderFavoritesRegion();
    return;
  }
  if (["area", "kind", "budget", "sort"].includes(t.id)) {
    filters[t.id] = t.value;
    if (t.id === "kind") {
      chipsExpanded = false;
      filters.cuisine = "";
      filters.cuisines = [];
    }
    pageSize = 24;
    renderCatalogRegion();
    return;
  }
  if (t.id === "themeSelect") {
    saveTheme(t.value);
    return;
  }
  if (t.id === "importFile") {
    const file = t.files?.[0];
    t.value = "";
    void importBackup(file);
  }
});

/* IME-safe search listeners: never destroy or recreate #search or #favSearch! */
document.addEventListener("compositionstart", e => {
  if (e.target?.id === "search" || e.target?.id === "favSearch") {
    isComposingInput = true;
  }
});

document.addEventListener("compositionend", e => {
  if (e.target?.id === "search") {
    isComposingInput = false;
    filters.q = e.target.value;
    pageSize = 24;
    renderCatalogRegion();
  } else if (e.target?.id === "favSearch") {
    isComposingInput = false;
    favFilters.q = e.target.value;
    renderFavoritesRegion();
  }
});

document.addEventListener("focusout", e => {
  if (e.target?.id === "search" || e.target?.id === "favSearch") {
    isComposingInput = false;
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden) isComposingInput = false;
});

document.addEventListener("input", e => {
  if (e.target?.id === "search") {
    if (e.isComposing || isComposingInput) return;
    filters.q = e.target.value;
    pageSize = 24;
    renderCatalogRegion();
  } else if (e.target?.id === "favSearch") {
    if (e.isComposing || isComposingInput) return;
    favFilters.q = e.target.value;
    renderFavoritesRegion();
  }
});

document.addEventListener("submit", e => {
  if (e.target?.id !== "firebaseSetup") return;
  e.preventDefault();
  const f = new FormData(e.target);
  window.HappyMealCloud?.configure?.({
    apiKey: f.get("apiKey"),
    projectId: f.get("projectId"),
    authDomain: f.get("authDomain"),
    appId: f.get("appId"),
  });
});

window.addEventListener("hashchange", () => {
  readPollFromHash();
  if (activePoll) tab = "explore";
  render();
});

window.HappyMealHost = {
  get: () => JSON.parse(JSON.stringify(data)),
  empty: () => empty(),
  applyRemote: incoming => {
    if (!validNotebook(incoming)) throw Error("Sổ trên Google không đúng định dạng.");
    const next = { ...empty(), ...incoming, notes: incoming.notes || {}, placePrefs: incoming.placePrefs || {} };
    delete next.theme;
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      throw Error("Không đủ bộ nhớ để lưu sổ từ Google. Hãy xuất sao lưu trước khi thử lại.");
    }
    data = next;
    const warning = $("#storageWarning");
    if (warning) warning.hidden = true;
    theme();
    render();
  },
  refresh: () => {
    if (tab === "cloud") render();
    else updateSyncButton();
  },
};

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}

fetch("./catalog.json")
  .then(r => { if (!r.ok) throw Error("HTTP " + r.status); return r.json(); })
  .then(json => {
    catalog = (json.places || []).filter(p => AREAS.includes(p.area));
    render();
  })
  .catch(() => {
    render();
    toast("Không tải được danh mục địa điểm. Hãy tải lại trang khi có mạng.");
  });

load();
render();
initPhotoStore();
if (matchMedia) {
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => {
    if (themePref === "system") theme();
  });
}
