# Dokumentasi Pengerjaan Proyek AgriSense (Jalur B: Laravel + Inertia.js + React + HMVC)

Dokumen ini mencatat alur pengerjaan proyek **AgriSense** (*Monitoring Sensor Pertanian Kabupaten Bandung*) secara kronologis dari tahap inisialisasi hingga finalisasi tampilan dan pengujian. Setiap langkah memuat perintah terminal, daftar file yang dibuat/diubah, cuplikan kode aktual dari file proyek, serta alasan keputusan desain.

---

## Langkah 1: Inisialisasi Project Laravel, Starter Kit React, `nwidart/laravel-modules`, dan Resolve Halaman Inertia

### Perintah Terminal
```powershell
# Inisialisasi Laravel + React Starter Kit + Fortify + Pest + MySQL
laravel new agrisense --react --pest --database=mysql --no-node --no-boost --no-interaction
npm install

# Membuat database MySQL
mysql -u root -e "DROP DATABASE IF EXISTS agrisense; CREATE DATABASE agrisense CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
php artisan migrate

# Instalasi nwidart/laravel-modules & autoloading
composer config allow-plugins.wikimedia/composer-merge-plugin true
composer require nwidart/laravel-modules --no-interaction
composer dump-autoload

# Membuat dua module HMVC dan memverifikasi status
php artisan module:make Sensor Laporan
php artisan module:list
```

*(Catatan teknis: Karena direktori workspace `d:\agrisense` sudah ada dalam keadaan kosong, `laravel new` dijalankan ke folder sementara lalu dipindahkan ke root `d:\agrisense`, menghasilkan struktur identik dengan `laravel new agrisense`.)*

### Daftar File yang Dibuat / Diubah
- `.env` — konfigurasi `DB_CONNECTION=mysql` dan `DB_DATABASE=agrisense` (kredensial Laragon default `root` tanpa password).
- `composer.json` — penambahan `nwidart/laravel-modules`, `extra.merge-plugin.include`, dan izin `wikimedia/composer-merge-plugin`.
- `modules_statuses.json` — status aktif module `Sensor` dan `Laporan`.
- `Modules/Sensor/` dan `Modules/Laporan/` — struktur HMVC lengkap (controller, model, migration, routes, views, `resources/js/pages`).
- `resources/js/app.tsx` — resolver komponen Inertia untuk module (`NamaModul::halaman`).
- `resources/views/app.blade.php` — pemetaan path `@vite(...)` agar mendukung komponen module.

### Cuplikan Kode & Penjelasan

**`composer.json`** — mengaktifkan `wikimedia/composer-merge-plugin` agar `composer.json` di dalam setiap module otomatis digabung saat `composer dump-autoload`:
```json
        "merge-plugin": {
            "include": [
                "Modules/*/composer.json"
            ]
        }
    },
    "config": {
        "optimize-autoloader": true,
        "preferred-install": "dist",
        "sort-packages": true,
        "allow-plugins": {
            "pestphp/pest-plugin": true,
            "php-http/discovery": true,
            "wikimedia/composer-merge-plugin": true
        }
    },
```

**`resources/js/app.tsx`** — mengatur `resolve` Inertia supaya `Inertia::render('Sensor::index')` memuat file dari `Modules/Sensor/resources/js/pages/index.tsx`, sementara halaman biasa tetap dimuat dari `resources/js/pages/`:
```tsx
    resolve: (name) => {
        const pages = import.meta.glob<{ default: React.ComponentType }>([
            './pages/**/*.tsx',
            '../../Modules/*/resources/js/pages/**/*.tsx',
        ]);

        if (name.includes('::')) {
            const [module, page] = name.split('::');

            return resolvePageComponent(
                `../../Modules/${module}/resources/js/pages/${page}.tsx`,
                pages,
            ) as Promise<any>;
        }

        return resolvePageComponent(`./pages/${name}.tsx`, pages) as Promise<any>;
    },
```

