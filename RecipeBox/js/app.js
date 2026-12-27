/* Dữ liệu và trạng thái giao diện */
const DATA_URL = "data/recipes.json";
const THEME_KEY = "recipebox.theme";
const CATEGORIES = { "Món chính": "main", "Món phụ": "side", "Tráng miệng": "dessert", "Đồ uống": "drink" };

let recipes = [];
let listStatus = "loading";
const filters = { keyword: "", category: "all", difficulty: "all", favorite: false, sort: "newest" };

const grid = document.querySelector("#recipe-grid");
const listState = document.querySelector("#list-state");
const resultCount = document.querySelector("#result-count");
const searchInput = document.querySelector("#search-input");
const categoryFilter = document.querySelector("#category-filter");
const dialog = document.querySelector("#recipe-dialog");
const dialogBody = document.querySelector("#dialog-body");
const themeToggle = document.querySelector("#theme-toggle");

/* Tiện ích hiển thị và tìm kiếm */
function escapeHTML(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatTime(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} phút`;
  return rest ? `${hours} giờ ${rest} phút` : `${hours} giờ`;
}

function normalizeText(value) {
  return value.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replaceAll("đ", "d").trim();
}

function showState(box, state, message) {
  box.hidden = false;
  box.classList.toggle("error-state", state === "error");
  box.dataset.state = state;
  box.textContent = message;
}

function applyTheme(isDark) {
  document.body.classList.toggle("dark-mode", isDark);
  themeToggle.setAttribute("aria-pressed", String(isDark));
}

themeToggle.addEventListener("click", () => {
  const isDark = !document.body.classList.contains("dark-mode");
  applyTheme(isDark);
  localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
});

/* Lọc và sắp xếp trên mảng mới, giữ nguyên thứ tự mảng dữ liệu */
function getVisibleRecipes() {
  const keyword = normalizeText(filters.keyword);
  const matches = recipes.filter((recipe) => {
    const matchText = normalizeText(recipe.name).includes(keyword)
      || normalizeText(recipe.ingredients.join(" ")).includes(keyword);
    const matchCategory = filters.category === "all" || recipe.category === filters.category;
    const matchDifficulty = filters.difficulty === "all" || recipe.difficulty === filters.difficulty;
    return matchText && matchCategory && matchDifficulty && (!filters.favorite || recipe.favorite);
  });

  switch (filters.sort) {
    case "name":
      return matches.sort((a, b) => a.name.localeCompare(b.name, "vi"));
    case "quickest":
      return matches.sort((a, b) => a.time - b.time);
    default:
      return matches.sort((a, b) => b.id - a.id);
  }
}

function createCard(recipe) {
  return `
    <article class="recipe-card" data-id="${recipe.id}">
      <div class="card-top">
        <span class="category-badge" data-kind="${CATEGORIES[recipe.category]}">${escapeHTML(recipe.category)}</span>
      </div>
      <div>
        <h3>${escapeHTML(recipe.name)}</h3>
        <p class="cuisine">${escapeHTML(recipe.cuisine)}</p>
      </div>
      <ul class="card-meta">
        <li>${formatTime(recipe.time)}</li>
        <li>${escapeHTML(recipe.difficulty)}</li>
        <li>${recipe.ingredients.length} nguyên liệu</li>
      </ul>
      <div class="card-actions">
        <button type="button" data-action="detail">Chi tiết</button>
      </div>
    </article>`;
}

function renderList() {
  if (listStatus !== "ready") return;
  const visible = getVisibleRecipes();
  resultCount.textContent = `${visible.length}/${recipes.length} món`;
  grid.innerHTML = visible.map(createCard).join("");
  if (visible.length) {
    listState.hidden = true;
  } else {
    const message = recipes.length
      ? "Không có công thức nào khớp. Hãy đổi từ khóa hoặc bộ lọc."
      : "Sổ công thức đang trống. Hãy thêm một món bạn thích.";
    showState(listState, "empty", message);
  }
}

function renderStats() {
  const total = recipes.length;
  const favorites = recipes.filter((recipe) => recipe.favorite).length;
  const quick = recipes.filter((recipe) => recipe.time <= 30).length;
  const totalTime = recipes.reduce((sum, recipe) => sum + recipe.time, 0);
  document.querySelector("#stat-total").textContent = total;
  document.querySelector("#stat-favorites").textContent = favorites;
  document.querySelector("#stat-quick").textContent = quick;
  document.querySelector("#stat-average").textContent = total ? Math.round(totalTime / total) : 0;
}

/* Tải JSON ban đầu và thử tải lại */
async function loadRecipes() {
  listStatus = "loading";
  showState(listState, "loading", "Đang tải công thức…");
  grid.replaceChildren();
  resultCount.textContent = "";

  try {
    const response = await fetch(DATA_URL, { cache: "no-cache" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error("Dữ liệu phải là một mảng.");

    recipes = data;
    listStatus = "ready";
    renderStats();
    renderList();
  } catch {
    listStatus = "error";
    showState(listState, "error", "Không tải được công thức. Hãy kiểm tra kết nối và đường dẫn data/recipes.json.");
    const retry = document.createElement("button");
    retry.className = "button secondary";
    retry.type = "button";
    retry.textContent = "Thử lại";
    retry.addEventListener("click", loadRecipes);
    listState.append(document.createElement("br"), retry);
  }
}

/* Tìm kiếm, lọc và phím tắt */
searchInput.addEventListener("input", () => {
  filters.keyword = searchInput.value;
  renderList();
});

categoryFilter.addEventListener("click", (event) => {
  const chip = event.target.closest("button[data-category]");
  if (!chip) return;
  filters.category = chip.dataset.category;
  categoryFilter.querySelectorAll("button").forEach((button) => {
    const selected = button === chip;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  renderList();
});

document.querySelector("#difficulty-filter").addEventListener("change", (event) => {
  filters.difficulty = event.target.value;
  renderList();
});
document.querySelector("#favorite-filter").addEventListener("change", (event) => {
  filters.favorite = event.target.checked;
  renderList();
});
document.querySelector("#sort-select").addEventListener("change", (event) => {
  filters.sort = event.target.value;
  renderList();
});

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || dialog.open) return;
  if (event.key === "/" && !event.target.closest("input, textarea, select") && !event.target.isContentEditable) {
    event.preventDefault();
    searchInput.focus();
  } else if (event.key === "Escape" && event.target === searchInput && searchInput.value) {
    event.preventDefault();
    searchInput.value = "";
    filters.keyword = "";
    renderList();
  }
});

/* Thao tác card qua một listener và hộp thoại chi tiết */
grid.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const id = Number(button.closest(".recipe-card").dataset.id);
  const recipe = recipes.find((item) => item.id === id);
  if (!recipe) return;

  if (button.dataset.action === "detail") openDetails(recipe);
});

function openDetails(recipe) {
  dialogBody.innerHTML = `
    <h2 id="detail-title">${escapeHTML(recipe.name)}</h2>
    <dl>
      <dt>Loại món</dt><dd>${escapeHTML(recipe.category)}</dd>
      <dt>Ẩm thực</dt><dd>${escapeHTML(recipe.cuisine)}</dd>
      <dt>Thời gian</dt><dd>${formatTime(recipe.time)}</dd>
      <dt>Độ khó</dt><dd>${escapeHTML(recipe.difficulty)}</dd>
      <dt>Khẩu phần</dt><dd>${recipe.servings} người</dd>
      <dt>Yêu thích</dt><dd>${recipe.favorite ? "Có" : "Chưa đánh dấu"}</dd>
    </dl>
    <h3>Nguyên liệu (${recipe.ingredients.length})</h3>
    <ul>${recipe.ingredients.map((item) => `<li>${escapeHTML(item)}</li>`).join("")}</ul>`;
  dialog.showModal();
}

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

/* Khởi động ứng dụng */
applyTheme(localStorage.getItem(THEME_KEY) === "dark");
loadRecipes();
