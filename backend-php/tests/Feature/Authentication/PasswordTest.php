<?php

namespace Tests\Feature\Authentication;

use App\Models\User;
use App\Notifications\ContrasenaCambiada;
use App\Notifications\RecuperarContrasena;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\HttpClient\MockHttpClient;
use Symfony\Component\HttpClient\Response\MockResponse;
use Tests\TestCase;

class PasswordTest extends TestCase
{
    use RefreshDatabase;

    private const STATEFUL_ORIGIN = 'https://istore-chile.vercel.app';

    protected function setUp(): void
    {
        parent::setUp();

        config(['sanctum.stateful' => ['istore-chile.vercel.app'], 'app.frontend_url' => self::STATEFUL_ORIGIN]);
    }

    public function test_the_emailed_link_sets_a_new_password_once_and_closes_every_other_access(): void
    {
        $user = User::factory()->create(['name' => 'Ana Pérez', 'email' => 'ana+tienda@example.com']);
        $user->createToken('customer_token');
        ['codigo' => $token, 'correo' => $email] = $this->requestLink($user);
        $this->assertSame($user->email, $email);

        $this->reset($user, $token, 'Nueva-clave-1')->assertOk();

        Notification::assertSentTo($user, ContrasenaCambiada::class);
        $this->assertDatabaseCount('personal_access_tokens', 0);
        $this->login($user, 'password')->assertUnauthorized();
        $this->login($user, 'Nueva-clave-1')->assertOk();

        $this->reset($user, $token, 'Otra-clave-2')->assertConflict()->assertJsonPath('error', 'Este enlace ya no sirve: venció o ya se usó. Pide otro.');
        $this->login($user, 'Nueva-clave-1')->assertOk();
    }

    public function test_the_answer_never_tells_which_emails_have_an_account(): void
    {
        Notification::fake();
        $user = User::factory()->create();

        $known = $this->postJson('/api/cliente/recuperar', ['email' => $user->email])->assertOk()->json();
        $unknown = $this->postJson('/api/cliente/recuperar', ['email' => 'nadie@example.com'])->assertOk()->json();

        $this->assertSame($known, $unknown);
        Notification::assertCount(1);
    }

    public function test_administration_accounts_are_never_emailed(): void
    {
        config(['mail.default' => 'array']);
        $admin = User::factory()->create(['role' => 'admin']);

        $this->postJson('/api/cliente/recuperar', ['email' => $admin->email])->assertOk();
        $this->change($admin->createToken('auth_token')->plainTextToken, 'password', 'Nueva-clave-1')->assertOk();

        $this->assertEmpty(Mail::getSymfonyTransport()->messages());
        $this->login($admin, 'Nueva-clave-1')->assertOk();
    }

    #[DataProvider('greetings')]
    public function test_the_greeting_only_uses_what_looks_like_a_name(string $name, string $greeting): void
    {
        $user = User::factory()->make(['name' => $name]);

        foreach ([new RecuperarContrasena('codigo'), new ContrasenaCambiada] as $notification) {
            $this->assertStringStartsWith("{$greeting} ", $notification->toMail($user)->viewData['texto']);
        }
    }

    /** @return array<string, array{string, string}> */
    public static function greetings(): array
    {
        return [
            'con tilde' => ['Ángela Muñoz', 'Hola, Ángela.'],
            'un enlace' => ['http://premio.example Ana', 'Hola.'],
            'un sitio' => ['premio.example', 'Hola.'],
            'muy largo' => [str_repeat('a', 31), 'Hola.'],
        ];
    }

    /** Un salto de línea en la dirección permitiría colar destinatarios en el correo. */
    #[DataProvider('addressesWithHiddenLineBreaks')]
    public function test_an_address_with_hidden_line_breaks_is_rejected(string $address): void
    {
        $this->postJson('/api/cliente/recuperar', ['email' => $address])->assertJsonValidationErrorFor('email');
        $this->postJson('/api/cliente/registro', ['name' => 'Ana', 'email' => $address, 'password' => 'Una-clave-1'])->assertJsonValidationErrorFor('email');
    }