**`resources/views/app.blade.php`** — menyesuaikan direktif `@vite` agar ketika Inertia merender komponen `NamaModul::halaman`, Blade memetakan entry ke `Modules/NamaModul/resources/js/pages/halaman.tsx` sehingga tidak memicu `ViteException`:
```php
        @php
            $component = $page['component'];
            $componentPath = str_contains($component, '::')
                ? (function (string $name): string {
                    [$module, $pageName] = explode('::', $name, 2);

                    return "Modules/{$module}/resources/js/pages/{$pageName}.tsx";
                })($component)
                : "resources/js/pages/{$component}.tsx";
        @endphp
        @vite(['resources/css/app.css', 'resources/js/app.tsx', $componentPath])
```

### Keputusan Desain
- Konfigurasi `merge-plugin` dan resolver `NamaModul::halaman` di `resources/js/app.tsx` mengikuti pola project referensi Modul 9 sehingga setiap module tetap mandiri namun berbagi bundle Vite utama.

---

## Langkah 2: Autentikasi (Fortify), Role Pengguna, Seeder, dan Dashboard Terpisah

### Perintah Terminal
```powershell
php artisan make:migration add_role_to_users_table --table=users
php artisan make:seeder UserSeeder
php artisan migrate
php artisan db:seed
```

### Daftar File yang Dibuat / Diubah
- `database/migrations/2026_12_16_102751_add_role_to_users_table.php` — menambah kolom `role` pada tabel `users`.
- `app/Models/User.php` — menambah `role` ke `$fillable` serta helper `isAdmin()`, `isPetani()`, dan `hasRole()`.
- `app/Actions/Fortify/CreateNewUser.php` — memaksa akun hasil self-register mendapat role `'petani'`.
- `database/seeders/UserSeeder.php` & `database/seeders/DatabaseSeeder.php` — akun seed `admin@agrisense.test` dan `petani@agrisense.test`.
- `app/Http/Middleware/HandleInertiaRequests.php` — membagikan `auth.user`, `auth.role`, dan `flash` ke React.
- `resources/js/types/auth.ts` — memperbarui tipe TypeScript `User` dan `Auth`.
- `app/Http/Controllers/AdminDashboardController.php` & `resources/js/pages/admin/dashboard.tsx` — dashboard khusus admin.
- `app/Http/Controllers/PetaniDashboardController.php` & `resources/js/pages/petani/dashboard.tsx` — dashboard khusus petani.
- `routes/web.php` — pengalihan `/dashboard` berdasarkan role ke `/admin/dashboard` atau `/petani/dashboard`.

### Cuplikan Kode & Penjelasan

**`database/migrations/2026_12_16_102751_add_role_to_users_table.php`** — menambahkan kolom `role` bertipe `enum('admin', 'petani')` dengan nilai default `'petani'` tanpa mengubah migration bawaan starter kit:
```php
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->enum('role', ['admin', 'petani'])->default('petani')->after('email');
        });
    }
```

**`app/Models/User.php`** — menyediakan method pengecekan role yang bersih agar middleware dan controller tidak perlu membandingkan string secara berulang:
```php
#[Fillable(['name', 'email', 'password', 'role'])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable implements MustVerifyEmail, PasskeyUser
{
    // ...
    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }

    public function isPetani(): bool
    {
        return $this->role === 'petani';
    }

    public function hasRole(string ...$roles): bool
    {
        return in_array($this->role, $roles, true);
    }
```

**`app/Actions/Fortify/CreateNewUser.php`** — memastikan setiap pendaftaran mandiri melalui Fortify otomatis ditetapkan sebagai `'petani'`:
```php
        return User::create([
            'name' => $input['name'],
            'email' => $input['email'],
            'password' => $input['password'],
            'role' => 'petani',
        ]);
```

**`database/seeders/UserSeeder.php`** — menggunakan `updateOrCreate` agar idempoten saat dijalankan berulang kali:
```php
        User::updateOrCreate(
            ['email' => 'admin@agrisense.test'],
            [
                'name' => 'Admin AgriSense',
                'password' => 'password',
                'role' => 'admin',
                'email_verified_at' => now(),
            ],
        );

        User::updateOrCreate(
            ['email' => 'petani@agrisense.test'],
            [
                'name' => 'Petani AgriSense',
                'password' => 'password',
                'role' => 'petani',
                'email_verified_at' => now(),
            ],
        );
```

