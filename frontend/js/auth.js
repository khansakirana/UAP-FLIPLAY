function getToken() {
  return localStorage.getItem('token');
}

function getUserRole() {
  return localStorage.getItem('userRole');
}

function getUserName() {
  return localStorage.getItem('userName');
}

function isAuthenticated() {
  return Boolean(getToken());
}

/**
 * Login ke API FlipPlay dan simpan token JWT + role ke localStorage.
 * Sengaja memakai fetch manual karena saat login belum ada token untuk dilampirkan.
 */
async function loginUser(email, password) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });
  } catch (networkError) {
    const error = new Error(
      'Tidak dapat terhubung ke server API. Pastikan backend Laravel berjalan (php artisan serve) dan CORS sudah dikonfigurasi.'
    );
    error.status = 0;
    error.cause = networkError;
    throw error;
  }

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(result?.message || 'Login gagal. Periksa kembali email dan password.');
    error.status = response.status;
    error.body = result;
    throw error;
  }

  // Response /api/auth/login tidak dibungkus { data: ... }
  localStorage.setItem('token', result.token);
  localStorage.setItem('userRole', result.user.role);
  localStorage.setItem('userName', result.user.name);
  localStorage.setItem('userId', String(result.user.id));

  return result;
}

/**
 * Register akun baru (role otomatis "user" di backend).
 */
async function registerUser(name, email, password) {
  return apiFetch('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
    skipAuthRedirect: true,
  });
}

/**
 * Mengambil profil pengguna aktif dari protected route GET /api/auth/me.
 */
async function getProfile() {
  const result = await apiFetch('/auth/me');
  if (result?.user) {
    localStorage.setItem('userRole', result.user.role);
    localStorage.setItem('userName', result.user.name);
    localStorage.setItem('userId', String(result.user.id));
  }
  return result?.user || null;
}

/**
 * Logout dari server (blacklist JWT) dan hapus seluruh data sesi dari localStorage.
 */
async function logoutUser() {
  const logoutBtn = document.getElementById('nav-logout-btn');
  if (logoutBtn) {
    logoutBtn.disabled = true;
    logoutBtn.textContent = 'Keluar...';
  }

  try {
    if (getToken()) {
      await apiFetch('/auth/logout', { method: 'POST', skipAuthRedirect: true });
    }
  } catch {
    // Tetap bersihkan sesi client meskipun token sudah kedaluwarsa di server.
  } finally {
    localStorage.removeItem('token');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userName');
    localStorage.removeItem('userId');

    sessionStorage.setItem(
      'auth_flash_message',
      JSON.stringify({ type: 'success', text: 'Kamu telah berhasil logout.' })
    );
    window.location.href = 'login.html';
  }
}

/**
 * Menyesuaikan tampilan navbar berdasarkan status login dan role pengguna.
 * Menu Creator Studio hanya ditampilkan jika role === 'creator'.
 */
function renderNavigation() {
  const token = getToken();
  const role = getUserRole();
  const name = getUserName();

  const creatorMenuEl = document.getElementById('creator-studio-menu');
  const userInfoEl = document.getElementById('nav-user-info');
  const userNameEl = document.getElementById('nav-user-name');
  const userRoleEl = document.getElementById('nav-user-role');
  const loginLinkEl = document.getElementById('nav-login-link');
  const registerLinkEl = document.getElementById('nav-register-link');
  const logoutBtnEl = document.getElementById('nav-logout-btn');

  if (creatorMenuEl) {
    if (token && role === 'creator') {
      creatorMenuEl.classList.remove('hidden');
    } else {
      creatorMenuEl.classList.add('hidden');
    }
  }

  if (token) {
    if (userInfoEl) {
      userInfoEl.classList.remove('hidden');
      if (userNameEl) userNameEl.textContent = name || 'Pengguna';
      if (userRoleEl) {
        userRoleEl.textContent = role || 'user';
        userRoleEl.className = `role-badge ${role === 'creator' ? 'creator' : 'user'}`;
      }
    }
    if (loginLinkEl) loginLinkEl.classList.add('hidden');
    if (registerLinkEl) registerLinkEl.classList.add('hidden');
    if (logoutBtnEl) logoutBtnEl.classList.remove('hidden');
  } else {
    if (userInfoEl) userInfoEl.classList.add('hidden');
    if (loginLinkEl) loginLinkEl.classList.remove('hidden');
    if (registerLinkEl) registerLinkEl.classList.remove('hidden');
    if (logoutBtnEl) logoutBtnEl.classList.add('hidden');
  }

  if (logoutBtnEl && !logoutBtnEl.dataset.bound) {
    logoutBtnEl.dataset.bound = 'true';
    logoutBtnEl.addEventListener('click', logoutUser);
  }
}

/**
 * Route guard untuk halaman Creator Studio.
 * Mengalihkan ke login.html jika belum login atau bukan role creator.
 */
function requireCreatorAccess() {
  const token = getToken();
  const role = getUserRole();

  if (!token) {
    sessionStorage.setItem(
      'auth_flash_message',
      JSON.stringify({
        type: 'warning',
        text: 'Silakan login terlebih dahulu untuk mengakses Creator Studio.',
      })
    );
    window.location.replace('login.html');
    return false;
  }

  if (role !== 'creator') {
    sessionStorage.setItem(
      'auth_flash_message',
      JSON.stringify({
        type: 'error',
        text: 'Akses ditolak (403). Halaman Creator Studio hanya untuk akun Creator.',
      })
    );
    window.location.replace('login.html');
    return false;
  }

  return true;
}

/**
 * Menampilkan pesan flash (jika ada) dari redirect sebelumnya (mis. sesi berakhir / route guard).
 */
function consumeFlashMessage(alertElementId) {
  const raw = sessionStorage.getItem('auth_flash_message');
  if (!raw) return;

  sessionStorage.removeItem('auth_flash_message');
  try {
    const flash = JSON.parse(raw);
    if (flash?.text) {
      showAlert(alertElementId, flash.text, flash.type || 'info');
    }
  } catch {
    // Abaikan data flash yang tidak valid
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderNavigation();
});
