<?php

namespace Tests\Feature\Api;

use App\Models\Order;
use App\Models\User;
use App\Notifications\DetallePedido;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\HttpClient\MockHttpClient;
use Symfony\Component\HttpClient\Response\MockResponse;
use Tests\TestCase;

/** El detalle de un pedido pagado, que se manda al correo de la cuenta cuando su dueño lo pide. */
class OrderReceiptTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_email_says_what_was_bought_without_the_address(): void
    {
        config(['app.frontend_url' => 'https://tienda.test']);
        $order = $this->order(['created_at' => '2027-01-02 02:30:00']);

        $this->getJson("/api/orders/{$order->id}")->assertOk()->assertJsonPath('data.receipt_email', $order->user->email);
        $this->send($order)->assertOk();

        [$message] = Mail::getSymfonyTransport()->messages();
        $email = $message->getOriginalMessage();
        $this->assertSame($order->user->email, $email->getTo()[0]->getAddress());
        $this->assertSame("Tu pedido {$order->order_number} de iStore Chile", $email->getSubject());

        // En la versión con diseño, lo que se lee; en la de texto, tal cual.
        $html = preg_replace('/\s+/', ' ', html_entity_decode(strip_tags(str_replace('<br>', ' ', $email->getHtmlBody()))));
        foreach (['Hola, Ana.', "{$order->order_number}, del 1 de enero de 2027.", 'Monitor 27" & <base> 1 unidad $249.990', 'Pilas AA 3 unidades $12.000', 'Envío por Starken $3.990', 'Total $265.980'] as $text) {
            $this->assertStringContainsString($text, $html);
        }
        $this->assertStringContainsString("Monitor 27\" & <base> (1 unidad): \$249.990\nPilas AA (3 unidades): \$12.000\nEnvío por Starken: \$3.990\nTotal: \$265.980\n\nVer mi pedido:\nhttps://tienda.test/mi-cuenta?order_id={$order->id}\n", $email->getTextBody());
        foreach ([$email->getHtmlBody(), $email->getTextBody()] as $body) {
            $this->assertDoesNotMatchRegularExpression('/Calle Secreta|912345678|Valdivia|Pérez/', $body);
        }
    }

    public function test_picking_it_up_at_the_store_is_free(): void
    {
        $order = $this->order(['shipping_method' => 'Retiro', 'shipping_cost' => 0]);

        $this->assertStringContainsString("Retiro en tienda: Gratis\n", (string) view('correos.pedido-texto', (new DetallePedido($order))->toMail($order->user)->viewData));
    }

    public function test_asking_again_within_an_hour_sends_nothing_new(): void
    {
        Notification::fake();
        $order = $this->order();
        $other = $this->order(user: $order->user);

        $this->send($order)->assertOk();
        $this->send($order)->assertOk();
        Notification::assertSentToTimes($order->user, DetallePedido::class, 1);

        // Cada pedido lleva su propia cuenta.
        $this->send($other)->assertOk();
        Notification::assertSentToTimes($order->user, DetallePedido::class, 2);

        $this->travel(61)->minutes();
        $this->send($order)->assertOk();
        Notification::assertSentToTimes($order->user, DetallePedido::class, 3);
    }

    #[DataProvider('unpaidStatuses')]
    public function test_an_order_that_is_not_paid_has_nothing_to_send(string $status): void
    {
        Notification::fake();
        $order = $this->order(['status' => $status]);

        $this->getJson("/api/orders/{$order->id}")->assertOk()->assertJsonMissingPath('data.receipt_email');
        $this->send($order)->assertConflict()->assertJsonPath('error', 'Este pedido no está pagado.');
        Notification::assertNothingSent();
    }

    /** @return array<string, array{string}> */
    public static function unpaidStatuses(): array
    {
        return ['pendiente' => ['pending'], 'cancelado' => ['cancelled']];
    }

    public function test_nobody_emails_an_order_that_is_not_theirs(): void
    {
        Notification::fake();
        $order = $this->order();
        $admin = User::factory()->create()->forceFill(['role' => 'admin']);

        foreach ([User::factory()->create(), $admin] as $stranger) {
            Sanctum::actingAs($stranger);
            $this->postJson("/api/orders/{$order->id}/receipt")->assertNotFound();
        }
        $this->getJson('/api/admin/orders')->assertOk()->assertJsonPath('data.0.id', $order->id)->assertJsonMissingPath('data.0.receipt_email');
        Notification::assertNothingSent();
    }

    public function test_the_published_store_without_a_mail_service_does_not_offer_it_or_write_it_down(): void
    {
        $order = $this->order();
        $this->app->detectEnvironment(fn () => 'production');

        $this->getJson("/api/orders/{$order->id}")->assertOk()->assertJsonPath('data.receipt_email', null);
        $this->send($order)->assertConflict()->assertJsonPath('error', 'Esta cuenta no recibe correos.');
        $this->putJson('/api/cliente/contrasena', ['actual' => 'password', 'password' => 'Nueva-clave-1'])->assertOk();

        $this->assertEmpty(Mail::getSymfonyTransport()->messages());
    }

    public function test_if_the_mail_service_fails_it_can_be_tried_again(): void
    {
        $answers = [new MockResponse('{"message":"sin cupo"}', ['http_code' => 500]), new MockResponse('{"messageId":"<1@example.com>"}', ['http_code' => 201])];
        config([
            'mail.default' => 'brevo',
            'mail.from.address' => 'tienda@example.com',
            'services.brevo.key' => 'clave-de-prueba',
            'mail.mailers.brevo.client' => $brevo = new MockHttpClient($answers),
        ]);
        Mail::purge('brevo');
        $order = $this->order();

        $this->send($order)->assertConflict()->assertJsonPath('error', 'No pudimos mandar el correo. Inténtalo de nuevo en un momento.');
        $this->send($order)->assertOk();
        $this->assertSame(2, $brevo->getRequestsCount());
    }

    private function send(Order $order)
    {
        Sanctum::actingAs($order->user);

        return $this->postJson("/api/orders/{$order->id}/receipt");
    }

    private function order(array $with = [], ?User $user = null): Order
    {
        $order = Order::create([
            'user_id' => ($user ?? User::factory()->create(['name' => 'Ana Pérez']))->id,
            'shipping_name' => 'Ana Pérez',
            'shipping_phone' => '912345678',
            'shipping_street' => 'Calle Secreta 1',
            'shipping_city' => 'Valdivia',
            'shipping_region' => 'Los Ríos',
            'shipping_method' => 'Starken',
            'status' => 'paid',
            'subtotal' => 261990,
            'shipping_cost' => 3990,
            'discount' => 0,
            'total' => 265980,
            'payment_method' => 'stripe',
            'currency' => 'clp',
            ...$with,
        ]);
        $order->items()->createMany([
            ['product_name' => 'Monitor 27" & <base>', 'product_price' => 249990, 'quantity' => 1, 'subtotal' => 249990],
            ['product_name' => 'Pilas AA', 'product_price' => 4000, 'quantity' => 3, 'subtotal' => 12000],
        ]);
        if (isset($with['created_at'])) {
            $order->forceFill(['created_at' => $with['created_at']])->save();
        }
        Sanctum::actingAs($order->user);

        return $order;
    }
}