**`app/Http/Middleware/HandleInertiaRequests.php`** — mengirim informasi `role` dan pesan `flash` ke seluruh halaman React via shared props:
```php
            'auth' => [
                'user' => $request->user(),
                'role' => $request->user()?->role,
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
```

**`routes/web.php`** — memisahkan route dashboard admin dan petani secara eksplisit:
```php
Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', function (Request $request) {
        return $request->user()->isAdmin()
            ? redirect()->route('admin.dashboard')
            : redirect()->route('petani.dashboard');
    })->name('dashboard');

    Route::get('admin/dashboard', AdminDashboardController::class)
        ->middleware('role:admin')
        ->name('admin.dashboard');

    Route::get('petani/dashboard', PetaniDashboardController::class)
        ->middleware('role:petani')
        ->name('petani.dashboard');
});
```

### Keputusan Desain
- Fitur autentikasi (Fortify + `CreateNewUser`) dipertahankan di `app/` sesuai struktur bawaan starter kit, sedangkan fitur bisnis domain pertanian dipisahkan ke dalam `Modules/Sensor` dan `Modules/Laporan`.
- Pada tahap awal sebelum model `Sensor` dan `Laporan` dibuat, `AdminDashboardController` dan `PetaniDashboardController` memakai nilai/daftar dummy, lalu disambungkan ke query Eloquent asli pada Langkah 4 dan 5.

---

## Langkah 3: Middleware `role`, Proteksi Route, Error 403, dan Pengujian Akses

### Perintah Terminal
```powershell
php artisan test tests/Feature/RoleAccessTest.php
```

### Daftar File yang Dibuat / Diubah
- `app/Http/Middleware/EnsureUserHasRole.php` — middleware pengecekan role dengan respons `403`.
- `bootstrap/app.php` — pendaftaran alias middleware `'role'`.
- `Modules/Sensor/routes/web.php` — proteksi `auth`, `verified`, dan `role:admin` untuk route mutasi sensor.
- `Modules/Laporan/routes/web.php` — proteksi `auth`, `verified`, dan `role:admin,petani`.
- `resources/js/components/app-sidebar.tsx` — menyembunyikan menu admin dari petani.
- `tests/Feature/RoleAccessTest.php` — pengujian Pest untuk register default petani, redirect dashboard, dan respons `403`.

### Cuplikan Kode & Penjelasan

**`app/Http/Middleware/EnsureUserHasRole.php`** — memeriksa apakah user login dan memiliki salah satu role yang diizinkan; jika tidak, langsung memanggil `abort(403)` agar Laravel menampilkan halaman error 403 standar:
```php
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if ($user === null || ! $user->hasRole(...$roles)) {
            abort(403, 'Anda tidak memiliki hak akses ke halaman ini.');
        }

        return $next($request);
    }
```

**`bootstrap/app.php`** — mendaftarkan alias `'role'` pada konfigurasi middleware aplikasi:
```php
        $middleware->alias([
            'role' => EnsureUserHasRole::class,
        ]);
```

**`Modules/Sensor/routes/web.php`** — menempatkan route `sensors/create` sebelum wildcard `sensors/{sensor}` agar segmen `create` tidak tertangkap sebagai parameter `{sensor}`, sekaligus mengunci seluruh operasi tulis khusus untuk `role:admin`:
```php
Route::middleware(['auth', 'verified'])->group(function () {
    // Admin-only sensor management routes (registered before {sensor} wildcard)
    Route::middleware('role:admin')->group(function () {
        Route::get('sensors/create', [SensorController::class, 'create'])->name('sensor.create');
        Route::post('sensors', [SensorController::class, 'store'])->name('sensor.store');
        Route::get('sensors/{sensor}/edit', [SensorController::class, 'edit'])->name('sensor.edit');
        Route::put('sensors/{sensor}', [SensorController::class, 'update'])->name('sensor.update');
        Route::patch('sensors/{sensor}', [SensorController::class, 'update']);
        Route::delete('sensors/{sensor}', [SensorController::class, 'destroy'])->name('sensor.destroy');
    });

    // Viewable by both admin and petani
    Route::middleware('role:admin,petani')->group(function () {
        Route::get('sensors', [SensorController::class, 'index'])->name('sensor.index');
        Route::get('sensors/{sensor}', [SensorController::class, 'show'])->name('sensor.show');
    });
});
```

