/* =========================================================
   ReadNest — app.js
   WDLab04: JavaScript, DOM, Events & API
   Mỗi khối được đánh số theo BƯỚC trong tài liệu Instruction.
   ========================================================= */

/* ---------- BƯỚC 05 · Hằng số và trạng thái ứng dụng ---------- */
const DATA_URL = "data/books.json";              // nguồn dữ liệu (file JSON cục bộ)
const STORAGE_KEY = "readnest.extended.books";   // tủ sách riêng để đối chiếu với bản gốc
const THEME_KEY = "readnest.extended.theme";
const PAGE_SIZE = 8;
const STATUS_LABELS = { want: "Muốn đọc", reading: "Đang đọc", done: "Đã đọc" };
const STATUS_ORDER = ["want", "reading", "done"];
const COVER_COLORS = ["#b5562f", "#3d6bb3", "#4f7d4a", "#c98a1d", "#7a4f9a", "#2f7d78"];

let books = [];                                  // mảng các object sách — "nguồn sự thật"
let currentPage = 1;
let dataReady = false;
let pendingDelete = null;
let undoTimer;
let checkedImport = null;
const filters = {                                // object gom mọi điều kiện lọc
  keyword: "",
  status: "all",
  category: "all",
  sort: "newest",
};

/* ---------- BƯỚC 08 · Chọn phần tử DOM một lần, dùng nhiều lần ---------- */
const grid = document.querySelector("#book-grid");
const stateBox = document.querySelector("#state-box");
const resultCount = document.querySelector("#result-count");
const searchInput = document.querySelector("#search-input");
const statusFilter = document.querySelector("#status-filter");
const categoryFilter = document.querySelector("#category-filter");
const sortSelect = document.querySelector("#sort-select");
const form = document.querySelector("#book-form");
const formTitle = document.querySelector("#form-title");
const submitBtn = document.querySelector("#submit-btn");
const ratingInput = document.querySelector("#rating");
const ratingOutput = document.querySelector("#rating-output");
const descInput = document.querySelector("#description");
const descCount = document.querySelector("#desc-count");
const dialog = document.querySelector("#book-dialog");
const dialogBody = document.querySelector("#dialog-body");
const toastBox = document.querySelector("#toast");
const undoBox = document.querySelector("#undo-toast");
const themeToggle = document.querySelector("#theme-toggle");
const pagination = document.querySelector("#pagination");
const pageInfo = document.querySelector("#page-info");
const prevPage = document.querySelector("#page-prev");
const nextPage = document.querySelector("#page-next");
const formActions = document.querySelector("#book-form-actions");
const resetDataButton = document.querySelector("#reset-data");
const exportButton = document.querySelector("#export-books");
const chooseFileButton = document.querySelector("#choose-books-file");
const booksFileInput = document.querySelector("#books-file");
const importPreview = document.querySelector("#import-preview");
const importMessage = document.querySelector("#import-message");
const importActions = document.querySelector("#import-actions");
const confirmImportButton = document.querySelector("#confirm-import");
const categoryChart = document.querySelector("#category-chart");
const chartEmpty = document.querySelector("#category-chart-empty");
const formCategorySelect = form.elements.category;
const initialCategories = [...formCategorySelect.options].map((option) => option.value).filter(Boolean);

/* F1 · Giao diện tối */
function applyTheme(isDark) {
  document.body.classList.toggle("dark-mode", isDark);
  themeToggle.setAttribute("aria-pressed", String(isDark));
}

themeToggle.addEventListener("click", () => {
  const isDark = !document.body.classList.contains("dark-mode");
  applyTheme(isDark);
  localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
});

