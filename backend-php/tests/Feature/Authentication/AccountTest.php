<?php

namespace Tests\Feature\Authentication;

use App\Models\Order;
use App\Models\User;
use App\Notifications\RecuperarContrasena;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Crear una cuenta, entrar y ver los datos propios. */
class AccountTest extends TestCase
{
    use RefreshDatabase;

    public function test_capital_letters_in_the_email_do_not_matter(): void
    {
        $this->register('Ana.Perez@Example.com')->assertCreated()->assertJsonPath('user.email', 'ana.perez@example.com');

        foreach (['/api/cliente/login', '/api/login'] as $address) {
            foreach (['ana.perez@example.com', 'ANA.PEREZ@EXAMPLE.COM'] as $email) {
                $this->postJson($address, ['email' => $email, 'password' => 'Password1'])->assertOk();
            }

            $this->travel(2)->minutes();
        }

        $this->register('ANA.perez@example.com')->assertUnprocessable()->assertJsonValidationErrorFor('email');
        $this->assertDatabaseCount('users', 1);
    }

    /** Las cuentas de antes se guardaron con las mayúsculas que escribió cada persona. */
    public function test_an_account_saved_with_capitals_keeps_working(): void
    {
        Notification::fake();
        $user = $this->savedAs('Ana@Example.com', 'Password1');

        $this->postJson('/api/cliente/login', ['email' => 'ana@example.com', 'password' => 'Password1'])->assertOk()->assertJsonPath('user.id', $user->id);
        $this->register('ana@example.com')->assertUnprocessable();
        $this->postJson('/api/cliente/recuperar', ['email' => 'ana@example.com'])->assertOk();

        Notification::assertSentTo($user, RecuperarContrasena::class);
    }

    public function test_two_old_accounts_that_only_differ_in_capitals_are_not_mixed_up(): void
    {
        $capitals = $this->savedAs('Ana@Example.com', 'Password1');
        $lowercase = $this->savedAs('ana@example.com', 'Password2');

        $this->postJson('/api/cliente/login', ['email' => 'Ana@Example.com', 'password' => 'Password1'])->assertOk()->assertJsonPath('user.id', $capitals->id);
        $this->postJson('/api/cliente/login', ['email' => 'ana@example.com', 'password' => 'Password2'])->assertOk()->assertJsonPath('user.id', $lowercase->id);
    }

    public function test_an_email_that_does_not_fit_is_rejected_without_breaking(): void
    {
        $this->register('ana@'.str_repeat('a', 60).str_repeat('.'.str_repeat('b', 60), 4).'.cl')->assertUnprocessable()->assertJsonValidationErrorFor('email');
    }

    public function test_a_guest_account_never_receives_mail_and_nobody_can_enter_with_it(): void
    {
        Notification::fake();
        $guest = User::findOrFail($this->postJson('/api/cliente/visita')->assertCreated()->json('user.id'));

        $this->assertNull($guest->routeNotificationForMail());
        $this->postJson('/api/cliente/recuperar', ['email' => $guest->email])->assertOk();
        $this->postJson('/api/cliente/login', ['email' => $guest->email, 'password' => 'Visita'])->assertUnauthorized();
        $this->assertNotSame($guest->email, User::createGuest()->email);
    }

    /** @param array<string, string> $change */
    #[DataProvider('dataThatDoesNotWork')]
    public function test_a_guest_account_is_kept_with_the_same_rules_as_a_new_one(string $field, array $change): void
    {
        User::factory()->create(['email' => 'ocupado@example.com']);
        Sanctum::actingAs($guest = User::createGuest());

        $this->putJson('/api/cliente/visita', [...['name' => 'Ana', 'email' => 'ana@example.com', 'password' => 'Password1'], ...$change])
            ->assertUnprocessable()->assertJsonValidationErrorFor($field);

        $this->assertTrue($guest->refresh()->is_guest);
    }

    /** @return array<string, array{string, array<string, string>}> */
    public static function dataThatDoesNotWork(): array
    {
        return [
            'un correo que ya tiene cuenta' => ['email', ['email' => 'Ocupado@example.com']],
            'una contraseña sin números' => ['password', ['password' => 'solo-letras']],
            'sin nombre' => ['name', ['name' => '']],
        ];
    }

    /** Lo que Santi deja propuesto en el chat no es una compra. */
    public function test_the_profile_only_brings_the_account(): void
    {
        $user = User::factory()->create();
        Order::create(['user_id' => $user->id, 'status' => 'draft', 'subtotal' => 1000, 'total' => 1000]);
        Sanctum::actingAs($user);

        $this->getJson('/api/cliente/perfil')->assertOk()->assertJsonPath('user.id', $user->id)->assertJsonCount(1)->assertJsonMissingPath('user.password');
    }

    private function register(string $email): \Illuminate\Testing\TestResponse
    {
        return $this->postJson('/api/cliente/registro', ['name' => 'Ana', 'email' => $email, 'password' => 'Password1']);
    }

    /** Una cuenta con el correo tal cual, sin pasar por el modelo. */
    private function savedAs(string $email, string $password): User
    {
        $user = User::factory()->create(['password' => $password]);
        DB::table('users')->where('id', $user->id)->update(['email' => $email]);

        return $user->fresh();
    }
}
