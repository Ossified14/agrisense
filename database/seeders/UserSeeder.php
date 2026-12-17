<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class UserSeeder extends Seeder
{
    /**
     * Seed default admin and petani accounts for AgriSense.
     */
    public function run(): void
    {
        User::updateOrCreate(
            ['email' => 'admin@agrisense.test'],
            [
                'name' => 'Admin AgriSense',
                'password' => 'password',
                'role' => 'admin',
                'email_verified_at' => now(),
            ],
        );

        User::updateOrCreate(
            ['email' => 'petani@agrisense.test'],
            [
                'name' => 'Petani AgriSense',
                'password' => 'password',
                'role' => 'petani',
                'email_verified_at' => now(),
            ],
        );
    }
}