/* ---------- BƯỚC 06 · Hàm tiện ích: toán tử, điều kiện, chuỗi ---------- */
// Chống chèn HTML: mọi dữ liệu người dùng nhập đều đi qua hàm này trước khi vào innerHTML
function escapeHTML(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function getInitials(title) {
  return title
    .split(" ")
    .filter((word) => word.length > 0)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}

function renderStars(rating) {
  if (rating === 0) return "Chưa chấm";
  return "★".repeat(rating) + "☆".repeat(5 - rating);
}

function getProgress(book) {
  if (book.status === "done") return 100;
  if (!book.pages) return 0;
  return Math.min(99, Math.round((book.pagesRead / book.pages) * 100));
}

function nextBookId() {
  let id = Date.now();
  while (books.some((book) => book.id === id) || pendingDelete?.book.id === id) id += 1;
  return id;
}

/* ---------- BƯỚC 09 · Tạo HTML cho MỘT cuốn sách (template literal) ---------- */
function createBookCard(book) {
  const progress = getProgress(book);
  const progressControls = book.status === "reading" ? `
    <form class="reading-progress" novalidate>
      <label for="pages-read-${book.id}">Số trang đã đọc / ${book.pages} trang</label>
      <div class="reading-controls">
        <button class="btn btn-ghost btn-small" type="button" data-action="progress">+10 trang</button>
        <input id="pages-read-${book.id}" name="pagesRead" type="number"
          min="0" step="1" required value="${book.pagesRead}" aria-describedby="progress-error-${book.id}">
        <button class="btn btn-ghost btn-small" type="submit">Lưu</button>
      </div>
      <small class="error" id="progress-error-${book.id}" aria-live="polite" hidden></small>
    </form>` : "";
  return `
    <article class="book-card" data-id="${book.id}">
      <div class="cover" style="background:${book.color}">
        <span class="badge status-${book.status}">${STATUS_LABELS[book.status]}</span>
        <span class="cover-initials">${escapeHTML(getInitials(book.title))}</span>
      </div>
      <div class="book-body">
        <h3>${escapeHTML(book.title)}</h3>
        <p class="author">${escapeHTML(book.author)} · ${book.year || "—"}</p>
        <div class="meta">
          <span>${escapeHTML(book.category)}</span>
          <span class="stars" title="${book.rating}/5">${renderStars(book.rating)}</span>
        </div>
        <div class="progress" title="Tiến độ ${progress}%"><span style="width:${progress}%"></span></div>
      </div>
      ${progressControls}
      <div class="card-actions">
        <button type="button" data-action="detail">Chi tiết</button>
        <button type="button" data-action="status">Đổi trạng thái</button>
        <button type="button" data-action="edit">Sửa</button>
        <button type="button" data-action="delete">Xóa</button>
      </div>
    </article>`;
}

/* ---------- BƯỚC 10 + 18 · Lọc, sắp xếp rồi render danh sách ---------- */
function getVisibleBooks() {
  const keyword = filters.keyword.trim().toLowerCase();

  const result = books.filter((book) => {
    const matchKeyword =
      book.title.toLowerCase().includes(keyword) ||
      book.author.toLowerCase().includes(keyword);
    const matchStatus = filters.status === "all" || book.status === filters.status;
    const matchCategory = filters.category === "all" || book.category === filters.category;
    return matchKeyword && matchStatus && matchCategory;
  });

  // sort() sửa trực tiếp mảng → result là mảng mới từ filter() nên an toàn
  switch (filters.sort) {
    case "title":
      result.sort((a, b) => a.title.localeCompare(b.title, "vi"));
      break;
    case "rating":
      result.sort((a, b) => b.rating - a.rating);
      break;
    case "year":
      result.sort((a, b) => (b.year || 0) - (a.year || 0));
      break;
    default: // newest: id lớn hơn = thêm sau
      result.sort((a, b) => b.id - a.id);
  }
  return result;
}

function renderBooks() {
  if (!dataReady) return;
  const visible = getVisibleBooks();
  // F6 · Chỉ cắt trang sau khi đã lọc và sắp xếp toàn bộ kết quả.
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  currentPage = Math.min(currentPage, pageCount);
  pagination.hidden = pageCount === 1;
  pageInfo.textContent = `Trang ${currentPage} / ${pageCount}`;
  prevPage.disabled = currentPage === 1;
  nextPage.disabled = currentPage === pageCount;
  resultCount.textContent = `${visible.length}/${books.length} cuốn`;

  if (visible.length === 0) {
    grid.innerHTML = "";
    showState("empty", "Không có cuốn sách nào khớp điều kiện lọc. Thử từ khóa khác nhé!");
    return;
  }
  hideState();
  const start = (currentPage - 1) * PAGE_SIZE;
  grid.innerHTML = visible.slice(start, start + PAGE_SIZE).map(createBookCard).join("");
}

function renderFirstPage() {
  currentPage = 1;
  renderBooks();
}

prevPage.addEventListener("click", () => {
  currentPage -= 1;
  renderBooks();
  if (prevPage.disabled) nextPage.focus();
});

nextPage.addEventListener("click", () => {
  currentPage += 1;
  renderBooks();
  if (nextPage.disabled) prevPage.focus();
});

/* ---------- BƯỚC 11 · Thống kê bằng reduce và cập nhật textContent ---------- */
function renderStats() {
  const total = books.length;
  const reading = books.filter((b) => b.status === "reading").length;
  const done = books.filter((b) => b.status === "done").length;
  const rated = books.filter((b) => b.rating > 0);
  const avg = rated.length
    ? rated.reduce((sum, b) => sum + b.rating, 0) / rated.length
    : 0;

  document.querySelector("#stat-total").textContent = total;
  document.querySelector("#stat-reading").textContent = reading;
  document.querySelector("#stat-done").textContent = done;
  document.querySelector("#stat-rating").textContent = avg.toFixed(1);
}

function renderCategoryOptions() {
  // Set loại bỏ phần tử trùng; [...new Set()] đổi lại thành mảng
  const categories = new Set(books.map((b) => b.category));
  // Giữ bộ lọc hiện tại khi cuốn cuối cùng của thể loại bị xóa.
  if (filters.category !== "all") categories.add(filters.category);
  categoryFilter.innerHTML =
    `<option value="all">Mọi thể loại</option>` +
    [...categories].sort().map((c) => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join("");
  categoryFilter.value = filters.category;

  // Cho phép sửa và tạo sách thuộc thể loại được nhập từ file.
  const selected = formCategorySelect.value;
  const formCategories = new Set([...initialCategories, ...books.map((book) => book.category)]);
  if (selected) formCategories.add(selected);
  formCategorySelect.replaceChildren(
    new Option("-- Chọn thể loại --", ""),
    ...[...formCategories].map((category) => new Option(category, category)),
  );
  formCategorySelect.value = selected;
}

/* F9 · Đếm theo thể loại, thanh dài nhất ứng với thể loại có nhiều sách nhất */
function renderCategoryChart() {
  const totals = books.reduce((counts, book) => {
    counts[book.category] = (counts[book.category] ?? 0) + 1;
    return counts;
  }, Object.create(null));
  const entries = Object.entries(totals)
    .sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b, "vi"));
  categoryChart.hidden = entries.length === 0;
  chartEmpty.hidden = !categoryChart.hidden;
  chartEmpty.textContent = "Tủ sách đang trống.";
  const maxCount = entries[0]?.[1] ?? 1;

  categoryChart.innerHTML = entries.map(([category, count]) => `
    <li class="chart-row">
      <span class="chart-label">${escapeHTML(category)}</span>
      <span class="chart-track" aria-hidden="true"><span style="width:${count / maxCount * 100}%"></span></span>
      <strong class="chart-count">${count} cuốn</strong>
    </li>`).join("");
}

