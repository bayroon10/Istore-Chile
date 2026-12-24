<?php

namespace Tests\Feature\Api;

use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Services\CartService;
use App\Services\OrderService;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Concurrency;
use Illuminate\Support\Str;
use Tests\Support\FakeStripe;
use Tests\TestCase;

/**
 * Varias personas al mismo tiempo, cada una en su propio proceso. Una prueba normal hace las cosas de a una y no ve
 * estos choques. Necesita PostgreSQL: la base en memoria de SQLite no se comparte entre procesos.
 */
class SimultaneousRequestsTest extends TestCase
{
    use DatabaseTruncation;

    private const PEOPLE = 6;

    protected function setUp(): void
    {
        if (getenv('DB_CONNECTION') !== 'pgsql') {
            $this->markTestSkipped('Necesita PostgreSQL.');
        }

        parent::setUp();
    }

    protected function tearDown(): void
    {
        // Lo que guardan los otros procesos queda en la base de verdad: hay que sacarlo para las demás pruebas.
        if (isset($this->app)) {
            $this->truncateTablesForAllConnections();
        }

        parent::tearDown();
    }

    public function test_people_buying_different_products_at_once_all_get_their_order(): void
    {
        $buyers = collect(range(1, self::PEOPLE))->map(function (): int {
            $user = User::factory()->create();
            $product = Product::factory()->create(['price' => 9990, 'stock' => 3, 'is_active' => true]);
            CartItem::create(['cart_id' => Cart::create(['user_id' => $user->id])->id, 'product_id' => $product->id, 'quantity' => 1]);

            return $user->id;
        });

        $this->atOnce($buyers->all(), static fn (int $userId): int => self::buy($userId));

        $this->assertSame(self::PEOPLE, Order::where('status', 'pending')->count());
        $this->assertSame(self::PEOPLE, Order::distinct()->count('order_number'));
    }

    public function test_only_one_person_gets_the_last_unit(): void
    {
        $product = Product::factory()->create(['price' => 9990, 'stock' => 1, 'is_active' => true]);
        $buyers = collect(range(1, self::PEOPLE))->map(function () use ($product): int {
            $user = User::factory()->create();
            CartItem::create(['cart_id' => Cart::create(['user_id' => $user->id])->id, 'product_id' => $product->id, 'quantity' => 1]);

            return $user->id;
        });

        $orders = $this->atOnce($buyers->all(), static fn (int $userId): int => self::buy($userId));

        $this->assertCount(1, array_filter($orders));
        $this->assertSame(0, $product->refresh()->stock);
        $this->assertSame(1, Order::count());
    }

    public function test_quick_clicks_fill_a_single_bag_and_all_of_them_count(): void
    {
        $product = Product::factory()->create(['stock' => 50, 'is_active' => true]);
        $visit = (string) Str::uuid();

        $this->atOnce(array_fill(0, self::PEOPLE, $product->id), static function (int $productId) use ($visit): int {
            app(CartService::class)->addItem(null, $visit, $productId);

            return 1;
        });

        $this->assertSame(1, Cart::where('session_id', $visit)->count());
        $this->assertSame(self::PEOPLE, (int) CartItem::sum('quantity'));
    }

    /** El id del pedido, o 0 si no se pudo comprar. */
    private static function buy(int $userId): int
    {
        FakeStripe::install();

        try {
            return app(OrderService::class)->createOrderFromCart(User::findOrFail($userId), [
                'shipping_name' => 'Ana',
                'shipping_phone' => '+56900000000',
                'shipping_street' => 'Calle 1',
                'shipping_city' => 'Santiago',
                'shipping_region' => 'Metropolitana',
                'shipping_method' => 'Retiro',
            ], (string) Str::uuid())['order']->id;
        } catch (\App\Exceptions\UserFacingException) {
            return 0;
        }
    }

    /**
     * Corre `$task` con cada valor, cada uno en su proceso y todos partiendo a la misma hora.
     *
     * @param  list<int>  $values
     * @param  \Closure(int): int  $task
     * @return list<int>
     */
    private function atOnce(array $values, \Closure $task): array
    {
        $start = microtime(true) + 2;
        $tasks = [];

        foreach ($values as $value) {
            $tasks[] = static function () use ($value, $task, $start): int {
                usleep((int) max(0, ($start - microtime(true)) * 1_000_000));

                return $task($value);
            };
        }

        return Concurrency::driver('process')->run($tasks);
    }
}
