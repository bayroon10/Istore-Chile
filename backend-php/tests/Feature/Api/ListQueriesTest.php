<?php

namespace Tests\Feature\Api;

use App\Models\Cart;
use App\Models\Order;
use App\Models\Product;
use App\Models\Review;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Ninguna lista busca sus datos fila por fila: con ocho filas hace las mismas consultas que con dos. */
class ListQueriesTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $customer;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->customer = User::factory()->create();
    }

    public static function lists(): array
    {
        return [
            'el catálogo' => ['/api/products?per_page=50', null],
            'las opiniones de un producto' => ['/api/products/compartido/reviews', null],
            'las categorías' => ['/api/categories', null],
            'la bolsa' => ['/api/cart', 'customer'],
            'mis pedidos' => ['/api/orders', 'customer'],
            'los pedidos del panel' => ['/api/admin/orders', 'admin'],
            'las opiniones del panel' => ['/api/admin/reviews', 'admin'],
            'el resumen del panel' => ['/api/estadisticas', 'admin'],
            'el inventario en Excel' => ['/api/reports/products', 'admin'],
        ];
    }

    #[DataProvider('lists')]
    public function test_a_longer_list_does_not_make_more_queries(string $url, ?string $who): void
    {
        $shared = Product::factory()->create(['slug' => 'compartido', 'stock' => 5]);
        $this->addRows(2, $shared);
        $this->getJson('/api/products'); // La primera visita además suelta los pedidos que nadie pagó.
        $withTwo = $this->queriesOf($url, $who);

        $this->addRows(6, $shared);
        $withEight = $this->queriesOf($url, $who);

        $this->assertSame($withTwo, $withEight);
    }

    /** Agrega de todo un poco: productos con foto, pedidos de la misma persona, cosas en su bolsa y opiniones de varias. */
    private function addRows(int $rows, Product $shared): void
    {
        $cart = Cart::firstOrCreate(['user_id' => $this->customer->id]);

        foreach (Product::factory($rows)->create(['stock' => 3]) as $product) {
            $product->images()->create(['image_url' => "https://example.com/{$product->id}.webp", 'public_id' => "p{$product->id}", 'is_primary' => true]);
            $cart->items()->create(['product_id' => $product->id, 'quantity' => 1]);

            $order = Order::create([
                'order_number' => "IST-{$product->id}", 'user_id' => $this->customer->id, 'status' => 'delivered', 'subtotal' => 1000, 'total' => 1000,
                'shipping_cost' => 0, 'discount' => 0, 'shipping_name' => 'Ana', 'shipping_phone' => '+56911112222', 'shipping_street' => 'Calle 1',
                'shipping_city' => 'Santiago', 'shipping_region' => 'RM', 'shipping_method' => 'standard', 'paid_at' => now(),
            ]);
            $order->items()->create(['product_id' => $product->id, 'product_name' => $product->name, 'product_price' => 1000, 'quantity' => 1, 'subtotal' => 1000]);

            foreach ([$product, $shared] as $reviewed) {
                Review::create(['user_id' => User::factory()->create()->id, 'product_id' => $reviewed->id, 'order_id' => $order->id, 'rating' => 5, 'comment' => 'Bueno', 'is_approved' => true]);
            }
        }
    }

    private function queriesOf(string $url, ?string $who): int
    {
        if ($who) {
            $this->actingAs($this->{$who}->fresh(), 'web');
        }
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->withHeader('Origin', 'http://localhost')->getJson($url)->assertOk();
        DB::disableQueryLog();

        return count(DB::getQueryLog());
    }
}
