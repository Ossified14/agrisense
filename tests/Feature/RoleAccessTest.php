<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('self-registered user gets petani role by default', function () {
    $response = $this->post('/register', [
        'name' => 'Petani Baru',
        'email' => 'petani.baru@agrisense.test',
        'password' => 'password123!',
        'password_confirmation' => 'password123!',
    ]);

    $response->assertRedirect();

    $user = User::where('email', 'petani.baru@agrisense.test')->first();
    expect($user)->not->toBeNull();
    expect($user->role)->toBe('petani');
});

test('dashboard redirects based on user role', function () {
    $admin = User::factory()->create(['role' => 'admin']);
    $petani = User::factory()->create(['role' => 'petani']);

    $this->actingAs($admin)
        ->get('/dashboard')
        ->assertRedirect('/admin/dashboard');

    $this->actingAs($petani)
        ->get('/dashboard')
        ->assertRedirect('/petani/dashboard');
});

test('admin can access admin dashboard and sensor management routes', function () {
    $admin = User::factory()->create(['role' => 'admin']);

    $this->actingAs($admin)->get('/admin/dashboard')->assertOk();
    $this->actingAs($admin)->get('/sensors')->assertOk();
    $this->actingAs($admin)->get('/sensors/create')->assertOk();
    $this->actingAs($admin)->get('/laporans')->assertOk();
});

test('petani gets 403 when accessing admin dashboard or sensor create route', function () {
    $petani = User::factory()->create(['role' => 'petani']);

    $this->actingAs($petani)->get('/petani/dashboard')->assertOk();
    $this->actingAs($petani)->get('/sensors')->assertOk();
    $this->actingAs($petani)->get('/laporans')->assertOk();

    $this->actingAs($petani)->get('/admin/dashboard')->assertForbidden();
    $this->actingAs($petani)->get('/sensors/create')->assertForbidden();
});

test('guests are redirected to login on protected routes', function () {
    $this->get('/dashboard')->assertRedirect('/login');
    $this->get('/admin/dashboard')->assertRedirect('/login');
    $this->get('/petani/dashboard')->assertRedirect('/login');
    $this->get('/sensors')->assertRedirect('/login');
    $this->get('/laporans')->assertRedirect('/login');
});
