<?php

namespace Tests\Feature\Api;

use App\Models\Category;
use App\Models\Product;
use App\Services\GeminiService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Mockery;
use Tests\TestCase;

final class ChatbotStreamTest extends TestCase
{
    use RefreshDatabase;

    /** @var list<array{contents: array<int, array<string, mixed>>, mode: string, instruction: string}> Lo que recibió el modelo en cada vuelta. */
    private array $requests = [];

    /**
     * Reemplaza a Gemini. Cada respuesta es una lista de partes; el texto se entrega palabra por palabra.
     *
     * @param list<array<int|string, mixed>> $answers
     */
    private function gemini(array $answers): void
    {
        $gemini = Mockery::mock(GeminiService::class);
        $gemini->shouldNotReceive('generateContent');
        $gemini->shouldReceive('streamContent')->times(count($answers))->andReturnUsing(
            function (array $contents, array $tools, array $toolConfig, callable $onText, string $instruction) use ($answers): array {
                $answer = $answers[count($this->requests)];
                $this->requests[] = ['contents' => $contents, 'mode' => $toolConfig['function_calling_config']['mode'], 'instruction' => $instruction];

                foreach ($answer as $part) {
                    if (($part['type'] ?? null) === 'text') {
                        array_map($onText, preg_split('/(?<= )/', $part['text']));
                    }
                }

                return $answer;
            },
        );
        $this->app->instance(GeminiService::class, $gemini);
    }

    /** @return list<array{string, array<string, mixed>}> Eventos en el orden en que llegaron. */
    private function ask(array $body): array
    {
        $response = $this->postJson('/api/chatbot/stream', $body)->assertOk();
        $this->assertStringStartsWith('text/event-stream', (string) $response->headers->get('Content-Type'));
        $this->assertSame('no', $response->headers->get('X-Accel-Buffering'));

        return array_map(function (string $block): array {
            [$event, $data] = explode("\n", $block);

            return [substr($event, 7), json_decode(substr($data, 6), true)];
        }, explode("\n\n", trim($response->streamedContent())));
    }

    private static function text(string $text): array
    {
        return [['type' => 'text', 'text' => $text]];
    }

    private static function search(string $query): array
    {
        return ['type' => 'function_call', 'name' => 'search_products', 'args' => ['query' => $query]];
    }

    public function test_it_tells_each_step_and_streams_the_text_before_the_full_answer(): void
    {
        $audio = Category::factory()->create(['name' => 'Audio']);
        Product::factory()->create(['name' => 'Sony WH-1000XM5', 'slug' => 'sony-wh-1000xm5-sony1', 'category_id' => $audio->id, 'price' => 299990, 'stock' => 7, 'is_active' => true]);
        $this->gemini([
            [...self::text('Déjame ver.'), self::search('audífonos')],
            self::text('Los **Sony** te sirven.'),
        ]);

        $events = $this->ask(['message' => 'Quiero audífonos']);

        $this->assertSame(['texto', 'texto', 'paso', 'paso', 'texto', 'texto', 'texto', 'texto', 'fin'], array_column($events, 0));
        $this->assertSame(['id' => 0, 'accion' => 'search_products', 'query' => 'audífonos'], $events[2][1]);
        $this->assertSame(['id' => 0, 'productos' => [['slug' => 'sony-wh-1000xm5-sony1', 'price' => 299990, 'stock' => 7]]], $events[3][1]);
        $this->assertSame("\n\nLos ", $events[4][1]['t']);
        $this->assertSame("Déjame ver.\n\nLos **Sony** te sirven.", $events[8][1]['reply']);
        $this->assertSame('OK', $events[8][1]['result_type']);

        // La ficha técnica llega al modelo, que así no inventa especificaciones.
        $data = $this->requests[1]['contents'][2]['parts'][0]['functionResponse']['response']['data'];
        $this->assertStringContainsString('Ojo:', $data['results'][0]['ficha']);
    }

