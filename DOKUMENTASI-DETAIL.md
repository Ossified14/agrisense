# Dokumentasi Detail Pengerjaan Proyek AgriSense (Jalur B)

Dokumen ini berisi dokumentasi lengkap proyek **AgriSense** (*Monitoring Sensor Pertanian Kabupaten Bandung*) berbasis **Laravel 13 + Inertia.js + React + Fortify + Pest** dengan arsitektur **HMVC (`nwidart/laravel-modules`)**. Seluruh kode di bawah ini dikutip utuh sesuai kondisi final file di dalam proyek, disusun secara kronologis dalam 7 langkah pengerjaan.

---

## Langkah 1: Setup Project Laravel, HMVC (`nwidart/laravel-modules`), & Resolve Halaman Inertia

```powershell
laravel new agrisense --react --pest --database=mysql --no-node --no-boost --no-interaction
npm install
mysql -u root -e "DROP DATABASE IF EXISTS agrisense; CREATE DATABASE agrisense CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
php artisan migrate
composer config allow-plugins.wikimedia/composer-merge-plugin true
composer require nwidart/laravel-modules --no-interaction
composer dump-autoload
php artisan module:make Sensor Laporan
php artisan module:list
```

### `resources/js/app.tsx`
**Fungsi file ini:** Entry point utama aplikasi React/Inertia yang mendaftarkan resolver halaman dari root maupun dari dalam folder `Modules/*/resources/js/pages/`, layout default, dan inisialisasi tema.

**Isi lengkap file saat ini:**
```tsx
import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import SettingsLayout from '@/layouts/settings/layout';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

void createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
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
    layout: (name) => {
        switch (true) {
            case name === 'welcome':
                return null;
            case name.startsWith('auth/'):
                return AuthLayout;
            case name.startsWith('settings/'):
                return [AppLayout, SettingsLayout];
            default:
                return AppLayout;
        }
    },
    strictMode: true,
    withApp(app) {
        return (
            <TooltipProvider delayDuration={0}>
                {app}
                <Toaster />
            </TooltipProvider>
        );
    },
    progress: {
        color: '#4B5563',
    },
});

// This will set light / dark mode on load...
initializeTheme();
```

**Penjelasan per bagian:**
- `resolve`: Menggunakan `import.meta.glob` untuk mengumpulkan semua file `.tsx` dari `resources/js/pages/` dan `Modules/*/resources/js/pages/`. Jika nama komponen mengandung `::` (misal `Sensor::index`), string dipecah menjadi `[module, page]` dan diarahkan ke `../../Modules/${module}/resources/js/pages/${page}.tsx`.
- `layout`: Menetapkan layout persistent secara otomatis—halaman `welcome` tanpa layout, `auth/*` memakai `AuthLayout`, `settings/*` memakai `[AppLayout, SettingsLayout]`, dan seluruh halaman lainnya (termasuk halaman module) memakai `AppLayout`.
- `initializeTheme()`: Menjalankan inisialisasi mode terang/gelap saat aplikasi dimuat.

---

### `resources/views/app.blade.php`
**Fungsi file ini:** Root template HTML Blade yang memuat aset Vite, meta CSRF token untuk request AJAX, dan container root Inertia.

**Isi lengkap file saat ini:**
```php
<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" @class(['dark' => ($appearance ?? 'system') == 'dark'])>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="csrf-token" content="{{ csrf_token() }}">

        {{-- Inline script to detect system dark mode preference and apply it immediately --}}
        <script>
            (function() {
                const appearance = '{{ $appearance ?? "system" }}';

                if (appearance === 'system') {
                    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

                    if (prefersDark) {
                        document.documentElement.classList.add('dark');
                    }
                }
            })();
        </script>

        {{-- Inline style to set the HTML background color based on our theme in app.css --}}
        <style>
            html {
                background-color: oklch(1 0 0);
            }

            html.dark {
                background-color: oklch(0.145 0 0);
            }
        </style>

        <link rel="icon" href="/favicon.ico" sizes="any">
        <link rel="icon" href="/favicon.svg" type="image/svg+xml">
        <link rel="apple-touch-icon" href="/apple-touch-icon.png">

        @fonts

        @viteReactRefresh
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
        <x-inertia::head>
            <title>{{ config('app.name', 'Laravel') }}</title>
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        <x-inertia::app />
    </body>
</html>
```

**Penjelasan per bagian:**
- `<meta name="csrf-token">`: Menyediakan token CSRF untuk dipakai pada request `fetch()` manual di module Laporan agar tidak terkena error HTTP `419`.
- Blok `@php ... @endphp` & `@vite(...)`: Memetakan komponen berformat `NamaModul::halaman` menjadi `Modules/NamaModul/resources/js/pages/halaman.tsx` sehingga Vite manifest dapat menemukan file modul tanpa error.

---

## Langkah 2: Autentikasi (Fortify), Kolom `role`, Seeder, Shared Props, & Dashboard Terpisah

```powershell
php artisan make:migration add_role_to_users_table --table=users
php artisan make:seeder UserSeeder
php artisan migrate
php artisan db:seed
```

### `database/migrations/2026_12_16_102751_add_role_to_users_table.php`
**Fungsi file ini:** Menambahkan kolom `role` pada tabel `users` tanpa mengubah file migration bawaan starter kit.

**Isi lengkap file saat ini:**
```php
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->enum('role', ['admin', 'petani'])->default('petani')->after('email');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('role');
        });
    }
};
```

**Penjelasan per bagian:**
- `up()`: Menambah kolom enum `role` bernilai `'admin'` atau `'petani'` dengan default `'petani'` setelah kolom `email`.
- `down()`: Menghapus kolom `role` saat rollback migrasi.

---

### `app/Models/User.php`
**Fungsi file ini:** Model pengguna autentikasi Fortify yang dilengkapi atribut `role`, helper pengecekan role, dan relasi `hasMany` ke `Laporan`.

**Isi lengkap file saat ini:**
```php
<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Fortify\Contracts\PasskeyUser;
use Laravel\Fortify\PasskeyAuthenticatable;
use Laravel\Fortify\TwoFactorAuthenticatable;
use Modules\Laporan\Models\Laporan;

/**
 * @property int $id
 * @property string $name
 * @property string $email
 * @property string $role
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property string|null $two_factor_secret
 * @property string|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['name', 'email', 'password', 'role'])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable implements MustVerifyEmail, PasskeyUser
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, PasskeyAuthenticatable, TwoFactorAuthenticatable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
        ];
    }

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

    public function laporans(): HasMany
    {
        return $this->hasMany(Laporan::class);
    }
}
```

**Penjelasan per bagian:**
- `#[Fillable(['name', 'email', 'password', 'role'])]`: Mengizinkan mass assignment pada `role` saat seeding atau registrasi.
- `isAdmin()` & `isPetani()`: Helper boolean untuk pengecekan role secara ekspresif di controller dan route.
- `hasRole(string ...$roles)`: Mengecek apakah role user termasuk dalam daftar role yang diizinkan (dipakai oleh middleware `EnsureUserHasRole`).
- `laporans()`: Relasi `hasMany` ke model `Modules\Laporan\Models\Laporan`.

---

### `app/Actions/Fortify/CreateNewUser.php`
**Fungsi file ini:** Menangani validasi dan pembuatan akun baru saat pengguna melakukan registrasi mandiri lewat Fortify.

**Isi lengkap file saat ini:**
```php
<?php

namespace App\Actions\Fortify;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Models\User;
use Illuminate\Support\Facades\Validator;
use Laravel\Fortify\Contracts\CreatesNewUsers;

class CreateNewUser implements CreatesNewUsers
{
    use PasswordValidationRules, ProfileValidationRules;

    /**
     * Validate and create a newly registered user.
     *
     * @param  array<string, string>  $input
     */
    public function create(array $input): User
    {
        Validator::make($input, [
            ...$this->profileRules(),
            'password' => $this->passwordRules(),
        ])->validate();

        return User::create([
            'name' => $input['name'],
            'email' => $input['email'],
            'password' => $input['password'],
            'role' => 'petani',
        ]);
    }
}
```

**Penjelasan per bagian:**
- `create(array $input)`: Memvalidasi input dengan trait aturan profil dan password starter kit, lalu secara eksplisit mengisi `'role' => 'petani'` agar pendaftar mandiri tidak bisa memilih role admin.

---

### `database/seeders/UserSeeder.php`
**Fungsi file ini:** Mengisi database dengan akun awal `admin` dan `petani` untuk keperluan pengujian dan login awal.

**Isi lengkap file saat ini:**
```php
<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    /**
     * Seed default admin and petani accounts for AgriSense.
     */
    public function run(): void
    {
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
    }
}
```

**Penjelasan per bagian:**
- `run()`: Menggunakan `User::updateOrCreate` berdasarkan kolom `email` agar seeder aman dijalankan ulang tanpa menimbulkan duplikasi data.

---

### `app/Http/Middleware/HandleInertiaRequests.php`
**Fungsi file ini:** Mengirimkan data global (`auth.user`, `auth.role`, `flash`) dari backend Laravel ke seluruh komponen React melalui Inertia shared props.

