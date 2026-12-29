/**
 * Konfigurasi terpusat FlipPlay Frontend.
 * Saat deploy ke production, cukup ubah API_BASE_URL di sini
 * (atau inject lewat environment variable build tool jika memakai Vite).
 */
const API_BASE_URL = window.FLIPPLAY_API_BASE_URL || 'http://127.0.0.1:8000/api';
