<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Product;
use App\Models\Review;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Lo que carga `php artisan migrate --seed`. */
class SeedersTest extends TestCase
{
    use RefreshDatabase;

    private function runSeeders(): void
    {
        app(DatabaseSeeder::class)->setContainer(app())->__invoke();
    }

    public function test_the_example_data_fills_the_panel_and_does_not_repeat(): void
    {
        $this->runSeeders();
        $this->runSeeders();

        $this->assertSame([48, 5, 9, 3], [Product::count(), User::count(), Order::count(), Review::count()]);

        $this->postJson('/api/login', ['email' => 'admin@istore.test', 'password' => 'password123'])->assertOk();
        $this->actingAs(User::where('role', 'admin')->sole());
        $sales = $this->getJson('/api/admin/stats/sales-trend')->assertOk()->json();
        $this->assertGreaterThan(3, count(array_filter(array_column($sales, 'ingresos'))));
        $this->getJson('/api/admin/orders')->assertOk()->assertJsonPath('data.0.status', 'paid');
        $this->getJson('/api/admin/reviews?status=pending')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/admin/stats/santi')->assertOk()->assertJsonPath('data.0', ['topic' => 'Audífonos', 'answered' => 16, 'not_found' => 1, 'failed' => 1]);
    }

    public function test_the_example_orders_look_like_real_ones(): void
    {
        $this->runSeeders();

        $this->actingAs(User::where('email', 'cliente@istore.test')->first());
        $orders = $this->getJson('/api/orders')->assertOk()->json('data');

        $this->assertSame(['Pagado', 'Listo para retirar', 'Entregado'], array_column($orders, 'status_label'));
        foreach ($orders as $order) {
            $this->assertMatchesRegularExpression('/^IST-\d{8}-\d{4}$/', $order['order_number']);
            $this->assertStringContainsString(now()->parse($order['created_at'])->timezone(Order::TIMEZONE)->format('Ymd'), $order['order_number']);
            $this->assertSame($order['total'], array_sum(array_column($order['items'], 'subtotal')) + $order['shipping_cost']);
        }
    }

    public function test_in_production_only_the_products_are_loaded(): void
    {
        $this->app->detectEnvironment(fn (): string => 'production');

        $this->runSeeders();

        $this->assertSame([48, 0, 0], [Product::count(), User::count(), Order::count()]);
    }
}