**Isi lengkap file saat ini:**
```php
<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $request->user(),
                'role' => $request->user()?->role,
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }
}
```

**Penjelasan per bagian:**
- `share()`: Mengekspos `auth.user` dan `auth.role` agar React dapat merender menu/tombol secara kondisional sesuai role, serta `flash.success` / `flash.error` (dievaluasi lazy dengan closure) untuk notifikasi setelah redirect Inertia.

---

### `routes/web.php`
**Fungsi file ini:** Mendefinisikan route utama aplikasi termasuk pengalihan `/dashboard` berdasarkan role dan route terpisah untuk dashboard admin dan petani.

**Isi lengkap file saat ini:**
```php
<?php

use App\Http\Controllers\AdminDashboardController;
use App\Http\Controllers\PetaniDashboardController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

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

require __DIR__.'/settings.php';
```

**Penjelasan per bagian:**
- Group `['auth', 'verified']`: Memastikan hanya user yang sudah login dan terverifikasi yang dapat mengakses dashboard.
- Route `dashboard`: Mengarahkan user ke `admin.dashboard` atau `petani.dashboard` sesuai role.
- `admin/dashboard` & `petani/dashboard`: Masing-masing dilindungi middleware `role:admin` dan `role:petani`.

---

### `app/Http/Controllers/AdminDashboardController.php`
**Fungsi file ini:** Invokable controller yang merender halaman dashboard admin dengan jumlah total sensor dan total laporan.

**Isi lengkap file saat ini:**
```php
<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Laporan\Models\Laporan;
use Modules\Sensor\Models\Sensor;

class AdminDashboardController extends Controller
{
    /**
     * Display the admin dashboard with real total sensors and reports counts.
     */
    public function __invoke(Request $request): Response
    {
        return Inertia::render('admin/dashboard', [
            'totalSensors' => Sensor::count(),
            'totalLaporan' => Laporan::count(),
        ]);
    }
}
```

**Penjelasan per bagian:**
- `__invoke()`: Mengambil `Sensor::count()` dan `Laporan::count()` secara langsung melalui Eloquent ORM dan mengirimkannya ke halaman `resources/js/pages/admin/dashboard.tsx`.

---

### `app/Http/Controllers/PetaniDashboardController.php`
**Fungsi file ini:** Invokable controller yang merender halaman dashboard petani dengan daftar laporan milik user yang sedang login.

**Isi lengkap file saat ini:**
```php
<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Laporan\Models\Laporan;

class PetaniDashboardController extends Controller
{
    /**
     * Display the petani dashboard with reports owned by the authenticated user.
     */
    public function __invoke(Request $request): Response
    {
        $user = $request->user();

        $myReports = Laporan::query()
            ->with('sensor:id,nama_sensor,jenis_sensor,lokasi_lahan')
            ->where('user_id', $user->id)
            ->latest()
            ->get();

        return Inertia::render('petani/dashboard', [
            'myReports' => $myReports,
        ]);
    }
}
```

**Penjelasan per bagian:**
- `__invoke()`: Melakukan eager loading relasi `sensor` (hanya kolom yang diperlukan) dan memfilter `where('user_id', $user->id)` agar petani hanya melihat laporan miliknya sendiri.

---

### `resources/js/pages/admin/dashboard.tsx`
**Fungsi file ini:** Halaman React dashboard khusus admin yang menampilkan ringkasan total sensor, total laporan, dan pintasan tambah sensor.

**Isi lengkap file saat ini:**
```tsx
import { Head, Link } from '@inertiajs/react';
import { Activity, FileText, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';

type AdminDashboardProps = {
    totalSensors: number;
    totalLaporan: number;
};

export default function AdminDashboard({
    totalSensors,
    totalLaporan,
}: AdminDashboardProps) {
    return (
        <>
            <Head title="Dashboard Admin" />
            <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Dashboard Admin
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Ringkasan monitoring sensor pertanian dan seluruh
                            laporan petani.
                        </p>
                    </div>
                    <Button asChild>
                        <Link href="/sensors/create">
                            <Plus className="mr-2 size-4" />
                            Tambah Sensor
                        </Link>
                    </Button>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">
                                Total Sensor
                            </CardTitle>
                            <Activity className="size-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold">
                                {totalSensors}
                            </div>
                            <CardDescription className="mt-1">
                                Total perangkat sensor terdaftar di database.
                            </CardDescription>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">
                                Total Laporan
                            </CardTitle>
                            <FileText className="size-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold">
                                {totalLaporan}
                            </div>
                            <CardDescription className="mt-1">
                                Total laporan kondisi lahan terdaftar di
                                database.
                            </CardDescription>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </>
    );
}

AdminDashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard Admin',
            href: '/admin/dashboard',
        },
    ],
};
```

**Penjelasan per bagian:**
- `AdminDashboard`: Menerima props `totalSensors` dan `totalLaporan` dari `AdminDashboardController`, menampilkannya dalam dua `Card` responsif (`md:grid-cols-2`), serta menyediakan tombol `Link` ke `/sensors/create`.
- `AdminDashboard.layout`: Menetapkan breadcrumb untuk header layout.

---

### `resources/js/pages/petani/dashboard.tsx`
**Fungsi file ini:** Halaman React dashboard khusus petani yang menampilkan daftar laporan milik petani tersebut beserta tautan bukti lampiran.

