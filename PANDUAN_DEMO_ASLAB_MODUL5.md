# Panduan Demo Aslab — Modul 5 (FlipPlay REST API)

Folder `FlipPlay_Demo_Modul5` ini adalah project Laravel khusus **Demo Modul 5** (lanjutan dari API FlipPlay Modul 4) yang sudah dipisahkan agar mudah ditunjukkan ke aslab.

---

## 1. Cara Menjalankan Sebelum Demo
Buka terminal **Laragon** (agar menggunakan PHP >= 8.3 yang sudah memiliki ekstensi `sodium` & `gd`), lalu masuk ke folder ini:

```powershell
cd c:\Users\yaasmin\Downloads\FlipPlay_Demo_Modul5
php artisan serve
```

> Pastikan **MySQL** sudah menyala dengan database `flipplay_db` (migrasi Modul 5 & `CreatorSeeder` sudah dijalankan ke database tersebut). Jika ingin reset ulang database dari awal:
> ```powershell
> php artisan migrate:fresh --seed
> ```

---

## 2. File Khusus yang Ditambah / Diubah di Modul 5
Saat aslab minta melihat bagian kodenya, langsung tunjukkan file-file berikut:

### A. Autentikasi JWT
- `config/jwt.php` — konfigurasi JWT (TTL, algoritma `HS256`, blacklist enabled).
- `config/auth.php` — penambahan guard `api` dengan driver `jwt`.
- `app/Models/User.php` — implementasi interface `JWTSubject` (`getJWTIdentifier()`, `getJWTCustomClaims()`). Catatan penting: `'role'` **sengaja tidak** masuk `$fillable`.
- `app/Http/Controllers/AuthController.php` — method `register`, `login`, `me`, `logout` (memakai `auth('api')`).
- `app/Http/Requests/RegisterRequest.php` & `app/Http/Requests/LoginRequest.php` — validasi request auth.

### B. Middleware & Proteksi Route
- `routes/api.php` — pemisahan jelas **Public Route** vs **Protected Route** (`auth:api`) vs **Creator Studio** (`role:creator`).
- `bootstrap/app.php` — alias middleware `'role' => CheckRole::class` dan `shouldRenderJsonWhen` agar error API selalu JSON (`401`/`403`/`422`).

### C. Otorisasi Berbasis Role (RBAC) & Creator Studio
- `database/migrations/2026_12_07_000001_add_role_to_users_table.php` — kolom `role` dengan default `'user'`.
- `database/seeders/CreatorSeeder.php` — membuat akun `creator` (`creator@flipplay.test` / `password123`).
- `app/Http/Middleware/CheckRole.php` — mengecek `$user->role`, mengembalikan `403 Forbidden` jika tidak berhak.
- `app/Http/Resources/UserResource.php` — menampilkan field `role`.

### D. File Upload & CORS
- `database/migrations/2026_12_07_000002_add_file_path_to_media_table.php` — kolom `file_path` di tabel `media`.
- `app/Models/Media.php` — penambahan `file_path` di `$fillable`.
- `app/Http/Requests/StoreMediaRequest.php` — validasi `file_path` (`nullable|image|mimes:jpg,jpeg,png,webp|max:10240`).
- `app/Http/Controllers/MediaController.php` — simpan file ke disk `public` (`store('media', 'public')`), hapus file lama saat update/delete.
- `app/Http/Resources/MediaResource.php` — mengembalikan `file_path` dan `file_url` (`asset('storage/' . $this->file_path)`).
- `config/cors.php` — konfigurasi CORS untuk `/api/*`.

### E. Pengujian (Postman & PHPUnit)
- `FlipPlay_API_Modul5.postman_collection.json` — import file ini ke Postman.
- `tests/Feature/Modul5ApiTest.php` & `tests/Feature/FlipPlayApiTest.php` — automated feature tests.

---

## 3. Urutan Demo di Postman (Happy Path & Failure Path)
Import `FlipPlay_API_Modul5.postman_collection.json` ke Postman. Collection ini sudah punya script otomatis untuk menyimpan `{{userToken}}`, `{{creatorToken}}`, dan `{{createdMediaId}}`.

