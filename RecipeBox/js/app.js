/* Dữ liệu và trạng thái giao diện */
const DATA_URL = "data/recipes.json";
const STORAGE_KEY = "recipebox.recipes";
const THEME_KEY = "recipebox.theme";
const API_URL = "https://www.themealdb.com/api/json/v1/1/search.php";
const CATEGORIES = { "Món chính": "main", "Món phụ": "side", "Tráng miệng": "dessert", "Đồ uống": "drink" };
const CUISINES = ["Việt Nam", "Châu Á", "Châu Âu", "Khác"];
const DIFFICULTIES = ["Dễ", "Vừa", "Khó"];

let recipes = [];
let apiMeals = [];
let listStatus = "loading";
let noticeTimer;
const filters = { keyword: "", category: "all", difficulty: "all", favorite: false, sort: "newest" };

const grid = document.querySelector("#recipe-grid");
const listState = document.querySelector("#list-state");
const resultCount = document.querySelector("#result-count");
const searchInput = document.querySelector("#search-input");
const categoryFilter = document.querySelector("#category-filter");
const form = document.querySelector("#recipe-form");
const fields = form.elements;
const formTitle = document.querySelector("#form-title");
const saveButton = document.querySelector("#save-recipe");
const resetButton = document.querySelector("#reset-form");
const servingsOutput = document.querySelector("#servings-output");
const restoreButton = document.querySelector("#restore-seed");
const dialog = document.querySelector("#recipe-dialog");
const dialogBody = document.querySelector("#dialog-body");
const notice = document.querySelector("#notice");
const themeToggle = document.querySelector("#theme-toggle");
const apiForm = document.querySelector("#api-form");
const apiInput = document.querySelector("#api-input");
const apiSubmit = document.querySelector("#api-submit");
const apiResults = document.querySelector("#api-results");
const apiState = document.querySelector("#api-state");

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

function announce(message) {
  notice.textContent = message;
  notice.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.hidden = true; }, 2800);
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
        <button class="heart" type="button" data-action="favorite" aria-pressed="${recipe.favorite}"
          aria-label="Yêu thích: ${escapeHTML(recipe.name)}">${recipe.favorite ? "♥" : "♡"}</button>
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
        <button type="button" data-action="edit">Sửa</button>
        <button type="button" data-action="delete">Xóa</button>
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

/* Tải JSON ban đầu, thử lại và lưu dữ liệu cục bộ */
function readStorage() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!Array.isArray(saved)) return false;
    recipes = saved;
    return true;
  } catch {
    return false;
  }
}

function refresh() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(recipes));
  renderStats();
  renderList();
  updateImportButtons();
}