**Isi lengkap file saat ini:**
```tsx
import { Head, Link } from '@inertiajs/react';
import { ExternalLink, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';

type LaporanItem = {
    id: number;
    user_id: number;
    sensor_id: number;
    deskripsi_laporan: string;
    file_url: string | null;
    nama_file: string | null;
    created_at: string;
    sensor?: {
        id: number;
        nama_sensor: string;
        jenis_sensor: string;
        lokasi_lahan: string;
    };
};

type PetaniDashboardProps = {
    myReports: LaporanItem[];
};

export default function PetaniDashboard({ myReports }: PetaniDashboardProps) {
    return (
        <>
            <Head title="Dashboard Petani" />
            <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Dashboard Petani
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Daftar laporan kondisi lahan & sensor milik Anda.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button asChild variant="outline">
                            <Link href="/sensors">Lihat Sensor</Link>
                        </Button>
                        <Button asChild>
                            <Link href="/laporans">Kelola Laporan</Link>
                        </Button>
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <FileText className="size-4" />
                            Laporan Saya ({myReports.length})
                        </CardTitle>
                        <CardDescription>
                            Menampilkan laporan yang Anda kirimkan.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {myReports.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                                Belum ada laporan yang Anda buat.
                            </p>
                        ) : (
                            <div className="divide-y rounded-md border">
                                {myReports.map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex flex-wrap items-center justify-between gap-2 p-3"
                                    >
                                        <div className="space-y-1">
                                            <p className="font-medium">
                                                {item.sensor?.nama_sensor ??
                                                    `Sensor #${item.sensor_id}`}
                                            </p>
                                            <p className="text-sm text-foreground/90">
                                                {item.deskripsi_laporan}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {new Date(
                                                    item.created_at,
                                                ).toLocaleDateString('id-ID')}
                                            </p>
                                        </div>
                                        {item.file_url && (
                                            <a
                                                href={item.file_url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1 text-xs font-medium text-primary underline underline-offset-4"
                                            >
                                                <ExternalLink className="size-3" />
                                                Lihat Bukti
                                            </a>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </>
    );
}

PetaniDashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard Petani',
            href: '/petani/dashboard',
        },
    ],
};
```

**Penjelasan per bagian:**
- `PetaniDashboard`: Merender daftar `myReports` milik petani beserta tautan **Lihat Bukti** jika `item.file_url` tersedia, serta tombol navigasi ke `/sensors` dan `/laporans`.

---

## Langkah 3: Middleware `role`, Registrasi di `bootstrap/app.php`, & Proteksi Route

### `app/Http/Middleware/EnsureUserHasRole.php`
**Fungsi file ini:** Middleware otorisasi berbasis role yang membatasi akses route hanya untuk role tertentu dan mengembalikan HTTP `403` jika tidak berhak.

**Isi lengkap file saat ini:**
```php
<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserHasRole
{
    /**
     * Ensure the authenticated user has one of the given roles.
     *
     * Usage: ->middleware('role:admin') or ->middleware('role:admin,petani')
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if ($user === null || ! $user->hasRole(...$roles)) {
            abort(403, 'Anda tidak memiliki hak akses ke halaman ini.');
        }

        return $next($request);
    }
}
```

**Penjelasan per bagian:**
- `handle()`: Menggunakan variadic parameter `string ...$roles` sehingga bisa menerima satu role (`role:admin`) maupun beberapa role (`role:admin,petani`). Jika user null atau tidak memiliki role yang cocok, `abort(403)` dipanggil untuk menampilkan halaman error 403 standar Laravel.

---

### `bootstrap/app.php`
**Fungsi file ini:** Konfigurasi aplikasi Laravel 13 yang mendaftarkan routing, middleware web (termasuk `HandleInertiaRequests`), dan alias middleware `'role'`.

**Isi lengkap file saat ini:**
```php
<?php

use App\Http\Middleware\EnsureUserHasRole;
use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);

        $middleware->web(append: [
            HandleAppearance::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);

        $middleware->alias([
            'role' => EnsureUserHasRole::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
```

**Penjelasan per bagian:**
- `$middleware->web(append: [...])`: Menyematkan `HandleAppearance` dan `HandleInertiaRequests` pada setiap request web.
- `$middleware->alias(['role' => EnsureUserHasRole::class])`: Mendaftarkan alias `'role'` agar bisa digunakan di file route root maupun di dalam module.

---

### `Modules/Sensor/routes/web.php`
**Fungsi file ini:** Mendefinisikan seluruh route HTTP untuk module `Sensor` dengan pemisahan hak akses admin dan petani.

**Isi lengkap file saat ini:**
```php
<?php

use Illuminate\Support\Facades\Route;
use Modules\Sensor\Http\Controllers\SensorController;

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

**Penjelasan per bagian:**
- Group `role:admin`: Melindungi endpoint tambah, ubah, dan hapus sensor; diletakkan sebelum route `sensors/{sensor}` agar `/sensors/create` tidak tertangkap oleh wildcard `{sensor}`.
- Group `role:admin,petani`: Mengizinkan admin dan petani melihat daftar dan detail sensor.

---

### `Modules/Laporan/routes/web.php`
**Fungsi file ini:** Mendefinisikan resource route untuk module `Laporan` yang hanya dapat diakses oleh pengguna terautentikasi dengan role `admin` atau `petani`.

**Isi lengkap file saat ini:**
```php
<?php

use Illuminate\Support\Facades\Route;
use Modules\Laporan\Http\Controllers\LaporanController;

Route::middleware(['auth', 'verified', 'role:admin,petani'])->group(function () {
    Route::resource('laporans', LaporanController::class)->names('laporan');
});
```

**Penjelasan per bagian:**
- `Route::resource('laporans', ...)`: Mendaftarkan endpoint `index`, `store`, `show`, `update`, dan `destroy` yang selanjutnya difilter kepemilikan serta role-nya di `LaporanController` dan `LaporanRequest`.

---

## Langkah 4: Modul `Sensor` (Model, Migration, Request, Controller, & Halaman React Inertia)

```powershell
php artisan module:make-model Sensor -m Sensor
php artisan module:make-request SensorRequest Sensor
php artisan migrate
```

### `Modules/Sensor/database/migrations/2026_12_16_103234_create_sensors_table.php`
**Fungsi file ini:** Membuat tabel `sensors` beserta kolom atribut perangkat sensor pertanian.

**Isi lengkap file saat ini:**
```php
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('sensors', function (Blueprint $table) {
            $table->id();
            $table->string('nama_sensor');
            $table->string('jenis_sensor');
            $table->string('lokasi_lahan');
            $table->text('deskripsi')->nullable();
            $table->integer('ambang_batas')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('sensors');
    }
};
```

**Penjelasan per bagian:**
- `up()`: Membuat kolom `id`, `nama_sensor`, `jenis_sensor`, `lokasi_lahan`, `deskripsi` (nullable), `ambang_batas` (integer nullable), dan `timestamps`.

---

### `Modules/Sensor/app/Models/Sensor.php`
**Fungsi file ini:** Model Eloquent untuk tabel `sensors` yang menyimpan daftar atribut mass-assignable, cast integer untuk `ambang_batas`, dan relasi ke `Laporan`.

**Isi lengkap file saat ini:**
```php
<?php

namespace Modules\Sensor\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Laporan\Models\Laporan;

class Sensor extends Model
{
    use HasFactory;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'nama_sensor',
        'jenis_sensor',
        'lokasi_lahan',
        'deskripsi',
        'ambang_batas',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'ambang_batas' => 'integer',
        ];
    }

    public function laporans(): HasMany
    {
        return $this->hasMany(Laporan::class);
    }
}
```

**Penjelasan per bagian:**
- `$fillable`: Menjaga keamanan mass assignment saat `Sensor::create($request->validated())`.
- `casts()`: Memastikan `ambang_batas` dikembalikan sebagai tipe `integer`.
- `laporans()`: Relasi `hasMany` ke model `Laporan`.

---

### `Modules/Sensor/app/Http/Requests/SensorRequest.php`
**Fungsi file ini:** Form Request untuk memvalidasi input tambah/ubah sensor beserta otorisasi khusus admin dan pesan error bahasa Indonesia.

**Isi lengkap file saat ini:**
```php
<?php

namespace Modules\Sensor\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class SensorRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->isAdmin() ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'nama_sensor' => ['required', 'string', 'max:255'],
            'jenis_sensor' => ['required', 'string', 'max:255'],
            'lokasi_lahan' => ['required', 'string', 'max:255'],
            'deskripsi' => ['nullable', 'string'],
            'ambang_batas' => ['nullable', 'integer'],
        ];
    }

    /**
     * Get custom error messages for validator errors.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'nama_sensor.required' => 'Nama sensor wajib diisi.',
            'nama_sensor.string' => 'Nama sensor harus berupa teks.',
            'nama_sensor.max' => 'Nama sensor maksimal 255 karakter.',
            'jenis_sensor.required' => 'Jenis sensor wajib diisi.',
            'jenis_sensor.string' => 'Jenis sensor harus berupa teks.',
            'jenis_sensor.max' => 'Jenis sensor maksimal 255 karakter.',
            'lokasi_lahan.required' => 'Lokasi lahan wajib diisi.',
            'lokasi_lahan.string' => 'Lokasi lahan harus berupa teks.',
            'lokasi_lahan.max' => 'Lokasi lahan maksimal 255 karakter.',
            'deskripsi.string' => 'Deskripsi harus berupa teks.',
            'ambang_batas.integer' => 'Ambang batas harus berupa angka bulat.',
        ];
    }
}
```

**Penjelasan per bagian:**
- `authorize()`: Menolak request jika bukan admin.
- `rules()` & `messages()`: Mewajibkan `nama_sensor`, `jenis_sensor`, `lokasi_lahan`, serta memvalidasi `ambang_batas` sebagai integer opsional dengan pesan kesalahan berbahasa Indonesia.

---

### `Modules/Sensor/app/Http/Controllers/SensorController.php`
**Fungsi file ini:** Controller CRUD penuh untuk modul `Sensor` menggunakan Eloquent ORM, pencarian, pagination, dan flash message Inertia.

**Isi lengkap file saat ini:**
```php
<?php

namespace Modules\Sensor\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Sensor\Http\Requests\SensorRequest;
use Modules\Sensor\Models\Sensor;

class SensorController extends Controller
{
    /**
     * Display a paginated listing of sensors with optional search.
     */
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

    /**
     * Show the form for creating a new sensor (admin only).
     */
    public function create(): Response
    {
        return Inertia::render('Sensor::create');
    }

    /**
     * Store a newly created sensor in storage (admin only).
     */
    public function store(SensorRequest $request): RedirectResponse
    {
        Sensor::create($request->validated());

        return redirect()
            ->route('sensor.index')
            ->with('success', 'Sensor berhasil ditambahkan.');
    }

    /**
     * Display the specified sensor.
     */
    public function show(Sensor $sensor): Response
    {
        return Inertia::render('Sensor::show', [
            'sensor' => $sensor,
        ]);
    }

    /**
     * Show the form for editing the specified sensor (admin only).
     */
    public function edit(Sensor $sensor): Response
    {
        return Inertia::render('Sensor::edit', [
            'sensor' => $sensor,
        ]);
    }

    /**
     * Update the specified sensor in storage (admin only).
     */
    public function update(SensorRequest $request, Sensor $sensor): RedirectResponse
    {
        $sensor->update($request->validated());

        return redirect()
            ->route('sensor.index')
            ->with('success', 'Sensor berhasil diperbarui.');
    }

    /**
     * Remove the specified sensor from storage (admin only).
     */
    public function destroy(Sensor $sensor): RedirectResponse
    {
        $sensor->delete();

        return redirect()
            ->route('sensor.index')
            ->with('success', 'Sensor berhasil dihapus.');
    }
}
```

**Penjelasan per bagian:**
- `index()`: Menjalankan pencarian pada `nama_sensor` atau `jenis_sensor` di dalam nested closure `where(...)` agar logika `OR` tidak bocor, lalu mem-paginate 10 data per halaman dengan `withQueryString()` supaya kata kunci pencarian tetap bertahan saat pindah halaman.
- `store()`, `update()`, `destroy()`: Menggunakan `SensorRequest` dan route model binding `Sensor`, lalu redirect ke `sensor.index` sambil membawa flash message `success`.
- `show()` & `edit()`: Mengirimkan instance `Sensor` ke halaman `Sensor::show` dan `Sensor::edit`.

---

### `Modules/Sensor/resources/js/pages/index.tsx`
**Fungsi file ini:** Halaman daftar sensor dengan pencarian, tabel responsif, pagination, aksi CRUD kondisional untuk admin, dan dialog konfirmasi hapus.

**Isi lengkap file saat ini:**
```tsx
import { Head, Link, router, usePage } from '@inertiajs/react';
import { Eye, Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { Auth } from '@/types';

type SensorItem = {
    id: number;
    nama_sensor: string;
    jenis_sensor: string;
    lokasi_lahan: string;
    deskripsi: string | null;
    ambang_batas: number | null;
    created_at: string;
};

type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
};

