const STORAGE_KEY = "caderno_blog_entries_v1";
const THEME_KEY = "caderno_blog_theme_v1";
const AUTH_KEY = "caderno_blog_auth_v1";

const ADMIN_USER = "admin";
const ADMIN_PASS = "1234";

// Começa sempre vazio (sem publicação nenhuma)
let posts = loadPosts();
let activeCategory = "all";
let searchQuery = "";
let pendingEditorAction = null;
let draftPhoto = null;
let draftVideo = null;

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
  authNavBtn: document.getElementById("authNavBtn"),
  sessionStatus: document.getElementById("sessionStatus"),
  postsContainer: document.getElementById("postsContainer"),
  postCountLabel: document.getElementById("postCountLabel"),
  searchInput: document.getElementById("searchInput"),
  categoryChips: [...document.querySelectorAll("#categoryChips .chip")],
  openEditorBtn: document.getElementById("openEditorBtn"),
  editorLockedBox: document.getElementById("editorLockedBox"),
  unlockEditorBtn: document.getElementById("unlockEditorBtn"),
  cancelEditBtn: document.getElementById("cancelEditBtn"),
  postForm: document.getElementById("postForm"),
  postId: document.getElementById("postId"),
  postTitle: document.getElementById("postTitle"),
  postCategory: document.getElementById("postCategory"),
  photoInput: document.getElementById("photoInput"),
  videoInput: document.getElementById("videoInput"),
  mediaPreviewBox: document.getElementById("mediaPreviewBox"),
  photoPreviewWrap: document.getElementById("photoPreviewWrap"),
  photoPreview: document.getElementById("photoPreview"),
  removePhotoBtn: document.getElementById("removePhotoBtn"),
  videoPreviewWrap: document.getElementById("videoPreviewWrap"),
  videoPreview: document.getElementById("videoPreview"),
  removeVideoBtn: document.getElementById("removeVideoBtn"),
  postContent: document.getElementById("postContent"),
  themeToggle: document.getElementById("themeToggle"),
  metaThemeColor: document.getElementById("metaThemeColor"),
  loginModal: document.getElementById("loginModal"),
  loginForm: document.getElementById("loginForm"),
  loginUser: document.getElementById("loginUser"),
  loginPassword: document.getElementById("loginPassword"),
  loginError: document.getElementById("loginError"),
  closeLoginModalBtn: document.getElementById("closeLoginModalBtn"),
  modal: document.getElementById("readerModal"),
  closeModalBtn: document.getElementById("closeModalBtn"),
  modalTitle: document.getElementById("modalTitle"),
  modalCategory: document.getElementById("modalCategory"),
  modalDate: document.getElementById("modalDate"),
  modalMedia: document.getElementById("modalMedia"),
  modalBody: document.getElementById("modalBody"),
  toast: document.getElementById("toast"),
};

function isAuthenticated() {
  return sessionStorage.getItem(AUTH_KEY) === "true";
}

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
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
    return true;
  } catch {
    return false;
  }
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => els.toast.classList.remove("show"), 2600);
}

function setMenuOpen(isOpen) {
  els.mainNav.classList.toggle("nav-open", isOpen);
  els.menuToggle.setAttribute("aria-expanded", String(isOpen));
  els.menuToggle.setAttribute("aria-label", isOpen ? "Fechar menu" : "Abrir menu");
}

function syncAuthUI() {
  const authed = isAuthenticated();
  els.authNavBtn.textContent = authed ? "Sair (admin)" : "Entrar";
  els.sessionStatus.textContent = authed ? "Logado como admin" : "Visitante";
  els.openEditorBtn.textContent = authed ? "+ Escrever" : "Entrar para postar";
  els.editorLockedBox.hidden = authed;
  els.postForm.hidden = !authed;
}

function openLoginModal(onSuccess = null) {
  pendingEditorAction = onSuccess;
  els.loginError.hidden = true;
  els.loginForm.reset();
  els.loginModal.showModal();
  els.loginUser.focus();
}

function switchView(viewName) {
  Object.entries(els.views).forEach(([key, el]) => {
    el.classList.toggle("active", key === viewName);
  });
  els.navButtons.forEach((btn) => {
    btn.setAttribute("aria-current", btn.dataset.view === viewName ? "page" : "false");
  });
  syncAuthUI();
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

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Falha ao ler arquivo"));
    reader.readAsDataURL(file);
  });
}

