const API_URL = 'https://fastapi-4cqk.onrender.com';

let token = localStorage.getItem('jwt_token') || '';
let peliculas = [];

const seccionLogin = document.getElementById('seccion-login');
const seccionCrud = document.getElementById('seccion-crud');
const mensajeEl = document.getElementById('mensaje');

const formLogin = document.getElementById('form-login');
const btnLogout = document.getElementById('btn-logout');

const formPelicula = document.getElementById('form-pelicula');
const tituloForm = document.getElementById('titulo-form');
const inputId = document.getElementById('pelicula-id');
const inputTitle = document.getElementById('title');
const inputOverview = document.getElementById('overview');
const inputYear = document.getElementById('year');
const inputRating = document.getElementById('rating');
const inputCategory = document.getElementById('category');
const btnGuardar = document.getElementById('btn-guardar');
const btnCancelar = document.getElementById('btn-cancelar');

const formCategoria = document.getElementById('form-categoria');
const inputFiltroCategoria = document.getElementById('filtro-categoria');
const formId = document.getElementById('form-id');
const inputFiltroId = document.getElementById('filtro-id');
const btnTodas = document.getElementById('btn-todas');

const tablaPeliculas = document.getElementById('tabla-peliculas');

function mostrarMensaje(texto, tipo = 'ok') {
  mensajeEl.textContent = texto;
  mensajeEl.className = 'mensaje ' + tipo;
}

function actualizarVista() {
  if (token) {
    seccionLogin.classList.add('oculto');
    seccionCrud.classList.remove('oculto');
    cargarPeliculas();
  } else {
    seccionLogin.classList.remove('oculto');
    seccionCrud.classList.add('oculto');
    tablaPeliculas.innerHTML = '';
  }
}

function headersConToken() {
  return {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer ' + token
  };
}

// Iniciar sesion
formLogin.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;

  try {
    const res = await fetch(API_URL + '/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();

    if (!res.ok) {
      mostrarMensaje(data.detail || 'Credenciales incorrectas', 'error');
      return;
    }

    token = data;
    localStorage.setItem('jwt_token', token);
    formLogin.reset();
    mostrarMensaje('Sesion iniciada correctamente', 'ok');
    actualizarVista();
  } catch (err) {
    mostrarMensaje('Error de conexion con la API', 'error');
  }
});

// Cerrar sesion
btnLogout.addEventListener('click', () => {
  token = '';
  localStorage.removeItem('jwt_token');
  limpiarFormulario();
  mostrarMensaje('Sesion cerrada', 'ok');
  actualizarVista();
});

// Obtener todas las peliculas
async function cargarPeliculas() {
  try {
    const res = await fetch(API_URL + '/movies', {
      headers: headersConToken()
    });

    if (res.status === 401 || res.status === 403) {
      token = '';
      localStorage.removeItem('jwt_token');
      mostrarMensaje('Token invalido, inicia sesion de nuevo', 'error');
      actualizarVista();
      return;
    }

    const data = await res.json();
    peliculas = Array.isArray(data) ? data : [];
    renderizarTabla(peliculas);
  } catch (err) {
    mostrarMensaje('No se pudieron cargar las peliculas', 'error');
  }
}

function renderizarTabla(lista) {
  tablaPeliculas.innerHTML = '';

  if (lista.length === 0) {
    const fila = document.createElement('tr');
    fila.innerHTML = '<td colspan="7">No hay peliculas registradas.</td>';
    tablaPeliculas.appendChild(fila);
    return;
  }

  lista.forEach((p) => {
    const fila = document.createElement('tr');
    fila.innerHTML = `
      <td>${p.id}</td>
      <td>${p.title}</td>
      <td>${p.overview}</td>
      <td>${p.year}</td>
      <td>${p.rating}</td>
      <td>${p.category}</td>
      <td>
        <button type="button" onclick="editarPelicula(${p.id})">Editar</button>
        <button type="button" class="btn-eliminar" onclick="eliminarPelicula(${p.id})">Eliminar</button>
      </td>
    `;
    tablaPeliculas.appendChild(fila);
  });
}

