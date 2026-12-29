document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('register-form');
  const submitBtn = document.getElementById('register-submit-btn');

  if (!form) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFieldErrors(form);
    hideAlert('register-alert');

    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const password = form.password.value;

    submitBtn.disabled = true;
    submitBtn.textContent = 'Mendaftarkan...';

    try {
      await registerUser(name, email, password);

      sessionStorage.setItem(
        'auth_flash_message',
        JSON.stringify({
          type: 'success',
          text: 'Registrasi berhasil! Silakan login dengan akun baru kamu.',
        })
      );

      window.location.href = 'login.html';
    } catch (error) {
      if (error.status === 422 && error.body?.errors) {
        showFieldErrors(form, error.body.errors);
        showAlert('register-alert', 'Terdapat data yang tidak valid. Periksa pesan pada setiap field.', 'error');
      } else {
        showAlert('register-alert', error.message || 'Gagal melakukan registrasi.', 'error');
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Daftar';
    }
  });
});
