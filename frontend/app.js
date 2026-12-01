const STORAGE_KEYS = {
  apiUrl: 'movies_api_url',
  token: 'movies_api_jwt',
};

const DEFAULT_API_URL = 'https://fastapi-4cqk.onrender.com';

// Estado en memoria
let apiUrl = normalizeUrl(localStorage.getItem(STORAGE_KEYS.apiUrl) || DEFAULT_API_URL);
let authToken = localStorage.getItem(STORAGE_KEYS.token) || '';
let moviesCache = [];

// Elementos DOM
const apiUrlForm = document.getElementById('apiUrlForm');
const apiUrlInput = document.getElementById('apiUrlInput');
const docsLink = document.getElementById('docsLink');

const authSection = document.getElementById('authSection');
const appSection = document.getElementById('appSection');
const loginForm = document.getElementById('loginForm');
const emailInput = document.getElementById('emailInput');
const passwordInput = document.getElementById('passwordInput');
const loginBtn = document.getElementById('loginBtn');

const tokenPreview = document.getElementById('tokenPreview');
const logoutBtn = document.getElementById('logoutBtn');

const movieForm = document.getElementById('movieForm');
const formTitle = document.getElementById('formTitle');
const editingBadge = document.getElementById('editingBadge');
const movieIdInput = document.getElementById('movieIdInput');
const titleInput = document.getElementById('titleInput');
const overviewInput = document.getElementById('overviewInput');
const yearInput = document.getElementById('yearInput');
const ratingInput = document.getElementById('ratingInput');
const categoryInput = document.getElementById('categoryInput');
const saveMovieBtn = document.getElementById('saveMovieBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');

const filterCategoryForm = document.getElementById('filterCategoryForm');
const filterCategoryInput = document.getElementById('filterCategoryInput');
const searchIdForm = document.getElementById('searchIdForm');
const searchIdInput = document.getElementById('searchIdInput');
const reloadAllBtn = document.getElementById('reloadAllBtn');

const moviesContainer = document.getElementById('moviesContainer');
const moviesCount = document.getElementById('moviesCount');
const toastEl = document.getElementById('toast');

let toastTimer = null;

function normalizeUrl(url) {
  return url.trim().replace(/\/+$/, '');
}

function showToast(message, type = 'success') {
  toastEl.textContent = message;
  toastEl.className = `toast ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, 3800);
}

function syncApiUrlUI() {
  apiUrlInput.value = apiUrl;
  docsLink.href = `${apiUrl}/docs`;
}

function setSession(token) {
  authToken = token;
  if (token) {
    localStorage.setItem(STORAGE_KEYS.token, token);
  } else {
    localStorage.removeItem(STORAGE_KEYS.token);
  }
  renderAuthState();
}

function renderAuthState() {
  const loggedIn = Boolean(authToken);
  authSection.classList.toggle('hidden', loggedIn);
  appSection.classList.toggle('hidden', !loggedIn);

  if (loggedIn) {
    const shortToken =
      authToken.length > 28
        ? `${authToken.slice(0, 16)}...${authToken.slice(-8)}`
        : authToken;
    tokenPreview.textContent = shortToken;
    loadMovies();
  } else {
    moviesCache = [];
    renderMovies([]);
    resetMovieForm();
  }
}

async function apiFetch(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (authToken && !options.skipAuth) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  let response;
  try {
    response = await fetch(`${apiUrl}${path}`, {
      ...options,
      headers,
    });
  } catch (err) {
    throw new Error(
      `No se pudo conectar con ${apiUrl}. Verifica que la API esté activa y con CORS habilitado.`
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    if ((response.status === 401 || response.status === 403) && !options.skipAuth) {
      setSession('');
      throw new Error('Tu sesión expiró o el token no es válido. Inicia sesión nuevamente.');
    }
    throw new Error(extractErrorMessage(data, response.status));
  }

  return data;
}

function extractErrorMessage(data, status) {
  if (!data) return `Error HTTP ${status}`;
  if (typeof data === 'string') return data;
  if (typeof data.detail === 'string') return data.detail;
  if (Array.isArray(data.detail)) {
    return data.detail
      .map((item) => {
        const field = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : '';
        return field ? `${field}: ${item.msg}` : item.msg;
      })
      .join(' | ');
  }
  if (data.message) return data.message;
  return `Error HTTP ${status}`;
}

function renderMovies(movies) {
  moviesCount.textContent = `${movies.length} ${movies.length === 1 ? 'registro' : 'registros'}`;

  if (!movies.length) {
    moviesContainer.innerHTML = `
      <div class="empty-state">
        No hay películas para mostrar. Agrega una nueva desde el formulario.
      </div>
    `;
    return;
  }

  moviesContainer.innerHTML = movies
    .map(
      (movie) => `
      <article class="movie-item">
        <div>
          <div class="movie-top">
            <h3 class="movie-title">${escapeHtml(movie.title)}</h3>
            <span class="movie-id">#${escapeHtml(String(movie.id))}</span>
          </div>
          <p class="movie-overview">${escapeHtml(movie.overview)}</p>
        </div>

        <div class="movie-meta">
          <span class="pill">📅 ${escapeHtml(String(movie.year))}</span>
          <span class="pill pill-rating">★ ${escapeHtml(String(movie.rating))}</span>
          <span class="pill">🏷️ ${escapeHtml(movie.category)}</span>
        </div>

        <div class="movie-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-action="edit" data-id="${movie.id}">
            Editar
          </button>
          <button type="button" class="btn btn-danger btn-sm" data-action="delete" data-id="${movie.id}">
            Eliminar
          </button>
        </div>
      </article>
    `
    )
    .join('');
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function loadMovies() {
  try {
    const data = await apiFetch('/movies');
    moviesCache = Array.isArray(data) ? data : [];
    renderMovies(moviesCache);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function populateMovieForm(movie) {
  movieIdInput.value = movie.id;
  titleInput.value = movie.title;
  overviewInput.value = movie.overview;
  yearInput.value = movie.year;
  ratingInput.value = movie.rating;
  categoryInput.value = movie.category;

  formTitle.textContent = `Editar película #${movie.id}`;
  saveMovieBtn.textContent = 'Actualizar película';
  editingBadge.classList.remove('hidden');
  cancelEditBtn.classList.remove('hidden');
  titleInput.focus();
}