### Keputusan Desain
- Penjagaan hak akses diterapkan berlapis: di sisi frontend React menu/tombol khusus admin disembunyikan dengan conditional render (`isAdmin && ...`), sementara di sisi server setiap endpoint tetap dilindungi middleware `role` dan pengecekan kepemilikan agar akses langsung via URL tetap tertolak `403`.

---

## Langkah 4: Implementasi Modul `Sensor` (CRUD Inertia, Pencarian, Pagination)

### Perintah Terminal
```powershell
php artisan module:make-model Sensor -m Sensor
php artisan module:make-request SensorRequest Sensor
php artisan migrate
php artisan test tests/Feature/SensorCrudTest.php
```

### Daftar File yang Dibuat / Diubah
- `Modules/Sensor/database/migrations/2026_12_16_103234_create_sensors_table.php` — skema tabel `sensors`.
- `Modules/Sensor/app/Models/Sensor.php` — model Eloquent `Sensor`.
- `Modules/Sensor/app/Http/Requests/SensorRequest.php` — Form Request untuk validasi dan otorisasi `admin`.
- `Modules/Sensor/app/Http/Controllers/SensorController.php` — CRUD penuh dengan pencarian dan pagination 10 item/halaman.
- `Modules/Sensor/resources/js/pages/index.tsx` — daftar sensor, search bar, pagination, tombol aksi berbasis role, dan modal konfirmasi hapus.
- `Modules/Sensor/resources/js/pages/create.tsx` & `edit.tsx` — form tambah dan edit sensor dengan `useForm()` Inertia.
- `Modules/Sensor/resources/js/pages/show.tsx` — halaman detail sensor.
- `app/Http/Controllers/AdminDashboardController.php` — menyambungkan `totalSensors` ke `Sensor::count()`.
- `tests/Feature/SensorCrudTest.php` — pengujian Pest untuk CRUD sensor, search, pagination, dan proteksi role.

### Cuplikan Kode & Penjelasan

**`Modules/Sensor/database/migrations/2026_12_16_103234_create_sensors_table.php`** — mendefinisikan kolom `nama_sensor`, `jenis_sensor`, `lokasi_lahan`, `deskripsi` (nullable), dan `ambang_batas` (integer nullable):
```php
        Schema::create('sensors', function (Blueprint $table) {
            $table->id();
            $table->string('nama_sensor');
            $table->string('jenis_sensor');
            $table->string('lokasi_lahan');
            $table->text('deskripsi')->nullable();
            $table->integer('ambang_batas')->nullable();
            $table->timestamps();
        });
```

**`Modules/Sensor/app/Http/Controllers/SensorController.php`** — menangani pencarian pada kolom `nama_sensor` atau `jenis_sensor` dan pagination 10 data per halaman dengan `withQueryString()` agar parameter pencarian tetap terbawa saat berpindah halaman:
```php
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));

        $sensors = Sensor::query()
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($subQuery) use ($search) {
                    $subQuery->where('nama_sensor', 'like', "%{$search}%")
                        ->orWhere('jenis_sensor', 'like', "%{$search}%");
                });
            })
            ->latest('id')
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('Sensor::index', [
            'sensors' => $sensors,
            'filters' => [
                'search' => $search,
            ],
        ]);
    }
```

**`Modules/Sensor/resources/js/pages/create.tsx`** — form tambah sensor memanfaatkan hook `useForm()` dari `@inertiajs/react` untuk mengelola state input, status `processing`, dan `errors` validasi server:
```tsx
    const { data, setData, post, processing, errors } = useForm({
        nama_sensor: '',
        jenis_sensor: '',
        lokasi_lahan: '',
        deskripsi: '',
        ambang_batas: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/sensors');
    };
```

