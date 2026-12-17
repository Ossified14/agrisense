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
