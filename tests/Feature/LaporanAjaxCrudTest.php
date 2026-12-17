<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Modules\Laporan\Models\Laporan;
use Modules\Sensor\Models\Sensor;

uses(RefreshDatabase::class);

test('petani can create, update, and delete own laporan with file upload via ajax json', function () {
    Storage::fake('public');

    $petani = User::factory()->create(['role' => 'petani']);
    $sensor = Sensor::create([
        'nama_sensor' => 'Sensor Kelembaban #1',
        'jenis_sensor' => 'Kelembaban',
        'lokasi_lahan' => 'Blok A',
    ]);

    $file = UploadedFile::fake()->image('bukti.jpg');

    $storeResponse = $this->actingAs($petani)
        ->postJson('/laporans', [
            'sensor_id' => $sensor->id,
            'deskripsi_laporan' => 'Tanah terlalu kering di pagi hari.',
            'file_bukti' => $file,
        ]);

    $storeResponse->assertCreated()
        ->assertJsonPath('laporan.deskripsi_laporan', 'Tanah terlalu kering di pagi hari.')
        ->assertJsonPath('laporan.nama_file', 'bukti.jpg');

    $laporan = Laporan::first();
    expect($laporan)->not->toBeNull();
    Storage::disk('public')->assertExists($laporan->file_bukti);

    $newFile = UploadedFile::fake()->create('laporan.pdf', 100, 'application/pdf');
    $oldPath = $laporan->file_bukti;

    $updateResponse = $this->actingAs($petani)
        ->postJson("/laporans/{$laporan->id}", [
            '_method' => 'PUT',
            'sensor_id' => $sensor->id,
            'deskripsi_laporan' => 'Sudah disiram, kelembaban membaik.',
            'file_bukti' => $newFile,
        ]);

    $updateResponse->assertOk()
        ->assertJsonPath('laporan.deskripsi_laporan', 'Sudah disiram, kelembaban membaik.')
        ->assertJsonPath('laporan.nama_file', 'laporan.pdf');

    Storage::disk('public')->assertMissing($oldPath);
    $newPath = $laporan->fresh()->file_bukti;
    Storage::disk('public')->assertExists($newPath);

    $this->actingAs($petani)
        ->deleteJson("/laporans/{$laporan->id}")
        ->assertOk();

    expect(Laporan::count())->toBe(0);
    Storage::disk('public')->assertMissing($newPath);
});

test('laporan validation rejects invalid file type or oversized file', function () {
    Storage::fake('public');

    $petani = User::factory()->create(['role' => 'petani']);
    $sensor = Sensor::create([
        'nama_sensor' => 'Sensor Suhu #1',
        'jenis_sensor' => 'Suhu',
        'lokasi_lahan' => 'Blok B',
    ]);

    $invalidFile = UploadedFile::fake()->create('script.exe', 100);

    $this->actingAs($petani)
        ->postJson('/laporans', [
            'sensor_id' => $sensor->id,
            'deskripsi_laporan' => 'Uji file tidak valid',
            'file_bukti' => $invalidFile,
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['file_bukti']);

    $oversized = UploadedFile::fake()->create('besar.pdf', 3000, 'application/pdf');

    $this->actingAs($petani)
        ->postJson('/laporans', [
            'sensor_id' => $sensor->id,
            'deskripsi_laporan' => 'Uji file terlalu besar',
            'file_bukti' => $oversized,
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['file_bukti']);

    $this->actingAs($petani)
        ->postJson('/laporans', [
            'sensor_id' => '',
            'deskripsi_laporan' => '',
        ])
        ->assertStatus(422)
        ->assertJsonPath('errors.sensor_id.0', 'Sensor wajib dipilih.')
        ->assertJsonPath('errors.deskripsi_laporan.0', 'Deskripsi kondisi wajib diisi.')
        ->assertJsonPath('errors.file_bukti.0', 'File bukti wajib diunggah saat membuat laporan.');
});

test('petani only sees and manages own reports while admin sees and can delete all', function () {
    $admin = User::factory()->create(['role' => 'admin']);
    $petaniA = User::factory()->create(['role' => 'petani']);
    $petaniB = User::factory()->create(['role' => 'petani']);
    $sensor = Sensor::create([
        'nama_sensor' => 'Sensor pH #1',
        'jenis_sensor' => 'pH',
        'lokasi_lahan' => 'Blok C',
    ]);

    $laporanA = Laporan::create([
        'user_id' => $petaniA->id,
        'sensor_id' => $sensor->id,
        'deskripsi_laporan' => 'Laporan milik Petani A',
    ]);
    $laporanB = Laporan::create([
        'user_id' => $petaniB->id,
        'sensor_id' => $sensor->id,
        'deskripsi_laporan' => 'Laporan milik Petani B',
    ]);

    // Petani A only sees own report
    $this->actingAs($petaniA)
        ->getJson('/laporans')
        ->assertOk()
        ->assertJsonCount(1, 'laporans')
        ->assertJsonPath('laporans.0.id', $laporanA->id);

    // Petani A cannot update or delete Petani B's report
    $this->actingAs($petaniA)
        ->postJson("/laporans/{$laporanB->id}", [
            '_method' => 'PUT',
            'sensor_id' => $sensor->id,
            'deskripsi_laporan' => 'Coba ubah milik orang lain',
        ])
        ->assertForbidden();

    $this->actingAs($petaniA)
        ->deleteJson("/laporans/{$laporanB->id}")
        ->assertForbidden();

    // Admin sees all reports, cannot create, and can delete any report
    $this->actingAs($admin)
        ->getJson('/laporans')
        ->assertOk()
        ->assertJsonCount(2, 'laporans');

    $this->actingAs($admin)
        ->postJson('/laporans', [
            'sensor_id' => $sensor->id,
            'deskripsi_laporan' => 'Admin coba buat',
        ])
        ->assertForbidden();

    $this->actingAs($admin)
        ->deleteJson("/laporans/{$laporanB->id}")
        ->assertOk();

    expect(Laporan::count())->toBe(1);
});

test('admin and petani dashboards use real laporan counts and lists', function () {
    $admin = User::factory()->create(['role' => 'admin']);
    $petani = User::factory()->create(['role' => 'petani']);
    $otherPetani = User::factory()->create(['role' => 'petani']);
    $sensor = Sensor::create([
        'nama_sensor' => 'Sensor Cahaya',
        'jenis_sensor' => 'Lux',
        'lokasi_lahan' => 'Blok D',
    ]);

    Laporan::create([
        'user_id' => $petani->id,
        'sensor_id' => $sensor->id,
        'deskripsi_laporan' => 'Laporan Petani 1',
    ]);
    Laporan::create([
        'user_id' => $otherPetani->id,
        'sensor_id' => $sensor->id,
        'deskripsi_laporan' => 'Laporan Petani Lain',
    ]);

    $this->actingAs($admin)
        ->get('/admin/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/dashboard')
            ->where('totalSensors', 1)
            ->where('totalLaporan', 2)
        );

    $this->actingAs($petani)
        ->get('/petani/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('petani/dashboard')
            ->has('myReports', 1)
            ->where('myReports.0.deskripsi_laporan', 'Laporan Petani 1')
        );
});
