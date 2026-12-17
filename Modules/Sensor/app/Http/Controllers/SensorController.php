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