function resetMovieForm() {
  movieForm.reset();
  movieIdInput.value = '';
  yearInput.value = '2024';
  ratingInput.value = '8.5';

  formTitle.textContent = 'Nueva película';
  saveMovieBtn.textContent = 'Guardar película';
  editingBadge.classList.add('hidden');
  cancelEditBtn.classList.add('hidden');
}

// Eventos
apiUrlForm.addEventListener('submit', (e) => {
  e.preventDefault();
  apiUrl = normalizeUrl(apiUrlInput.value);
  localStorage.setItem(STORAGE_KEYS.apiUrl, apiUrl);
  syncApiUrlUI();
  showToast(`URL de API actualizada: ${apiUrl}`);
  if (authToken) {
    loadMovies();
  }
});

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginBtn.disabled = true;
  loginBtn.textContent = 'Validando...';

  try {
    const token = await apiFetch('/login', {
      method: 'POST',
      skipAuth: true,
      body: JSON.stringify({
        email: emailInput.value.trim(),
        password: passwordInput.value,
      }),
    });

    if (typeof token !== 'string' || !token) {
      throw new Error('La API no devolvió un token JWT válido.');
    }

    setSession(token);
    loginForm.reset();
    showToast('Sesión iniciada correctamente.');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = 'Iniciar sesión';
  }
});

logoutBtn.addEventListener('click', () => {
  setSession('');
  showToast('Sesión cerrada.');
});

movieForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const editId = movieIdInput.value;

  const payload = {
    title: titleInput.value.trim(),
    overview: overviewInput.value.trim(),
    year: Number(yearInput.value),
    rating: Number(ratingInput.value),
    category: categoryInput.value.trim(),
  };

  saveMovieBtn.disabled = true;

  try {
    if (editId) {
      const res = await apiFetch(`/movies/${editId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      showToast(res.message || 'Película actualizada.');
    } else {
      const res = await apiFetch('/movies', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showToast(res.message || 'Película creada.');
    }
    resetMovieForm();
    await loadMovies();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    saveMovieBtn.disabled = false;
  }
});

cancelEditBtn.addEventListener('click', () => {
  resetMovieForm();
});

filterCategoryForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const category = filterCategoryInput.value.trim();
  try {
    const data = await apiFetch(`/movies/?category=${encodeURIComponent(category)}`);
    moviesCache = Array.isArray(data) ? data : [];
    renderMovies(moviesCache);
    showToast(`Mostrando categoría "${category}".`);
  } catch (err) {
    renderMovies([]);
    showToast(err.message, 'error');
  }
});

searchIdForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = searchIdInput.value.trim();
  try {
    const movie = await apiFetch(`/movies/${encodeURIComponent(id)}`);
    moviesCache = movie ? [movie] : [];
    renderMovies(moviesCache);
    showToast(`Película #${id} encontrada.`);
  } catch (err) {
    renderMovies([]);
    showToast(err.message, 'error');
  }
});

reloadAllBtn.addEventListener('click', () => {
  filterCategoryForm.reset();
  searchIdForm.reset();
  loadMovies();
});

moviesContainer.addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;

  const id = Number(btn.dataset.id);
  const action = btn.dataset.action;

  if (action === 'edit') {
    const movie = moviesCache.find((m) => m.id === id);
    if (movie) {
      populateMovieForm(movie);
    }
  }

  if (action === 'delete') {
    if (!confirm(`¿Seguro que deseas eliminar la película #${id}?`)) return;
    try {
      const res = await apiFetch(`/movies/${id}`, { method: 'DELETE' });
      showToast(res.message || 'Película eliminada.');
      if (Number(movieIdInput.value) === id) {
        resetMovieForm();
      }
      await loadMovies();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }
});

// Inicialización
syncApiUrlUI();
renderAuthState();
