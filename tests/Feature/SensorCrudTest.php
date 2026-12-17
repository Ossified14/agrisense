<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Modules\Sensor\Models\Sensor;

uses(RefreshDatabase::class);

test('admin can create, update, and delete a sensor', function () {
    $admin = User::factory()->create(['role' => 'admin']);

    $this->actingAs($admin)
        ->post('/sensors', [
            'nama_sensor' => 'Sensor Kelembaban Blok A',
            'jenis_sensor' => 'Kelembaban Tanah',
            'lokasi_lahan' => 'Blok A',
            'deskripsi' => 'Terpasang di kedalaman 20cm',
            'ambang_batas' => 45,
        ])
        ->assertRedirect('/sensors');

    $sensor = Sensor::first();
    expect($sensor)->not->toBeNull();
    expect($sensor->nama_sensor)->toBe('Sensor Kelembaban Blok A');

    $this->actingAs($admin)
        ->get("/sensors/{$sensor->id}/edit")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Sensor::edit', false)
            ->where('sensor.id', $sensor->id)
        );

    $this->actingAs($admin)
        ->put("/sensors/{$sensor->id}", [
            'nama_sensor' => 'Sensor Kelembaban Blok A Updated',
            'jenis_sensor' => 'Kelembaban Tanah',
            'lokasi_lahan' => 'Blok A2',
            'deskripsi' => null,
            'ambang_batas' => 50,
        ])
        ->assertRedirect('/sensors');

    expect($sensor->fresh()->nama_sensor)->toBe('Sensor Kelembaban Blok A Updated');

    $this->actingAs($admin)
        ->delete("/sensors/{$sensor->id}")
        ->assertRedirect('/sensors');

    expect(Sensor::count())->toBe(0);
});

test('sensor validation requires nama_sensor, jenis_sensor, and lokasi_lahan', function () {
    $admin = User::factory()->create(['role' => 'admin']);

    $this->actingAs($admin)
        ->post('/sensors', [
            'nama_sensor' => '',
            'jenis_sensor' => '',
            'lokasi_lahan' => '',
            'ambang_batas' => 'bukan-angka',
        ])
        ->assertSessionHasErrors(['nama_sensor', 'jenis_sensor', 'lokasi_lahan', 'ambang_batas']);
});

test('sensor index supports search and 10-per-page pagination', function () {
    $petani = User::factory()->create(['role' => 'petani']);

    for ($i = 1; $i <= 12; $i++) {
        Sensor::create([
            'nama_sensor' => "Sensor Suhu #{$i}",
            'jenis_sensor' => 'Suhu Udara',
            'lokasi_lahan' => "Blok {$i}",
        ]);
    }

    Sensor::create([
        'nama_sensor' => 'Sensor pH Tanah',
        'jenis_sensor' => 'Keasaman',
        'lokasi_lahan' => 'Greenhouse 2',
    ]);

    $this->actingAs($petani)
        ->get('/sensors')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Sensor::index', false)
            ->has('sensors.data', 10)
            ->where('sensors.total', 13)
        );

    $this->actingAs($petani)
        ->get('/sensors?search=Keasaman')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('sensors.data', 1)
            ->where('sensors.data.0.nama_sensor', 'Sensor pH Tanah')
        );
});

test('petani cannot create, edit, update, or delete sensors', function () {
    $petani = User::factory()->create(['role' => 'petani']);
    $sensor = Sensor::create([
        'nama_sensor' => 'Sensor Uji',
        'jenis_sensor' => 'Suhu',
        'lokasi_lahan' => 'Blok B',
    ]);

    $this->actingAs($petani)->get("/sensors/{$sensor->id}")->assertOk();

    $this->actingAs($petani)->get('/sensors/create')->assertForbidden();
    $this->actingAs($petani)->post('/sensors', [])->assertForbidden();
    $this->actingAs($petani)->get("/sensors/{$sensor->id}/edit")->assertForbidden();
    $this->actingAs($petani)->put("/sensors/{$sensor->id}", [])->assertForbidden();
    $this->actingAs($petani)->delete("/sensors/{$sensor->id}")->assertForbidden();
});

test('admin dashboard shows real sensor count', function () {
    $admin = User::factory()->create(['role' => 'admin']);

    Sensor::create([
        'nama_sensor' => 'Sensor 1',
        'jenis_sensor' => 'Suhu',
        'lokasi_lahan' => 'Blok A',
    ]);
    Sensor::create([
        'nama_sensor' => 'Sensor 2',
        'jenis_sensor' => 'Kelembaban',
        'lokasi_lahan' => 'Blok B',
    ]);

    $this->actingAs($admin)
        ->get('/admin/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/dashboard')
            ->where('totalSensors', 2)
        );
});