function renderMediaPreviews() {
  const hasPhoto = Boolean(draftPhoto);
  const hasVideo = Boolean(draftVideo);

  els.mediaPreviewBox.hidden = !hasPhoto && !hasVideo;
  els.photoPreviewWrap.hidden = !hasPhoto;
  els.videoPreviewWrap.hidden = !hasVideo;

  if (hasPhoto) {
    els.photoPreview.src = draftPhoto;
  } else {
    els.photoPreview.removeAttribute("src");
  }

  if (hasVideo) {
    els.videoPreview.src = draftVideo;
  } else {
    els.videoPreview.removeAttribute("src");
  }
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

function buildMediaHtml(post, interactiveVideo = false) {
  const parts = [];
  if (post.photo) {
    parts.push(`<img src="${post.photo}" alt="${escapeHtml(post.title)}" loading="lazy" />`);
  }
  if (post.video) {
    const attrs = interactiveVideo ? "controls playsinline preload='metadata'" : "playsinline preload='metadata'";
    parts.push(`<video src="${post.video}" ${attrs}></video>`);
  }
  return parts.join("");
}

function render() {
  const filtered = getFilteredPosts();
  const authed = isAuthenticated();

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
          Este blog foi criado sem nenhum post. ${
            authed
              ? "Toque em <strong>Escrever</strong> para adicionar um rascunho com foto ou vídeo."
              : "Faça login com <strong>admin</strong> para publicar."
          }
        </p>
        <button class="btn btn-primary" type="button" id="emptyWriteBtn">
          ${authed ? "Criar primeira entrada" : "Entrar para postar"}
        </button>
      </div>
    `;
    document.getElementById("emptyWriteBtn")?.addEventListener("click", () => {
      if (!isAuthenticated()) {
        openLoginModal(() => {
          resetEditor();
          switchView("editor");
        });
        return;
      }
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
      const mediaHtml = buildMediaHtml(post, false);
      const adminButtons = authed
        ? `
            <button class="btn btn-ghost" type="button" data-edit="${safeId}">Editar</button>
            <button class="btn btn-ghost" type="button" data-delete="${safeId}">Excluir</button>
          `
        : "";
      return `
        <article class="post-card">
          <div class="post-meta">
            <span class="tag">${escapeHtml(post.category)}</span>
            <time>${escapeHtml(post.date)}</time>
          </div>
          ${mediaHtml ? `<div class="post-media">${mediaHtml}</div>` : ""}
          <h3>${escapeHtml(post.title)}</h3>
          <p class="post-excerpt">${escapeHtml(excerpt)}${post.content.length > 145 ? "…" : ""}</p>
          <div class="post-actions">
            <button class="btn" type="button" data-read="${safeId}">Ler</button>
            ${adminButtons}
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
  els.photoInput.value = "";
  els.videoInput.value = "";
  els.postContent.value = "";
  draftPhoto = null;
  draftVideo = null;
  renderMediaPreviews();
}

function applyTheme(theme) {
  if (theme === "moss") {
    document.documentElement.dataset.theme = "moss";
    els.metaThemeColor?.setAttribute("content", "#496053");
  } else {
    delete document.documentElement.dataset.theme;
    els.metaThemeColor?.setAttribute("content", "#eae8e1");
  }
}

// Mídia no editor
els.photoInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    draftPhoto = await readFileAsDataUrl(file);
    renderMediaPreviews();
    showToast("Foto adicionada ao rascunho.");
  } catch {
    showToast("Não foi possível carregar a foto.");
  }
});

els.videoInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    draftVideo = await readFileAsDataUrl(file);
    renderMediaPreviews();
    showToast("Vídeo adicionado ao rascunho.");
  } catch {
    showToast("Não foi possível carregar o vídeo.");
  }
});

els.removePhotoBtn.addEventListener("click", () => {
  draftPhoto = null;
  els.photoInput.value = "";
  renderMediaPreviews();
});

els.removeVideoBtn.addEventListener("click", () => {
  draftVideo = null;
  els.videoInput.value = "";
  els.videoPreview.pause();
  renderMediaPreviews();
});