// Gọi mỗi khi dữ liệu thay đổi: lưu + vẽ lại mọi phần phụ thuộc vào dữ liệu
function refresh(nextBooks = books) {
  saveBooks(nextBooks);
  books = nextBooks;
  renderCategoryOptions();
  renderStats();
  renderCategoryChart();
  renderBooks();
  if (checkedImport) renderImportPreview();
}

/* ---------- BƯỚC 12 · Hiển thị trạng thái: đang tải / lỗi / rỗng ---------- */
function showState(type, message) {
  stateBox.hidden = false;
  stateBox.className = `state ${type}`;
  if (type === "loading") {
    stateBox.innerHTML = `<div class="spinner"></div><p>${message}</p>`;
  } else if (type === "error") {
    stateBox.innerHTML = `<p>⚠ ${message}</p><button class="btn btn-primary" id="retry-btn" type="button">Thử tải lại</button>`;
    document.querySelector("#retry-btn").addEventListener("click", loadBooks);
  } else {
    stateBox.innerHTML = `<p>${message}</p>`;
  }
}

function hideState() {
  stateBox.hidden = true;
}

/* ---------- BƯỚC 13 · Fetch API: tải JSON bất đồng bộ ---------- */
function setDataReady(ready) {
  dataReady = ready;
  formActions.disabled = !ready;
  exportButton.disabled = !ready;
  chooseFileButton.disabled = !ready;
}

