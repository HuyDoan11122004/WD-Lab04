/* Dữ liệu và trạng thái giao diện */
const DATA_URL = "data/recipes.json";
const THEME_KEY = "recipebox.theme";
const CATEGORIES = { "Món chính": "main", "Món phụ": "side", "Tráng miệng": "dessert", "Đồ uống": "drink" };

let recipes = [];
let listStatus = "loading";

const grid = document.querySelector("#recipe-grid");
const listState = document.querySelector("#list-state");
const resultCount = document.querySelector("#result-count");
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
  const visible = [...recipes].sort((a, b) => b.id - a.id);
  resultCount.textContent = `${visible.length}/${recipes.length} món`;
  grid.innerHTML = visible.map(createCard).join("");
  if (visible.length) {
    listState.hidden = true;
  } else {
    showState(listState, "empty", "Sổ công thức đang trống.");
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