// Autenticação
els.authNavBtn.addEventListener("click", () => {
  if (isAuthenticated()) {
    sessionStorage.removeItem(AUTH_KEY);
    if (els.views.editor.classList.contains("active")) {
      switchView("feed");
    } else {
      syncAuthUI();
      render();
    }
    setMenuOpen(false);
    showToast("Sessão encerrada.");
    return;
  }
  setMenuOpen(false);
  openLoginModal();
});

els.unlockEditorBtn.addEventListener("click", () => {
  openLoginModal(() => syncAuthUI());
});

els.closeLoginModalBtn.addEventListener("click", () => {
  pendingEditorAction = null;
  els.loginModal.close();
});

els.loginModal.addEventListener("click", (e) => {
  if (e.target === els.loginModal) {
    pendingEditorAction = null;
    els.loginModal.close();
  }
});

els.loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const user = els.loginUser.value.trim();
  const pass = els.loginPassword.value;

  if (user === ADMIN_USER && pass === ADMIN_PASS) {
    sessionStorage.setItem(AUTH_KEY, "true");
    els.loginModal.close();
    syncAuthUI();
    render();
    showToast("Login realizado como admin.");
    const nextAction = pendingEditorAction;
    pendingEditorAction = null;
    nextAction?.();
  } else {
    els.loginError.hidden = false;
  }
});

// Menu mobile
els.menuToggle.addEventListener("click", () => {
  setMenuOpen(!els.mainNav.classList.contains("nav-open"));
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
  if (!isAuthenticated()) {
    openLoginModal(() => {
      resetEditor();
      switchView("editor");
    });
    return;
  }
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
  if (!isAuthenticated()) {
    openLoginModal();
    return;
  }

  const previousPosts = [...posts];
  const id = els.postId.value || crypto.randomUUID();
  const existingIndex = posts.findIndex((p) => p.id === id);
  const entry = {
    id,
    title: els.postTitle.value.trim(),
    category: els.postCategory.value,
    photo: draftPhoto || null,
    video: draftVideo || null,
    content: els.postContent.value.trim(),
    date:
      existingIndex >= 0
        ? posts[existingIndex].date
        : new Date().toLocaleDateString("pt-BR"),
  };

  if (existingIndex >= 0) {
    posts[existingIndex] = entry;
  } else {
    posts.unshift(entry);
  }

  if (!savePosts()) {
    posts = previousPosts;
    showToast("Arquivo grande demais para o armazenamento local.");
    return;
  }

  showToast(existingIndex >= 0 ? "Rascunho atualizado." : "Entrada salva localmente.");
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
    const mediaHtml = buildMediaHtml(post, true);
    els.modalCategory.textContent = post.category;
    els.modalTitle.textContent = post.title;
    els.modalDate.textContent = post.date;
    els.modalMedia.hidden = !mediaHtml;
    els.modalMedia.innerHTML = mediaHtml;
    els.modalBody.innerHTML = formatSimpleMarkdown(post.content);
    els.modal.showModal();
  } else if (editId) {
    if (!isAuthenticated()) {
      openLoginModal();
      return;
    }
    const post = posts.find((p) => p.id === editId);
    if (!post) return;
    els.postId.value = post.id;
    els.postTitle.value = post.title;
    els.postCategory.value = post.category;
    els.postContent.value = post.content;
    draftPhoto = post.photo || null;
    draftVideo = post.video || null;
    els.photoInput.value = "";
    els.videoInput.value = "";
    renderMediaPreviews();
    switchView("editor");
  } else if (deleteId) {
    if (!isAuthenticated()) {
      openLoginModal();
      return;
    }
    posts = posts.filter((p) => p.id !== deleteId);
    savePosts();
    render();
    showToast("Entrada removida.");
  }
});

els.closeModalBtn.addEventListener("click", () => {
  els.modal.querySelectorAll("video").forEach((v) => v.pause());
  els.modal.close();
});

els.modal.addEventListener("click", (e) => {
  if (e.target === els.modal) {
    els.modal.querySelectorAll("video").forEach((v) => v.pause());
    els.modal.close();
  }
});

// Tema invertido (Cream <-> Moss)
applyTheme(localStorage.getItem(THEME_KEY) || "cream");

els.themeToggle.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "moss" ? "cream" : "moss";
  applyTheme(next);
  localStorage.setItem(THEME_KEY, next);
  setMenuOpen(false);
});

syncAuthUI();
render();