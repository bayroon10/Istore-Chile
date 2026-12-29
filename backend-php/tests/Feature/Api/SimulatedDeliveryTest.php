<?php

namespace Tests\Feature\Api;

use App\Models\Order;
use App\Models\User;
use App\Services\Chatbot\ToolContext;
use App\Services\Chatbot\ToolExecutor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\FakeStripe;
use Tests\TestCase;

/** La tienda no despacha de verdad: los pedidos pagados avanzan solos cuando su dueño los mira. */
class SimulatedDeliveryTest extends TestCase
{
    use RefreshDatabase;

    private User $ana;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo(Carbon::parse('2027-01-04 12:00:00'));
        $this->ana = User::factory()->create();
        Sanctum::actingAs($this->ana);
    }

    protected function tearDown(): void
    {
        FakeStripe::uninstall();
        parent::tearDown();
    }

    public function test_a_paid_order_moves_by_itself_and_says_when_the_next_stage_is(): void
    {
        $order = $this->paidOrder();

        foreach ([
            '12:01:59' => ['paid', '12:02:00'],
            '12:02:00' => ['processing', '12:03:00'],
            '12:04:59' => ['shipped', '12:05:00'],
            '12:05:00' => ['delivered', null],
        ] as $time => [$status, $next]) {
            $this->travelTo(Carbon::parse("2027-01-04 {$time}"));

            $this->getJson("/api/orders/{$order->id}")->assertOk()->assertJsonPath('data.status', $status)
                ->assertJsonPath('data.next_stage_at', $next === null ? null : "2027-01-04T{$next}.000000Z");
        }
    }

    /** Quien vuelve después de un rato ve cada etapa con su hora, como si la hubiera estado mirando. */
    public function test_coming_back_later_shows_when_it_reached_each_stage(): void
    {
        $order = $this->paidOrder();
        $this->travel(3)->days();

        $this->getJson('/api/orders')->assertOk()->assertJsonPath('data.0.status', 'delivered')
            ->assertJsonPath('data.0.processing_at', '2027-01-04T12:02:00.000000Z')
            ->assertJsonPath('data.0.shipped_at', '2027-01-04T12:03:00.000000Z')
            ->assertJsonPath('data.0.delivered_at', '2027-01-04T12:05:00.000000Z');
        $this->assertSame('delivered', $order->refresh()->status);
    }

    public function test_an_order_moved_by_hand_never_gets_an_earlier_date(): void
    {
        $order = $this->paidOrder();
        $this->travel(1)->hours();
        $order->update(['status' => 'processing', 'processing_at' => now()]);

        $this->getJson("/api/orders/{$order->id}")->assertOk()->assertJsonPath('data.status', 'delivered')->assertJsonPath('data.shipped_at', '2027-01-04T13:00:00.000000Z');
    }

    public function test_it_can_be_cancelled_until_the_first_stage(): void
    {
        $stripe = FakeStripe::install();
        foreach (['pi_1', 'pi_2'] as $charge) {
            $stripe->charges[$charge] = ['id' => $charge, 'object' => 'payment_intent', 'status' => 'succeeded', 'amount_received' => 1000];
            $orders[] = $this->paidOrder(['stripe_payment_id' => $charge]);
        }
        [$onTime, $late] = $orders;

        $this->travel(119)->seconds();
        $this->postJson("/api/orders/{$onTime->id}/cancel")->assertOk()->assertJsonPath('data.status', 'cancelled')->assertJsonPath('data.next_stage_at', null);

        $this->travel(1)->seconds();
        $this->postJson("/api/orders/{$late->id}/cancel")->assertConflict()->assertJsonPath('error', 'La tienda ya empezó a preparar este pedido, así que no se puede cancelar desde tu cuenta.');
        $this->assertSame(['pi_1' => 1000], $stripe->refunds);

        $this->travel(1)->hours();
        $this->getJson("/api/orders/{$onTime->id}")->assertOk()->assertJsonPath('data.status', 'cancelled');
    }

    public function test_santi_knows_the_stage_it_is_in_now(): void
    {
        $this->paidOrder();
        $this->travel(4)->minutes();

        $answer = app(ToolExecutor::class)->execute('get_my_orders', [], new ToolContext($this->ana, 'correlation-id', 'draft-id'))->toFunctionResponse();

        $this->assertSame(['Enviado', 'lunes 4 de enero, 09:03'], [$answer['data']['orders'][0]['stage'], $answer['data']['orders'][0]['stage_since']]);
    }

    /** @param array<string, mixed> $attributes */
    #[DataProvider('ordersThatStay')]
    public function test_some_orders_only_move_from_the_panel(array $attributes, string $key = 'sk_test_x'): void
    {
        config(['services.stripe.secret' => $key]);
        $order = $this->paidOrder($attributes);
        $this->travel(1)->hours();

        $this->getJson("/api/orders/{$order->id}")->assertOk()->assertJsonPath('data.status', $order->status)->assertJsonPath('data.next_stage_at', null);
    }

    /** @return array<string, array{0: array<string, mixed>, 1?: string}> */
    public static function ordersThatStay(): array
    {
        return [
            'uno de ejemplo, que no pasó por el pago' => [['checkout_idempotency_key' => null]],
            'uno sin pagar' => [['status' => 'pending', 'paid_at' => null]],
            'uno cancelado' => [['status' => 'cancelled']],
            'con las claves de verdad de Stripe' => [[], 'sk_live_x'],
        ];
    }

    /** El panel muestra lo que hay: no mueve los pedidos de nadie. */
    public function test_looking_at_the_panel_does_not_move_them(): void
    {
        $order = $this->paidOrder();
        $this->travel(1)->hours();
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));

        $this->getJson('/api/admin/orders')->assertOk()->assertJsonPath('data.0.status', 'paid')->assertJsonMissingPath('data.0.next_stage_at');
        $this->getJson('/api/orders')->assertOk();

        $this->assertSame('paid', $order->refresh()->status);
    }

    /** @param array<string, mixed> $attributes */
    private function paidOrder(array $attributes = []): Order
    {
        return Order::create([...[
            'user_id' => $this->ana->id,
            'status' => 'paid',
            'subtotal' => 1000,
            'total' => 1000,
            'shipping_method' => 'Starken',
            'checkout_idempotency_key' => (string) Str::uuid(),
            'paid_at' => now(),
        ], ...$attributes]);
    }
}