async function loadBooks() {
  setDataReady(false);
  clearImportPreview();
  resetDataButton.disabled = true;
  showState("loading", "Đang tải tủ sách…");
  grid.innerHTML = "";
  pagination.hidden = true;
  categoryChart.hidden = true;
  chartEmpty.hidden = false;
  chartEmpty.textContent = "Đang tải tủ sách…";
  try {
    const res = await fetch(DATA_URL);
    if (!res.ok) {
      throw new Error(`Máy chủ trả về mã ${res.status}`);
    }
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error("Dữ liệu phải là một mảng.");
    currentPage = 1;
    setDataReady(true);
    refresh(data);
    toast(`Đã tải ${books.length} cuốn sách từ ${DATA_URL}`);
  } catch (error) {
    setDataReady(false);
    chartEmpty.textContent = "Chưa thể thống kê vì tủ sách chưa tải được.";
    console.error("Lỗi tải dữ liệu:", error);
    resultCount.textContent = "0 cuốn";
    showState("error", `Không tải được dữ liệu (${escapeHTML(error.message)}). Hãy mở trang qua localhost và kiểm tra đường dẫn file JSON.`);
  } finally {
    resetDataButton.disabled = false;
  }
}

/* ---------- BƯỚC 14 · localStorage: dữ liệu còn nguyên sau khi tải lại trang ---------- */
function saveBooks(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

/* F8 · Xuất toàn bộ mảng sách và kiểm tra file trước khi nhập */
function exportBooks() {
  const file = new Blob([JSON.stringify(books, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = "books-export.json";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function findInvalidBookField(book) {
  if (!book || typeof book !== "object" || Array.isArray(book)) return "bản ghi";
  if (!Number.isSafeInteger(book.id) || book.id <= 0) return "id";
  for (const field of ["title", "author", "category"]) {
    if (typeof book[field] !== "string" || !book[field].trim()) return field;
  }
  if (book.category === "all") return "category";
  if (book.year !== null && !Number.isFinite(book.year)) return "year";
  if (!Number.isInteger(book.pages) || book.pages <= 0) return "pages";
  if (!Number.isInteger(book.pagesRead) || book.pagesRead < 0 || book.pagesRead > book.pages) return "pagesRead";
  if (!STATUS_ORDER.includes(book.status)) return "status";
  if (!Number.isInteger(book.rating) || book.rating < 0 || book.rating > 5) return "rating";
  if (typeof book.color !== "string" || !/^#[0-9a-f]{6}$/i.test(book.color)) return "color";
  if (typeof book.description !== "string") return "description";
  return "";
}

function parseBooksFile(text) {
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed)) throw new Error("File JSON phải chứa một mảng sách.");
  return parsed.map((book, index) => {
    const invalidField = findInvalidBookField(book);
    if (invalidField) throw new Error(`Bản ghi số ${index + 1} không hợp lệ ở mục “${invalidField}”.`);
    // Chỉ giữ các trường của ReadNest khi đưa dữ liệu bên ngoài vào tủ.
    const { id, title, author, category, year, pages, pagesRead, status, rating, color, description } = book;
    return { id, title, author, category, year, pages, pagesRead, status, rating, color, description };
  });
}

function getNewBooks(imported, existing = books) {
  const usedIds = new Set(existing.map((book) => book.id));
  return imported.filter((book) => {
    if (usedIds.has(book.id)) return false;
    usedIds.add(book.id);
    return true;
  });
}

function showImportMessage(message, isError = false) {
  importMessage.textContent = message;
  importMessage.classList.toggle("import-error", isError);
  importPreview.hidden = false;
}

function clearImportPreview() {
  checkedImport = null;
  importPreview.hidden = true;
  importActions.hidden = true;
}

function renderImportPreview() {
  const count = getNewBooks(checkedImport).length;
  showImportMessage(`File có ${checkedImport.length} bản ghi hợp lệ. Sẽ thêm ${count} cuốn và bỏ qua ${checkedImport.length - count} bản ghi trùng ID.`);
  confirmImportButton.disabled = count === 0;
  importActions.hidden = false;
}

async function previewBooksFile() {
  const file = booksFileInput.files[0];
  if (!file || !dataReady) return;
  booksFileInput.value = ""; // Có thể chọn lại chính file vừa kiểm tra.
  clearImportPreview();
  showImportMessage("Đang kiểm tra file…");
  chooseFileButton.disabled = true;
  resetDataButton.disabled = true;
  try {
    const text = await file.text();
    checkedImport = parseBooksFile(text);
    renderImportPreview();
  } catch (error) {
    let message = error.message;
    if (error instanceof SyntaxError) message = "File không đúng cú pháp JSON.";
    else if (error instanceof DOMException) message = "Không đọc được file. Hãy chọn lại file.";
    showImportMessage(`Không nhập được. ${message}`, true);
  } finally {
    chooseFileButton.disabled = false;
    resetDataButton.disabled = false;
  }
}

function importBooks(replaceShelf = false) {
  if (!dataReady || !checkedImport) return;
  const added = getNewBooks(checkedImport, replaceShelf ? [] : books);
  if (replaceShelf) {
    if (!confirm(`Thay toàn bộ ${books.length} cuốn hiện tại bằng ${added.length} cuốn từ file JSON?`)) return;
  } else if (!added.length) return;

  const skipped = checkedImport.length - added.length;
  try {
    refresh(replaceShelf ? added : [...books, ...added]);
  } catch {
    showImportMessage("Không lưu được sách vào trình duyệt. Hãy kiểm tra dung lượng lưu trữ rồi thử lại.", true);
    return;
  }
  // Nếu file đã khôi phục đúng cuốn vừa xóa, tránh khôi phục lần thứ hai qua F7.
  if (replaceShelf) {
    clearUndo();
    form.reset();
  } else if (pendingDelete && added.some((book) => book.id === pendingDelete.book.id)) {
    clearUndo();
  }
  clearImportPreview();
  chooseFileButton.focus({ preventScroll: true });
  const result = replaceShelf ? "Đã khôi phục" : "Đã nhập";
  showImportMessage(`${result} ${added.length} cuốn. Đã bỏ qua ${skipped} bản ghi trùng ID.`);
}

exportButton.addEventListener("click", exportBooks);
chooseFileButton.addEventListener("click", () => booksFileInput.click());
booksFileInput.addEventListener("change", previewBooksFile);
confirmImportButton.addEventListener("click", () => importBooks());
document.querySelector("#restore-books-file").addEventListener("click", () => importBooks(true));
document.querySelector("#cancel-import").addEventListener("click", () => {
  clearImportPreview();
  chooseFileButton.focus({ preventScroll: true });
});

function loadFromStorage() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === null) return false;           // chưa từng lưu
  try {
    books = JSON.parse(saved);
    return Array.isArray(books);
  } catch {
    return false;                             // dữ liệu hỏng → tải lại từ JSON
  }
}

/* ---------- BƯỚC 15 · Sự kiện input: tìm kiếm ngay khi gõ ---------- */
searchInput.addEventListener("input", (event) => {
  filters.keyword = event.target.value;
  renderFirstPage();
});

/* F3 · Phím tắt, ưu tiên ô nhập và Esc của dialog */
document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing || dialog.open) return;
  if (event.ctrlKey || event.altKey || event.metaKey) return;
  const isEditing = event.target.closest("input, textarea, select") || event.target.isContentEditable;

  if (event.key === "/" && !isEditing) {
    event.preventDefault();
    searchInput.focus();
  } else if (event.key === "Escape" && searchInput.value) {
    if (event.target === searchInput) event.preventDefault();
    searchInput.value = "";
    filters.keyword = "";
    renderFirstPage();
  }
});

