<?php

namespace Modules\Laporan\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class LaporanRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     * Only petani can create or update reports.
     */
    public function authorize(): bool
    {
        return $this->user()?->isPetani() ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $isCreating = $this->route('laporan') === null;

        return [
            'sensor_id' => ['required', 'integer', 'exists:sensors,id'],
            'deskripsi_laporan' => ['required', 'string'],
            'file_bukti' => [
                $isCreating ? 'required' : 'nullable',
                'file',
                'mimes:jpg,jpeg,png,pdf',
                'max:2048',
            ],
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
            'sensor_id.required' => 'Sensor wajib dipilih.',
            'sensor_id.integer' => 'Sensor tidak valid.',
            'sensor_id.exists' => 'Sensor yang dipilih tidak ditemukan.',
            'deskripsi_laporan.required' => 'Deskripsi kondisi wajib diisi.',
            'deskripsi_laporan.string' => 'Deskripsi kondisi harus berupa teks.',
            'file_bukti.required' => 'File bukti wajib diunggah saat membuat laporan.',
            'file_bukti.file' => 'File bukti harus berupa berkas yang valid.',
            'file_bukti.mimes' => 'File bukti harus berformat JPG, PNG, atau PDF.',
            'file_bukti.max' => 'Ukuran file bukti maksimal 2MB.',
        ];
    }
}