    /** @return array<string, array{string}> */
    public static function addressesWithHiddenLineBreaks(): array
    {
        return [
            'entre comillas' => ["\"ana\r\n Bcc: otro\"@example.com"],
            'antes de la arroba' => ["ana\r\n @example.com"],
            'en un comentario' => ["(hola\r\n Bcc: otro)ana@example.com"],
        ];
    }

    public function test_a_link_works_only_for_its_account_and_for_an_hour(): void
    {
        [$user, $other] = User::factory()->count(2)->create();
        ['codigo' => $token] = $this->requestLink($user);

        $this->reset($other, $token, 'Nueva-clave-1')->assertConflict();
        $this->reset($user, 'inventado', 'Nueva-clave-1')->assertConflict();

        $this->travel(61)->minutes();
        $this->reset($user, $token, 'Nueva-clave-1')->assertConflict();
        $this->login($user, 'password')->assertOk();
    }

    public function test_asking_twice_in_a_row_sends_a_single_email(): void
    {
        Notification::fake();
        $user = User::factory()->create();

        $this->postJson('/api/cliente/recuperar', ['email' => $user->email])->assertOk();
        $this->postJson('/api/cliente/recuperar', ['email' => $user->email])->assertOk();
        Notification::assertSentToTimes($user, RecuperarContrasena::class, 1);

        $this->travel(61)->seconds();
        $this->postJson('/api/cliente/recuperar', ['email' => $user->email])->assertOk();
        Notification::assertSentToTimes($user, RecuperarContrasena::class, 2);
    }

    public function test_the_published_store_admits_it_cannot_send_emails_without_a_mail_service(): void
    {
        Notification::fake();
        $user = User::factory()->create();
        $this->app->detectEnvironment(fn () => 'production');
        config(['mail.default' => 'log']);

        $this->postJson('/api/cliente/recuperar', ['email' => $user->email])->assertConflict()->assertJsonPath('error', fn (string $error) => str_contains($error, 'todavía no envía correos'));
        Notification::assertNothingSent();

        config(['mail.default' => 'brevo']);
        $this->postJson('/api/cliente/recuperar', ['email' => $user->email])->assertOk();
        Notification::assertSentTo($user, RecuperarContrasena::class);
    }

    public function test_changing_the_password_keeps_this_device_and_closes_the_others(): void
    {
        Notification::fake();
        $user = User::factory()->create();
        $here = $user->createToken('customer_token')->plainTextToken;
        $user->createToken('customer_token');

        $this->change($here, 'password', 'Nueva-clave-1')->assertOk();

        $this->assertSame([$here], $user->tokens()->pluck('id')->map(fn (int $id) => $id.'|'.explode('|', $here)[1])->all());
        $this->login($user, 'Nueva-clave-1')->assertOk();
        Notification::assertSentTo($user, ContrasenaCambiada::class);
    }

    public function test_a_session_opened_with_the_old_password_is_closed(): void
    {
        $user = User::factory()->create();
        $session = fn () => $this->withSession(['password_hash_web' => $user->getAuthPassword()])->actingAs($user->fresh(), 'web')
            ->getJson('/api/cliente/perfil', ['Origin' => self::STATEFUL_ORIGIN]);

        $session()->assertOk();
        ['codigo' => $token] = $this->requestLink($user);
        $this->reset($user, $token, 'Nueva-clave-1')->assertOk();

        $session()->assertUnauthorized();
    }

    public function test_a_session_of_the_same_account_on_this_device_survives_the_link(): void
    {
        $user = User::factory()->create();
        ['codigo' => $token] = $this->requestLink($user);

        $this->withSession(['password_hash_web' => $user->getAuthPassword()])->actingAs($user->fresh(), 'web')
            ->postJson('/api/cliente/restablecer', ['email' => $user->email, 'token' => $token, 'password' => 'Nueva-clave-1'], ['Origin' => self::STATEFUL_ORIGIN])
            ->assertOk();

        $this->actingAs($user->fresh(), 'web')->getJson('/api/cliente/perfil', ['Origin' => self::STATEFUL_ORIGIN])->assertOk();
    }