/* ---------- BƯỚC 16 · Sự kiện click trên nhóm nút lọc (event delegation) ---------- */
statusFilter.addEventListener("click", (event) => {
  const chip = event.target.closest(".chip");
  if (!chip) return;                          // bấm vào khoảng trống giữa các nút

  statusFilter.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
  chip.classList.add("active");
  filters.status = chip.dataset.status;       // đọc data-status
  renderFirstPage();
});

/* ---------- BƯỚC 17 · Sự kiện change trên select ---------- */
categoryFilter.addEventListener("change", () => {
  filters.category = categoryFilter.value;
  renderCategoryOptions();
  renderFirstPage();
});

sortSelect.addEventListener("change", () => {
  filters.sort = sortSelect.value;
  renderFirstPage();
});

/* ---------- BƯỚC 19 · Một listener cho mọi nút trong mọi card ---------- */
grid.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const card = button.closest(".book-card");
  const id = Number(card.dataset.id);
  const book = books.find((b) => b.id === id);
  if (!book) return;

  const action = button.dataset.action;
  if (action === "detail") openDetail(book);
  else if (action === "status") cycleStatus(book);
  else if (action === "edit") startEdit(book);
  else if (action === "delete") deleteBook(book);
  else if (action === "progress") updateReadingProgress(book, book.pagesRead + 10);
});

