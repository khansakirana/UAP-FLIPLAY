<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreMediaRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $media = $this->route('media');
        $mediaId = is_object($media) ? $media->id : $media;
        $isPatch = $this->isMethod('PATCH');

        return [
            'title' => [
                $isPatch ? 'sometimes' : 'required',
                'string',
                'max:255',
                Rule::unique('media', 'title')->ignore($mediaId),
            ],
            'category' => [
                $isPatch ? 'sometimes' : 'required',
                'string',
                'max:100',
            ],
            'description' => 'nullable|string',
            'episodes' => 'nullable|integer|min:0',
            'format' => 'nullable|string|max:100',
            'file_path' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:10240',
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
            'title.required' => 'Judul media wajib diisi',
            'title.unique' => 'Judul media sudah terdaftar',
            'title.max' => 'Judul media maksimal 255 karakter',
            'category.required' => 'Kategori media wajib diisi',
            'episodes.integer' => 'Jumlah episode harus berupa angka',
            'episodes.min' => 'Jumlah episode tidak boleh kurang dari 0',
            'file_path.image' => 'File harus berupa gambar',
            'file_path.mimes' => 'Format gambar harus jpg, jpeg, png, atau webp',
            'file_path.max' => 'Ukuran gambar maksimal 10 MB',
        ];
    }
}
