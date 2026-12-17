<?php

namespace Modules\Sensor\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class SensorRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->isAdmin() ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'nama_sensor' => ['required', 'string', 'max:255'],
            'jenis_sensor' => ['required', 'string', 'max:255'],
            'lokasi_lahan' => ['required', 'string', 'max:255'],
            'deskripsi' => ['nullable', 'string'],
            'ambang_batas' => ['nullable', 'integer'],
        ];
    }

    /**
     * Get custom error messages for validator errors.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'nama_sensor.required' => 'Nama sensor wajib diisi.',
            'nama_sensor.string' => 'Nama sensor harus berupa teks.',
            'nama_sensor.max' => 'Nama sensor maksimal 255 karakter.',
            'jenis_sensor.required' => 'Jenis sensor wajib diisi.',
            'jenis_sensor.string' => 'Jenis sensor harus berupa teks.',
            'jenis_sensor.max' => 'Jenis sensor maksimal 255 karakter.',
            'lokasi_lahan.required' => 'Lokasi lahan wajib diisi.',
            'lokasi_lahan.string' => 'Lokasi lahan harus berupa teks.',
            'lokasi_lahan.max' => 'Lokasi lahan maksimal 255 karakter.',
            'deskripsi.string' => 'Deskripsi harus berupa teks.',
            'ambang_batas.integer' => 'Ambang batas harus berupa angka bulat.',
        ];
    }
}