/* F2 · Nút +10 cộng vào tiến độ, ô số nhập tổng số trang đã đọc */
grid.addEventListener("submit", (event) => {
  const progressForm = event.target.closest(".reading-progress");
  if (!progressForm) return;
  event.preventDefault();
  const input = progressForm.elements.pagesRead;
  const pagesRead = input.valueAsNumber;
  if (!Number.isInteger(pagesRead) || pagesRead < 0) {
    const error = progressForm.querySelector(".error");
    error.textContent = "Hãy nhập số nguyên từ 0 trở lên.";
    error.hidden = false;
    input.setAttribute("aria-invalid", "true");
    input.focus();
    return;
  }
  const id = Number(progressForm.closest(".book-card").dataset.id);
  const book = books.find((item) => item.id === id);
  if (book) updateReadingProgress(book, pagesRead);
});

grid.addEventListener("input", (event) => {
  const progressForm = event.target.closest(".reading-progress");
  if (!progressForm) return;
  progressForm.querySelector(".error").hidden = true;
  event.target.removeAttribute("aria-invalid");
});

function updateReadingProgress(book, pagesRead) {
  if (book.status !== "reading") return;
  book.pagesRead = Math.min(pagesRead, book.pages);
  if (book.pagesRead === book.pages) book.status = "done";
  refresh();
  const card = grid.querySelector(`[data-id="${book.id}"]`);
  const focusTarget = card?.querySelector('[data-action="progress"]') || card?.querySelector('[data-action="detail"]');
  (focusTarget || statusFilter.querySelector(".active")).focus({ preventScroll: true });
  toast(book.status === "done" ? `Đã đọc xong “${book.title}”` : `Đã đọc ${book.pagesRead}/${book.pages} trang`);
}

/* ---------- BƯỚC 20 · Cập nhật và xóa phần tử trong mảng ---------- */
function cycleStatus(book) {
  const next = STATUS_ORDER[(STATUS_ORDER.indexOf(book.status) + 1) % STATUS_ORDER.length];
  book.status = next;
  if (next === "done") book.pagesRead = book.pages;
  if (next === "want") book.pagesRead = 0;
  refresh();
  toast(`“${book.title}” → ${STATUS_LABELS[next]}`);
}

function deleteBook(book) {
  const ok = confirm(`Xóa “${book.title}” khỏi tủ sách?`);
  if (!ok) return;
  clearUndo();
  pendingDelete = {
    book: { ...book },
    index: books.indexOf(book),
    page: currentPage,
    filters: { ...filters },
    expiresAt: Date.now() + 5000,
  };
  books.splice(pendingDelete.index, 1);
  if (Number(form.elements.id.value) === book.id) form.reset();
  refresh();
  pendingDelete.pageAfterDelete = currentPage;
  undoBox.hidden = false;
  undoTimer = setTimeout(clearUndo, 5000);
}

/* F7 · Giữ vị trí trong mảng để lần sắp xếp tiếp theo không đổi thứ tự */
function clearUndo() {
  clearTimeout(undoTimer);
  pendingDelete = null;
  undoBox.hidden = true;
}

function undoDelete() {
  if (!pendingDelete || Date.now() >= pendingDelete.expiresAt) {
    clearUndo();
    return;
  }
  const { book, index, page, pageAfterDelete } = pendingDelete;
  const sameFilters = Object.keys(filters).every((key) => filters[key] === pendingDelete.filters[key]);
  books.splice(index, 0, book);
  if (sameFilters && currentPage === pageAfterDelete) currentPage = page;
  clearUndo();
  refresh();
  toast(`Đã khôi phục “${book.title}”`);
}

document.querySelector("#undo-delete").addEventListener("click", undoDelete);

/* ---------- BƯỚC 21 · Hộp thoại chi tiết với <dialog> ---------- */
function openDetail(book) {
  dialogBody.innerHTML = `
    <div class="cover" style="background:${book.color}">
      <span class="badge status-${book.status}">${STATUS_LABELS[book.status]}</span>
      <span class="cover-initials">${escapeHTML(getInitials(book.title))}</span>
    </div>
    <div class="modal-content">
      <h2 id="book-dialog-title">${escapeHTML(book.title)}</h2>
      <dl>
        <dt>Tác giả</dt><dd>${escapeHTML(book.author)}</dd>
        <dt>Thể loại</dt><dd>${escapeHTML(book.category)}</dd>
        <dt>Năm xuất bản</dt><dd>${book.year || "—"}</dd>
        <dt>Tiến độ</dt><dd>${book.pagesRead}/${book.pages} trang (${getProgress(book)}%)</dd>
        <dt>Đánh giá</dt><dd class="stars">${renderStars(book.rating)}</dd>
      </dl>
      <p>${escapeHTML(book.description || "Chưa có ghi chú.")}</p>
    </div>`;
  dialog.showModal();                         // Esc tự đóng; backdrop xử lý bên dưới
}

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close(); // bấm ra ngoài vùng nội dung
});

