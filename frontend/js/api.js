/**
 * Fungsi fetch terpusat untuk seluruh request ke FlipPlay REST API.
 * Otomatis menyusun URL lengkap, melampirkan JWT Bearer token,
 * menangani FormData tanpa menimpa Content-Type, dan menangani 401/error secara konsisten.
 */
async function apiFetch(endpoint, options = {}) {
  const token = localStorage.getItem('token');
  const headers = {
    Accept: 'application/json',
    ...options.headers,
  };

  if (!(options.body instanceof FormData) && options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const { skipAuthRedirect = false, ...fetchOptions } = options;

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...fetchOptions,
      headers,
    });
  } catch (networkError) {
    const error = new Error(
      'Tidak dapat terhubung ke server API. Pastikan backend Laravel berjalan (php artisan serve) dan CORS sudah dikonfigurasi.'
    );
    error.status = 0;
    error.cause = networkError;
    throw error;
  }

  if (response.status === 401 && !skipAuthRedirect) {
    const errorBody = await response.json().catch(() => null);
    handleExpiredSession(errorBody?.message);
    const error = new Error('Sesi berakhir atau tidak valid, silakan login kembali.');
    error.status = 401;
    error.body = errorBody;
    throw error;
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    const error = new Error(errorBody?.message || `Terjadi kesalahan pada server (HTTP ${response.status}).`);
    error.status = response.status;
    error.body = errorBody;
    throw error;
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

/**
 * Penanganan global saat token JWT kedaluwarsa, dihapus, atau tidak valid (401).
 */
function handleExpiredSession(serverMessage) {
  localStorage.removeItem('token');
  localStorage.removeItem('userRole');
  localStorage.removeItem('userName');
  localStorage.removeItem('userId');

  const message = serverMessage && serverMessage !== 'Unauthenticated.'
    ? `Sesi berakhir: ${serverMessage}. Silakan login kembali.`
    : 'Sesi kamu telah berakhir atau tidak valid. Silakan login kembali.';

  sessionStorage.setItem('auth_flash_message', JSON.stringify({ type: 'warning', text: message }));

  if (!window.location.pathname.endsWith('/login.html') && !window.location.pathname.endsWith('login.html')) {
    window.location.href = 'login.html';
  }
}

/**
 * Menampilkan pesan alert/banner pada elemen tertentu.
 */
function showAlert(elementId, message, type = 'error') {
  const el = document.getElementById(elementId);
  if (!el) return;

  el.className = `alert alert-${type}`;
  el.textContent = message;
  el.classList.remove('hidden');
}

function hideAlert(elementId) {
  const el = document.getElementById(elementId);
  if (!el) return;

  el.textContent = '';
  el.classList.add('hidden');
}

/**
 * Menampilkan pesan error validasi Laravel (HTTP 422) per field.
 */
function showFieldErrors(form, errors) {
  if (!errors || typeof errors !== 'object') return;

  Object.entries(errors).forEach(([field, messages]) => {
    const errorEl = form.querySelector(`#error-${field}`);
    if (errorEl) {
      errorEl.textContent = Array.isArray(messages) ? messages[0] : String(messages);
    }
  });
}

function clearFieldErrors(form) {
  if (!form) return;
  form.querySelectorAll('.field-error').forEach((el) => {
    el.textContent = '';
  });
}

/**
 * Sanitasi string sebelum dimasukkan ke template HTML untuk mencegah XSS
 * (penting karena JWT disimpan di localStorage).
 */
function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Memastikan URL gambar/file aman (hanya http:// atau https://).
 */
function sanitizeUrl(url) {
  if (!url || typeof url !== 'string') return '';
  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return '';
  } catch {
    return '';
  }
}
