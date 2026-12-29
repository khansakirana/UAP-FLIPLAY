<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Media extends Model
{
    use HasFactory;

    protected $table = 'media';

    protected $fillable = [
        'title',
        'category',
        'description',
        'episodes',
        'format',
        'file_path',
    ];

    protected $casts = [
        'episodes' => 'integer',
    ];

    public function users()
    {
        return $this->belongsToMany(User::class);
    }

    public function scopeSearch($query, ?string $title)
    {
        if ($title) {
            return $query->where('title', 'like', "%{$title}%");
        }

        return $query;
    }
}
