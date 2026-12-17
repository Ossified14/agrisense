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
