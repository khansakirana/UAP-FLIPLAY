<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FlipPlayApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeded_media_and_search_filter_work(): void
    {
        $this->seed();

        $response = $this->getJson('/api/media');
        $response->assertStatus(200)
            ->assertJsonCount(4, 'data')
            ->assertJsonStructure([
                'data' => [
                    '*' => ['id', 'title', 'category', 'description', 'episodes', 'format', 'file_path', 'file_url', 'users'],
                ],
            ]);

        $searchResponse = $this->getJson('/api/media?title=Jujutsu');
        $searchResponse->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Jujutsu Kaisen');
    }

    public function test_media_crud_happy_and_failure_paths(): void
    {
        $this->seed();

        $loginResponse = $this->postJson('/api/auth/login', [
            'email' => 'creator@flipplay.test',
            'password' => 'password123',
        ])->assertStatus(200);

        $creatorToken = $loginResponse->json('token');

        // Store happy path -> 201
        $createResponse = $this->withToken($creatorToken)->postJson('/api/media', [
            'title' => 'Solo Leveling',
            'category' => 'Anime',
            'description' => 'Anime action fantasi.',
            'episodes' => 12,
        ]);

        $createResponse->assertStatus(201)
            ->assertJsonPath('data.title', 'Solo Leveling')
            ->assertJsonPath('data.episodes', 12);

        $mediaId = $createResponse->json('data.id');

        // Store failure: empty title -> 422
        $this->withToken($creatorToken)->postJson('/api/media', [
            'title' => '',
            'category' => 'Anime',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['title']);

        // Store failure: duplicate title -> 422
        $this->withToken($creatorToken)->postJson('/api/media', [
            'title' => 'Solo Leveling',
            'category' => 'Anime',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['title']);

        // Show happy path (public) -> 200 with users loaded
        $this->getJson("/api/media/{$mediaId}")
            ->assertStatus(200)
            ->assertJsonPath('data.title', 'Solo Leveling')
            ->assertJsonStructure(['data' => ['users']]);

        // Show failure: non-existent ID -> 404
        $this->getJson('/api/media/9999')
            ->assertStatus(404);

        // Update partial (PATCH) -> 200
        $this->withToken($creatorToken)->patchJson("/api/media/{$mediaId}", [
            'episodes' => 24,
        ])->assertStatus(200)
            ->assertJsonPath('data.episodes', 24)
            ->assertJsonPath('data.title', 'Solo Leveling');

        // Destroy -> 200
        $this->withToken($creatorToken)->deleteJson("/api/media/{$mediaId}")
            ->assertStatus(200)
            ->assertJson(['message' => 'Media berhasil dihapus']);

        $this->assertDatabaseMissing('media', ['id' => $mediaId]);
    }

    public function test_user_collection_attach_and_detach(): void
    {
        $this->seed();

        $user = User::where('email', 'user@flipplay.test')->first();
        $newMedia = Media::where('title', 'Your Name')->first();

        $token = auth('api')->login($user);

        // View user collection
        $this->withToken($token)->getJson("/api/users/{$user->id}")
            ->assertStatus(200)
            ->assertJsonCount(2, 'data.media');

        $this->withToken($token)->getJson("/api/users/{$user->id}/collection")
            ->assertStatus(200)
            ->assertJsonCount(2, 'data');

        // Attach new media to collection -> 200
        $this->withToken($token)->postJson("/api/users/{$user->id}/collection", [
            'media_id' => $newMedia->id,
        ])->assertStatus(200)
            ->assertJsonPath('message', 'Media berhasil ditambahkan ke koleksi')
            ->assertJsonCount(3, 'data.media');

        // Attach duplicate media -> 409 Conflict
        $this->withToken($token)->postJson("/api/users/{$user->id}/collection", [
            'media_id' => $newMedia->id,
        ])->assertStatus(409)
            ->assertJson(['message' => 'Media sudah ada di koleksi']);

        // Attach invalid media_id -> 422
        $this->withToken($token)->postJson("/api/users/{$user->id}/collection", [
            'media_id' => 9999,
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['media_id']);

        // Detach media from collection -> 200
        $this->withToken($token)->deleteJson("/api/users/{$user->id}/collection/{$newMedia->id}")
            ->assertStatus(200)
            ->assertJson(['message' => 'Media berhasil dihapus dari koleksi']);

        // Detach media not in collection -> 404
        $this->withToken($token)->deleteJson("/api/users/{$user->id}/collection/{$newMedia->id}")
            ->assertStatus(404);
    }
}