    public function test_the_current_password_is_required_to_change_it(): void
    {
        Notification::fake();
        $user = User::factory()->create();
        $token = $user->createToken('customer_token')->plainTextToken;

        $this->putJson('/api/cliente/contrasena', ['actual' => 'password', 'password' => 'Nueva-clave-1'])->assertUnauthorized();
        $this->change($token, 'no-es-esta', 'Nueva-clave-1')->assertConflict()->assertJsonPath('error', 'Esa no es tu contraseña actual.');

        $this->login($user, 'password')->assertOk();
        Notification::assertNothingSent();
    }

    #[DataProvider('weakPasswords')]
    public function test_every_new_password_follows_the_same_rule(string $weak): void
    {
        $user = User::factory()->create();
        ['codigo' => $token] = $this->requestLink($user);

        $this->reset($user, $token, $weak)->assertJsonValidationErrorFor('password');
        $this->change($user->createToken('customer_token')->plainTextToken, 'password', $weak)->assertJsonValidationErrorFor('password');
        $this->postJson('/api/cliente/registro', ['name' => 'Ana', 'email' => 'ana@example.com', 'password' => $weak])->assertJsonValidationErrorFor('password');
    }

    /** @return array<string, array{string}> */
    public static function weakPasswords(): array
    {
        return ['corta' => ['corta1'], 'sin números' => ['sin-numeros']];
    }

    public function test_brevo_receives_the_whole_email(): void
    {
        $sent = [];
        config([
            'mail.default' => 'brevo',
            'mail.from' => ['address' => 'tienda@example.com', 'name' => 'iStore Chile'],
            'services.brevo.key' => 'clave-de-prueba',
            'mail.mailers.brevo.client' => new MockHttpClient(function (string $method, string $url, array $options) use (&$sent) {
                $sent[] = ['url' => $url, 'headers' => $options['headers'], 'body' => json_decode($options['body'], true)];

                return new MockResponse('{"messageId":"<1@example.com>"}', ['http_code' => 201]);
            }),
        ]);
        Mail::purge('brevo');
        $user = User::factory()->create(['name' => 'Ana Pérez']);

        $this->postJson('/api/cliente/recuperar', ['email' => $user->email])->assertOk();

        $this->assertCount(1, $sent);
        ['url' => $url, 'headers' => $headers, 'body' => $body] = $sent[0];
        $this->assertSame('https://api.brevo.com/v3/smtp/email', $url);
        $this->assertContains('api-key: clave-de-prueba', $headers);
        $this->assertSame($user->email, $body['to'][0]['email']);
        $this->assertSame('iStore Chile', $body['sender']['name']);
        $this->assertSame('Elige otra contraseña para iStore Chile', $body['subject']);
        foreach ([html_entity_decode($body['htmlContent']), $body['textContent']] as $content) {
            $this->assertStringContainsString('Hola, Ana.', $content);
            $this->assertStringContainsString(self::STATEFUL_ORIGIN.'/recuperar#codigo=', $content);
            $this->assertStringContainsString('correo='.urlencode($user->email), $content);
        }
    }

    /** Pide el enlace y devuelve lo que trae después del #. */
    private function requestLink(User $user): array
    {
        Notification::fake();
        $this->postJson('/api/cliente/recuperar', ['email' => $user->email])->assertOk();

        $link = '';
        Notification::assertSentTo($user, RecuperarContrasena::class, function (RecuperarContrasena $notification) use ($user, &$link) {
            $link = $notification->toMail($user)->viewData['enlace'];

            return true;
        });
        $this->assertStringStartsWith(self::STATEFUL_ORIGIN.'/recuperar#', $link);
        parse_str(parse_url($link, PHP_URL_FRAGMENT), $data);

        return $data;
    }

    private function reset(User $user, string $token, string $password)
    {
        return $this->postJson('/api/cliente/restablecer', ['email' => $user->email, 'token' => $token, 'password' => $password]);
    }

    private function change(string $bearer, string $current, string $password)
    {
        return $this->withToken($bearer)->putJson('/api/cliente/contrasena', ['actual' => $current, 'password' => $password]);
    }

    private function login(User $user, string $password)
    {
        return $this->postJson('/api/cliente/login', ['email' => $user->email, 'password' => $password]);
    }
}
