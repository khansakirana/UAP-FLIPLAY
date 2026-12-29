let studioPage = 1;
let studioItemsCache = new Map();

async function getCreatorMedia(page = 1) {
  const tbody = document.getElementById('studio-media-body');
  const statusEl = document.getElementById('studio-status');
  const statusTextEl = document.getElementById('studio-status-text');
  const emptyEl = document.getElementById('studio-empty');
  const countEl = document.getElementById('studio-count');
  const paginationEl = document.getElementById('studio-pagination');

  studioPage = page;
  if (emptyEl) emptyEl.classList.add('hidden');
  if (statusEl) statusEl.classList.remove('hidden');
  if (statusTextEl) statusTextEl.textContent = 'Memuat konten Creator Studio...';
  if (tbody) tbody.innerHTML = '';
  if (paginationEl) paginationEl.innerHTML = '';

  try {
    const result = await apiFetch(`/creator/media?page=${page}`);
    const items = Array.isArray(result?.data) ? result.data : [];

    studioItemsCache = new Map(items.map((item) => [item.id, item]));

    if (countEl) {
      const total = result?.meta?.total ?? items.length;
      countEl.textContent = `${total} item`;
    }

    if (items.length === 0) {
      if (emptyEl) emptyEl.classList.remove('hidden');
      return;
    }

    if (tbody) {
      tbody.innerHTML = items.map(renderStudioRow).join('');
      bindRowActions(tbody);
    }

    if (result?.meta) {
      renderStudioPagination(result.meta);
    }
  } catch (error) {
    if (error.status === 403) {
      showAlert(
        'studio-alert',
        'Akses ditolak (403 Forbidden). Kamu tidak memiliki izin Creator untuk mengakses data Creator Studio.',
        'error'
      );
    } else if (error.status !== 401) {
      showAlert('studio-alert', `Gagal memuat konten Creator Studio: ${error.message}`, 'error');
    }
  } finally {
    if (statusEl) statusEl.classList.add('hidden');
  }
}

function renderStudioRow(media) {
  const id = Number(media.id);
  const title = escapeHtml(media.title);
  const category = escapeHtml(media.category || '-');
  const coverUrl = sanitizeUrl(media.file_url);
  const detailParts = [];

  if (media.episodes !== null && media.episodes !== undefined) {
    detailParts.push(`${escapeHtml(media.episodes)} ep`);
  }
  if (media.format) {
    detailParts.push(escapeHtml(media.format));
  }
  const detailText = detailParts.length > 0 ? detailParts.join(' • ') : '-';

  const thumbHtml = coverUrl
    ? `<a href="${coverUrl}" target="_blank" rel="noopener noreferrer" title="Buka file gambar">
         <img src="${coverUrl}" alt="${title}" class="thumb">
       </a>`
    : `<div class="thumb-placeholder">No Img</div>`;

  return `
    <tr>
      <td>${thumbHtml}</td>
      <td>
        <strong>${title}</strong>
        ${coverUrl ? `<div><a href="${coverUrl}" target="_blank" rel="noopener noreferrer" class="media-link">URL File</a></div>` : ''}
      </td>
      <td>${category}</td>
      <td>${detailText}</td>
      <td>
        <div class="studio-actions">
          <button type="button" class="btn btn-secondary btn-sm btn-edit" data-id="${id}">Edit</button>
          <button type="button" class="btn btn-danger btn-sm btn-delete" data-id="${id}">Hapus</button>
        </div>
      </td>
    </tr>
  `;
}

function bindRowActions(container) {
  container.querySelectorAll('.btn-edit').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.id);
      const media = studioItemsCache.get(id);
      if (media) {
        startEditMedia(media);
      }
    });
  });

  container.querySelectorAll('.btn-delete').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.id);
      deleteMedia(id, btn);
    });
  });
}

function renderStudioPagination(meta) {
  const paginationEl = document.getElementById('studio-pagination');
  if (!paginationEl || meta.last_page <= 1) return;

  paginationEl.innerHTML = '';

  if (meta.current_page > 1) {
    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'btn btn-secondary btn-sm';
    prevBtn.textContent = 'Sebelumnya';
    prevBtn.addEventListener('click', () => getCreatorMedia(meta.current_page - 1));
    paginationEl.appendChild(prevBtn);
  }

  const info = document.createElement('span');
  info.className = 'pagination-info';
  info.textContent = `Halaman ${meta.current_page} dari ${meta.last_page}`;
  paginationEl.appendChild(info);

  if (meta.current_page < meta.last_page) {
    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'btn btn-secondary btn-sm';
    nextBtn.textContent = 'Berikutnya';
    nextBtn.addEventListener('click', () => getCreatorMedia(meta.current_page + 1));
    paginationEl.appendChild(nextBtn);
  }
}

