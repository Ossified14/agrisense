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
