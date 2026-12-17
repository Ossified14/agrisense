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