**`Modules/Sensor/resources/js/pages/index.tsx`** — penghapusan sensor tidak langsung dijalankan saat tombol ditekan, melainkan membuka komponen `Dialog` konfirmasi terlebih dahulu sebelum memanggil `router.delete()`:
```tsx
    const confirmDelete = () => {
        if (!sensorToDelete) return;
        setDeleting(true);
        router.delete(`/sensors/${sensorToDelete.id}`, {
            onFinish: () => {
                setDeleting(false);
                setSensorToDelete(null);
            },
        });
    };
```

---

## Langkah 5: Implementasi Modul `Laporan` (Relasi, Upload Storage, dan CRUD AJAX `fetch()`)

### Perintah Terminal
```powershell
php artisan module:make-model Laporan -m Laporan
php artisan module:make-request LaporanRequest Laporan
php artisan migrate
php artisan storage:link
php artisan test tests/Feature/LaporanAjaxCrudTest.php
```

### Daftar File yang Dibuat / Diubah
- `Modules/Laporan/database/migrations/2026_12_16_103542_create_laporans_table.php` — skema tabel `laporans` dengan foreign key ke `users` dan `sensors`.
- `Modules/Laporan/app/Models/Laporan.php` — relasi `belongsTo(User)`, `belongsTo(Sensor)`, dan accessor `file_url`.
- `app/Models/User.php` & `Modules/Sensor/app/Models/Sensor.php` — penambahan relasi balik `hasMany(Laporan)`.
- `Modules/Laporan/app/Http/Requests/LaporanRequest.php` — validasi `sensor_id`, `deskripsi_laporan`, dan `file_bukti`.
- `Modules/Laporan/app/Http/Controllers/LaporanController.php` — endpoint JSON untuk operasi AJAX CRUD, manajemen file di disk `public`, serta pembatasan kepemilikan petani vs akses admin.
- `resources/views/app.blade.php` — penambahan `<meta name="csrf-token" content="{{ csrf_token() }}">`.
- `Modules/Laporan/resources/js/pages/index.tsx` — antarmuka React dengan `useState`, `fetch()`, dan `FormData` tanpa refresh halaman.
- `app/Http/Controllers/AdminDashboardController.php` & `app/Http/Controllers/PetaniDashboardController.php` — menyambungkan dashboard ke query asli `Laporan`.
- `resources/js/pages/petani/dashboard.tsx` — menyesuaikan daftar laporan petani dengan struktur data model `Laporan`.
- `tests/Feature/LaporanAjaxCrudTest.php` — pengujian Pest untuk AJAX CRUD, upload/hapus file, validasi, kepemilikan, dan dashboard.

### Cuplikan Kode & Penjelasan

**`Modules/Laporan/app/Models/Laporan.php`** — mendefinisikan relasi ke `User` dan `Sensor` serta accessor `file_url` yang otomatis disertakan saat model di-serialize menjadi JSON:
```php
    protected $appends = [
        'file_url',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function sensor(): BelongsTo
    {
        return $this->belongsTo(Sensor::class);
    }

    protected function fileUrl(): Attribute
    {
        return Attribute::make(
            get: fn (): ?string => $this->file_bukti
                ? Storage::disk('public')->url($this->file_bukti)
                : null,
        );
    }
```

**`Modules/Laporan/app/Http/Controllers/LaporanController.php`** — menyimpan file bukti ke `storage/app/public/laporans` dan mengembalikan JSON (`201 Created`) saat laporan dibuat; pada `update` dan `destroy`, kepemilikan `user_id` diperiksa dan file lama dihapus dari storage:
```php
        if ($request->hasFile('file_bukti')) {
            $file = $request->file('file_bukti');
            $fileBukti = $file->store('laporans', 'public');
            $namaFile = $file->getClientOriginalName();
        }

        $laporan = Laporan::create([
            'user_id' => $request->user()->id,
            'sensor_id' => $validated['sensor_id'],
            'deskripsi_laporan' => $validated['deskripsi_laporan'],
            'file_bukti' => $fileBukti,
            'nama_file' => $namaFile,
        ]);

        $laporan->load([
            'user:id,name',
            'sensor:id,nama_sensor,jenis_sensor,lokasi_lahan',
        ]);

        return response()->json([
            'message' => 'Laporan berhasil ditambahkan.',
            'laporan' => $laporan,
        ], 201);
```

