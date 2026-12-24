<?php

namespace Tests\Feature\Api;

use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class RateLimitingTest extends TestCase
{
    use RefreshDatabase;

    /**
     * Test that rate limiting triggers 429 after exceeding limit on throttled routes.
     */
    public function test_rate_limiting_triggers_429_on_throttled_routes(): void
    {
        Product::factory()->create(['is_active' => true]);

        // Send 60 requests which should succeed
        for ($i = 0; $i < 60; $i++) {
            $response = $this->getJson('/api/products');
            $response->assertStatus(200);
        }

        // The 61st request within the same minute window should return 429 Too Many Requests
        $responseExceeded = $this->getJson('/api/products');
        $responseExceeded->assertStatus(429);
    }

    public function test_browsing_does_not_use_up_the_login_attempts(): void
    {
        for ($i = 0; $i < 10; $i++) {
            $this->getJson('/api/products')->assertOk();
        }

        $this->assertNotSame(429, $this->postJson('/api/cliente/login', [])->status());
        $this->assertNotSame(429, $this->postJson('/api/cliente/registro', [])->status());
    }

    public function test_both_login_routes_share_the_limit_of_five_attempts(): void
    {
        foreach (['/api/login', '/api/cliente/login', '/api/login', '/api/cliente/login', '/api/login'] as $route) {
            $this->assertNotSame(429, $this->postJson($route, [])->status());
        }

        $this->postJson('/api/login', [])->assertStatus(429);
        $this->postJson('/api/cliente/login', [])->assertStatus(429);
    }

    public function test_visitors_behind_the_same_proxies_do_not_share_the_limit(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->assertNotSame(429, $this->visit('190.20.30.1', '/api/cliente/registro')->status());
        }

        $this->visit('190.20.30.1', '/api/cliente/registro')->assertStatus(429);
        $this->assertNotSame(429, $this->visit('190.20.30.2', '/api/cliente/registro')->status());
    }

    public function test_changing_address_gives_no_more_attempts_against_the_same_account(): void
    {
        for ($i = 1; $i <= 10; $i++) {
            $email = $i % 2 ? 'ana@example.com' : ' ANA@example.com';
            $this->visit("190.20.30.{$i}", '/api/cliente/login', ['email' => $email, 'password' => 'incorrecta-1'])->assertUnauthorized();
        }

        $this->visit('190.20.30.11', '/api/cliente/login', ['email' => 'ana@example.com', 'password' => 'incorrecta-1'])->assertStatus(429);
        $this->visit('190.20.30.12', '/api/cliente/login', ['email' => 'otra@example.com', 'password' => 'incorrecta-1'])->assertUnauthorized();
        $this->visit('190.20.30.13', '/api/cliente/login', ['email' => ['no es texto'], 'password' => 'x'])->assertUnprocessable();
    }

    public function test_all_visitors_together_have_a_daily_limit_of_questions_for_santi(): void
    {
        config(['santi.max_questions_per_day' => 2]);

        $this->assertNotSame(429, $this->visit('190.20.30.1', '/api/chatbot')->status());
        $this->assertNotSame(429, $this->visit('190.20.30.2', '/api/chatbot/stream')->status());
        $this->visit('190.20.30.3', '/api/chatbot')->assertStatus(429);
        $this->travel(1)->days();
        $this->assertNotSame(429, $this->visit('190.20.30.3', '/api/chatbot')->status());
    }

    /** Una visita que llega pasando por dos proxies, como en internet. */
    private function visit(string $address, string $route, array $data = []): TestResponse
    {
        return $this->postJson($route, $data, ['X-Forwarded-For' => "{$address}, 76.76.21.9, 172.71.0.4"]);
    }
}
