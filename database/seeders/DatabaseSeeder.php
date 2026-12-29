<?php

namespace Database\Seeders;

use App\Models\Media;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $user1 = User::factory()->create([
            'name' => 'Pengguna FlipPlay',
            'email' => 'user@flipplay.test',
        ]);

        User::factory()->create([
            'name' => 'Budi Santoso',
            'email' => 'budi@flipplay.test',
        ]);

        $jujutsu = Media::create([
            'title' => 'Jujutsu Kaisen',
            'category' => 'Anime',
            'description' => 'Anime action dan supernatural.',
            'episodes' => 24,
        ]);

        Media::create([
            'title' => 'Your Name',
            'category' => 'Anime',
            'description' => 'Anime drama dan romance.',
            'episodes' => 1,
        ]);

        $blueLock = Media::create([
            'title' => 'Blue Lock',
            'category' => 'Manga',
            'description' => 'Manga bertema sepak bola.',
            'format' => 'Digital',
        ]);

        Media::create([
            'title' => 'The Beginning After The End',
            'category' => 'Light Novel',
            'description' => 'Novel fantasi petualangan.',
            'format' => 'Digital',
        ]);

        $user1->media()->attach([$jujutsu->id, $blueLock->id]);

        $this->call(CreatorSeeder::class);
    }
}