**`Modules/Laporan/resources/js/pages/index.tsx`** — mengirim `FormData` lewat `fetch()` disertai header `X-CSRF-TOKEN` dari meta tag; saat mode edit, `_method = PUT` disisipkan agar PHP dapat mem-parsing `multipart/form-data` dan Laravel mengarahkannya ke `update()`:
```tsx
        const formData = new FormData();
        formData.append('sensor_id', sensorId);
        formData.append('deskripsi_laporan', deskripsiLaporan);
        if (fileBukti) {
            formData.append('file_bukti', fileBukti);
        }
        if (editingId !== null) {
            formData.append('_method', 'PUT');
        }

        const url = editingId !== null ? `/laporans/${editingId}` : '/laporans';

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: formData,
            });
```

**`app/Http/Controllers/AdminDashboardController.php` & `PetaniDashboardController.php`** — kedua dashboard kini menggunakan data asli dari database:
```php
// AdminDashboardController
        return Inertia::render('admin/dashboard', [
            'totalSensors' => Sensor::count(),
            'totalLaporan' => Laporan::count(),
        ]);

// PetaniDashboardController
        $myReports = Laporan::query()
            ->with('sensor:id,nama_sensor,jenis_sensor,lokasi_lahan')
            ->where('user_id', $user->id)
            ->latest()
            ->get();
```

### Keputusan Desain
- Modul `Laporan` memakai `fetch()` + `FormData` dan `useState` (bukan Inertia form) sesuai spesifikasi tugas agar daftar laporan langsung ter-update di memori tanpa reload halaman penuh.
- File `multipart/form-data` pada request edit dikirim dengan method `POST` dan field `_method=PUT` karena PHP tidak mem-parsing body `multipart/form-data` pada method HTTP `PUT` secara langsung.

---

## Langkah 6: Penguatan Validasi & Pesan Error/Sukses

### Perintah Terminal
```powershell
php artisan test tests/Feature/SensorCrudTest.php tests/Feature/LaporanAjaxCrudTest.php
```

### Daftar File yang Diubah
- `Modules/Sensor/app/Http/Requests/SensorRequest.php` — melengkapi seluruh pesan error custom berbahasa Indonesia (`messages()`).
- `Modules/Laporan/app/Http/Requests/LaporanRequest.php` — mewajibkan `file_bukti` saat create (`nullable` saat update) beserta pesan error bahasa Indonesia.
- `Modules/Sensor/resources/js/pages/create.tsx`, `edit.tsx`, dan `Modules/Laporan/resources/js/pages/index.tsx` — menambahkan `noValidate` pada `<form>` agar validasi server dan `<InputError>` per field selalu tampil konsisten.
- `tests/Feature/LaporanAjaxCrudTest.php` — menambahkan assertion pesan validasi bahasa Indonesia.

### Cuplikan Kode & Penjelasan

**`Modules/Laporan/app/Http/Requests/LaporanRequest.php`** — membedakan aturan `file_bukti` antara pembuatan laporan baru (`required`) dan pembaruan laporan (`nullable`), dengan pesan error kustom berbahasa Indonesia:
```php
    public function rules(): array
    {
        $isCreating = $this->route('laporan') === null;

        return [
            'sensor_id' => ['required', 'integer', 'exists:sensors,id'],
            'deskripsi_laporan' => ['required', 'string'],
            'file_bukti' => [
                $isCreating ? 'required' : 'nullable',
                'file',
                'mimes:jpg,jpeg,png,pdf',
                'max:2048',
            ],
        ];
    }
```

**`Modules/Laporan/resources/js/pages/index.tsx`** — mem-parse respons `422 Unprocessable Entity` dari `fetch()` ke state `errors` lalu menampilkannya tepat di bawah input terkait:
```tsx
            if (response.status === 422 && json.errors) {
                setErrors(json.errors);
                return;
            }
```
```tsx
                                    <InputError
                                        message={errors.file_bukti?.[0]}
                                    />
```

---