// Crear o actualizar pelicula
formPelicula.addEventListener('submit', async (e) => {
  e.preventDefault();

  const id = inputId.value;
  const pelicula = {
    title: inputTitle.value.trim(),
    overview: inputOverview.value.trim(),
    year: parseInt(inputYear.value, 10),
    rating: parseFloat(inputRating.value),
    category: inputCategory.value.trim()
  };

  const url = id ? `${API_URL}/movies/${id}` : `${API_URL}/movies`;
  const metodo = id ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, {
      method: metodo,
      headers: headersConToken(),
      body: JSON.stringify(pelicula)
    });

    const data = await res.json();

    if (!res.ok) {
      mostrarMensaje(data.detail ? JSON.stringify(data.detail) : (data.message || 'Error al guardar'), 'error');
      return;
    }

    mostrarMensaje(data.message || 'Operacion realizada', 'ok');
    limpiarFormulario();
    cargarPeliculas();
  } catch (err) {
    mostrarMensaje('Error al conectar con la API', 'error');
  }
});

// Preparar edicion
window.editarPelicula = function (id) {
  const p = peliculas.find((item) => item.id === id);
  if (!p) return;

  inputId.value = p.id;
  inputTitle.value = p.title;
  inputOverview.value = p.overview;
  inputYear.value = p.year;
  inputRating.value = p.rating;
  inputCategory.value = p.category;

  tituloForm.textContent = 'Editar pelicula #' + p.id;
  btnGuardar.textContent = 'Actualizar';
  btnCancelar.classList.remove('oculto');
};

function limpiarFormulario() {
  formPelicula.reset();
  inputId.value = '';
  inputYear.value = 2024;
  inputRating.value = 8;
  tituloForm.textContent = 'Agregar pelicula';
  btnGuardar.textContent = 'Guardar';
  btnCancelar.classList.add('oculto');
}

btnCancelar.addEventListener('click', limpiarFormulario);

// Eliminar pelicula
window.eliminarPelicula = async function (id) {
  if (!confirm('Eliminar la pelicula #' + id + '?')) return;

  try {
    const res = await fetch(`${API_URL}/movies/${id}`, {
      method: 'DELETE',
      headers: headersConToken()
    });

    const data = await res.json();

    if (!res.ok) {
      mostrarMensaje(data.message || 'No se pudo eliminar', 'error');
      return;
    }

    mostrarMensaje(data.message || 'Pelicula eliminada', 'ok');
    cargarPeliculas();
  } catch (err) {
    mostrarMensaje('Error al eliminar', 'error');
  }
};

// Filtrar por categoria
formCategoria.addEventListener('submit', async (e) => {
  e.preventDefault();
  const categoria = inputFiltroCategoria.value.trim();

  try {
    const res = await fetch(`${API_URL}/movies/?category=${encodeURIComponent(categoria)}`, {
      headers: headersConToken()
    });
    const data = await res.json();

    if (!res.ok) {
      renderizarTabla([]);
      mostrarMensaje(data.message || 'Sin resultados', 'error');
      return;
    }

    peliculas = Array.isArray(data) ? data : [];
    renderizarTabla(peliculas);
    mostrarMensaje('Resultados de categoria: ' + categoria, 'ok');
  } catch (err) {
    mostrarMensaje('Error al filtrar', 'error');
  }
});

// Buscar por ID
formId.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = inputFiltroId.value.trim();

  try {
    const res = await fetch(`${API_URL}/movies/${encodeURIComponent(id)}`, {
      headers: headersConToken()
    });
    const data = await res.json();

    if (!res.ok) {
      renderizarTabla([]);
      mostrarMensaje(data.message || 'Pelicula no encontrada', 'error');
      return;
    }

    peliculas = [data];
    renderizarTabla(peliculas);
    mostrarMensaje('Pelicula #' + id + ' encontrada', 'ok');
  } catch (err) {
    mostrarMensaje('Error al buscar por ID', 'error');
  }
});

btnTodas.addEventListener('click', () => {
  formCategoria.reset();
  formId.reset();
  mostrarMensaje('', 'ok');
  cargarPeliculas();
});

actualizarVista();