function startEditMedia(media) {
  const form = document.getElementById('media-form');
  const formTitle = document.getElementById('form-title');
  const submitBtn = document.getElementById('media-submit-btn');
  const cancelBtn = document.getElementById('cancel-edit-btn');
  const editingIdInput = document.getElementById('editing-id');

  clearFieldErrors(form);
  hideAlert('studio-alert');

  editingIdInput.value = String(media.id);
  form.title.value = media.title || '';
  form.category.value = media.category || '';
  form.episodes.value = media.episodes ?? '';
  form.format.value = media.format || '';
  form.description.value = media.description || '';
  form.file_path.value = '';

  const coverUrl = sanitizeUrl(media.file_url);
  updatePreview(coverUrl);

  formTitle.textContent = `Edit Konten #${media.id}`;
  submitBtn.textContent = 'Perbarui Konten';
  cancelBtn.classList.remove('hidden');

  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function resetMediaForm() {
  const form = document.getElementById('media-form');
  const formTitle = document.getElementById('form-title');
  const submitBtn = document.getElementById('media-submit-btn');
  const cancelBtn = document.getElementById('cancel-edit-btn');
  const editingIdInput = document.getElementById('editing-id');

  form.reset();
  clearFieldErrors(form);
  editingIdInput.value = '';
  updatePreview('');

  formTitle.textContent = 'Tambah Konten Baru';
  submitBtn.textContent = 'Simpan Konten';
  cancelBtn.classList.add('hidden');
}

function updatePreview(src) {
  const previewWrap = document.getElementById('image-preview');
  const previewImg = document.getElementById('image-preview-img');
  if (!previewWrap || !previewImg) return;

  if (src) {
    previewImg.src = src;
    previewWrap.classList.remove('hidden');
  } else {
    previewImg.src = '';
    previewWrap.classList.add('hidden');
  }
}

async function submitMediaForm(event) {
  event.preventDefault();
  const form = event.target;
  const submitBtn = document.getElementById('media-submit-btn');
  const editingId = document.getElementById('editing-id').value;
  const isEditing = Boolean(editingId);

  clearFieldErrors(form);
  hideAlert('studio-alert');

  const formData = new FormData(form);

  // Hapus file_path kosong agar tidak gagal validasi image saat tidak memilih file
  const fileInput = form.querySelector('#file_path');
  if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
    formData.delete('file_path');
  }

  // Method spoofing untuk PATCH multipart/form-data di Laravel
  let endpoint = '/creator/media';
  if (isEditing) {
    endpoint = `/creator/media/${editingId}`;
    formData.append('_method', 'PATCH');
  }

  submitBtn.disabled = true;
  submitBtn.textContent = isEditing ? 'Memperbarui...' : 'Menyimpan...';

  try {
    await apiFetch(endpoint, {
      method: 'POST',
      body: formData,
    });

    resetMediaForm();
    showAlert(
      'studio-alert',
      isEditing ? 'Konten berhasil diperbarui!' : 'Konten baru berhasil ditambahkan dan tampil di katalog!',
      'success'
    );
    await getCreatorMedia(isEditing ? studioPage : 1);
  } catch (error) {
    if (error.status === 422 && error.body?.errors) {
      showFieldErrors(form, error.body.errors);
      showAlert('studio-alert', 'Data tidak valid. Periksa pesan error pada setiap field form.', 'error');
    } else if (error.status === 403) {
      showAlert(
        'studio-alert',
        'Akses ditolak (403 Forbidden). Hanya role Creator yang boleh menambah atau mengubah konten.',
        'error'
      );
    } else if (error.status !== 401) {
      showAlert('studio-alert', `Gagal menyimpan konten: ${error.message}`, 'error');
    }
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = document.getElementById('editing-id').value ? 'Perbarui Konten' : 'Simpan Konten';
  }
}

async function deleteMedia(mediaId, buttonEl) {
  const confirmed = confirm('Yakin ingin menghapus konten ini? Tindakan ini tidak bisa dibatalkan.');
  if (!confirmed) return;

  hideAlert('studio-alert');
  if (buttonEl) {
    buttonEl.disabled = true;
    buttonEl.textContent = 'Menghapus...';
  }

  try {
    await apiFetch(`/creator/media/${mediaId}`, { method: 'DELETE' });
    showAlert('studio-alert', 'Konten berhasil dihapus.', 'success');

    if (document.getElementById('editing-id').value === String(mediaId)) {
      resetMediaForm();
    }

    await getCreatorMedia(studioPage);
  } catch (error) {
    if (error.status === 403) {
      showAlert(
        'studio-alert',
        'Akses ditolak (403 Forbidden). Hanya role Creator yang boleh menghapus konten.',
        'error'
      );
    } else if (error.status === 404) {
      showAlert('studio-alert', 'Konten tidak ditemukan (mungkin sudah dihapus sebelumnya).', 'warning');
      await getCreatorMedia(studioPage);
    } else if (error.status !== 401) {
      showAlert('studio-alert', `Gagal menghapus konten: ${error.message}`, 'error');
    }
  } finally {
    if (buttonEl) {
      buttonEl.disabled = false;
      buttonEl.textContent = 'Hapus';
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  // Route guard: redirect ke login.html jika belum login atau bukan role creator
  if (!requireCreatorAccess()) {
    return;
  }

  const form = document.getElementById('media-form');
  const cancelBtn = document.getElementById('cancel-edit-btn');
  const refreshBtn = document.getElementById('refresh-studio-btn');
  const fileInput = document.getElementById('file_path');

  if (form) {
    form.addEventListener('submit', submitMediaForm);
  }

  if (cancelBtn) {
    cancelBtn.addEventListener('click', resetMediaForm);
  }

  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => getCreatorMedia(studioPage));
  }

  if (fileInput) {
    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (!file) {
        updatePreview('');
        return;
      }
      const objectUrl = URL.createObjectURL(file);
      updatePreview(objectUrl);
    });
  }

  getCreatorMedia(1);
});