/* ---------- BƯỚC 23 · Phản hồi trực tiếp khi nhập: range + bộ đếm ký tự ---------- */
ratingInput.addEventListener("input", () => {
  ratingOutput.textContent = ratingInput.value;
});

descInput.addEventListener("input", () => {
  descCount.textContent = descInput.value.length;
});

/* ---------- BƯỚC 25 · Kiểm tra dữ liệu form ---------- */
function validate(data) {
  const errors = {};
  const currentYear = new Date().getFullYear();

  if (data.title.length < 2) errors.title = "Tên sách cần ít nhất 2 ký tự.";
  if (data.author === "") errors.author = "Vui lòng nhập tác giả.";
  if (data.category === "") errors.category = "Hãy chọn một thể loại.";
  if (data.year !== null && (data.year < 1000 || data.year > currentYear)) {
    errors.year = `Năm phải từ 1000 đến ${currentYear}.`;
  }
  if (!Number.isInteger(data.pages) || data.pages <= 0) {
    errors.pages = "Số trang phải là số nguyên dương.";
  }
  return errors;
}

function showErrors(errors) {
  form.querySelectorAll(".error").forEach((el) => {
    const field = el.dataset.errorFor;
    el.textContent = errors[field] || "";
    form.elements[field].classList.toggle("invalid", Boolean(errors[field]));
  });
}

// Người dùng sửa lại ô đang báo lỗi → xóa thông báo lỗi của riêng ô đó
form.addEventListener("input", (event) => {
  const field = event.target.name;
  const errorEl = form.querySelector(`[data-error-for="${field}"]`);
  if (errorEl) {
    errorEl.textContent = "";
    event.target.classList.remove("invalid");
  }
});

/* ---------- BƯỚC 24 + 26 · Sự kiện submit: thêm mới hoặc cập nhật ---------- */
form.addEventListener("submit", (event) => {
  event.preventDefault();                     // chặn tải lại trang mặc định
  if (!dataReady) return;

  const fd = new FormData(form);
  const data = {
    title: fd.get("title").trim(),
    author: fd.get("author").trim(),
    category: fd.get("category"),
    year: fd.get("year") === "" ? null : Number(fd.get("year")),
    pages: Number(fd.get("pages")),
    rating: Number(fd.get("rating")),
    status: fd.get("status"),
    description: fd.get("description").trim(),
  };

  const errors = validate(data);
  showErrors(errors);
  if (Object.keys(errors).length > 0) {
    form.querySelector(".invalid").focus();
    return;
  }

  const editingId = Number(fd.get("id"));
  if (editingId) {
    const book = books.find((b) => b.id === editingId);
    if (!book) return;
    const wasReading = book.status === "reading";
    Object.assign(book, data);                // ghi đè các thuộc tính đã sửa
    if (book.status === "done") book.pagesRead = book.pages;
    else if (!wasReading || book.status === "want") book.pagesRead = 0;
    else if (book.pagesRead >= book.pages) {
      book.pagesRead = book.pages;
      book.status = "done";
    }
    toast(`Đã cập nhật “${book.title}”`);
  } else {
    const newBook = {
      id: nextBookId(),
      ...data,
      pagesRead: data.status === "done" ? data.pages : 0,
      color: COVER_COLORS[books.length % COVER_COLORS.length],
    };
    books.push(newBook);
    currentPage = 1;
    toast(`Đã thêm “${newBook.title}” vào tủ sách`);
  }

  form.reset();                               // kích hoạt luôn sự kiện reset bên dưới
  refresh();
  document.querySelector("#shelf").scrollIntoView();
});

function startEdit(book) {
  form.elements.id.value = book.id;
  form.elements.title.value = book.title;
  form.elements.author.value = book.author;
  form.elements.category.value = book.category;
  form.elements.year.value = book.year ?? "";
  form.elements.pages.value = book.pages;
  form.elements.rating.value = book.rating;
  form.elements.status.value = book.status;   // RadioNodeList: chọn đúng radio
  form.elements.description.value = book.description || "";
  ratingOutput.textContent = book.rating;
  descCount.textContent = descInput.value.length;

  formTitle.textContent = `Sửa sách: ${book.title}`;
  submitBtn.textContent = "✓ Lưu thay đổi";
  showErrors({});
  document.querySelector("#book-form-section").scrollIntoView();
  form.elements.title.focus();
}

