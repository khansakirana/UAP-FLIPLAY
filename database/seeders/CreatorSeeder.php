<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class CreatorSeeder extends Seeder
{
    /**
     * Seed creator account for FlipPlay Creator Studio.
     */
    public function run(): void
    {
        $creator = User::firstOrNew([
            'email' => 'creator@flipplay.test',
        ]);

        $creator->name = 'Creator FlipPlay';
        $creator->password = 'password123';
        $creator->role = 'creator';
        $creator->save();
    }
}
