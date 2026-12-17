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
