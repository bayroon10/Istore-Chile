<?php

namespace Tests\Feature\Security;

use App\Models\Category;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Routing\Route as RegisteredRoute;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Route;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Quién puede llamar a qué. Recorre las rutas que existen, así que una nueva sin protección hace fallar estas pruebas. */
class AccessTest extends TestCase
{
    use RefreshDatabase;

    /** Las únicas que responden sin una cuenta. */
    private const PUBLIC_ROUTES = [
        'GET /api/products',
        'GET /api/products/{idOrSlug}',
        'GET /api/products/{idOrSlug}/reviews',
        'GET /api/categories',
        'POST /api/webhooks/stripe',
        'POST /api/chatbot',
        'POST /api/chatbot/stream',
        'GET /api/cart',
        'POST /api/cart/items',
        'PUT /api/cart/items/{productId}',
        'DELETE /api/cart/items/{productId}',
        'DELETE /api/cart',
        'POST /api/login',
        'POST /api/cliente/registro',
        'POST /api/cliente/visita',
        'POST /api/cliente/login',
        'POST /api/cliente/recuperar',
        'POST /api/cliente/restablecer',
    ];

    public function test_only_the_listed_routes_work_without_an_account(): void
    {
        $open = $this->apiRoutes()->reject(fn (RegisteredRoute $route) => in_array('auth:sanctum', $route->gatherMiddleware(), true));

        $this->assertEqualsCanonicalizing(self::PUBLIC_ROUTES, $this->names($open));
    }

    public function test_every_route_without_an_account_has_a_limit(): void
    {
        $unlimited = $this->apiRoutes()
            ->reject(fn (RegisteredRoute $route) => in_array('auth:sanctum', $route->gatherMiddleware(), true))
            ->reject(fn (RegisteredRoute $route) => str_contains(implode(' ', $route->gatherMiddleware()), 'throttle:'));

        $this->assertSame([], $this->names($unlimited));
    }

    public function test_every_other_route_asks_to_sign_in(): void
    {
        $private = $this->apiRoutes()->filter(fn (RegisteredRoute $route) => in_array('auth:sanctum', $route->gatherMiddleware(), true));
        $this->assertGreaterThan(20, $private->count());

        foreach ($private as $route) {
            $this->json($route->methods()[0], $this->address($route))->assertUnauthorized();
        }
    }

    public function test_the_panel_is_closed_to_everyone_but_administrators(): void
    {
        $category = Category::create(['name' => 'Audio']);
        $panel = $this->apiRoutes()->filter(fn (RegisteredRoute $route) => in_array('admin', $route->gatherMiddleware(), true));
        $this->assertGreaterThan(10, $panel->count());

        foreach (['customer', 'vendor'] as $role) {
            Sanctum::actingAs(User::factory()->create(['role' => $role]));

            foreach ($panel as $route) {
                $this->json($route->methods()[0], $this->address($route, $category->id))->assertForbidden();
            }
        }

        $this->assertModelExists($category);
    }

    public function test_nobody_makes_themselves_an_administrator_when_signing_up(): void
    {
        $this->postJson('/api/cliente/registro', ['name' => 'Ana', 'email' => 'ana@example.com', 'password' => 'Password1', 'role' => 'admin'])->assertCreated();

        $this->assertSame('customer', User::where('email', 'ana@example.com')->value('role'));
    }

    public function test_an_id_that_is_not_a_number_is_not_found(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));

        foreach (['abc', '1.5', '1e5', '-1', '99999999999999999999'] as $id) {
            foreach (["/api/orders/{$id}", "/api/products/{$id}", "/api/products/{$id}/reviews"] as $address) {
                $this->getJson($address)->assertNotFound();
            }

            $this->putJson("/api/cart/items/{$id}", ['quantity' => 1])->assertNotFound();
            $this->putJson("/api/admin/orders/{$id}/status", ['status' => 'paid'])->assertNotFound();
            $this->deleteJson("/api/categories/{$id}")->assertNotFound();
            $this->getJson("/api/products?category={$id}")->assertOk()->assertJsonCount(0, 'data');
        }
    }

    /** @return Collection<int, RegisteredRoute> */
    private function apiRoutes(): Collection
    {
        return collect(Route::getRoutes()->getRoutes())->filter(fn (RegisteredRoute $route) => str_starts_with($route->uri(), 'api/'))->values();
    }

    /** @return list<string> */
    private function names(Collection $routes): array
    {
        return $routes->map(fn (RegisteredRoute $route) => "{$route->methods()[0]} /{$route->uri()}")->all();
    }

    private function address(RegisteredRoute $route, int $id = 1): string
    {
        return '/'.preg_replace('/\{\w+\}/', (string) $id, $route->uri());
    }
}
