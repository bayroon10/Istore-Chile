<?php

namespace Tests\Feature\Api\Santi;

use App\Models\Order;
use App\Models\User;
use App\Services\Chatbot\ToolContext;
use App\Services\Chatbot\ToolExecutor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class GetMyOrdersToolTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-24 17:30:00');
    }

    public function test_it_tells_the_stage_since_when_and_what_it_carries(): void
    {
        $user = User::factory()->create();
        $this->order($user, 'shipped', ['shipped_at' => '2026-12-23 02:15:00', 'total' => 103_990])
            ->items()->create(['product_name' => 'Teclado Normal', 'product_price' => 50_000, 'quantity' => 2, 'subtotal' => 100_000]);

        // En la base de datos son las 02:15 del 23; en Chile todavía son las 23:15 del 22.
        $this->assertSame([[
            'order_number' => $user->orders()->value('order_number'),
            'ordered_on' => 'jueves 24 de diciembre, 14:30',
            'stage' => 'Enviado',
            'stage_since' => 'martes 22 de diciembre, 23:15',
            'pay_before' => null,
            'refunded_on' => null,
            'shipping' => 'Starken',
            'total_clp' => 103_990,
            'items' => ['2 × Teclado Normal'],
        ]], $this->ordersOf($user));
    }

    public function test_each_stage_has_its_own_words(): void
    {
        $user = User::factory()->create();
        $this->order($user, 'delivered', ['shipping_method' => 'Retiro', 'delivered_at' => now()]);
        $this->order($user, 'pending', ['checkout_idempotency_key' => fake()->uuid()]);
        $this->order($user, 'cancelled', ['refunded_at' => now()]);

        $this->assertSame([
            ['Cancelado', null, null, 'jueves 24 de diciembre, 14:30', 'Starken'],
            ['Pendiente', null, 'jueves 24 de diciembre, 15:30', null, 'Starken'],
            ['Retirado', 'jueves 24 de diciembre, 14:30', null, null, 'Retiro en la tienda'],
        ], array_map(fn (array $order): array => [$order['stage'], $order['stage_since'], $order['pay_before'], $order['refunded_on'], $order['shipping']], $this->ordersOf($user)));
    }

    public function test_it_brings_the_latest_three_and_no_proposals(): void
    {
        $user = User::factory()->create();
        $orders = array_map(fn (): Order => $this->order($user, 'paid'), range(1, 4));
        $this->order($user, 'draft');
        $this->order(User::factory()->create(), 'paid');

        $this->assertSame(
            [$orders[3]->order_number, $orders[2]->order_number, $orders[1]->order_number],
            array_column($this->ordersOf($user), 'order_number'),
        );
        $this->assertSame([], $this->ordersOf(User::factory()->create()));
    }

    /** @return list<array<string, mixed>> */
    private function ordersOf(User $user): array
    {
        $response = app(ToolExecutor::class)->execute('get_my_orders', [], new ToolContext($user, 'correlation-id', 'draft-id'))->toFunctionResponse();
        $this->assertTrue($response['ok']);

        return $response['data']['orders'];
    }

    /** @param array<string, mixed> $more */
    private function order(User $user, string $status, array $more = []): Order
    {
        return Order::create([
            'user_id' => $user->id, 'status' => $status, 'subtotal' => 1, 'shipping_cost' => 0, 'discount' => 0, 'total' => 1,
            'shipping_name' => 'Ana', 'shipping_phone' => '9', 'shipping_street' => 'Calle 1', 'shipping_method' => 'Starken', ...$more,
        ]);
    }
}