// Nút "Làm mới form" (type=reset) → quay về chế độ thêm mới
form.addEventListener("reset", () => {
  // reset chạy TRƯỚC khi trình duyệt xóa giá trị → chờ một nhịp rồi mới cập nhật
  setTimeout(() => {
    form.elements.id.value = "";
    formTitle.textContent = "Thêm sách mới";
    submitBtn.textContent = "＋ Thêm vào tủ sách";
    ratingOutput.textContent = ratingInput.value;
    descCount.textContent = descInput.value.length;
    showErrors({});
  });
});

/* ---------- BƯỚC 27 · Thông báo toast tự ẩn ---------- */
let toastTimer;
function toast(message) {
  toastBox.textContent = message;
  toastBox.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastBox.hidden = true), 2500);
}

/* ---------- BƯỚC 28 + 29 · Gọi Public API: Open Library ---------- */
const exploreForm = document.querySelector("#explore-form");
const exploreInput = document.querySelector("#explore-input");
const exploreSubmit = exploreForm.querySelector('[type="submit"]');
const exploreState = document.querySelector("#explore-state");
const exploreList = document.querySelector("#explore-list");
let exploreResults = [];

exploreForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const keyword = exploreInput.value.trim();
  if (!keyword || exploreSubmit.disabled) return;

  exploreSubmit.disabled = true;
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(keyword)}&limit=8&fields=key,title,author_name,first_publish_year,number_of_pages_median,cover_i`;
  exploreList.innerHTML = "";
  exploreState.hidden = false;
  exploreState.className = "state loading";
  exploreState.innerHTML = `<div class="spinner"></div><p>Đang gọi Open Library…</p>`;

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();           // { numFound, docs: [...] }

    exploreResults = json.docs.map((doc) => ({
      title: doc.title,
      author: doc.author_name ? doc.author_name[0] : "Không rõ",
      year: doc.first_publish_year ?? null,
      pages: doc.number_of_pages_median > 0 ? doc.number_of_pages_median : 200,
      coverId: doc.cover_i,
    }));

    if (exploreResults.length === 0) {
      exploreState.className = "state";
      exploreState.innerHTML = `<p>Không tìm thấy sách nào cho “${escapeHTML(keyword)}”.</p>`;
      return;
    }
    exploreState.hidden = true;
    exploreList.innerHTML = exploreResults.map((item, index) => `
      <li>
        ${item.coverId
          ? `<img src="https://covers.openlibrary.org/b/id/${item.coverId}-S.jpg" alt="Bìa ${escapeHTML(item.title)}" loading="lazy">`
          : `<span class="no-cover">📖</span>`}
        <div class="info">
          <strong>${escapeHTML(item.title)}</strong>
          <span>${escapeHTML(item.author)} · ${item.year ?? "—"}</span>
        </div>
        <button class="btn btn-ghost btn-small" type="button" data-index="${index}">＋ Thêm</button>
      </li>`).join("");
  } catch {
    exploreState.className = "state error";
    exploreState.textContent = "Không gọi được Open Library. Hãy kiểm tra kết nối rồi thử lại.";
  } finally {
    exploreSubmit.disabled = false;
  }
});

exploreList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-index]");
  if (!button || !dataReady) return;
  const item = exploreResults[Number(button.dataset.index)];

  books.push({
    id: nextBookId(),
    title: item.title,
    author: item.author,
    category: "Công nghệ",
    year: item.year,
    pages: item.pages,
    pagesRead: 0,
    status: "want",
    rating: 0,
    color: COVER_COLORS[books.length % COVER_COLORS.length],
    description: "Thêm từ Open Library.",
  });
  button.disabled = true;
  button.textContent = "✓ Đã thêm";
  currentPage = 1;
  refresh();
  toast(`Đã thêm “${item.title}” vào tủ sách`);
});

/* ---------- Khôi phục dữ liệu gốc ---------- */
resetDataButton.addEventListener("click", () => {
  if (!confirm("Xóa mọi thay đổi và tải lại dữ liệu gốc từ books.json?")) return;
  clearUndo();
  form.reset();
  loadBooks();
});

/* ---------- BƯỚC 14 · Khởi động ứng dụng ---------- */
applyTheme(localStorage.getItem(THEME_KEY) === "dark");
if (loadFromStorage()) {
  setDataReady(true);
  refresh();
} else {
  loadBooks();
}
