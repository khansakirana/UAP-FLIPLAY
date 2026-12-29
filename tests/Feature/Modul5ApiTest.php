<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class Modul5ApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_jwt_auth_register_login_me_and_logout_blacklist(): void
    {
        // Register ignores role in request and forces default 'user'
        $registerResponse = $this->postJson('/api/auth/register', [
            'name' => 'Rina Pratama',
            'email' => 'rina@flipplay.test',
            'password' => 'password123',
            'role' => 'creator',
        ]);

        $registerResponse->assertStatus(201)
            ->assertJsonPath('message', 'User registered successfully')
            ->assertJsonPath('user.email', 'rina@flipplay.test')
            ->assertJsonPath('user.role', 'user');

        $this->assertDatabaseHas('users', [
            'email' => 'rina@flipplay.test',
            'role' => 'user',
        ]);

        // Register validation error -> 422
        $this->postJson('/api/auth/register', [
            'name' => '',
            'email' => 'invalid-email',
            'password' => '123',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'email', 'password']);

        // Wrong login -> 401
        $this->postJson('/api/auth/login', [
            'email' => 'rina@flipplay.test',
            'password' => 'wrongpassword',
        ])->assertStatus(401)
            ->assertJsonPath('message', 'Invalid email or password');

        // Valid login -> 200 with JWT token
        $loginResponse = $this->postJson('/api/auth/login', [
            'email' => 'rina@flipplay.test',
            'password' => 'password123',
        ]);

        $loginResponse->assertStatus(200)
            ->assertJsonPath('message', 'Login successfully')
            ->assertJsonPath('user.role', 'user')
            ->assertJsonStructure(['token']);

        $token = $loginResponse->json('token');

        // Access /api/auth/me with token -> 200
        $this->withToken($token)->getJson('/api/auth/me')
            ->assertStatus(200)
            ->assertJsonPath('user.email', 'rina@flipplay.test');

        // Logout -> 200
        $this->withToken($token)->postJson('/api/auth/logout')
            ->assertStatus(200)
            ->assertJsonPath('message', 'Successfully logged out');

        // Token after logout cannot be reused -> 401
        $this->withToken($token)->getJson('/api/auth/me')
            ->assertStatus(401);
    }

    public function test_protected_routes_reject_unauthenticated_requests(): void
    {
        $this->seed();

        // Public routes work without token
        $this->getJson('/api/media')->assertStatus(200);
        $this->getJson('/api/media/1')->assertStatus(200);

        // Protected routes reject without token -> 401
        $this->getJson('/api/auth/me')->assertStatus(401);
        $this->postJson('/api/auth/logout')->assertStatus(401);
        $this->getJson('/api/users')->assertStatus(401);
        $this->getJson('/api/users/1/collection')->assertStatus(401);
        $this->postJson('/api/users/1/collection', ['media_id' => 2])->assertStatus(401);
        $this->getJson('/api/creator/media')->assertStatus(401);
        $this->postJson('/api/creator/media', ['title' => 'Test', 'category' => 'Anime'])->assertStatus(401);
        $this->postJson('/api/media', ['title' => 'Test', 'category' => 'Anime'])->assertStatus(401);
    }

    public function test_rbac_blocks_normal_user_from_creator_studio_and_allows_creator(): void
    {
        $this->seed();

        $user = User::where('email', 'user@flipplay.test')->first();
        $userToken = auth('api')->login($user);

        // User role is rejected with 403 on all Creator Studio endpoints & media mutations
        $this->withToken($userToken)->getJson('/api/creator/media')->assertStatus(403);
        $this->withToken($userToken)->getJson('/api/creator/media/1')->assertStatus(403);
        $this->withToken($userToken)->postJson('/api/creator/media', [
            'title' => 'Forbidden Media',
            'category' => 'Anime',
        ])->assertStatus(403);
        $this->withToken($userToken)->patchJson('/api/creator/media/1', [
            'episodes' => 10,
        ])->assertStatus(403);
        $this->withToken($userToken)->deleteJson('/api/creator/media/1')->assertStatus(403);
        $this->withToken($userToken)->postJson('/api/media', [
            'title' => 'Forbidden Media',
            'category' => 'Anime',
        ])->assertStatus(403);

        // Creator account from seeder can login and access Creator Studio CRUD
        $creatorLogin = $this->postJson('/api/auth/login', [
            'email' => 'creator@flipplay.test',
            'password' => 'password123',
        ])->assertStatus(200)
            ->assertJsonPath('user.role', 'creator');

        $creatorToken = $creatorLogin->json('token');

        $this->withToken($creatorToken)->getJson('/api/creator/media')
            ->assertStatus(200)
            ->assertJsonCount(4, 'data');

        $createRes = $this->withToken($creatorToken)->postJson('/api/creator/media', [
            'title' => 'Frieren',
            'category' => 'Anime',
            'description' => 'Anime fantasi petualangan.',
            'episodes' => 28,
        ])->assertStatus(201)
            ->assertJsonPath('data.title', 'Frieren');

        $mediaId = $createRes->json('data.id');

        $this->withToken($creatorToken)->getJson("/api/creator/media/{$mediaId}")
            ->assertStatus(200)
            ->assertJsonPath('data.title', 'Frieren');

        $this->withToken($creatorToken)->patchJson("/api/creator/media/{$mediaId}", [
            'episodes' => 29,
        ])->assertStatus(200)
            ->assertJsonPath('data.episodes', 29);

        $this->withToken($creatorToken)->deleteJson("/api/creator/media/{$mediaId}")
            ->assertStatus(200)
            ->assertJsonPath('message', 'Media berhasil dihapus');
    }

    public function test_creator_studio_file_upload_validation_storage_and_cleanup(): void
    {
        Storage::fake('public');
        $this->seed();

        $creatorToken = $this->postJson('/api/auth/login', [
            'email' => 'creator@flipplay.test',
            'password' => 'password123',
        ])->json('token');

        // Invalid mime type -> 422
        $invalidFile = UploadedFile::fake()->create('malicious.php', 100, 'text/x-php');
        $this->withToken($creatorToken)->post('/api/creator/media', [
            'title' => 'Invalid File Media',
            'category' => 'Anime',
            'file_path' => $invalidFile,
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['file_path']);

        // Oversized file (> 10240 KB) -> 422
        $tooBigFile = UploadedFile::fake()->image('huge.jpg')->size(11000);
        $this->withToken($creatorToken)->post('/api/creator/media', [
            'title' => 'Huge File Media',
            'category' => 'Anime',
            'file_path' => $tooBigFile,
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['file_path']);

        // Valid image upload -> 201, stored on public disk, returns file_path & file_url
        $image = UploadedFile::fake()->image('cover.jpg', 600, 800);
        $createResponse = $this->withToken($creatorToken)->post('/api/creator/media', [
            'title' => 'Chainsaw Man',
            'category' => 'Anime',
            'description' => 'Anime action.',
            'episodes' => 12,
            'file_path' => $image,
        ], ['Accept' => 'application/json']);

        $createResponse->assertStatus(201)
            ->assertJsonPath('data.title', 'Chainsaw Man');

        $mediaId = $createResponse->json('data.id');
        $storedPath = $createResponse->json('data.file_path');
        $fileUrl = $createResponse->json('data.file_url');

        $this->assertNotNull($storedPath);
        $this->assertStringStartsWith('media/', $storedPath);
        $this->assertStringContainsString('/storage/media/', $fileUrl);
        Storage::disk('public')->assertExists($storedPath);

        // Update with new image via method spoofing -> old file deleted, new file stored
        $newImage = UploadedFile::fake()->image('cover-v2.png', 600, 800);
        $updateResponse = $this->withToken($creatorToken)->post("/api/creator/media/{$mediaId}", [
            '_method' => 'PATCH',
            'episodes' => 24,
            'file_path' => $newImage,
        ], ['Accept' => 'application/json']);

        $updateResponse->assertStatus(200)
            ->assertJsonPath('data.episodes', 24);

        $newStoredPath = $updateResponse->json('data.file_path');
        $this->assertNotEquals($storedPath, $newStoredPath);
        Storage::disk('public')->assertMissing($storedPath);
        Storage::disk('public')->assertExists($newStoredPath);

        // Delete media -> deletes uploaded file from public disk
        $this->withToken($creatorToken)->deleteJson("/api/creator/media/{$mediaId}")
            ->assertStatus(200);

        Storage::disk('public')->assertMissing($newStoredPath);
        $this->assertNull(Media::find($mediaId));
    }
}
