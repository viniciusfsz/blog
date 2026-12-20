const STORAGE_KEY = "caderno_blog_entries_v1";
const THEME_KEY = "caderno_blog_theme_v1";

// Começa sempre vazio (sem publicação nenhuma)
let posts = loadPosts();
let activeCategory = "all";
let searchQuery = "";

const els = {
  views: {
    feed: document.getElementById("view-feed"),
    editor: document.getElementById("view-editor"),
    about: document.getElementById("view-about"),
  },
  header: document.querySelector("header"),
  mainNav: document.getElementById("mainNav"),
  menuToggle: document.getElementById("menuToggle"),
  brandLink: document.querySelector(".brand[data-view]"),
  navButtons: [...document.querySelectorAll(".nav-btn[data-view]")],
  postsContainer: document.getElementById("postsContainer"),
  postCountLabel: document.getElementById("postCountLabel"),
  searchInput: document.getElementById("searchInput"),
  categoryChips: [...document.querySelectorAll("#categoryChips .chip")],
  openEditorBtn: document.getElementById("openEditorBtn"),
  cancelEditBtn: document.getElementById("cancelEditBtn"),
  postForm: document.getElementById("postForm"),
  postId: document.getElementById("postId"),
  postTitle: document.getElementById("postTitle"),
  postCategory: document.getElementById("postCategory"),
  postContent: document.getElementById("postContent"),
  exportJsonBtn: document.getElementById("exportJsonBtn"),
  importJsonInput: document.getElementById("importJsonInput"),
  themeToggle: document.getElementById("themeToggle"),
  metaThemeColor: document.getElementById("metaThemeColor"),
  modal: document.getElementById("readerModal"),
  closeModalBtn: document.getElementById("closeModalBtn"),
  modalTitle: document.getElementById("modalTitle"),
  modalCategory: document.getElementById("modalCategory"),
  modalDate: document.getElementById("modalDate"),
  modalBody: document.getElementById("modalBody"),
  toast: document.getElementById("toast"),
};

function loadPosts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function savePosts() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => els.toast.classList.remove("show"), 2400);
}

function setMenuOpen(isOpen) {
  els.mainNav.classList.toggle("nav-open", isOpen);
  els.menuToggle.setAttribute("aria-expanded", String(isOpen));
  els.menuToggle.setAttribute("aria-label", isOpen ? "Fechar menu" : "Abrir menu");
}

function switchView(viewName) {
  Object.entries(els.views).forEach(([key, el]) => {
    el.classList.toggle("active", key === viewName);
  });
  els.navButtons.forEach((btn) => {
    btn.setAttribute("aria-current", btn.dataset.view === viewName ? "page" : "false");
  });
  setMenuOpen(false);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatSimpleMarkdown(text) {
  return escapeHtml(text)
    .replace(/^### (.+)$/gm, "<h4>$1</h4>")
    .replace(/^## (.+)$/gm, "<h3>$1</h3>")
    .replace(/^# (.+)$/gm, "<h2>$1</h2>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>");
}

function getFilteredPosts() {
  return posts.filter((post) => {
    const matchCat = activeCategory === "all" || post.category === activeCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchQuery =
      !q ||
      post.title.toLowerCase().includes(q) ||
      post.content.toLowerCase().includes(q) ||
      post.category.toLowerCase().includes(q);
    return matchCat && matchQuery;
  });
}

function render() {
  const filtered = getFilteredPosts();
  els.postCountLabel.textContent =
    posts.length === 0
      ? "0 entradas"
      : `${posts.length} ${posts.length === 1 ? "entrada" : "entradas"}`;

  if (posts.length === 0) {
    els.postsContainer.innerHTML = `
      <div class="empty-state">
        <span class="empty-badge">Feed vazio</span>
        <h2>Nenhuma publicação por aqui ainda</h2>
        <p>
          Este blog foi criado sem nenhum post. Toque em <strong>Escrever</strong>
          para adicionar um rascunho local ou importe um JSON.
        </p>
        <button class="btn btn-primary" type="button" id="emptyWriteBtn">
          Criar primeira entrada
        </button>
      </div>
    `;
    document.getElementById("emptyWriteBtn")?.addEventListener("click", () => {
      resetEditor();
      switchView("editor");
    });
    return;
  }

  if (filtered.length === 0) {
    els.postsContainer.innerHTML = `
      <div class="empty-state">
        <h2>Nenhum resultado encontrado</h2>
        <p>Tente outro termo na busca ou volte para a categoria <strong>Todas</strong>.</p>
      </div>
    `;
    return;
  }

  const cards = filtered
    .map((post) => {
      const safeId = escapeHtml(post.id);
      const excerpt = post.content.replace(/\s+/g, " ").slice(0, 145);
      return `
        <article class="post-card">
          <div class="post-meta">
            <span class="tag">${escapeHtml(post.category)}</span>
            <time>${escapeHtml(post.date)}</time>
          </div>
          <h3>${escapeHtml(post.title)}</h3>
          <p class="post-excerpt">${escapeHtml(excerpt)}${post.content.length > 145 ? "…" : ""}</p>
          <div class="post-actions">
            <button class="btn" type="button" data-read="${safeId}">Ler</button>
            <button class="btn btn-ghost" type="button" data-edit="${safeId}">Editar</button>
            <button class="btn btn-ghost" type="button" data-delete="${safeId}">Excluir</button>
          </div>
        </article>
      `;
    })
    .join("");

  els.postsContainer.innerHTML = `<div class="posts-grid">${cards}</div>`;
}

function resetEditor() {
  els.postId.value = "";
  els.postTitle.value = "";
  els.postCategory.value = "Notas";
  els.postContent.value = "";
}

function applyTheme(theme) {
  if (theme === "olive") {
    document.documentElement.dataset.theme = "olive";
    els.metaThemeColor?.setAttribute("content", "#364134");
  } else {
    delete document.documentElement.dataset.theme;
    els.metaThemeColor?.setAttribute("content", "#E8DCC4");
  }
}

// Menu mobile
els.menuToggle.addEventListener("click", () => {
  const isOpen = els.mainNav.classList.contains("nav-open");
  setMenuOpen(!isOpen);
});

document.addEventListener("click", (e) => {
  if (els.mainNav.classList.contains("nav-open") && !els.header.contains(e.target)) {
    setMenuOpen(false);
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && els.mainNav.classList.contains("nav-open")) {
    setMenuOpen(false);
  }
});

window.addEventListener("resize", () => {
  if (window.innerWidth > 720 && els.mainNav.classList.contains("nav-open")) {
    setMenuOpen(false);
  }
});

// Navegação
els.brandLink?.addEventListener("click", (e) => {
  e.preventDefault();
  switchView("feed");
});

els.navButtons.forEach((btn) =>
  btn.addEventListener("click", () => switchView(btn.dataset.view))
);

els.openEditorBtn.addEventListener("click", () => {
  resetEditor();
  switchView("editor");
});

els.cancelEditBtn.addEventListener("click", () => {
  resetEditor();
  switchView("feed");
});

els.searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  render();
});

els.categoryChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    activeCategory = chip.dataset.category;
    els.categoryChips.forEach((c) => c.classList.toggle("active", c === chip));
    render();
  });
});

