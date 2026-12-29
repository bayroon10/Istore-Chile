<?php

namespace Tests\Feature\Api;

use App\Exceptions\UserFacingException;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use App\Services\OrderService;
use App\Services\StripeService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Stripe\HttpClient\CurlClient;
use Tests\Support\FakeStripe;
use Tests\TestCase;

/** Qué pasa con el stock y con el cobro cuando un pedido no se paga, se cancela o se reactiva. */
class OrderLifecycleTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        FakeStripe::uninstall();
        parent::tearDown();
    }

    public function test_an_order_from_checkout_to_payment_going_through_a_cancellation(): void
    {
        $stripe = FakeStripe::install();
        $user = User::factory()->create();
        $product = Product::factory()->create(['price' => 10000, 'stock' => 5, 'is_active' => true]);
        CartItem::create(['cart_id' => Cart::create(['user_id' => $user->id])->id, 'product_id' => $product->id, 'quantity' => 2]);
        Sanctum::actingAs($user);

        $id = $this->checkout((string) Str::uuid())->assertCreated()->assertJsonPath('client_secret', 'pi_1_secret')->json('data.id');
        $this->assertSame([20000, 'clp', (string) $id], [$stripe->charges['pi_1']['amount'], $stripe->charges['pi_1']['currency'], $stripe->charges['pi_1']['metadata']['order_id']]);
        $this->assertSame(3, $product->refresh()->stock);

        // Retomar el pago reutiliza el mismo cobro.
        $this->postJson("/api/orders/{$id}/payment")->assertOk()->assertJsonPath('client_secret', 'pi_1_secret');

        $this->postJson("/api/orders/{$id}/cancel")->assertOk();
        $this->assertSame('canceled', $stripe->charges['pi_1']['status']);
        $this->assertSame(5, $product->refresh()->stock);

        // Un cobro anulado no revive: el pedido reactivado estrena otro.
        $this->actingAsAdmin();
        $this->putJson("/api/admin/orders/{$id}/status", ['status' => 'pending'])->assertOk();
        $this->assertSame(3, $product->refresh()->stock);
        Sanctum::actingAs($user);
        $this->postJson("/api/orders/{$id}/payment")->assertOk()->assertJsonPath('client_secret', 'pi_2_secret');

        $stripe->pay('pi_2');
        $this->postJson("/api/orders/{$id}/cancel")->assertConflict();
        $this->getJson("/api/orders/{$id}")->assertOk()->assertJsonPath('data.status', 'paid');
        $this->assertSame(3, $product->refresh()->stock);
    }

    #[DataProvider('chargeStates')]
    public function test_voiding_a_charge_says_whether_it_can_still_be_paid(string $status, bool $voided): void
    {
        $stripe = FakeStripe::install();
        if ($status !== 'no existe') {
            $stripe->charges['pi_1'] = ['id' => 'pi_1', 'object' => 'payment_intent', 'status' => $status];
        }

        $this->assertSame($voided, app(StripeService::class)->cancelPaymentIntent('pi_1'));
    }

    /** @return array<string, array{string, bool}> */
    public static function chargeStates(): array
    {
        return [
            'sin pagar' => ['requires_payment_method', true],
            'ya anulado' => ['canceled', true],
            'no existe' => ['no existe', true],
            'cobrándose' => ['processing', false],
            'cobrado' => ['succeeded', false],
        ];
    }

    public function test_without_stripe_the_order_is_kept_and_can_be_paid_later(): void
    {
        $stripe = FakeStripe::install();
        $stripe->offline = true;
        $user = User::factory()->create();
        $product = Product::factory()->create(['price' => 10000, 'stock' => 5, 'is_active' => true]);
        CartItem::create(['cart_id' => Cart::create(['user_id' => $user->id])->id, 'product_id' => $product->id, 'quantity' => 1]);
        Sanctum::actingAs($user);
        $key = (string) Str::uuid();

        $this->checkout($key)->assertConflict()->assertJsonPath('error', 'No pudimos conectar con Stripe. Tu pedido quedó guardado: inténtalo de nuevo.');

        $stripe->offline = false;
        $this->checkout($key)->assertOk()->assertJsonPath('client_secret', 'pi_1_secret');
        $this->assertDatabaseCount('orders', 1);

        $stripe->offline = true;
        $payment = '/api/orders/'.Order::first()->id.'/payment';
        $this->postJson($payment)->assertConflict()->assertJsonPath('error', 'No pudimos conectar con Stripe. Tu pedido sigue guardado: inténtalo de nuevo.');

        $stripe->offline = false;
        $this->postJson($payment)->assertOk()->assertJsonPath('client_secret', 'pi_1_secret');
        $this->assertSame(4, $product->refresh()->stock);
    }

    public function test_customer_cancels_an_unpaid_order_once_and_its_units_return(): void
    {
        $this->mock(StripeService::class, fn ($mock) => $mock->shouldReceive('cancelPaymentIntent')->once()->with('pi_1')->andReturnTrue());
        [$user, $order, $product] = $this->pendingOrder(quantity: 2, stock: 3, sales: 7);
        Sanctum::actingAs($user);

        $this->postJson("/api/orders/{$order->id}/cancel")->assertOk()->assertJsonPath('data.status', 'cancelled')->assertJsonPath('data.pay_until', null);
        $this->postJson("/api/orders/{$order->id}/cancel")->assertOk();

        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 5, 'sales_count' => 5]);
    }

    public function test_a_charged_order_is_settled_instead_of_cancelled(): void
    {
        $this->mock(StripeService::class, function ($mock): void {
            $mock->makePartial();
            $mock->shouldReceive('cancelPaymentIntent')->once()->andReturnFalse();
            $mock->shouldReceive('retrievePaymentIntent')->once()->andReturnUsing(fn () => $this->paymentIntent(Order::first()));
        });
        config(['services.n8n.webhook_url' => 'https://n8n.test/webhook/istore', 'services.n8n.webhook_secret' => 'clave-de-prueba']);
        Http::fake();
        [$user, $order, $product] = $this->pendingOrder(quantity: 2, stock: 3);
        Sanctum::actingAs($user);

        $this->postJson("/api/orders/{$order->id}/cancel")->assertConflict()->assertJsonPath('error', 'Stripe ya recibió el pago de este pedido. Si todavía quieres cancelarlo, inténtalo otra vez y te lo devolvemos.');

        // Aunque a quien cancela se le responda que no, el pedido quedó pagado y n8n tiene que saberlo.
        Http::assertSentCount(1);
        $this->assertSame('paid', $order->refresh()->status);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 3]);
    }

    public function test_if_stripe_does_not_answer_the_order_stays_as_it_was(): void
    {
        $this->mock(StripeService::class, fn ($mock) => $mock->shouldReceive('cancelPaymentIntent')->once()->andThrow(new UserFacingException('No pudimos anular el cobro en Stripe.')));
        [$user, $order, $product] = $this->pendingOrder(quantity: 2, stock: 3);
        Sanctum::actingAs($user);

        $this->postJson("/api/orders/{$order->id}/cancel")->assertConflict()->assertJsonPath('error', 'No pudimos anular el cobro en Stripe.');

        $this->assertSame('pending', $order->refresh()->status);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 3]);
    }

    public function test_nobody_touches_an_order_that_is_not_theirs_nor_pays_one_twice(): void
    {
        $this->mock(StripeService::class)->shouldNotReceive('cancelPaymentIntent', 'retrievePaymentIntent', 'createPaymentIntent', 'refund');
        [$user, $order, $product] = $this->pendingOrder(quantity: 1, stock: 3);

        Sanctum::actingAs(User::factory()->create());
        foreach (['pending', 'paid'] as $status) {
            $order->update(['status' => $status]);
            $this->postJson("/api/orders/{$order->id}/cancel")->assertNotFound();
            $this->postJson("/api/orders/{$order->id}/payment")->assertNotFound();
        }

        Sanctum::actingAs($user);
        $this->postJson("/api/orders/{$order->id}/payment")->assertOk()->assertJsonPath('client_secret', null)->assertJsonPath('data.status', 'paid');

        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 3]);
    }

    public function test_cancelling_a_paid_order_returns_the_money_and_the_units_once(): void
    {
        $this->freezeSecond();
        [$stripe, $id, $product] = $this->paidWithCard();

        $this->postJson("/api/orders/{$id}/cancel")->assertOk()
            ->assertJsonPath('data.status', 'cancelled')
            ->assertJsonPath('data.refunded_at', now()->toISOString());
        $this->postJson("/api/orders/{$id}/cancel")->assertOk();

        $this->assertSame(['pi_1' => 20000], $stripe->refunds);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 5, 'sales_count' => 0]);
    }

    public function test_if_stripe_cannot_return_the_money_the_order_stays_paid(): void
    {
        [$stripe, $id, $product] = $this->paidWithCard();
        $stripe->offline = true;

        $this->postJson("/api/orders/{$id}/cancel")->assertConflict()->assertJsonPath('error', 'No pudimos devolver el pago en Stripe, así que el pedido sigue como estaba. Inténtalo de nuevo en un momento.');

        $this->assertDatabaseHas('orders', ['id' => $id, 'status' => 'paid', 'refunded_at' => null]);
        $this->assertSame(3, $product->refresh()->stock);
    }

    public function test_losing_one_refund_reply_still_cancels_the_order_with_a_single_refund(): void
    {
        Http::fake();
        [$stripe, $id, $product] = $this->paidWithCard();
        $stripe->dropNextReply = true;

        $this->postJson("/api/orders/{$id}/cancel")->assertOk()->assertJsonPath('data.status', 'cancelled');

        $this->assertSame(2, $stripe->maxNetworkRetries);
        $this->assertLessThan(60, 3 * CurlClient::instance()->getTimeout(), 'Los tres intentos caben en el minuto que espera nginx.');
        $this->assertFalse($stripe->dropNextReply);
        $this->assertNotNull(Order::findOrFail($id)->refunded_at);
        $this->assertSame(['pi_1' => 20000], $stripe->refunds);
        $this->assertSame(5, $product->refresh()->stock);
    }

    public function test_a_refund_whose_answer_got_lost_is_not_made_twice(): void
    {
        [$stripe, $id, $product] = $this->paidWithCard();
        $stripe->dropsReplies = true;
        $this->postJson("/api/orders/{$id}/cancel")->assertConflict();
        $this->assertSame(['pi_1' => 20000], $stripe->refunds, 'Stripe la hizo, aunque la tienda no se enteró.');

        $stripe->dropsReplies = false;
        $this->postJson("/api/orders/{$id}/cancel")->assertOk()->assertJsonPath('data.status', 'cancelled');

        $this->assertSame(['pi_1' => 20000], $stripe->refunds);
        $this->assertSame(5, $product->refresh()->stock);
    }

    public function test_money_returned_by_hand_from_stripe_also_counts(): void
    {
        [$stripe, $id] = $this->paidWithCard();
        $stripe->refunds['pi_1'] = 20000;

        $this->postJson("/api/orders/{$id}/cancel")->assertOk()->assertJsonPath('data.status', 'cancelled');

        $this->assertNotNull(Order::find($id)->refunded_at);
    }

    #[DataProvider('stagesUnderway')]
    public function test_once_the_shop_starts_preparing_only_the_shop_cancels(string $status): void
    {
        [$stripe, $id, $product] = $this->paidWithCard();
        Order::find($id)->update(['status' => $status]);

        $this->postJson("/api/orders/{$id}/cancel")->assertConflict()->assertJsonPath('error', 'La tienda ya empezó a preparar este pedido, así que no se puede cancelar desde tu cuenta.');
        $this->assertSame([], $stripe->refunds);

        $this->actingAsAdmin();
        $this->putJson("/api/admin/orders/{$id}/status", ['status' => 'cancelled'])->assertOk()->assertJsonPath('data.status', 'cancelled');
        $this->assertSame(['pi_1' => 20000], $stripe->refunds);
        $this->assertSame(5, $product->refresh()->stock);
    }

    /** @return array<string, array{string}> */
    public static function stagesUnderway(): array
    {
        return ['preparando' => ['processing'], 'en camino' => ['shipped'], 'entregado' => ['delivered']];
    }

    public function test_a_refunded_order_does_not_come_back(): void
    {
        [, $id, $product] = $this->paidWithCard();
        $this->postJson("/api/orders/{$id}/cancel")->assertOk();
        $this->actingAsAdmin();

        foreach (['pending', 'paid', 'shipped'] as $status) {
            $this->putJson("/api/admin/orders/{$id}/status", ['status' => $status])->assertConflict()->assertJsonPath('error', 'El pago de este pedido ya se devolvió, así que no se puede reactivar.');
        }

        $this->assertDatabaseHas('orders', ['id' => $id, 'status' => 'cancelled']);
        $this->assertSame(5, $product->refresh()->stock);
    }

    public function test_replaying_checkout_after_the_team_marks_the_order_paid_creates_no_charge(): void
    {
        [$stripe, $id, $user] = $this->waitingForPayment();
        $key = Order::findOrFail($id)->checkout_idempotency_key;
        $this->actingAsAdmin();
        $this->putJson("/api/admin/orders/{$id}/status", ['status' => 'paid'])->assertOk();
        $this->assertSame('canceled', $stripe->charges['pi_1']['status']);

        Sanctum::actingAs($user);
        $this->checkout($key)->assertOk()->assertJsonPath('data.id', $id)
            ->assertJsonPath('data.status', 'paid')->assertJsonPath('client_secret', null);

        $this->assertCount(1, $stripe->charges);
    }

    public function test_an_order_paid_outside_the_shop_has_nothing_to_return(): void
    {
        [$stripe, $id, $user] = $this->waitingForPayment();
        $this->actingAsAdmin();
        $this->putJson("/api/admin/orders/{$id}/status", ['status' => 'paid'])->assertOk();

        Sanctum::actingAs($user);
        $this->postJson("/api/orders/{$id}/cancel")->assertConflict()->assertJsonPath('error', 'Este pedido no se pagó con tarjeta en la tienda, así que no se puede cancelar desde tu cuenta.');

        // El equipo sí lo puede cancelar y arrepentirse, porque no salió plata.
        $this->actingAsAdmin();
        $this->putJson("/api/admin/orders/{$id}/status", ['status' => 'cancelled'])->assertOk()->assertJsonPath('data.refunded_at', null);
        $this->putJson("/api/admin/orders/{$id}/status", ['status' => 'paid'])->assertOk()->assertJsonPath('data.status', 'paid');
        $this->assertSame([], $stripe->refunds);
    }

    public function test_a_charge_still_on_its_way_is_not_forgotten_when_cancelling(): void
    {
        [$stripe, $id, , $product] = $this->waitingForPayment();
        $stripe->charges['pi_1']['status'] = 'processing';
        $this->actingAsAdmin();
        $this->putJson("/api/admin/orders/{$id}/status", ['status' => 'paid'])->assertOk();

        $this->putJson("/api/admin/orders/{$id}/status", ['status' => 'cancelled'])->assertConflict()->assertJsonPath('error', 'Stripe todavía está cobrando este pedido. Inténtalo de nuevo en un minuto.');
        $this->assertDatabaseHas('orders', ['id' => $id, 'status' => 'paid']);

        $stripe->pay('pi_1');
        $this->putJson("/api/admin/orders/{$id}/status", ['status' => 'cancelled'])->assertOk();
        $this->assertSame(['pi_1' => 20000], $stripe->refunds);
        $this->assertSame(5, $product->refresh()->stock);
    }

    public function test_an_order_that_moves_on_while_its_money_returns_is_cancelled_anyway(): void
    {
        [, $order, $product] = $this->pendingOrder(quantity: 2, stock: 3);
        $order->update(['status' => 'paid', 'paid_at' => now()]);
        // Mientras Stripe devuelve, el equipo empieza a prepararlo.
        $this->mock(StripeService::class, fn ($mock) => $mock->shouldReceive('refund')->once()->andReturnUsing(
            fn () => (bool) Order::whereKey($order->id)->update(['status' => 'processing', 'processing_at' => now()]),
        ));
        Sanctum::actingAs($order->user);

        $this->postJson("/api/orders/{$order->id}/cancel")->assertOk()->assertJsonPath('data.status', 'cancelled');

        $this->assertNotNull($order->refresh()->refunded_at);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 5]);
    }

    public function test_admin_cancels_and_undoes_an_order_without_a_charge_keeping_the_stock_right(): void
    {
        $this->mock(StripeService::class, fn ($mock) => $mock->shouldReceive('refund')->once()->andReturnFalse());
        [, $order, $product] = $this->pendingOrder(quantity: 2, stock: 3, sales: 7);
        $order->update(['status' => 'paid', 'paid_at' => now()]);
        $this->actingAsAdmin();

        foreach (['cancelled', 'cancelled'] as $status) {
            $this->putJson("/api/admin/orders/{$order->id}/status", ['status' => $status])->assertOk();
            $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 5, 'sales_count' => 5]);
        }

        $this->putJson("/api/admin/orders/{$order->id}/status", ['status' => 'paid'])->assertOk();
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 3, 'sales_count' => 7]);
    }

    public function test_each_stage_keeps_its_date_and_loses_it_when_the_order_goes_back(): void
    {
        $this->mock(StripeService::class, fn ($mock) => $mock->shouldReceive('refund')->once()->andReturnFalse());
        [, $order] = $this->pendingOrder(quantity: 1, stock: 3);
        $order->update(['status' => 'paid', 'paid_at' => '2026-12-20 10:00:00']);
        $this->actingAsAdmin();

        $move = function (string $status, string $when) use ($order) {
            $this->travelTo($when);
            $data = $this->putJson("/api/admin/orders/{$order->id}/status", ['status' => $status])->assertOk()->json('data');

            return array_map(
                fn (string $stage) => $data["{$stage}_at"] === null ? null : substr($data["{$stage}_at"], 8, 5),
                ['paid', 'processing', 'shipped', 'delivered'],
            );
        };

        $this->assertSame(['20T10', '21T09', null, null], $move('processing', '2026-12-21 09:00:00'));
        $this->assertSame(['20T10', '21T09', '21T15', null], $move('shipped', '2026-12-21 15:00:00'));
        // Se marcó por error: se deshace y sale de verdad al otro día.
        $this->assertSame(['20T10', '21T09', null, null], $move('processing', '2026-12-21 16:00:00'));
        $this->assertSame(['20T10', '21T09', '22T11', null], $move('shipped', '2026-12-22 11:00:00'));
        // Cancelado y reactivado, vuelve a la etapa que se le ponga, con la fecha de pago de siempre.
        $this->assertSame(['20T10', '21T09', '22T11', null], $move('cancelled', '2026-12-23 08:00:00'));
        $this->assertSame(['20T10', null, null, null], $move('paid', '2026-12-23 09:00:00'));
        // Si se salta una etapa, esa queda sin fecha.
        $this->assertSame(['20T10', null, null, '24T12'], $move('delivered', '2026-12-24 12:00:00'));
    }

    public function test_an_order_that_the_team_marks_as_shipped_counts_as_paid_that_day(): void
    {
        $this->mock(StripeService::class, fn ($mock) => $mock->shouldReceive('cancelPaymentIntent')->once()->andReturnTrue());
        [, $order] = $this->pendingOrder(quantity: 1, stock: 3);
        $this->actingAsAdmin();
        $this->travelTo('2026-12-22 11:00:00');

        $this->putJson("/api/admin/orders/{$order->id}/status", ['status' => 'shipped'])
            ->assertOk()
            ->assertJsonPath('data.paid_at', '2026-12-22T11:00:00.000000Z')
            ->assertJsonPath('data.processing_at', null)
            ->assertJsonPath('data.shipped_at', '2026-12-22T11:00:00.000000Z');
    }

    public function test_an_order_to_pick_up_is_never_on_its_way(): void
    {
        [$user, $order] = $this->pendingOrder(quantity: 1, stock: 3);
        Sanctum::actingAs($user);
        $labels = fn (string $method) => array_map(function (string $status) use ($order, $method) {
            $order->update(['status' => $status, 'shipping_method' => $method]);

            return $this->getJson("/api/orders/{$order->id}")->assertOk()->json('data.status_label');
        }, ['processing', 'shipped', 'delivered']);

        $this->assertSame(['En preparación', 'Enviado', 'Entregado'], $labels('Starken'));
        $this->assertSame(['En preparación', 'Listo para retirar', 'Retirado'], $labels('Retiro'));
    }

    public function test_a_cancelled_order_is_not_reactivated_without_enough_stock(): void
    {
        [, $order, $product] = $this->pendingOrder(quantity: 2, stock: 1);
        $order->update(['status' => 'cancelled']);
        $this->actingAsAdmin();

        $this->putJson("/api/admin/orders/{$order->id}/status", ['status' => 'paid'])
            ->assertConflict()
            ->assertJsonPath('error', "Solo queda 1 unidad de «{$product->name}». No alcanza para reactivar este pedido.");

        $this->assertSame('cancelled', $order->refresh()->status);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 1]);
    }

    public function test_admin_can_mark_as_paid_an_order_even_if_stripe_already_charged_it(): void
    {
        $this->mock(StripeService::class, fn ($mock) => $mock->shouldReceive('cancelPaymentIntent')->once()->andReturnFalse());
        [, $order, $product] = $this->pendingOrder(quantity: 1, stock: 3);
        $this->actingAsAdmin();

        $this->putJson("/api/admin/orders/{$order->id}/status", ['status' => 'paid'])->assertOk()->assertJsonPath('data.status', 'paid');
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 3]);
    }

    public function test_sample_orders_never_move_the_stock(): void
    {
        $this->mock(StripeService::class, fn ($mock) => $mock->shouldReceive('cancelPaymentIntent')->andReturnTrue());
        [, $order, $product] = $this->pendingOrder(quantity: 2, stock: 3);
        $order->update(['checkout_idempotency_key' => null]);
        $this->actingAsAdmin();

        foreach (['cancelled', 'paid'] as $status) {
            $this->putJson("/api/admin/orders/{$order->id}/status", ['status' => $status])->assertOk()->assertJsonPath('data.status', $status);
            $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 3]);
        }
    }

    public function test_an_order_that_gets_a_new_charge_while_it_expires_is_kept(): void
    {
        [$user, $order, $product] = $this->pendingOrder(quantity: 2, stock: 3);
        // Mientras Stripe anula el cobro viejo, su dueño retoma el pago y el pedido estrena otro.
        $this->mock(StripeService::class, fn ($mock) => $mock->shouldReceive('cancelPaymentIntent')->once()->andReturnUsing(
            fn () => (bool) Order::whereKey($order->id)->update(['stripe_payment_id' => 'pi_nuevo']),
        ));
        Sanctum::actingAs($user);

        $this->postJson("/api/orders/{$order->id}/cancel")->assertConflict();

        $this->assertSame('pending', $order->refresh()->status);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 3]);
    }

    public function test_a_new_charge_is_voided_if_the_team_marks_the_order_paid_meanwhile(): void
    {
        $stripe = FakeStripe::install();
        [$user, $order] = $this->pendingOrder(quantity: 1, stock: 3);
        $order->update(['stripe_payment_id' => null]);
        Sanctum::actingAs($user);

        // El equipo registra el pago justo antes de guardar el cobro de Stripe.
        Order::updating(function (Order $order): void {
            if ($order->isDirty('stripe_payment_id')) {
                Order::whereKey($order->id)->update(['status' => 'paid', 'paid_at' => now()]);
            }
        });

        $this->checkout($order->checkout_idempotency_key)->assertOk()
            ->assertJsonPath('data.status', 'paid')->assertJsonPath('client_secret', null);
        $this->assertSame('canceled', $stripe->charges['pi_1']['status']);
    }

    public function test_a_new_charge_is_voided_if_the_order_was_cancelled_meanwhile(): void
    {
        [$user, $order] = $this->pendingOrder(quantity: 1, stock: 3);
        $this->mock(StripeService::class, function ($mock) use ($order): void {
            $mock->shouldReceive('retrievePaymentIntent')->once()->andReturn((object) ['status' => 'canceled']);
            $mock->shouldReceive('createPaymentIntent')->once()->andReturnUsing(function () use ($order): string {
                Order::whereKey($order->id)->update(['status' => 'cancelled', 'stripe_payment_id' => 'pi_nuevo']);

                return 'cs_nuevo';
            });
            $mock->shouldReceive('cancelPaymentIntent')->once()->with('pi_nuevo')->andReturnTrue();
        });
        Sanctum::actingAs($user);

        $this->postJson("/api/orders/{$order->id}/payment")->assertConflict()->assertJsonMissingPath('client_secret');
    }

    public function test_admin_cannot_change_a_proposal_that_never_took_stock(): void
    {
        [, $order, $product] = $this->pendingOrder(quantity: 2, stock: 3);
        $order->update(['status' => 'draft']);
        $this->actingAsAdmin();

        $this->putJson("/api/admin/orders/{$order->id}/status", ['status' => 'cancelled'])->assertStatus(400);

        $this->assertSame('draft', $order->refresh()->status);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 3]);
    }

    public function test_visiting_the_catalogue_releases_orders_nobody_paid(): void
    {
        $this->mock(StripeService::class, function ($mock): void {
            $mock->shouldReceive('cancelPaymentIntent')->once()->with('pi_1')->andReturnTrue();
            $mock->shouldReceive('cancelPaymentIntent')->once()->with('pi_2')->andThrow(new UserFacingException('Stripe no responde.'));
        });
        [, $overdue, $product] = $this->pendingOrder(quantity: 2, stock: 3);
        [, $failing] = $this->pendingOrder(quantity: 1, stock: 3);
        [, $recent] = $this->pendingOrder(quantity: 1, stock: 3);
        [, $paid] = $this->pendingOrder(quantity: 1, stock: 3);
        [, $older] = $this->pendingOrder(quantity: 1, stock: 3);
        $paid->update(['status' => 'paid']);
        $older->update(['checkout_idempotency_key' => null]);
        Order::whereNot('id', $recent->id)->update(['updated_at' => now()->subMinutes(61)]);
        Order::whereKey($recent->id)->update(['updated_at' => now()->subMinutes(59)]);
        Cache::flush();

        $this->getJson('/api/products')->assertOk();
        // La segunda visita llega antes de cinco minutos: no vuelve a revisar.
        $this->getJson('/api/products')->assertOk();

        $this->assertSame(
            ['cancelled', 'pending', 'pending', 'paid', 'pending'],
            array_map(fn (Order $order) => $order->refresh()->status, [$overdue, $failing, $recent, $paid, $older]),
        );
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 5]);
        $this->assertTrue($failing->refresh()->updated_at->gt(now()->subMinute()), 'El que falló debe pasar al final de la fila.');
    }

    public function test_an_order_resumed_while_the_previous_one_expires_keeps_its_charge_and_stock(): void
    {
        $stripe = FakeStripe::install();
        [, $first] = $this->pendingOrder(quantity: 1, stock: 3);
        $this->travel(1)->minutes();
        [$user, $second, $product] = $this->pendingOrder(quantity: 1, stock: 3);
        foreach (['pi_1', 'pi_2'] as $id) {
            $stripe->charges[$id] = ['id' => $id, 'object' => 'payment_intent', 'status' => 'requires_payment_method', 'client_secret' => "{$id}_secret"];
        }
        $this->travel(Order::PAYMENT_WINDOW_MINUTES + 1)->minutes();
        $orders = app(OrderService::class);
        Order::updated(function (Order $order) use ($orders, $first, $user, $second): void {
            if ($order->is($first) && $order->isCancelled()) {
                $orders->resumePayment($user, $second->id);
            }
        });

        $this->assertSame(1, $orders->expireUnpaidOrders());

        $this->assertSame('cancelled', $first->refresh()->status);
        $this->assertSame('pending', $second->refresh()->status);
        $this->assertTrue($second->payUntil()->isFuture());
        $this->assertSame('requires_payment_method', $stripe->charges['pi_2']['status']);
        $this->assertSame(3, $product->refresh()->stock);
    }

    public function test_resuming_a_payment_returns_its_secret_and_renews_the_deadline(): void
    {
        $this->mock(StripeService::class, fn ($mock) => $mock->shouldReceive('retrievePaymentIntent')->once()->with('pi_1')->andReturn((object) ['status' => 'requires_payment_method', 'client_secret' => 'cs_1']));
        [$user, $order] = $this->pendingOrder(quantity: 1, stock: 3);
        Order::whereKey($order->id)->update(['updated_at' => now()->subMinutes(50)]);
        $this->travelTo(now()->startOfSecond());
        Sanctum::actingAs($user);

        $this->postJson("/api/orders/{$order->id}/payment")
            ->assertOk()
            ->assertJsonPath('client_secret', 'cs_1')
            ->assertJsonPath('data.pay_until', now()->addMinutes(60)->toISOString());
    }

    public function test_resuming_creates_a_new_charge_when_the_previous_one_was_cancelled(): void
    {
        $this->mock(StripeService::class, function ($mock): void {
            $mock->shouldReceive('retrievePaymentIntent')->once()->andReturn((object) ['status' => 'canceled', 'client_secret' => 'cs_viejo']);
            $mock->shouldReceive('createPaymentIntent')->once()->andReturn('cs_nuevo');
        });
        [$user, $order] = $this->pendingOrder(quantity: 1, stock: 3);
        Sanctum::actingAs($user);

        $this->postJson("/api/orders/{$order->id}/payment")->assertOk()->assertJsonPath('client_secret', 'cs_nuevo');
    }

    public function test_after_paying_the_order_is_settled_without_waiting_for_the_webhook(): void
    {
        [$user, $order] = $this->pendingOrder(quantity: 1, stock: 3);
        $this->stripeAnswers($this->paymentIntent($order));
        Sanctum::actingAs($user);

        $this->postJson("/api/orders/{$order->id}/payment")->assertOk()->assertJsonPath('client_secret', null)->assertJsonPath('data.status', 'paid');
        $this->assertNotNull($order->refresh()->paid_at);
    }

    #[DataProvider('foreignPayments')]
    public function test_a_payment_that_does_not_match_never_settles_the_order(array $difference): void
    {
        [$user, $order] = $this->pendingOrder(quantity: 1, stock: 3);
        $this->stripeAnswers((object) [...(array) $this->paymentIntent($order), ...$difference]);
        Sanctum::actingAs($user);

        $this->postJson("/api/orders/{$order->id}/payment")->assertOk()->assertJsonPath('client_secret', null)->assertJsonPath('data.status', 'pending');
    }

    /** @return array<string, array{array<string, mixed>}> */
    public static function foreignPayments(): array
    {
        return [
            'otro monto' => [['amount' => 1, 'amount_received' => 1]],
            'otra moneda' => [['currency' => 'usd']],
            'otro pedido' => [['metadata' => (object) ['order_id' => '999999']]],
        ];
    }

    public function test_a_cancelled_order_cannot_be_paid(): void
    {
        $this->mock(StripeService::class)->shouldNotReceive('retrievePaymentIntent', 'createPaymentIntent');
        [$user, $order] = $this->pendingOrder(quantity: 1, stock: 3);
        $order->update(['status' => 'cancelled']);
        Sanctum::actingAs($user);

        $this->postJson("/api/orders/{$order->id}/payment")->assertConflict();
        $this->checkout($order->checkout_idempotency_key)->assertConflict();
    }

    #[DataProvider('scarceStock')]
    public function test_the_bag_and_the_checkout_say_how_many_units_are_left(int $stock, string $reason): void
    {
        $user = User::factory()->create();
        $product = Product::factory()->create(['name' => 'Teclado', 'stock' => $stock, 'is_active' => true]);
        CartItem::create(['cart_id' => Cart::create(['user_id' => $user->id])->id, 'product_id' => $product->id, 'quantity' => 3]);
        Sanctum::actingAs($user);

        $this->postJson('/api/cart/items', ['product_id' => $product->id])->assertConflict()->assertJsonPath('error', $reason);
        $this->putJson("/api/cart/items/{$product->id}", ['quantity' => 4])->assertConflict()->assertJsonPath('error', $reason);
        $this->checkout('8c9f7758-181e-4e6f-8ea4-92ae310e9c0a')->assertConflict()->assertJsonPath('error', "{$reason} Ajusta tu bolsa para seguir.");
        $this->assertDatabaseCount('orders', 0);
    }

    /** @return array<string, array{int, string}> */
    public static function scarceStock(): array
    {
        return [
            'agotado' => [0, '«Teclado» se agotó.'],
            'queda uno' => [1, 'Solo queda 1 unidad de «Teclado».'],
            'quedan dos' => [2, 'Solo quedan 2 unidades de «Teclado».'],
        ];
    }

    /**
     * Una compra que llegó hasta el pago.
     *
     * @return array{FakeStripe, int, User, Product}
     */
    private function waitingForPayment(): array
    {
        $stripe = FakeStripe::install();
        $user = User::factory()->create();
        $product = Product::factory()->create(['price' => 10000, 'stock' => 5, 'is_active' => true]);
        CartItem::create(['cart_id' => Cart::create(['user_id' => $user->id])->id, 'product_id' => $product->id, 'quantity' => 2]);
        Sanctum::actingAs($user);

        return [$stripe, $this->checkout((string) Str::uuid())->assertCreated()->json('data.id'), $user, $product];
    }

    /**
     * La misma compra, ya pagada con tarjeta.
     *
     * @return array{FakeStripe, int, Product}
     */
    private function paidWithCard(): array
    {
        [$stripe, $id, , $product] = $this->waitingForPayment();
        $stripe->pay('pi_1');
        $this->postJson("/api/orders/{$id}/payment")->assertOk()->assertJsonPath('data.status', 'paid');

        return [$stripe, $id, $product];
    }

    private function checkout(string $key): TestResponse
    {
        return $this->postJson('/api/orders/checkout', [
            'shipping_name' => 'Ana Prueba',
            'shipping_phone' => '912345678',
            'shipping_street' => 'Calle 1',
            'shipping_city' => 'Santiago',
            'shipping_region' => 'Metropolitana',
            'shipping_method' => 'Retiro',
        ], ['Idempotency-Key' => $key]);
    }

    private function actingAsAdmin(): void
    {
        Sanctum::actingAs(User::factory()->create()->forceFill(['role' => 'admin']));
    }

    /**
     * Un pedido como el que deja el checkout: pendiente y con sus unidades ya descontadas de `stock`.
     *
     * @return array{User, Order, Product}
     */
    private function pendingOrder(int $quantity, int $stock, int $sales = 0): array
    {
        $number = Order::count() + 1;

        $user = User::factory()->create();
        $product = Product::factory()->create(['stock' => $stock, 'is_active' => true]);
        $product->forceFill(['sales_count' => $sales])->save();
        $order = Order::create([
            'user_id' => $user->id,
            'shipping_name' => 'Ana Prueba',
            'shipping_phone' => '912345678',
            'shipping_street' => 'Calle 1',
            'shipping_city' => 'Santiago',
            'shipping_region' => 'Metropolitana',
            'shipping_method' => 'Retiro',
            'status' => 'pending',
            'subtotal' => 10000,
            'shipping_cost' => 0,
            'discount' => 0,
            'total' => 10000,
            'payment_method' => 'stripe',
            'stripe_payment_id' => "pi_{$number}",
            'checkout_idempotency_key' => (string) Str::uuid(),
            'currency' => 'clp',
        ]);
        OrderItem::create(['order_id' => $order->id, 'product_id' => $product->id, 'product_name' => $product->name, 'product_price' => 10000, 'quantity' => $quantity, 'subtotal' => 10000]);

        return [$user, $order, $product];
    }

    /** El servicio real, con la respuesta que daría Stripe al preguntarle por el cobro. */
    private function stripeAnswers(object $paymentIntent): void
    {
        $stripe = app(StripeService::class);
        $stripe->setPaymentIntentRetriever(fn () => $paymentIntent);
        $this->app->instance(StripeService::class, $stripe);
    }

    private function paymentIntent(Order $order): object
    {
        return (object) [
            'id' => $order->stripe_payment_id,
            'status' => 'succeeded',
            'amount' => 10000,
            'amount_received' => 10000,
            'currency' => 'clp',
            'metadata' => (object) ['order_id' => (string) $order->id],
        ];
    }
}