    public function test_it_answers_any_topic_with_the_history_the_date_and_the_open_product(): void
    {
        Product::factory()->create(['name' => 'LG Gram 17', 'slug' => 'lg-gram', 'is_active' => true]);
        $this->travelTo('2026-12-23 19:20:00');
        $this->gemini([self::text('Un kuchen lleva harina.')]);

        $this->ask([
            'message' => '¿Cómo hago un kuchen?',
            'history' => [['role' => 'user', 'text' => 'Hola'], ['role' => 'bot', 'text' => 'Wena']],
            'viewing' => 'lg-gram',
        ]);

        $this->assertSame(['user', 'model', 'user'], array_column($this->requests[0]['contents'], 'role'));
        $this->assertSame([['text' => '¿Cómo hago un kuchen?']], $this->requests[0]['contents'][2]['parts']);
        foreach (['Cualquier tema que te pregunten', 'miércoles 23 de diciembre de 2026, 16:20', '«LG Gram 17»'] as $said) {
            $this->assertStringContainsString($said, $this->requests[0]['instruction']);
        }
    }

    public function test_it_sends_a_real_photo_to_the_model_and_rejects_anything_else(): void
    {
        $pixel = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
        $this->gemini([self::text('Es un píxel.')]);

        $this->ask(['message' => '¿Qué es esto?', 'photo' => $pixel]);

        $parts = $this->requests[0]['contents'][0]['parts'];
        $this->assertSame(['mimeType' => 'image/png', 'data' => $pixel], $parts[0]['inlineData']);
        $this->assertSame('¿Qué es esto?', $parts[1]['text']);
        $this->assertStringContainsString('adjuntó una foto', $this->requests[0]['instruction']);

        foreach (['no es base64 !!', base64_encode('<?php echo 1;')] as $fake) {
            $this->postJson('/api/chatbot/stream', ['message' => 'Hola', 'photo' => $fake])
                ->assertUnprocessable()
                ->assertJsonValidationErrors('photo');
        }
    }

    public function test_it_must_answer_with_what_it_has_when_the_queries_run_out(): void
    {
        config(['santi.max_tool_calls' => 2]);
        $this->gemini([
            [self::search('procesador'), self::search('memoria'), self::search('fuente')],
            self::text('Con esto te alcanza.'),
        ]);

        $events = $this->ask(['message' => 'Ármame un PC']);

        $this->assertSame(['AUTO', 'NONE'], array_column($this->requests, 'mode'));
        $responses = array_column(array_column($this->requests[1]['contents'][2]['parts'], 'functionResponse'), 'response');
        $this->assertSame([true, true, false], array_column($responses, 'ok'));
        $this->assertSame('LIMIT_REACHED', $responses[2]['error_code']);
        $this->assertCount(4, array_keys(array_column($events, 0), 'paso', true));
        $this->assertSame('OK', end($events)[1]['result_type']);
    }

    public function test_streaming_skips_gemini_when_tools_are_disabled(): void
    {
        config(['santi.function_calling_enabled' => false]);
        $this->mock(GeminiService::class)->shouldNotReceive('streamContent', 'generateContent', 'generateResponse');

        $events = $this->ask(['message' => '¿Qué audífonos tienen?']);

        $this->assertSame(['fin'], array_column($events, 0));
        $this->assertSame('SAFE_RETRY', $events[0][1]['result_type']);
    }

    public function test_it_ends_with_a_safe_retry_when_the_model_fails_and_validates_the_request(): void
    {
        $this->gemini([['error' => 'DEPENDENCY_ERROR']]);

        $events = $this->ask(['message' => 'Hola']);

        $this->assertSame(['fin'], array_column($events, 0));
        $this->assertSame('SAFE_RETRY', $events[0][1]['result_type']);

        foreach ([
            'message' => ['message' => ''],
            'viewing' => ['message' => 'Hola', 'viewing' => 'lg gram" OR 1=1'],
            'history' => ['message' => 'Hola', 'history' => array_fill(0, 21, ['role' => 'user', 'text' => 'a'])],
        ] as $field => $body) {
            $this->postJson('/api/chatbot/stream', $body)->assertUnprocessable()->assertJsonValidationErrors($field);
        }
    }
}