async function loadRecipes() {
  listStatus = "loading";
  showState(listState, "loading", "Đang tải công thức…");
  grid.replaceChildren();
  resultCount.textContent = "";
  saveButton.disabled = true;
  restoreButton.disabled = true;
  updateImportButtons();

  try {
    const response = await fetch(DATA_URL, { cache: "no-cache" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error("Dữ liệu phải là một mảng.");

    recipes = data;
    listStatus = "ready";
    saveButton.disabled = false;
    restoreButton.disabled = false;
    refresh();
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

restoreButton.addEventListener("click", () => {
  if (!confirm("Khôi phục công thức gốc và bỏ mọi thay đổi đã lưu?")) return;
  form.reset();
  loadRecipes();
});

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

  switch (button.dataset.action) {
    case "favorite":
      recipe.favorite = !recipe.favorite;
      refresh();
      (grid.querySelector(`[data-id="${id}"] .heart`) || document.querySelector("#favorite-filter")).focus();
      break;
    case "detail":
      openDetails(recipe);
      break;
    case "edit":
      startEdit(recipe);
      break;
    case "delete":
      deleteRecipe(recipe);
      break;
  }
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

function deleteRecipe(recipe) {
  if (!confirm(`Xóa công thức “${recipe.name}”?`)) return;
  recipes = recipes.filter((item) => item.id !== recipe.id);
  if (Number(fields.id.value) === recipe.id) form.reset();
  refresh();
  searchInput.focus({ preventScroll: true });
  announce(`Đã xóa “${recipe.name}”.`);
}

/* Form thêm và sửa, kiểm tra từng ô */
function readForm() {
  const data = new FormData(form);
  return {
    name: data.get("name").trim(),
    category: data.get("category"),
    cuisine: data.get("cuisine"),
    time: Number(data.get("time")),
    difficulty: data.get("difficulty"),
    servings: Number(data.get("servings")),
    ingredients: data.get("ingredients").split("\n").map((line) => line.trim()).filter(Boolean),
  };
}

function validateRecipe(recipe) {
  const errors = {};
  if (recipe.name.length < 2) errors.name = "Tên món cần ít nhất 2 ký tự.";
  if (!Object.hasOwn(CATEGORIES, recipe.category)) errors.category = "Hãy chọn loại món.";
  if (!CUISINES.includes(recipe.cuisine)) errors.cuisine = "Hãy chọn ẩm thực.";
  if (!Number.isInteger(recipe.time) || recipe.time < 1 || recipe.time > 1440) {
    errors.time = "Nhập số phút nguyên từ 1 đến 1440.";
  }
  if (!DIFFICULTIES.includes(recipe.difficulty)) errors.difficulty = "Hãy chọn độ khó.";
  if (!Number.isInteger(recipe.servings) || recipe.servings < 1 || recipe.servings > 10) {
    errors.servings = "Khẩu phần cần từ 1 đến 10 người.";
  }
  if (!recipe.ingredients.length) errors.ingredients = "Nhập ít nhất một nguyên liệu.";
  return errors;
}

function setFieldError(errorBox, message) {
  const field = fields[errorBox.dataset.errorFor];
  errorBox.textContent = message;
  field.classList.toggle("invalid", Boolean(message));
  field.setAttribute("aria-invalid", String(Boolean(message)));
}

function showErrors(errors) {
  form.querySelectorAll("[data-error-for]").forEach((box) => {
    setFieldError(box, errors[box.dataset.errorFor] || "");
  });
}

form.addEventListener("input", (event) => {
  const field = event.target;
  const errorBox = document.querySelector(`[data-error-for="${field.name}"]`);
  if (errorBox) setFieldError(errorBox, "");
  if (field === fields.servings) servingsOutput.value = field.value;
});

function nextRecipeId() {
  let id = Date.now();
  while (recipes.some((recipe) => recipe.id === id)) id += 1;
  return id;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (listStatus !== "ready") return;
  const data = readForm();
  const errors = validateRecipe(data);
  showErrors(errors);
  const firstInvalid = form.querySelector(".invalid");
  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }

  const id = Number(fields.id.value);
  if (id) {
    const recipe = recipes.find((item) => item.id === id);
    if (!recipe) return;
    Object.assign(recipe, data);
    announce(`Đã cập nhật “${recipe.name}”.`);
  } else {
    recipes.push({ id: nextRecipeId(), ...data, favorite: false });
    announce(`Đã lưu “${data.name}”.`);
  }
  form.reset();
  refresh();
  document.querySelector("#cong-thuc").scrollIntoView();
});

function startEdit(recipe) {
  fields.id.value = recipe.id;
  fields.name.value = recipe.name;
  fields.category.value = recipe.category;
  fields.cuisine.value = recipe.cuisine;
  fields.time.value = recipe.time;
  fields.difficulty.value = recipe.difficulty;
  fields.servings.value = recipe.servings;
  fields.ingredients.value = recipe.ingredients.join("\n");
  servingsOutput.value = recipe.servings;
  formTitle.textContent = `Sửa “${recipe.name}”`;
  saveButton.textContent = "Lưu thay đổi";
  resetButton.textContent = "Hủy sửa";
  showErrors({});
  fields.name.focus();
}

form.addEventListener("reset", () => {
  fields.id.value = "";
  formTitle.textContent = "Thêm công thức";
  saveButton.textContent = "Lưu công thức";
  resetButton.textContent = "Làm mới";
  servingsOutput.value = fields.servings.defaultValue;
  showErrors({});
});

/* TheMealDB: đọc tối đa 8 món và chuyển về dữ liệu RecipeBox */
const MEAL_CATEGORIES = {
  dessert: "Tráng miệng",
  side: "Món phụ",
  starter: "Món phụ",
  breakfast: "Món phụ",
  drink: "Đồ uống",
};
const ASIAN_ORIGINS = [
  "china", "chinese", "india", "indian", "japan", "japanese", "taiwan", "taiwanese",
  "thailand", "thai", "malaysia", "malaysian", "philippines", "filipino",
  "indonesia", "indonesian", "south korea", "korea", "korean", "turkey", "turkish",
  "saudi arabia", "saudi arabian", "syria", "syrian", "lebanon", "lebanese",
];
const EUROPEAN_ORIGINS = [
  "france", "french", "italy", "italian", "spain", "spanish", "greece", "greek",
  "portugal", "portuguese", "united kingdom", "uk", "england", "british", "irish", "ireland",
  "germany", "german", "netherlands", "dutch", "poland", "polish", "croatia", "croatian",
  "russia", "russian", "ukraine", "ukrainian", "norway", "norwegian", "scotland", "scottish",
];
const COUNTRY_NAMES = {
  india: "Ấn Độ", indian: "Ấn Độ", china: "Trung Quốc", chinese: "Trung Quốc",
  japan: "Nhật Bản", japanese: "Nhật Bản", france: "Pháp", french: "Pháp",
  spain: "Tây Ban Nha", spanish: "Tây Ban Nha", australia: "Úc", australian: "Úc",
  vietnam: "Việt Nam", vietnamese: "Việt Nam", "viet nam": "Việt Nam",
  italy: "Ý", italian: "Ý", thailand: "Thái Lan", thai: "Thái Lan",
  "united kingdom": "Vương quốc Anh", british: "Vương quốc Anh", unknown: "Chưa rõ quốc gia",
};

function getCuisine(origin) {
  if (["vietnam", "vietnamese", "viet nam"].includes(origin)) return "Việt Nam";
  if (ASIAN_ORIGINS.includes(origin)) return "Châu Á";
  if (EUROPEAN_ORIGINS.includes(origin)) return "Châu Âu";
  return "Khác";
}

function parseMeal(meal) {
  const ingredients = Array.from({ length: 20 }, (_, index) => meal[`strIngredient${index + 1}`]?.trim()).filter(Boolean);
  const country = meal.strCountry?.trim() || meal.strArea?.trim() || "";
  const origin = normalizeText(country);
  const category = meal.strCategory?.trim().toLowerCase();
  const thumb = meal.strMealThumb?.trim() || "";
  const rawName = meal.strMeal?.trim() || "";
  return {
    country: COUNTRY_NAMES[origin] || country || "Chưa rõ quốc gia",
    thumbnail: thumb.startsWith("https://www.themealdb.com/images/") ? `${thumb.replace(/\/$/, "")}/preview` : "",
    ingredientCount: ingredients.length,
    recipe: {
      mealDbId: String(meal.idMeal),
      name: rawName.length >= 2 ? rawName : "Món chưa đặt tên",
      category: MEAL_CATEGORIES[category] || "Món chính",
      cuisine: getCuisine(origin),
      time: 30,
      difficulty: "Vừa",
      servings: 2,
      favorite: false,
      ingredients: ingredients.length ? ingredients : ["Chưa có thông tin nguyên liệu"],
    },
  };
}

function createMealResult(meal) {
  return `
    <li>
      ${meal.thumbnail ? `<img src="${escapeHTML(meal.thumbnail)}" width="56" height="56" alt="">` : ""}
      <span class="meal-placeholder" aria-hidden="true" ${meal.thumbnail ? "hidden" : ""}>♨</span>
      <div>
        <strong>${escapeHTML(meal.recipe.name)}</strong><br>
        <small>${escapeHTML(meal.country)} · ${meal.ingredientCount} nguyên liệu</small>
      </div>
      <button class="button secondary" type="button" data-meal-id="${escapeHTML(meal.recipe.mealDbId)}">＋ Thêm</button>
    </li>`;
}

function updateImportButtons() {
  apiResults.querySelectorAll("[data-meal-id]").forEach((button) => {
    const added = recipes.some((recipe) => recipe.mealDbId === button.dataset.mealId);
    button.disabled = added || listStatus !== "ready";
    button.textContent = added ? "Đã thêm" : "＋ Thêm";
  });
}

apiForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (apiSubmit.disabled) return;
  const keyword = apiInput.value.trim();
  if (!keyword) {
    showState(apiState, "empty", "Hãy nhập tên món cần tìm.");
    apiInput.focus();
    return;
  }

  apiSubmit.disabled = true;
  apiMeals = [];
  apiResults.replaceChildren();
  showState(apiState, "loading", "Đang tìm món trên TheMealDB…");

  try {
    const response = await fetch(`${API_URL}?s=${encodeURIComponent(keyword)}`, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    apiMeals = (data.meals ?? []).slice(0, 8).map(parseMeal);
    if (!apiMeals.length) {
      showState(apiState, "empty", `Không tìm thấy món nào cho “${keyword}”.`);
      return;
    }

    apiState.hidden = true;
    apiResults.innerHTML = apiMeals.map(createMealResult).join("");
    updateImportButtons();
  } catch {
    showState(apiState, "error", "Không gọi được TheMealDB. Hãy kiểm tra kết nối rồi thử lại.");
  } finally {
    apiSubmit.disabled = false;
  }
});

apiResults.addEventListener("error", (event) => {
  if (event.target.tagName !== "IMG") return;
  event.target.hidden = true;
  event.target.nextElementSibling.hidden = false;
}, true);

apiResults.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-meal-id]");
  if (!button || button.disabled) return;
  const meal = apiMeals.find((item) => item.recipe.mealDbId === button.dataset.mealId);
  if (!meal) return;

  const recipe = { id: nextRecipeId(), ...meal.recipe };
  recipes.push(recipe);
  refresh();
  announce(`Đã thêm “${recipe.name}”. Bạn có thể sửa trong sổ công thức.`);
});

/* Khởi động: ưu tiên dữ liệu của người dùng */
applyTheme(localStorage.getItem(THEME_KEY) === "dark");
if (readStorage()) {
  listStatus = "ready";
  saveButton.disabled = false;
  restoreButton.disabled = false;
  renderStats();
  renderList();
} else {
  loadRecipes();
}