1. **Auth JWT**
   - Jalankan `1.1 POST Register User Baru (201)` → tunjukkan `role` otomatis `'user'`.
   - Jalankan `1.2 POST Register Kirim Role Creator` → tunjukkan meskipun body mengirim `"role": "creator"`, hasilnya tetap `'user'` (aman dari privilege escalation).
   - Jalankan `1.3 POST Register Gagal Validasi (422)`.
   - Jalankan `1.4 POST Login User Biasa (200)` → dapat `token` (tersimpan otomatis ke `{{userToken}}`).
   - Jalankan `1.6 POST Login Gagal Password Salah (401)`.
   - Jalankan `1.7 GET Auth Me - Dengan Token User (200)` vs `1.8 GET Auth Me - Tanpa Token (401)`.
2. **Public vs Protected Route**
   - Jalankan `2.1 GET Semua Media (Public - 200)` tanpa token → berhasil.
   - Jalankan `3.2 GET Daftar Users - Tanpa Token (401)` → ditolak.
   - Jalankan `3.1 GET Daftar Users - Dengan Token (200)` → berhasil.
3. **RBAC & Creator Studio (Role `user` ditolak, `creator` diizinkan)**
   - Jalankan folder `Failure Path`: `4.7` (tanpa token → `401`), `4.8` s/d `4.12` (pakai `{{userToken}}` → `403 Forbidden`).
   - Jalankan `1.5 POST Login Creator (Seeder) (200)` (`creator@flipplay.test` / `password123`) → tersimpan ke `{{creatorToken}}`.
   - Jalankan folder `Happy Path (Creator)`:
     - `4.1 GET Creator Studio - List Konten (200)`
     - `4.2 POST Creator Studio - Tambah Konten + Upload Gambar (201)` → pilih file gambar `.jpg/.png` di `file_path`, lalu klik `file_url` di respons untuk membuktikan gambar bisa dibuka langsung di browser!
     - `4.13 POST Validasi File Bukan Gambar (422)` → coba upload file `.txt`/`.pdf`/`.php`, tunjukkan validasi menolak.
     - `4.4 PATCH` / `4.5 POST (_method=PATCH)` → update data / ganti gambar.
     - `4.6 DELETE` → hapus konten (file gambar di `storage/app/public/media` ikut terhapus).
4. **Logout & Token Blacklist**
   - Jalankan `1.9 POST Logout User (200)`, lalu jalankan ulang `1.10 GET Auth Me Setelah Logout (401)` untuk membuktikan token yang sudah di-logout tidak bisa dipakai lagi.

---

## 4. Bekal Tanya-Jawab Aslab (Pemahaman 30%)
- **Kenapa pakai JWT, bukan session?** Karena REST API bersifat stateless; client (Postman/React/Mobile) mengirim token di header `Authorization: Bearer <token>` tanpa bergantung pada cookie session.
- **Bagaimana token logout diblokir padahal JWT stateless?** Package `jwt-auth` memasukkan token yang di-logout ke **blacklist** (disimpan di cache Laravel). Middleware `auth:api` memeriksa apakah signature valid, belum expired, dan tidak ada di blacklist.
- **Kenapa `role` tidak dimasukkan ke `$fillable`?** Untuk mencegah *mass assignment vulnerability* — agar user tidak bisa mendaftar sebagai `creator` hanya dengan menambahkan `"role": "creator"` di body JSON `register`.
- **Kenapa urutan middleware harus `auth:api` dulu baru `role:creator`?** Karena `CheckRole` membaca `auth('api')->user()->role`. Jika `role` dijalankan lebih dulu, user belum diautentikasi sehingga `auth('api')->user()` bernilai `null`.
- **Bedanya `401 Unauthorized` dan `403 Forbidden`?** `401` berarti belum login / token tidak valid (ditolak `auth:api`). `403` berarti sudah login, tetapi rolenya tidak punya izin (ditolak `CheckRole`).
- **Kenapa file disimpan di `storage/app/public` dan perlu `php artisan storage:link`?** File upload tidak disimpan di database (database hanya menyimpan `file_path`). `storage:link` membuat symbolic link `public/storage -> storage/app/public` agar gambar bisa diakses lewat URL publik tanpa memindahkan file dari `storage`.
