document.addEventListener('DOMContentLoaded', () => {
  consumeFlashMessage('login-alert');

  const form = document.getElementById('login-form');
  const submitBtn = document.getElementById('login-submit-btn');

  if (!form) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFieldErrors(form);
    hideAlert('login-alert');

    const email = form.email.value.trim();
    const password = form.password.value;

    submitBtn.disabled = true;
    submitBtn.textContent = 'Memproses login...';

    try {
      const result = await loginUser(email, password);
      const role = result.user?.role;

      sessionStorage.setItem(
        'auth_flash_message',
        JSON.stringify({
          type: 'success',
          text: `Selamat datang, ${result.user?.name || 'Pengguna'}! Kamu login sebagai ${role}.`,
        })
      );

      window.location.href = 'index.html';
    } catch (error) {
      if (error.status === 422 && error.body?.errors) {
        showFieldErrors(form, error.body.errors);
        showAlert('login-alert', 'Periksa kembali input email dan password kamu.', 'error');
      } else if (error.status === 401) {
        showAlert('login-alert', 'Email atau password salah.', 'error');
      } else {
        showAlert('login-alert', error.message || 'Gagal melakukan login.', 'error');
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Login';
    }
  });
});
