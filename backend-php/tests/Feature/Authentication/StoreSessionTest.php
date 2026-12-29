<?php

namespace Tests\Feature\Authentication;

use App\Models\Cart;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Services\GeminiService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Mockery;
use Tests\Support\CheckedCsrf;
use Tests\Support\FakeStripe;
use Tests\TestCase;

/** La tienda como la usa un navegador: la cuenta se reconoce solo por la cookie de sesión. */
class StoreSessionTest extends TestCase
{
    use RefreshDatabase;

    private const STORE = 'https://istore-chile.vercel.app';

    private const ANA = ['name' => 'Ana', 'email' => 'ana@example.com', 'password' => 'Password1'];

    /** @var array<string, string> Las que tiene guardadas el navegador. */
    private array $cookies = [];

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'session.driver' => 'database',
            'sanctum.stateful' => ['istore-chile.vercel.app'],
            'sanctum.middleware.validate_csrf_token' => CheckedCsrf::class,
        ]);
    }

    public function test_the_session_and_csrf_cookies_ignore_the_shared_vercel_domain(): void
    {
        $server = $_SERVER;
        try {
            $_SERVER['SESSION_DOMAIN'] = '.vercel.app';
            $this->assertSame('.vercel.app', env('SESSION_DOMAIN'));
            $session = require config_path('session.php');
        } finally {
            $_SERVER = $server;
        }

        $this->assertNull($session['domain']);
        config(['session.domain' => $session['domain']]);

        $response = $this->ask('GET', '/sanctum/csrf-cookie')->assertNoContent();
        foreach ([config('session.cookie'), 'XSRF-TOKEN'] as $name) {
            $this->assertNull($response->getCookie($name, false)->getDomain());
        }
    }

    public function test_the_store_never_gets_an_access_token(): void
    {
        $this->signUp()->assertCreated()->assertJsonPath('user.role', 'customer')->assertJsonMissingPath('token');
        $this->signIn('/api/cliente/login')->assertOk()->assertJsonMissingPath('token');
        $this->signIn('/api/login')->assertOk()->assertJsonMissingPath('token');

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_the_bag_belongs_to_the_account_until_it_signs_out(): void
    {
        $product = Product::factory()->create(['stock' => 5, 'is_active' => true]);
        $userId = $this->signUp()->json('user.id');

        $this->ask('POST', '/api/cart/items', ['product_id' => $product->id])->assertCreated();
        $this->assertSame([$userId], Cart::pluck('user_id')->all());
        $this->ask('GET', '/api/cart')->assertOk()->assertJsonPath('data.total_items', 1);

        $old = $this->cookies;
        $this->ask('POST', '/api/logout')->assertOk();

        // Ni las cookies nuevas ni las de antes de salir sirven para volver a entrar.
        foreach ([$this->cookies, $old] as $cookies) {
            $this->cookies = $cookies;
            $this->ask('GET', '/api/cliente/perfil')->assertUnauthorized();
            $this->ask('GET', '/api/cart', visit: (string) Str::uuid())->assertOk()->assertJsonPath('data.total_items', 0);
        }
    }

    public function test_the_bag_from_before_signing_in_joins_the_account(): void
    {
        $product = Product::factory()->create(['stock' => 5, 'is_active' => true]);
        $visit = (string) Str::uuid();

        $this->ask('POST', '/api/cart/items', ['product_id' => $product->id, 'quantity' => 2], $visit)->assertCreated();
        $this->assertDatabaseCount('sessions', 0);

        $this->signUp($visit)->assertCreated();

        $this->ask('GET', '/api/cart')->assertOk()->assertJsonPath('data.total_items', 2);
        $this->assertDatabaseMissing('carts', ['session_id' => $visit]);
    }

    public function test_a_second_tab_keeps_the_open_account_even_after_the_guest_saves_it(): void
    {
        $this->ask('GET', '/sanctum/csrf-cookie')->assertNoContent();
        $id = $this->ask('POST', '/api/cliente/visita')->assertCreated()->json('user.id');

        $this->ask('POST', '/api/cliente/visita')->assertOk()->assertJsonPath('user.id', $id)->assertJsonMissingPath('token');
        $this->ask('PUT', '/api/cliente/visita', self::ANA)->assertOk();
        $this->ask('POST', '/api/cliente/visita')->assertOk()->assertJsonPath('user.id', $id)->assertJsonPath('user.is_guest', false);

        $this->ask('GET', '/api/cliente/perfil')->assertOk()->assertJsonPath('user.id', $id);
        $this->assertDatabaseCount('users', 1);
    }

    public function test_someone_buys_without_an_account_and_keeps_it_later(): void
    {
        FakeStripe::install();
        $product = Product::factory()->create(['price' => 9990, 'stock' => 5, 'is_active' => true]);
        $visit = (string) Str::uuid();
        $this->ask('POST', '/api/cart/items', ['product_id' => $product->id, 'quantity' => 2], $visit)->assertCreated();

        $this->ask('GET', '/sanctum/csrf-cookie')->assertNoContent();
        $guest = $this->ask('POST', '/api/cliente/visita', visit: $visit)->assertCreated()->assertJsonPath('user.is_guest', true)->assertJsonPath('user.role', 'customer')->assertJsonMissingPath('token');
        $this->ask('POST', '/api/orders/checkout', [
            'shipping_name' => 'Ana', 'shipping_phone' => '912345678', 'shipping_street' => 'Calle 1', 'shipping_city' => 'Arica', 'shipping_region' => 'Arica', 'shipping_method' => 'Retiro',
        ], key: (string) Str::uuid())->assertCreated()->assertJsonPath('data.total', 19980);

        // Le pone sus datos: sigue adentro, y después vuelve a entrar con ellos y encuentra su pedido.
        $this->ask('PUT', '/api/cliente/visita', self::ANA)->assertOk()->assertJsonPath('user.is_guest', false)->assertJsonPath('user.id', $guest->json('user.id'));
        $this->ask('GET', '/api/orders')->assertOk()->assertJsonCount(1, 'data');
        $this->ask('POST', '/api/logout')->assertOk();
        $this->ask('GET', '/api/orders')->assertUnauthorized();
        $this->signIn('/api/cliente/login')->assertOk();
        $this->ask('GET', '/api/orders')->assertOk()->assertJsonCount(1, 'data');

        $this->ask('PUT', '/api/cliente/visita', ['name' => 'Otra', 'email' => 'otra@example.com', 'password' => 'Password2'])->assertConflict()->assertJsonPath('error', 'Esta cuenta ya está guardada.');
        FakeStripe::uninstall();
    }

    /** Santi prepara propuestas solo a quien entró a su cuenta: tiene que saber quién le habla. */
    public function test_santi_prepares_an_order_for_who_signed_in(): void
    {
        $product = Product::factory()->create(['price' => 9990, 'stock' => 5, 'is_active' => true]);
        $this->geminiProposes($product);

        $this->ask('POST', '/api/chatbot', ['message' => 'Prepárame uno'])->assertOk()->assertJsonMissingPath('draft.order_number');
        $this->assertDatabaseCount('orders', 0);

        $userId = $this->signUp()->json('user.id');
        $this->ask('POST', '/api/chatbot', ['message' => 'Prepárame uno'])->assertOk()->assertJsonPath('draft.subtotal_clp', 9990);
        $live = $this->ask('POST', '/api/chatbot/stream', ['message' => 'Prepárame uno'])->assertOk()->streamedContent();

        $this->assertStringContainsString('"subtotal_clp":9990', Str::after($live, 'event: fin'));
        $this->assertSame([$userId, $userId], Order::where('status', 'draft')->pluck('user_id')->all());
    }

    public function test_other_programs_are_recognized_by_their_token(): void
    {
        $product = Product::factory()->create(['price' => 9990, 'stock' => 5, 'is_active' => true]);
        $this->geminiProposes($product);
        $user = User::factory()->create();
        $token = $this->postJson('/api/cliente/login', ['email' => $user->email, 'password' => 'password'])->assertOk()->json('token');

        $this->withToken($token)->postJson('/api/chatbot', ['message' => 'Prepárame uno'])->assertOk()->assertJsonPath('draft.subtotal_clp', 9990);
        $this->assertSame([$user->id], Order::pluck('user_id')->all());
    }

    /** Otra página podría mandar la cookie de sesión, pero no el código que va con ella. */
    public function test_another_site_cannot_touch_the_bag(): void
    {
        $product = Product::factory()->create(['stock' => 5, 'is_active' => true]);
        $this->signUp();
        unset($this->cookies['XSRF-TOKEN']);

        $this->ask('POST', '/api/cart/items', ['product_id' => $product->id])->assertStatus(419);

        $this->assertDatabaseCount('cart_items', 0);
    }

    public function test_a_new_password_also_closes_the_bag_on_other_devices(): void
    {
        $user = User::findOrFail($this->signUp()->json('user.id'));
        $this->ask('GET', '/api/cart')->assertOk();

        $user->forceFill(['password' => 'Otra-clave-2'])->save();

        $visit = (string) Str::uuid();
        $this->ask('GET', '/api/cart', visit: $visit)->assertUnauthorized();
        $this->ask('GET', '/api/cart', visit: $visit)->assertOk()->assertJsonPath('data.total_items', 0);
    }

    private function signUp(?string $visit = null): TestResponse
    {
        $this->ask('GET', '/sanctum/csrf-cookie')->assertNoContent();

        return $this->ask('POST', '/api/cliente/registro', self::ANA, $visit);
    }

    private function signIn(string $address): TestResponse
    {
        return $this->ask('POST', $address, ['email' => 'ana@example.com', 'password' => 'Password1']);
    }

    /** Pide algo con las cookies guardadas y guarda las que vuelven. */
    private function ask(string $method, string $address, array $data = [], ?string $visit = null, ?string $key = null): TestResponse
    {
        // En el servidor de verdad, cada petición la atiende un proceso que no recuerda la anterior.
        $this->app['auth']->forgetGuards();
        $this->app['session']->forgetDrivers();
        $this->app->forgetInstance('session.store');
        $this->unencryptedCookies = $this->cookies;

        $response = $this->withCredentials()->json($method, $address, $data, array_filter([
            'Origin' => self::STORE,
            'X-XSRF-TOKEN' => $this->cookies['XSRF-TOKEN'] ?? null,
            'X-Session-Id' => $visit,
            'Idempotency-Key' => $key,
        ]));

        foreach ($response->headers->getCookies() as $cookie) {
            $this->cookies[$cookie->getName()] = $cookie->getValue();
        }

        return $response;
    }

    /** Reemplaza a Gemini por uno que siempre pide preparar un pedido de ese producto. */
    private function geminiProposes(Product $product): void
    {
        $answer = fn (array $contents): array => isset(end($contents)['parts'][0]['functionResponse'])
            ? [['type' => 'text', 'text' => 'Listo.']]
            : [['type' => 'function_call', 'name' => 'create_draft_order', 'args' => ['items' => [['product_identifier' => $product->slug, 'quantity' => 1]]]]];

        $gemini = Mockery::mock(GeminiService::class);
        $gemini->shouldReceive('generateContent', 'streamContent')->andReturnUsing($answer);
        $this->app->instance(GeminiService::class, $gemini);
    }
}
