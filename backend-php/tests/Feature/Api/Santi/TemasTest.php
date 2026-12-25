<?php

namespace Tests\Feature\Api\Santi;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use App\Services\GeminiService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Mockery;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** La tienda sabe qué le preguntan a Santi sin guardar lo que escribió nadie. */
class TemasTest extends TestCase
{
    use RefreshDatabase;

    /** @param list<list<array<string, mixed>>> $turns Lo que contesta el modelo en cada vuelta. */
    private function geminiSays(array ...$turns): void
    {
        $gemini = Mockery::mock(GeminiService::class);
        $gemini->shouldReceive('generateContent')->andReturnValues($turns);
        $gemini->shouldReceive('streamContent')->andReturnValues($turns);
        $this->app->instance(GeminiService::class, $gemini);
    }

    private const REPLY = [['type' => 'text', 'text' => 'Listo.']];

    private function search(string $query): array
    {
        return [['type' => 'function_call', 'name' => 'search_products', 'args' => ['query' => $query]]];
    }

    /** @return list<array<string, mixed>> */
    private function counted(): array
    {
        return DB::table('santi_topics')->orderBy('topic')->get(['topic', 'answered', 'not_found', 'failed'])
            ->map(fn (object $row): array => array_map(fn ($value) => is_numeric($value) ? (int) $value : $value, (array) $row))->all();
    }

    #[DataProvider('questions')]
    public function test_each_question_goes_to_its_topic(string $question, string $topic): void
    {
        $this->geminiSays(self::REPLY);

        $this->postJson('/api/chatbot', ['message' => $question])->assertOk();

        $this->assertSame([['topic' => $topic, 'answered' => 1, 'not_found' => 0, 'failed' => 0]], $this->counted());
    }

    public static function questions(): array
    {
        return array_map(fn (array $case): array => [$case[0], $case[1]], [
            ['¿Tienen audífonos con cancelación?', 'Audífonos'],
            ['un micrófono para mi notebook', 'Micrófonos'],
            ['quiero un notebook liviano', 'Notebooks'],
            ['¿venden iPhone?', 'Celulares'],
            ['busco una TABLET', 'Tablets'],
            ['¿dónde está mi pedido?', 'Pedidos'],
            ['¿hacen envíos a Punta Arenas?', 'Envíos y retiro'],
            ['puedo pagar en cuotas', 'Pagos'],
            ['cuánto dura la garantía', 'Garantía y cambios'],
            ['mouse o ratón', 'Mouse'],
            ['cuéntame un cuento', 'Otra cosa'],
            ['mi clave es 1234 y vivo en Calle 1', 'Otra cosa'],
        ]);
    }

    public function test_it_tells_apart_what_was_answered_what_was_missing_and_what_failed(): void
    {
        Product::factory()->create(['name' => 'Audífonos de prueba', 'category_id' => Category::factory(), 'is_active' => true]);

        $this->geminiSays(
            $this->search('audífonos'), self::REPLY,
            $this->search('impresora'), self::REPLY,
            $this->search('impresora'), self::REPLY,
            ['error' => 'sin cupo'],
        );
        foreach (['audífonos baratos', 'una impresora', 'otra impresora', 'un teclado'] as $question) {
            $this->postJson('/api/chatbot', ['message' => $question])->assertOk();
        }

        $this->assertSame([
            ['topic' => 'Audífonos', 'answered' => 1, 'not_found' => 0, 'failed' => 0],
            ['topic' => 'Impresoras', 'answered' => 0, 'not_found' => 2, 'failed' => 0],
            ['topic' => 'Teclados', 'answered' => 0, 'not_found' => 0, 'failed' => 1],
        ], $this->counted());
    }

    public function test_a_follow_up_belongs_to_the_topic_of_the_conversation(): void
    {
        $this->geminiSays(self::REPLY);

        $this->postJson('/api/chatbot/stream', ['message' => '¿y el más barato?', 'history' => [
            ['role' => 'user', 'text' => 'busco un teclado'],
            ['role' => 'bot', 'text' => 'Mira estos monitores.'],
        ]])->assertOk()->streamedContent();

        $this->assertSame('Teclados', DB::table('santi_topics')->value('topic'));
    }

    public function test_it_never_keeps_what_the_person_wrote_or_who_it_was(): void
    {
        $this->geminiSays(self::REPLY);

        $this->actingAs(User::factory()->create())
            ->postJson('/api/chatbot', ['message' => 'Soy Ana Prueba, mi correo es ana@example.com y quiero audífonos'])->assertOk();

        $this->assertEqualsCanonicalizing(['id', 'day', 'topic', 'answered', 'not_found', 'failed'], Schema::getColumnListing('santi_topics'));
        $this->assertStringNotContainsStringIgnoringCase('ana', json_encode(DB::table('santi_topics')->get()));
    }

    public function test_the_chat_answers_even_if_the_count_fails(): void
    {
        $this->geminiSays(self::REPLY);
        Schema::drop('santi_topics');

        $this->postJson('/api/chatbot', ['message' => 'audífonos'])->assertOk()->assertJson(['reply' => 'Listo.']);
    }

    public function test_the_panel_sees_the_last_thirty_days_with_the_most_asked_first(): void
    {
        $day = fn (int $ago): string => now('America/Santiago')->subDays($ago)->toDateString();
        DB::table('santi_topics')->insert([
            ['day' => $day(0), 'topic' => 'Teclados', 'answered' => 2, 'not_found' => 0, 'failed' => 1],
            ['day' => $day(0), 'topic' => 'Celulares', 'answered' => 0, 'not_found' => 3, 'failed' => 0],
            ['day' => $day(29), 'topic' => 'Celulares', 'answered' => 1, 'not_found' => 4, 'failed' => 0],
            ['day' => $day(30), 'topic' => 'Mouse', 'answered' => 90, 'not_found' => 0, 'failed' => 0],
        ]);

        $this->getJson('/api/admin/stats/santi')->assertUnauthorized();
        $this->actingAs(User::factory()->create(['role' => 'customer']))->getJson('/api/admin/stats/santi')->assertForbidden();
        $this->actingAs(User::factory()->create(['role' => 'admin']))->getJson('/api/admin/stats/santi')->assertOk()->assertExactJson(['data' => [
            ['topic' => 'Celulares', 'answered' => 1, 'not_found' => 7, 'failed' => 0],
            ['topic' => 'Teclados', 'answered' => 2, 'not_found' => 0, 'failed' => 1],
        ]]);
    }
}
