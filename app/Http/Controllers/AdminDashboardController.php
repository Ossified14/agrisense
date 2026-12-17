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
