let currentPage = 1;
let currentSearch = '';
let mediaItemsCache = new Map();

async function getMedia(page = 1, title = '') {
  const listEl = document.getElementById('media-list');
  const statusEl = document.getElementById('status-message');
  const statusTextEl = document.getElementById('status-text');
  const emptyEl = document.getElementById('empty-state');
  const paginationEl = document.getElementById('pagination');

  currentPage = page;
  currentSearch = title.trim();

  hideAlert('page-alert');
  if (emptyEl) emptyEl.classList.add('hidden');
  if (statusEl) statusEl.classList.remove('hidden');
  if (statusTextEl) statusTextEl.textContent = 'Memuat katalog media dari server...';
  if (listEl) listEl.innerHTML = '';
  if (paginationEl) paginationEl.innerHTML = '';

  const params = new URLSearchParams({ page: String(page) });
  if (currentSearch) {
    params.set('title', currentSearch);
  }

  try {
    const result = await apiFetch(`/media?${params.toString()}`, { skipAuthRedirect: true });
    const items = Array.isArray(result?.data) ? result.data : [];
    mediaItemsCache = new Map(items.map((item) => [item.id, item]));

    if (items.length === 0) {
      if (emptyEl) emptyEl.classList.remove('hidden');
      return;
    }

    if (listEl) {
      listEl.innerHTML = items.map(renderMediaCard).join('');
      listEl.querySelectorAll('.media-card').forEach((card) => {
        card.addEventListener('click', (event) => {
          if (event.target.closest('a')) return;
          const id = Number(card.dataset.id);
          const item = mediaItemsCache.get(id);
          if (item) openMediaModal(item);
        });
      });
    }

    if (result?.meta) {
      renderPagination(result.meta);
    }
  } catch (error) {
    showAlert('page-alert', `Gagal memuat data media: ${error.message}`, 'error');
  } finally {
    if (statusEl) statusEl.classList.add('hidden');
  }
}

function renderMediaCard(media) {
  const title = escapeHtml(media.title);
  const category = escapeHtml(media.category || 'Media');
  const description = escapeHtml(media.description || 'Belum ada deskripsi untuk konten ini.');
  const coverUrl = sanitizeUrl(media.file_url);
  const metaText = media.episodes !== null && media.episodes !== undefined
    ? `${escapeHtml(media.episodes)} Episode`
    : escapeHtml(media.format || 'Digital');

  const coverHtml = coverUrl
    ? `<img src="${coverUrl}" alt="Cover ${title}" loading="lazy">`
    : `<div class="media-cover-placeholder">
         <span class="icon">${title.charAt(0).toUpperCase() || 'F'}</span>
         <span>${category}</span>
       </div>`;

  const fileLinkHtml = coverUrl
    ? `<a href="${coverUrl}" target="_blank" rel="noopener noreferrer" class="media-link">Lihat Cover</a>`
    : `<span>No Cover</span>`;

  return `
    <article class="media-card" data-id="${Number(media.id)}" tabindex="0" role="button" aria-label="Lihat detail ${title}">
      <div class="media-cover">
        ${coverHtml}
        <span class="media-category">${category}</span>
      </div>
      <div class="media-body">
        <h3 class="media-title">${title}</h3>
        <p class="media-desc">${description}</p>
        <div class="media-meta">
          <span>${metaText}</span>
          ${fileLinkHtml}
        </div>
      </div>
    </article>
  `;
}

function openMediaModal(media) {
  const modal = document.getElementById('media-modal');
  const modalBody = document.getElementById('modal-body');
  if (!modal || !modalBody) return;

  const title = escapeHtml(media.title);
  const category = escapeHtml(media.category || 'Media');
  const description = escapeHtml(media.description || 'Belum ada deskripsi untuk konten ini.');
  const coverUrl = sanitizeUrl(media.file_url);
  const episodesText = media.episodes !== null && media.episodes !== undefined
    ? `${escapeHtml(media.episodes)} Episode`
    : '-';
  const formatText = escapeHtml(media.format || '-');

  const coverHtml = coverUrl
    ? `<img src="${coverUrl}" alt="Cover ${title}" class="modal-cover">`
    : `<div class="modal-cover-placeholder">${title.charAt(0).toUpperCase() || 'F'}</div>`;

  const actionHtml = coverUrl
    ? `<a href="${coverUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">Buka Gambar Asli</a>`
    : '';

  modalBody.innerHTML = `
    ${coverHtml}
    <div class="modal-details">
      <span class="role-badge creator">${category}</span>
      <h2 id="modal-title">${title}</h2>
      <p>${description}</p>
      <div class="modal-meta">
        <span><strong>Episode:</strong> ${episodesText}</span>
        <span><strong>Format:</strong> ${formatText}</span>
      </div>
      <div class="modal-actions">
        ${actionHtml}
        <button type="button" id="modal-close-action" class="btn btn-secondary btn-sm">Tutup</button>
      </div>
    </div>
  `;

  modal.classList.remove('hidden');
  document.getElementById('modal-close-action')?.addEventListener('click', closeMediaModal);
}

function closeMediaModal() {
  const modal = document.getElementById('media-modal');
  if (modal) modal.classList.add('hidden');
}

function renderPagination(meta) {
  const paginationEl = document.getElementById('pagination');
  if (!paginationEl || meta.last_page <= 1) return;

  paginationEl.innerHTML = '';

  if (meta.current_page > 1) {
    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'btn btn-secondary btn-sm';
    prevBtn.textContent = 'Sebelumnya';
    prevBtn.addEventListener('click', () => getMedia(meta.current_page - 1, currentSearch));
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
    nextBtn.addEventListener('click', () => getMedia(meta.current_page + 1, currentSearch));
    paginationEl.appendChild(nextBtn);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  consumeFlashMessage('page-alert');

  const searchForm = document.getElementById('search-form');
  const searchInput = document.getElementById('search-input');
  const resetBtn = document.getElementById('reset-search-btn');

  if (searchForm) {
    searchForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const query = searchInput ? searchInput.value.trim() : '';
      if (resetBtn) {
        resetBtn.classList.toggle('hidden', !query);
      }
      getMedia(1, query);
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      resetBtn.classList.add('hidden');
      getMedia(1, '');
    });
  }

  document.getElementById('modal-close-btn')?.addEventListener('click', closeMediaModal);
  document.getElementById('modal-backdrop')?.addEventListener('click', closeMediaModal);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMediaModal();
  });

  getMedia(1);
});