type PaginatedSensors = {
    data: SensorItem[];
    links: PaginationLink[];
    current_page: number;
    last_page: number;
    total: number;
    from: number | null;
    to: number | null;
};

type SensorIndexProps = {
    sensors: PaginatedSensors;
    filters: {
        search: string;
    };
};

export default function SensorIndex({ sensors, filters }: SensorIndexProps) {
    const { auth, flash } = usePage<{
        auth: Auth;
        flash?: { success?: string; error?: string };
    }>().props;
    const isAdmin = auth.user?.role === 'admin';

    const [search, setSearch] = useState(filters.search ?? '');
    const [sensorToDelete, setSensorToDelete] = useState<SensorItem | null>(
        null,
    );
    const [deleting, setDeleting] = useState(false);

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(
            '/sensors',
            search.trim() ? { search: search.trim() } : {},
            { preserveState: true, replace: true },
        );
    };

    const handleResetSearch = () => {
        setSearch('');
        router.get('/sensors', {}, { preserveState: true, replace: true });
    };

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

    return (
        <>
            <Head title="Daftar Sensor" />
            <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Daftar Sensor
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Monitoring data sensor pertanian AgriSense.
                        </p>
                    </div>
                    {isAdmin && (
                        <Button asChild>
                            <Link href="/sensors/create">
                                <Plus className="mr-2 size-4" />
                                Tambah Sensor
                            </Link>
                        </Button>
                    )}
                </div>

                {flash?.success && (
                    <div className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/50 dark:text-green-200">
                        {flash.success}
                    </div>
                )}

                <Card>
                    <CardHeader>
                        <CardTitle>Data Sensor ({sensors.total})</CardTitle>
                        <CardDescription>
                            Cari berdasarkan nama sensor atau jenis sensor.
                        </CardDescription>
                        <form
                            onSubmit={handleSearch}
                            className="mt-2 flex flex-wrap items-center gap-2"
                        >
                            <div className="relative flex-1 min-w-[220px] max-w-sm">
                                <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari nama atau jenis sensor..."
                                    className="pl-8"
                                />
                            </div>
                            <Button type="submit" variant="secondary">
                                Cari
                            </Button>
                            {filters.search && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={handleResetSearch}
                                >
                                    Reset
                                </Button>
                            )}
                        </form>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {sensors.data.length === 0 ? (
                            <p className="py-8 text-center text-sm text-muted-foreground">
                                Tidak ada data sensor yang ditemukan.
                            </p>
                        ) : (
                            <div className="overflow-x-auto rounded-md border">
                                <table className="w-full min-w-[640px] text-left text-sm">
                                    <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                                        <tr>
                                            <th className="px-4 py-3 font-medium">
                                                Nama Sensor
                                            </th>
                                            <th className="px-4 py-3 font-medium">
                                                Jenis
                                            </th>
                                            <th className="px-4 py-3 font-medium">
                                                Lokasi Lahan
                                            </th>
                                            <th className="px-4 py-3 font-medium">
                                                Ambang Batas
                                            </th>
                                            <th className="px-4 py-3 text-right font-medium">
                                                Aksi
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {sensors.data.map((sensor) => (
                                            <tr
                                                key={sensor.id}
                                                className="hover:bg-muted/30"
                                            >
                                                <td className="px-4 py-3 font-medium">
                                                    {sensor.nama_sensor}
                                                </td>
                                                <td className="px-4 py-3 text-muted-foreground">
                                                    {sensor.jenis_sensor}
                                                </td>
                                                <td className="px-4 py-3 text-muted-foreground">
                                                    {sensor.lokasi_lahan}
                                                </td>
                                                <td className="px-4 py-3 text-muted-foreground">
                                                    {sensor.ambang_batas ?? '-'}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <Button
                                                            asChild
                                                            size="sm"
                                                            variant="ghost"
                                                        >
                                                            <Link
                                                                href={`/sensors/${sensor.id}`}
                                                            >
                                                                <Eye className="mr-1 size-3.5" />
                                                                Detail
                                                            </Link>
                                                        </Button>
                                                        {isAdmin && (
                                                            <>
                                                                <Button
                                                                    asChild
                                                                    size="sm"
                                                                    variant="outline"
                                                                >
                                                                    <Link
                                                                        href={`/sensors/${sensor.id}/edit`}
                                                                    >
                                                                        <Pencil className="mr-1 size-3.5" />
                                                                        Edit
                                                                    </Link>
                                                                </Button>
                                                                <Button
                                                                    size="sm"
                                                                    variant="destructive"
                                                                    onClick={() =>
                                                                        setSensorToDelete(
                                                                            sensor,
                                                                        )
                                                                    }
                                                                >
                                                                    <Trash2 className="mr-1 size-3.5" />
                                                                    Hapus
                                                                </Button>
                                                            </>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {sensors.last_page > 1 && (
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                                <p className="text-xs text-muted-foreground">
                                    Menampilkan {sensors.from ?? 0} -{' '}
                                    {sensors.to ?? 0} dari {sensors.total} data
                                </p>
                                <div className="flex flex-wrap items-center gap-1">
                                    {sensors.links.map((link, idx) => (
                                        <Button
                                            key={idx}
                                            size="sm"
                                            variant={
                                                link.active
                                                    ? 'default'
                                                    : 'outline'
                                            }
                                            disabled={!link.url}
                                            onClick={() => {
                                                if (link.url) {
                                                    router.get(
                                                        link.url,
                                                        {},
                                                        { preserveState: true },
                                                    );
                                                }
                                            }}
                                            dangerouslySetInnerHTML={{
                                                __html: link.label,
                                            }}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            <Dialog
                open={sensorToDelete !== null}
                onOpenChange={(open) => {
                    if (!open) setSensorToDelete(null);
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Konfirmasi Hapus Sensor</DialogTitle>
                        <DialogDescription>
                            Apakah Anda yakin ingin menghapus sensor{' '}
                            <span className="font-semibold text-foreground">
                                {sensorToDelete?.nama_sensor}
                            </span>
                            ? Tindakan ini tidak dapat dibatalkan.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setSensorToDelete(null)}
                            disabled={deleting}
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={confirmDelete}
                            disabled={deleting}
                        >
                            {deleting && (
                                <Loader2 className="mr-2 size-4 animate-spin" />
                            )}
                            {deleting ? 'Menghapus...' : 'Ya, Hapus'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

SensorIndex.layout = {
    breadcrumbs: [
        {
            title: 'Sensor',
            href: '/sensors',
        },
    ],
};
```

**Penjelasan per bagian:**
- `handleSearch` & `handleResetSearch`: Mengirim parameter `search` via `router.get` dengan `{ preserveState: true, replace: true }` agar filter berjalan mulus tanpa memenuhi riwayat browser.
- Conditional render `isAdmin`: Menyembunyikan tombol Tambah, Edit, dan Hapus dari pengguna `petani`.
- `Dialog` konfirmasi hapus & `confirmDelete`: Menampung item yang akan dihapus pada state `sensorToDelete`, lalu menjalankan `router.delete` dengan indikator loading `deleting`.

---

### `Modules/Sensor/resources/js/pages/create.tsx`
**Fungsi file ini:** Halaman form tambah sensor menggunakan `useForm()` Inertia dengan tampilan error per field dan indikator loading saat submit.

**Isi lengkap file saat ini:**
```tsx
import { Head, Link, useForm } from '@inertiajs/react';
import { Loader2 } from 'lucide-react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function SensorCreate() {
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

    return (
        <>
            <Head title="Tambah Sensor" />
            <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
                <Card className="max-w-2xl">
                    <CardHeader>
                        <CardTitle>Tambah Sensor Baru</CardTitle>
                        <CardDescription>
                            Daftarkan perangkat sensor pertanian baru ke sistem
                            AgriSense.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} noValidate className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="nama_sensor">Nama Sensor</Label>
                                <Input
                                    id="nama_sensor"
                                    value={data.nama_sensor}
                                    onChange={(e) =>
                                        setData('nama_sensor', e.target.value)
                                    }
                                    placeholder="Contoh: Sensor Kelembaban Blok A"
                                    required
                                />
                                <InputError message={errors.nama_sensor} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="jenis_sensor">
                                    Jenis Sensor
                                </Label>
                                <Input
                                    id="jenis_sensor"
                                    value={data.jenis_sensor}
                                    onChange={(e) =>
                                        setData('jenis_sensor', e.target.value)
                                    }
                                    placeholder="Contoh: Kelembaban Tanah, Suhu, pH"
                                    required
                                />
                                <InputError message={errors.jenis_sensor} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="lokasi_lahan">
                                    Lokasi Lahan
                                </Label>
                                <Input
                                    id="lokasi_lahan"
                                    value={data.lokasi_lahan}
                                    onChange={(e) =>
                                        setData('lokasi_lahan', e.target.value)
                                    }
                                    placeholder="Contoh: Blok A - Greenhouse 1"
                                    required
                                />
                                <InputError message={errors.lokasi_lahan} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="ambang_batas">
                                    Ambang Batas (Opsional)
                                </Label>
                                <Input
                                    id="ambang_batas"
                                    type="number"
                                    value={data.ambang_batas}
                                    onChange={(e) =>
                                        setData('ambang_batas', e.target.value)
                                    }
                                    placeholder="Contoh: 40"
                                />
                                <InputError message={errors.ambang_batas} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="deskripsi">
                                    Deskripsi (Opsional)
                                </Label>
                                <textarea
                                    id="deskripsi"
                                    rows={3}
                                    value={data.deskripsi}
                                    onChange={(e) =>
                                        setData('deskripsi', e.target.value)
                                    }
                                    placeholder="Catatan penempatan atau kalibrasi sensor..."
                                    className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                                />
                                <InputError message={errors.deskripsi} />
                            </div>

                            <div className="flex items-center gap-2 pt-2">
                                <Button type="submit" disabled={processing}>
                                    {processing && (
                                        <Loader2 className="mr-2 size-4 animate-spin" />
                                    )}
                                    {processing
                                        ? 'Menyimpan...'
                                        : 'Simpan Sensor'}
                                </Button>
                                <Button asChild variant="outline">
                                    <Link href="/sensors">Batal</Link>
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </div>
        </>
    );
}

SensorCreate.layout = {
    breadcrumbs: [
        { title: 'Sensor', href: '/sensors' },
        { title: 'Tambah Sensor', href: '/sensors/create' },
    ],
};
```

**Penjelasan per bagian:**
- `useForm` & `noValidate`: Memastikan pengiriman form dikontrol penuh oleh Inertia sehingga error validasi dari `SensorRequest` langsung tampil di bawah tiap field lewat `<InputError>`.
- `processing`: Men-disable tombol submit dan menampilkan spinner `Loader2` selama request `POST /sensors` berlangsung.

---

### `Modules/Sensor/resources/js/pages/edit.tsx`
**Fungsi file ini:** Halaman form edit sensor yang mengisi nilai awal dari props `sensor` dan mengirim perubahan via `PUT /sensors/{id}`.

**Isi lengkap file saat ini:**
```tsx
import { Head, Link, useForm } from '@inertiajs/react';
import { Loader2 } from 'lucide-react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type SensorData = {
    id: number;
    nama_sensor: string;
    jenis_sensor: string;
    lokasi_lahan: string;
    deskripsi: string | null;
    ambang_batas: number | null;
};

type SensorEditProps = {
    sensor: SensorData;
};

export default function SensorEdit({ sensor }: SensorEditProps) {
    const { data, setData, put, processing, errors } = useForm({
        nama_sensor: sensor.nama_sensor,
        jenis_sensor: sensor.jenis_sensor,
        lokasi_lahan: sensor.lokasi_lahan,
        deskripsi: sensor.deskripsi ?? '',
        ambang_batas:
            sensor.ambang_batas !== null ? String(sensor.ambang_batas) : '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        put(`/sensors/${sensor.id}`);
    };

    return (
        <>
            <Head title={`Edit Sensor - ${sensor.nama_sensor}`} />
            <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
                <Card className="max-w-2xl">
                    <CardHeader>
                        <CardTitle>Edit Sensor</CardTitle>
                        <CardDescription>
                            Perbarui informasi sensor {sensor.nama_sensor}.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} noValidate className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="nama_sensor">Nama Sensor</Label>
                                <Input
                                    id="nama_sensor"
                                    value={data.nama_sensor}
                                    onChange={(e) =>
                                        setData('nama_sensor', e.target.value)
                                    }
                                    required
                                />
                                <InputError message={errors.nama_sensor} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="jenis_sensor">
                                    Jenis Sensor
                                </Label>
                                <Input
                                    id="jenis_sensor"
                                    value={data.jenis_sensor}
                                    onChange={(e) =>
                                        setData('jenis_sensor', e.target.value)
                                    }
                                    required
                                />
                                <InputError message={errors.jenis_sensor} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="lokasi_lahan">
                                    Lokasi Lahan
                                </Label>
                                <Input
                                    id="lokasi_lahan"
                                    value={data.lokasi_lahan}
                                    onChange={(e) =>
                                        setData('lokasi_lahan', e.target.value)
                                    }
                                    required
                                />
                                <InputError message={errors.lokasi_lahan} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="ambang_batas">
                                    Ambang Batas (Opsional)
                                </Label>
                                <Input
                                    id="ambang_batas"
                                    type="number"
                                    value={data.ambang_batas}
                                    onChange={(e) =>
                                        setData('ambang_batas', e.target.value)
                                    }
                                />
                                <InputError message={errors.ambang_batas} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="deskripsi">
                                    Deskripsi (Opsional)
                                </Label>
                                <textarea
                                    id="deskripsi"
                                    rows={3}
                                    value={data.deskripsi}
                                    onChange={(e) =>
                                        setData('deskripsi', e.target.value)
                                    }
                                    className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                                />
                                <InputError message={errors.deskripsi} />
                            </div>

                            <div className="flex items-center gap-2 pt-2">
                                <Button type="submit" disabled={processing}>
                                    {processing && (
                                        <Loader2 className="mr-2 size-4 animate-spin" />
                                    )}
                                    {processing
                                        ? 'Menyimpan...'
                                        : 'Simpan Perubahan'}
                                </Button>
                                <Button asChild variant="outline">
                                    <Link href="/sensors">Batal</Link>
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </div>
        </>
    );
}

SensorEdit.layout = {
    breadcrumbs: [
        { title: 'Sensor', href: '/sensors' },
        { title: 'Edit Sensor', href: '#' },
    ],
};
```

**Penjelasan per bagian:**
- Inisialisasi `useForm`: Mengonversi nilai `null` pada `deskripsi` dan `ambang_batas` menjadi string kosong agar input terkontrol (controlled input) React tidak memunculkan warning.
- `submit`: Mengirim request `PUT` ke `/sensors/${sensor.id}`.

---

### `Modules/Sensor/resources/js/pages/show.tsx`
**Fungsi file ini:** Halaman detail sensor (read-only bagi petani, dengan tombol Edit bagi admin).

**Isi lengkap file saat ini:**
```tsx
import { Head, Link, usePage } from '@inertiajs/react';
import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import type { Auth } from '@/types';

type SensorData = {
    id: number;
    nama_sensor: string;
    jenis_sensor: string;
    lokasi_lahan: string;
    deskripsi: string | null;
    ambang_batas: number | null;
};

type SensorShowProps = {
    sensor: SensorData;
};

export default function SensorShow({ sensor }: SensorShowProps) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const isAdmin = auth.user?.role === 'admin';

    return (
        <>
            <Head title={`Detail Sensor - ${sensor.nama_sensor}`} />
            <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
                <Card className="max-w-2xl">
                    <CardHeader>
                        <CardTitle>{sensor.nama_sensor}</CardTitle>
                        <CardDescription>
                            Detail informasi sensor pertanian.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="text-muted-foreground">
                                    Jenis Sensor
                                </dt>
                                <dd className="font-medium">
                                    {sensor.jenis_sensor}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">
                                    Lokasi Lahan
                                </dt>
                                <dd className="font-medium">
                                    {sensor.lokasi_lahan}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">
                                    Ambang Batas
                                </dt>
                                <dd className="font-medium">
                                    {sensor.ambang_batas ?? '-'}
                                </dd>
                            </div>
                            <div className="sm:col-span-2">
                                <dt className="text-muted-foreground">
                                    Deskripsi
                                </dt>
                                <dd className="font-medium">
                                    {sensor.deskripsi || '-'}
                                </dd>
                            </div>
                        </dl>

                        <div className="flex items-center gap-2 pt-2">
                            <Button asChild variant="outline">
                                <Link href="/sensors">Kembali</Link>
                            </Button>
                            {isAdmin && (
                                <Button asChild>
                                    <Link href={`/sensors/${sensor.id}/edit`}>
                                        <Pencil className="mr-1.5 size-4" />
                                        Edit Sensor
                                    </Link>
                                </Button>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </>
    );
}

SensorShow.layout = {
    breadcrumbs: [
        { title: 'Sensor', href: '/sensors' },
        { title: 'Detail Sensor', href: '#' },
    ],
};
```

**Penjelasan per bagian:**
- `SensorShow`: Menampilkan informasi detail sensor menggunakan elemen `<dl>` responsif (`sm:grid-cols-2`) dan merender tombol **Edit Sensor** secara kondisional hanya jika `isAdmin` bernilai `true`.

---

## Langkah 5 & 6: Modul `Laporan` (Relasi, Upload Storage, AJAX `fetch()` + `FormData`, & Penguatan Validasi)

```powershell
php artisan module:make-model Laporan -m Laporan
php artisan module:make-request LaporanRequest Laporan
php artisan migrate
php artisan storage:link
```

### `Modules/Laporan/database/migrations/2026_12_16_103542_create_laporans_table.php`
**Fungsi file ini:** Membuat tabel `laporans` beserta foreign key ke `users` dan `sensors` dengan `cascadeOnDelete()`.

**Isi lengkap file saat ini:**
```php
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('laporans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('sensor_id')->constrained('sensors')->cascadeOnDelete();
            $table->text('deskripsi_laporan');
            $table->string('file_bukti')->nullable();
            $table->string('nama_file')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('laporans');
    }
};
```

**Penjelasan per bagian:**
- `up()`: Menghubungkan `user_id` ke `users(id)` dan `sensor_id` ke `sensors(id)` dengan `cascadeOnDelete()`, serta menyediakan `file_bukti` (path storage) dan `nama_file` (nama asli file).

---

### `Modules/Laporan/app/Models/Laporan.php`
**Fungsi file ini:** Model Eloquent `Laporan` dengan relasi `belongsTo` ke `User` dan `Sensor` serta accessor `file_url`.

**Isi lengkap file saat ini:**
```php
<?php

namespace Modules\Laporan\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;
use Modules\Sensor\Models\Sensor;

class Laporan extends Model
{
    use HasFactory;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'user_id',
        'sensor_id',
        'deskripsi_laporan',
        'file_bukti',
        'nama_file',
    ];

    /**
     * The accessors to append to the model's array form.
     *
     * @var list<string>
     */
    protected $appends = [
        'file_url',
    ];

    /**
     * Get the user who owns the report.
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Get the sensor referenced by the report.
     */
    public function sensor(): BelongsTo
    {
        return $this->belongsTo(Sensor::class);
    }

    /**
     * Public URL for the uploaded evidence file.
     */
    protected function fileUrl(): Attribute
    {
        return Attribute::make(
            get: fn (): ?string => $this->file_bukti
                ? Storage::disk('public')->url($this->file_bukti)
                : null,
        );
    }
}
```

**Penjelasan per bagian:**
- `user()` & `sensor()`: Mendefinisikan relasi `belongsTo` ke pemilik laporan dan sensor terkait.
- `fileUrl()` & `$appends`: Otomatis menyertakan URL publik `/storage/laporans/...` pada JSON response untuk tautan **Lihat Bukti** di React.

---

### `Modules/Laporan/app/Http/Requests/LaporanRequest.php`
**Fungsi file ini:** Form Request untuk validasi pembuatan dan pembaruan laporan (termasuk tipe dan ukuran file bukti) dengan pesan error custom bahasa Indonesia.

**Isi lengkap file saat ini:**
```php
<?php

namespace Modules\Laporan\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class LaporanRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     * Only petani can create or update reports.
     */
    public function authorize(): bool
    {
        return $this->user()?->isPetani() ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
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

    /**
     * Get custom error messages for validator errors.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'sensor_id.required' => 'Sensor wajib dipilih.',
            'sensor_id.integer' => 'Sensor tidak valid.',
            'sensor_id.exists' => 'Sensor yang dipilih tidak ditemukan.',
            'deskripsi_laporan.required' => 'Deskripsi kondisi wajib diisi.',
            'deskripsi_laporan.string' => 'Deskripsi kondisi harus berupa teks.',
            'file_bukti.required' => 'File bukti wajib diunggah saat membuat laporan.',
            'file_bukti.file' => 'File bukti harus berupa berkas yang valid.',
            'file_bukti.mimes' => 'File bukti harus berformat JPG, PNG, atau PDF.',
            'file_bukti.max' => 'Ukuran file bukti maksimal 2MB.',
        ];
    }
}
```

**Penjelasan per bagian:**
- `authorize()`: Memastikan hanya `petani` yang dapat mengirim/mengubah laporan (admin hanya melihat dan menghapus).
- `rules()`: Mengecek `$this->route('laporan') === null` sehingga `file_bukti` berstatus `required` saat create dan `nullable` saat edit, dengan `exists:sensors,id` untuk menjamin integritas relasi sensor dan `max:2048` (2MB) untuk file JPG/PNG/PDF.

---

### `Modules/Laporan/app/Http/Controllers/LaporanController.php`
**Fungsi file ini:** Controller hybrid (Inertia untuk halaman awal, JSON untuk seluruh operasi AJAX CRUD `fetch()`) lengkap dengan manajemen file di `storage/app/public` dan pengecekan kepemilikan `user_id`.

**Isi lengkap file saat ini:**
```php
<?php

namespace Modules\Laporan\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Laporan\Http\Requests\LaporanRequest;
use Modules\Laporan\Models\Laporan;
use Modules\Sensor\Models\Sensor;

class LaporanController extends Controller
{
    /**
     * Display reports: admin sees all reports, petani sees only their own.
     * Returns JSON when requested via fetch() (Accept: application/json without X-Inertia).
     */
    public function index(Request $request): Response|JsonResponse
    {
        $user = $request->user();

        $laporans = Laporan::query()
            ->with([
                'user:id,name',
                'sensor:id,nama_sensor,jenis_sensor,lokasi_lahan',
            ])
            ->when(! $user->isAdmin(), fn ($query) => $query->where('user_id', $user->id))
            ->latest('id')
            ->get();

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            return response()->json([
                'laporans' => $laporans,
            ]);
        }

        $sensors = Sensor::query()
            ->select(['id', 'nama_sensor', 'jenis_sensor', 'lokasi_lahan'])
            ->orderBy('nama_sensor')
            ->get();

        return Inertia::render('Laporan::index', [
            'laporans' => $laporans,
            'sensors' => $sensors,
        ]);
    }

    /**
     * Store a newly created report via AJAX (petani only).
     */
    public function store(LaporanRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $fileBukti = null;
        $namaFile = null;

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
    }

    /**
     * Display the specified report (admin or owning petani).
     */
    public function show(Request $request, Laporan $laporan): JsonResponse
    {
        abort_if(
            ! $request->user()->isAdmin() && $laporan->user_id !== $request->user()->id,
            403,
            'Anda tidak memiliki hak akses ke laporan ini.',
        );

        $laporan->load([
            'user:id,name',
            'sensor:id,nama_sensor,jenis_sensor,lokasi_lahan',
        ]);

        return response()->json([
            'laporan' => $laporan,
        ]);
    }

    /**
     * Update the specified report via AJAX (owning petani only).
     */
    public function update(LaporanRequest $request, Laporan $laporan): JsonResponse
    {
        abort_if(
            $laporan->user_id !== $request->user()->id,
            403,
            'Anda hanya dapat mengubah laporan milik sendiri.',
        );

        $validated = $request->validated();

        $data = [
            'sensor_id' => $validated['sensor_id'],
            'deskripsi_laporan' => $validated['deskripsi_laporan'],
        ];

        if ($request->hasFile('file_bukti')) {
            if ($laporan->file_bukti && Storage::disk('public')->exists($laporan->file_bukti)) {
                Storage::disk('public')->delete($laporan->file_bukti);
            }

            $file = $request->file('file_bukti');
            $data['file_bukti'] = $file->store('laporans', 'public');
            $data['nama_file'] = $file->getClientOriginalName();
        }

        $laporan->update($data);
        $laporan->load([
            'user:id,name',
            'sensor:id,nama_sensor,jenis_sensor,lokasi_lahan',
        ]);

        return response()->json([
            'message' => 'Laporan berhasil diperbarui.',
            'laporan' => $laporan,
        ]);
    }

    /**
     * Remove the specified report via AJAX (admin can delete any; petani only their own).
     */
    public function destroy(Request $request, Laporan $laporan): JsonResponse
    {
        abort_if(
            ! $request->user()->isAdmin() && $laporan->user_id !== $request->user()->id,
            403,
            'Anda tidak memiliki hak untuk menghapus laporan ini.',
        );

        if ($laporan->file_bukti && Storage::disk('public')->exists($laporan->file_bukti)) {
            Storage::disk('public')->delete($laporan->file_bukti);
        }

        $laporan->delete();

        return response()->json([
            'message' => 'Laporan berhasil dihapus.',
        ]);
    }
}
```

**Penjelasan per bagian:**
- `index()`: Jika dipanggil via `fetch()` dengan header `Accept: application/json` (tanpa `X-Inertia`), langsung mengembalikan JSON `{ laporans }`; jika kunjungan halaman biasa, merender `Laporan::index` beserta daftar `sensors` untuk dropdown. Petani otomatis difilter hanya melihat laporannya sendiri.
- `store()`: Menyimpan file ke `storage/app/public/laporans`, mengisi `user_id` dari user yang login, me-load relasi `user` & `sensor`, dan mengembalikan `201 Created`.
- `update()`: Memeriksa `$laporan->user_id !== $request->user()->id` (`403`), menghapus file bukti lama jika ada file baru yang diunggah, lalu mengembalikan JSON terbaru.
- `destroy()`: Mengizinkan admin menghapus laporan siapa pun atau petani menghapus miliknya sendiri, sekaligus membersihkan file fisik di disk `public`.

---

### `Modules/Laporan/resources/js/pages/index.tsx`
**Fungsi file ini:** Halaman manajemen laporan berbasis `useState` dan `fetch()` + `FormData` yang mendukung tambah, edit, muat ulang, upload file, lihat bukti, validasi per-field, serta hapus tanpa refresh halaman.

**Isi lengkap file saat ini:**
```tsx
import { Head, usePage } from '@inertiajs/react';
import {
    ExternalLink,
    FileText,
    Loader2,
    Pencil,
    RefreshCw,
    Trash2,
} from 'lucide-react';
import { useRef, useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import type { Auth } from '@/types';

type SensorOption = {
    id: number;
    nama_sensor: string;
    jenis_sensor: string;
    lokasi_lahan: string;
};

type LaporanItem = {
    id: number;
    user_id: number;
    sensor_id: number;
    deskripsi_laporan: string;
    file_bukti: string | null;
    nama_file: string | null;
    file_url: string | null;
    created_at: string;
    user?: {
        id: number;
        name: string;
    };
    sensor?: SensorOption;
};

type LaporanIndexProps = {
    laporans: LaporanItem[];
    sensors: SensorOption[];
};

function getCsrfToken(): string {
    return (
        document
            .querySelector('meta[name="csrf-token"]')
            ?.getAttribute('content') ?? ''
    );
}

export default function LaporanIndex({
    laporans: initialLaporans,
    sensors,
}: LaporanIndexProps) {
    const { auth } = usePage<{ auth: Auth }>().props;
    const isAdmin = auth.user?.role === 'admin';
    const isPetani = auth.user?.role === 'petani';

    const [laporans, setLaporans] = useState<LaporanItem[]>(initialLaporans);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [sensorId, setSensorId] = useState<string>(
        sensors[0] ? String(sensors[0].id) : '',
    );
    const [deskripsiLaporan, setDeskripsiLaporan] = useState<string>('');
    const [fileBukti, setFileBukti] = useState<File | null>(null);
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [statusMessage, setStatusMessage] = useState<string | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [laporanToDelete, setLaporanToDelete] = useState<LaporanItem | null>(
        null,
    );
    const [deleting, setDeleting] = useState(false);

    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const resetForm = () => {
        setEditingId(null);
        setSensorId(sensors[0] ? String(sensors[0].id) : '');
        setDeskripsiLaporan('');
        setFileBukti(null);
        setErrors({});
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleRefresh = async () => {
        setRefreshing(true);
        setErrorMessage(null);
        try {
            const response = await fetch('/laporans', {
                headers: { Accept: 'application/json' },
            });
            if (!response.ok) {
                throw new Error('Gagal memuat ulang daftar laporan.');
            }
            const json = (await response.json()) as {
                laporans: LaporanItem[];
            };
            setLaporans(json.laporans);
        } catch (err) {
            setErrorMessage(
                err instanceof Error
                    ? err.message
                    : 'Terjadi kesalahan saat memuat data.',
            );
        } finally {
            setRefreshing(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        setErrors({});
        setStatusMessage(null);
        setErrorMessage(null);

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

            const json = (await response.json()) as {
                message?: string;
                laporan?: LaporanItem;
                errors?: Record<string, string[]>;
            };

            if (response.status === 422 && json.errors) {
                setErrors(json.errors);
                return;
            }

            if (!response.ok || !json.laporan) {
                setErrorMessage(json.message ?? 'Gagal menyimpan laporan.');
                return;
            }

            if (editingId !== null) {
                setLaporans((prev) =>
                    prev.map((item) =>
                        item.id === editingId ? json.laporan! : item,
                    ),
                );
            } else {
                setLaporans((prev) => [json.laporan!, ...prev]);
            }

            setStatusMessage(json.message ?? 'Laporan berhasil disimpan.');
            resetForm();
        } catch {
            setErrorMessage('Terjadi kesalahan jaringan saat mengirim data.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleEdit = (laporan: LaporanItem) => {
        setEditingId(laporan.id);
        setSensorId(String(laporan.sensor_id));
        setDeskripsiLaporan(laporan.deskripsi_laporan);
        setFileBukti(null);
        setErrors({});
        setStatusMessage(null);
        setErrorMessage(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const confirmDelete = async () => {
        if (!laporanToDelete) return;
        setDeleting(true);
        setStatusMessage(null);
        setErrorMessage(null);

        try {
            const response = await fetch(`/laporans/${laporanToDelete.id}`, {
                method: 'DELETE',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
            });

            const json = (await response.json()) as { message?: string };

            if (!response.ok) {
                setErrorMessage(json.message ?? 'Gagal menghapus laporan.');
                return;
            }

            setLaporans((prev) =>
                prev.filter((item) => item.id !== laporanToDelete.id),
            );
            if (editingId === laporanToDelete.id) {
                resetForm();
            }
            setStatusMessage(json.message ?? 'Laporan berhasil dihapus.');
        } catch {
            setErrorMessage('Terjadi kesalahan jaringan saat menghapus data.');
        } finally {
            setDeleting(false);
            setLaporanToDelete(null);
        }
    };

    return (
        <>
            <Head title="Laporan Kondisi Lahan" />
            <div className="flex h-full flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Laporan Kondisi Lahan
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {isPetani
                                ? 'Kelola laporan kondisi lahan Anda secara real-time tanpa refresh.'
                                : 'Lihat dan kelola seluruh laporan dari petani (Admin).'}
                        </p>
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleRefresh}
                        disabled={refreshing}
                    >
                        <RefreshCw
                            className={`mr-2 size-4 ${refreshing ? 'animate-spin' : ''}`}
                        />
                        Muat Ulang
                    </Button>
                </div>

                {statusMessage && (
                    <div className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/50 dark:text-green-200">
                        {statusMessage}
                    </div>
                )}

                {errorMessage && (
                    <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">
                        {errorMessage}
                    </div>
                )}

                {isPetani && (
                    <Card>
                        <CardHeader>
                            <CardTitle>
                                {editingId !== null
                                    ? `Edit Laporan #${editingId}`
                                    : 'Buat Laporan Baru'}
                            </CardTitle>
                            <CardDescription>
                                Pilih sensor, tuliskan deskripsi kondisi, dan
                                unggah bukti (JPG/PNG/PDF, maks. 2MB).
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form
                                onSubmit={handleSubmit}
                                noValidate
                                className="space-y-4"
                            >
                                <div className="space-y-2">
                                    <Label htmlFor="sensor_id">Sensor</Label>
                                    <select
                                        id="sensor_id"
                                        value={sensorId}
                                        onChange={(e) =>
                                            setSensorId(e.target.value)
                                        }
                                        required
                                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-xs focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                                    >
                                        <option value="" disabled>
                                            -- Pilih Sensor --
                                        </option>
                                        {sensors.map((sensor) => (
                                            <option
                                                key={sensor.id}
                                                value={sensor.id}
                                            >
                                                {sensor.nama_sensor} (
                                                {sensor.jenis_sensor} -{' '}
                                                {sensor.lokasi_lahan})
                                            </option>
                                        ))}
                                    </select>
                                    <InputError
                                        message={errors.sensor_id?.[0]}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="deskripsi_laporan">
                                        Deskripsi Kondisi
                                    </Label>
                                    <textarea
                                        id="deskripsi_laporan"
                                        rows={3}
                                        value={deskripsiLaporan}
                                        onChange={(e) =>
                                            setDeskripsiLaporan(e.target.value)
                                        }
                                        placeholder="Jelaskan kondisi tanaman, tanah, atau anomali sensor..."
                                        required
                                        className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
                                    />
                                    <InputError
                                        message={errors.deskripsi_laporan?.[0]}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="file_bukti">
                                        {editingId !== null
                                            ? 'File Bukti (Opsional saat edit, JPG/PNG/PDF maks. 2MB)'
                                            : 'File Bukti (Wajib, JPG/PNG/PDF maks. 2MB)'}
                                    </Label>
                                    <input
                                        ref={fileInputRef}
                                        id="file_bukti"
                                        type="file"
                                        accept=".jpg,.jpeg,.png,.pdf"
                                        onChange={(e) =>
                                            setFileBukti(
                                                e.target.files?.[0] ?? null,
                                            )
                                        }
                                        className="block w-full text-sm file:mr-4 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm file:font-medium"
                                    />
                                    <InputError
                                        message={errors.file_bukti?.[0]}
                                    />
                                </div>

                                <div className="flex items-center gap-2 pt-1">
                                    <Button type="submit" disabled={submitting}>
                                        {submitting && (
                                            <Loader2 className="mr-2 size-4 animate-spin" />
                                        )}
                                        {submitting
                                            ? 'Menyimpan...'
                                            : editingId !== null
                                              ? 'Simpan Perubahan'
                                              : 'Kirim Laporan'}
                                    </Button>
                                    {editingId !== null && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={resetForm}
                                        >
                                            Batal Edit
                                        </Button>
                                    )}
                                </div>
                            </form>
                        </CardContent>
                    </Card>
                )}

                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <FileText className="size-4" />
                            Daftar Laporan ({laporans.length})
                        </CardTitle>
                        <CardDescription>
                            {isAdmin
                                ? 'Menampilkan seluruh laporan petani.'
                                : 'Menampilkan laporan yang Anda buat.'}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {laporans.length === 0 ? (
                            <p className="py-8 text-center text-sm text-muted-foreground">
                                Belum ada laporan.
                            </p>
                        ) : (
                            <div className="divide-y rounded-md border">
                                {laporans.map((laporan) => (
                                    <div
                                        key={laporan.id}
                                        className="flex flex-wrap items-start justify-between gap-4 p-4"
                                    >
                                        <div className="min-w-0 flex-1 space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-medium">
                                                    {laporan.sensor
                                                        ?.nama_sensor ??
                                                        `Sensor #${laporan.sensor_id}`}
                                                </span>
                                                {laporan.sensor && (
                                                    <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">
                                                        {
                                                            laporan.sensor
                                                                .lokasi_lahan
                                                        }
                                                    </span>
                                                )}
                                                {isAdmin && laporan.user && (
                                                    <span className="text-xs text-muted-foreground">
                                                        oleh {laporan.user.name}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="break-words text-sm text-foreground/90">
                                                {laporan.deskripsi_laporan}
                                            </p>
                                            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                                                <span>
                                                    {new Date(
                                                        laporan.created_at,
                                                    ).toLocaleDateString(
                                                        'id-ID',
                                                    )}
                                                </span>
                                                {laporan.file_url && (
                                                    <a
                                                        href={laporan.file_url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4"
                                                    >
                                                        <ExternalLink className="size-3" />
                                                        Lihat Bukti
                                                        {laporan.nama_file
                                                            ? ` (${laporan.nama_file})`
                                                            : ''}
                                                    </a>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            {isPetani && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() =>
                                                        handleEdit(laporan)
                                                    }
                                                >
                                                    <Pencil className="mr-1 size-3.5" />
                                                    Edit
                                                </Button>
                                            )}
                                            {(isAdmin ||
                                                laporan.user_id ===
                                                    auth.user?.id) && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="destructive"
                                                    onClick={() =>
                                                        setLaporanToDelete(
                                                            laporan,
                                                        )
                                                    }
                                                >
                                                    <Trash2 className="mr-1 size-3.5" />
                                                    Hapus
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            <Dialog
                open={laporanToDelete !== null}
                onOpenChange={(open) => {
                    if (!open) setLaporanToDelete(null);
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Konfirmasi Hapus Laporan</DialogTitle>
                        <DialogDescription>
                            Apakah Anda yakin ingin menghapus laporan ini? File
                            bukti terkait juga akan dihapus permanen.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setLaporanToDelete(null)}
                            disabled={deleting}
                        >
                            Batal
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={confirmDelete}
                            disabled={deleting}
                        >
                            {deleting && (
                                <Loader2 className="mr-2 size-4 animate-spin" />
                            )}
                            {deleting ? 'Menghapus...' : 'Ya, Hapus'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

LaporanIndex.layout = {
    breadcrumbs: [
        {
            title: 'Laporan',
            href: '/laporans',
        },
    ],
};
```

**Penjelasan per bagian:**
- `getCsrfToken()`: Mengambil token dari `<meta name="csrf-token">` agar setiap request `POST`/`DELETE` via `fetch()` lolos proteksi CSRF Laravel.
- `handleSubmit()`: Mengirim `FormData` ke `/laporans` (create) atau `/laporans/${editingId}` dengan `_method=PUT` (update—karena PHP tidak mem-parsing `multipart/form-data` pada HTTP `PUT`), mem-parse error `422` ke state `errors` untuk ditampilkan di bawah input, dan memperbarui array `laporans` di `useState` tanpa reload.
- `handleRefresh()` & `confirmDelete()`: Mengambil ulang JSON dari `GET /laporans` dan menghapus data via `DELETE /laporans/${id}` lengkap dengan modal konfirmasi dan indikator loading.

---

## Langkah 7: Layout Utama, Navigasi Role-Aware, Dark Mode, & Pengujian Pest

```powershell
npm run build
php artisan test
```

### `resources/js/layouts/app/app-sidebar-layout.tsx`
**Fungsi file ini:** Layout utama aplikasi yang menyusun sidebar navigasi, header, area konten dinamis `{children}`, dan footer semantik.

**Isi lengkap file saat ini:**
```tsx
import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import type { AppLayoutProps } from '@/types';

export default function AppSidebarLayout({
    children,
    breadcrumbs = [],
}: AppLayoutProps) {
    return (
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
    );
}
```

**Penjelasan per bagian:**
- `AppContent` (`flex min-h-screen flex-col`) & `<div className="flex-1">{children}</div>`: Memastikan `<footer>` selalu menempel di bagian bawah viewport meski konten halaman pendek.

---

### `resources/js/components/app-sidebar-header.tsx`
**Fungsi file ini:** Komponen `<header>` yang menampilkan judul aplikasi, breadcrumbs halaman aktif, dan tombol toggle mode terang/gelap.

**Isi lengkap file saat ini:**
```tsx
import { Moon, Sun } from 'lucide-react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { Button } from '@/components/ui/button';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { useAppearance } from '@/hooks/use-appearance';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const isDark = resolvedAppearance === 'dark';

    const toggleTheme = () => {
        updateAppearance(isDark ? 'light' : 'dark');
    };

    return (
        <header className="flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-3 border-b border-sidebar-border/50 px-4 py-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:min-h-12 md:px-6">
            <div className="flex min-w-0 items-center gap-2">
                <SidebarTrigger className="-ml-1 shrink-0" />
                <div className="min-w-0">
                    <p className="truncate text-sm font-semibold tracking-tight">
                        AgriSense – Monitoring Sensor Pertanian Kabupaten
                        Bandung
                    </p>
                    <Breadcrumbs breadcrumbs={breadcrumbs} />
                </div>
            </div>

            <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={toggleTheme}
                aria-label={
                    isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'
                }
                className="shrink-0"
            >
                {isDark ? (
                    <>
                        <Sun className="mr-1.5 size-4" />
                        <span className="hidden sm:inline">Mode Terang</span>
                    </>
                ) : (
                    <>
                        <Moon className="mr-1.5 size-4" />
                        <span className="hidden sm:inline">Mode Gelap</span>
                    </>
                )}
            </Button>
        </header>
    );
}
```

**Penjelasan per bagian:**
- `<header>`: Menampilkan teks *"AgriSense – Monitoring Sensor Pertanian Kabupaten Bandung"* dan `Breadcrumbs`.
- `useAppearance()`: Menggunakan hook tema bawaan starter kit untuk mengganti mode `light`/`dark` langsung dari header di semua halaman.

---

### `resources/js/components/app-sidebar.tsx`
**Fungsi file ini:** Komponen sidebar navigasi utama berisi menu Dashboard, Sensor, Tambah Sensor (admin-only), Laporan, Profile, dan Logout dalam elemen `<nav>` semantik.

**Isi lengkap file saat ini:**
```tsx
import { Link, router, usePage } from '@inertiajs/react';
import {
    Activity,
    FileText,
    LayoutGrid,
    LogOut,
    PlusCircle,
    UserCog,
} from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { dashboard, logout } from '@/routes';
import { edit as editProfile } from '@/routes/profile';
import type { Auth, NavItem } from '@/types';

export function AppSidebar() {
    const { auth } = usePage<{ auth: Auth }>().props;
    const isAdmin = auth.user?.role === 'admin';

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

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={dashboard()} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <nav aria-label="Navigasi Utama">
                    <NavMain items={mainNavItems} />
                </nav>
            </SidebarContent>

            <SidebarFooter>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton asChild>
                            <Link
                                href={logout()}
                                method="post"
                                as="button"
                                onClick={() => router.flushAll()}
                                className="w-full"
                            >
                                <LogOut />
                                <span>Logout</span>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
```

**Penjelasan per bagian:**
- `mainNavItems`: Menyusun daftar menu berbasis `isAdmin` (menu **Tambah Sensor** hanya dirender untuk admin) dan mengarahkan **Dashboard** ke `/admin/dashboard` atau `/petani/dashboard`.
- `<nav aria-label="Navigasi Utama">`: Memberikan struktur semantik HTML5 pada navigasi sidebar.
- Tombol **Logout**: Menggunakan `Link` Inertia dengan `method="post"` ke route `logout()` dan membersihkan cache client via `router.flushAll()`.

---

### Ringkasan Pengujian Otomatis (Pest Test Suite — 56 Passed, 296 Assertions)
- `tests/Feature/RoleAccessTest.php`: Menguji bahwa self-register menghasilkan role `petani`, `/dashboard` me-redirect sesuai role, admin dapat mengakses `/admin/dashboard` & `/sensors/create`, petani mendapat `403` pada route admin, dan guest diarahkan ke `/login`.
- `tests/Feature/SensorCrudTest.php`: Menguji CRUD sensor oleh admin, validasi `SensorRequest`, pencarian (`?search=...`), pagination 10 data per halaman, penolakan `403` bagi petani pada aksi tulis sensor, dan akurasi `totalSensors` di dashboard admin.
- `tests/Feature/LaporanAjaxCrudTest.php`: Menguji AJAX JSON `store`/`update`/`destroy` beserta upload & penghapusan file di storage, penolakan file tidak valid atau >2MB dengan pesan bahasa Indonesia, isolasi kepemilikan petani vs hak lihat/hapus admin, serta akurasi data asli di kedua dashboard.
- `tests/Feature/DashboardTest.php`: Memastikan `/dashboard` mengarahkan user terautentikasi ke dashboard sesuai role dan mengembalikan HTTP `200` pada halaman tujuan.