## Langkah 7: Layout Utama, Navigasi Role-Aware, Responsive UI, Dark Mode, Loading State, dan Pengujian Akhir

### Perintah Terminal
```powershell
npm run build
php artisan test
```

### Daftar File yang Dibuat / Diubah
- `resources/js/components/app-sidebar-header.tsx` — header semantik `<header>` bertuliskan `"AgriSense – Monitoring Sensor Pertanian Kabupaten Bandung"` + tombol toggle dark/light mode.
- `resources/js/layouts/app/app-sidebar-layout.tsx` — penambahan `<footer>© 2025 AgriSense Bandung</footer>` pada layout utama.
- `resources/js/components/app-sidebar.tsx` — navigasi semantik `<nav>` berisi menu **Dashboard**, **Sensor**, **Tambah Sensor** *(admin-only)*, **Laporan**, **Profile**, dan **Logout**.
- `Modules/Sensor/resources/js/pages/index.tsx`, `create.tsx`, `edit.tsx`, `show.tsx` — tabel responsif `overflow-x-auto`, `breadcrumbs`, serta indikator loading `Loader2` saat `processing`/`deleting`.
- `Modules/Laporan/resources/js/pages/index.tsx` — penyesuaian kontras `<select>` di dark mode, `break-words` untuk layar kecil, `breadcrumbs`, dan spinner `Loader2` pada aksi submit/hapus/refresh.
- `database/factories/UserFactory.php` & `tests/Feature/DashboardTest.php` — penyesuaian default `'role' => 'petani'` di factory dan ekspektasi redirect `/dashboard` agar seluruh suite test lulus (`56 passed, 296 assertions`).

### Cuplikan Kode & Penjelasan

**`resources/js/layouts/app/app-sidebar-layout.tsx`** — membungkus seluruh halaman terautentikasi dengan struktur fleksibel yang menempatkan `<AppSidebarHeader />` di atas, konten dinamis `{children}` di tengah, dan `<footer>` di bagian paling bawah:
```tsx
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent
                variant="sidebar"
                className="flex min-h-screen min-w-0 flex-col overflow-x-clip"
            >
                <AppSidebarHeader breadcrumbs={breadcrumbs} />
                <div className="flex-1">{children}</div>
                <footer className="mt-auto border-t border-sidebar-border/50 px-6 py-4 text-center text-xs text-muted-foreground">
                    © 2025 AgriSense Bandung
                </footer>
            </AppContent>
        </AppShell>
```

**`resources/js/components/app-sidebar-header.tsx`** — memanfaatkan hook `useAppearance()` bawaan starter kit untuk mengganti tema terang/gelap langsung dari header pada semua halaman:
```tsx
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const isDark = resolvedAppearance === 'dark';

    const toggleTheme = () => {
        updateAppearance(isDark ? 'light' : 'dark');
    };
```

**`resources/js/components/app-sidebar.tsx`** — menyusun item navigasi berdasarkan role user dan membungkusnya di dalam elemen `<nav>` semantik:
```tsx
    const mainNavItems: NavItem[] = [
        {
            title: 'Dashboard',
            href: isAdmin ? '/admin/dashboard' : '/petani/dashboard',
            icon: LayoutGrid,
        },
        {
            title: 'Sensor',
            href: '/sensors',
            icon: Activity,
        },
        ...(isAdmin
            ? [
                  {
                      title: 'Tambah Sensor',
                      href: '/sensors/create',
                      icon: PlusCircle,
                  },
              ]
            : []),
        {
            title: 'Laporan',
            href: '/laporans',
            icon: FileText,
        },
        {
            title: 'Profile',
            href: editProfile(),
            icon: UserCog,
        },
    ];
```

### Ringkasan Verifikasi Akhir
- **Build Produksi (`npm run build`)**: sukses tanpa error TypeScript maupun bundling Vite.
- **Full Test Suite (`php artisan test`)**: **56 test lulus (296 assertions)** mencakup autentikasi Fortify, proteksi role & error `403`, CRUD Sensor + search + pagination, AJAX CRUD Laporan + upload/hapus file, serta dashboard Admin dan Petani.