els.postForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const id = els.postId.value || crypto.randomUUID();
  const existingIndex = posts.findIndex((p) => p.id === id);
  const entry = {
    id,
    title: els.postTitle.value.trim(),
    category: els.postCategory.value,
    content: els.postContent.value.trim(),
    date:
      existingIndex >= 0
        ? posts[existingIndex].date
        : new Date().toLocaleDateString("pt-BR"),
  };

  if (existingIndex >= 0) {
    posts[existingIndex] = entry;
    showToast("Rascunho atualizado.");
  } else {
    posts.unshift(entry);
    showToast("Entrada salva localmente.");
  }

  savePosts();
  resetEditor();
  render();
  switchView("feed");
});

els.postsContainer.addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;

  const { read: readId, edit: editId, delete: deleteId } = button.dataset;

  if (readId) {
    const post = posts.find((p) => p.id === readId);
    if (!post) return;
    els.modalCategory.textContent = post.category;
    els.modalTitle.textContent = post.title;
    els.modalDate.textContent = post.date;
    els.modalBody.innerHTML = formatSimpleMarkdown(post.content);
    els.modal.showModal();
  } else if (editId) {
    const post = posts.find((p) => p.id === editId);
    if (!post) return;
    els.postId.value = post.id;
    els.postTitle.value = post.title;
    els.postCategory.value = post.category;
    els.postContent.value = post.content;
    switchView("editor");
  } else if (deleteId) {
    posts = posts.filter((p) => p.id !== deleteId);
    savePosts();
    render();
    showToast("Entrada removida.");
  }
});

els.closeModalBtn.addEventListener("click", () => els.modal.close());
els.modal.addEventListener("click", (e) => {
  if (e.target === els.modal) els.modal.close();
});

els.exportJsonBtn.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(posts, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "caderno-entradas.json";
  a.click();
  URL.revokeObjectURL(url);
  showToast("JSON exportado.");
});

els.importJsonInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data)) throw new Error("Formato inválido");
    posts = data;
    savePosts();
    render();
    switchView("feed");
    showToast("Entradas importadas.");
  } catch {
    showToast("Arquivo JSON inválido.");
  } finally {
    e.target.value = "";
  }
});

// Tema invertido (Warm Beige <-> Deep Olive)
applyTheme(localStorage.getItem(THEME_KEY) || "beige");

els.themeToggle.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "olive" ? "beige" : "olive";
  applyTheme(next);
  localStorage.setItem(THEME_KEY, next);
  setMenuOpen(false);
});

render();