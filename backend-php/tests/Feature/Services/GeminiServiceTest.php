<?php

namespace Tests\Feature\Services;

use App\Services\GeminiService;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Tests\TestCase;

class GeminiServiceTest extends TestCase
{
    public function test_generate_content_normalizes_text_and_function_calls(): void
    {
        config([
            'services.gemini.api_key' => 'testing-api-key',
            'services.gemini.model' => 'gemini-test-model',
            'services.gemini.timeout' => 15,
        ]);

        Http::fake([
            'https://generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => [
                        'parts' => [
                            ['text' => 'Hola'],
                            ['functionCall' => [
                                'name' => 'search_products',
                                'args' => ['query' => 'cable'],
                            ]],
                        ],
                    ],
                ]],
            ]),
        ]);

        $contents = [['role' => 'user', 'parts' => [['text' => 'Busca un cable']]]];
        $tools = [['function_declarations' => [['name' => 'search_products']]]];
        $toolConfig = ['function_calling_config' => ['mode' => 'AUTO']];

        $parts = app(GeminiService::class)->generateContent($contents, $tools, $toolConfig);

        $this->assertSame([
            ['type' => 'text', 'text' => 'Hola'],
            [
                'type' => 'function_call',
                'name' => 'search_products',
                'args' => ['query' => 'cable'],
            ],
        ], $parts);

        Http::assertSent(function (Request $request) use ($contents, $tools, $toolConfig): bool {
            return str_contains($request->url(), '/models/gemini-test-model:generateContent')
                && $request['contents'] === $contents
                && $request['tools'] === $tools
                && $request['toolConfig'] === $toolConfig;
        });
    }

    public function test_generate_content_returns_a_sanitized_dependency_error_for_failed_requests(): void
    {
        config(['services.gemini.api_key' => 'testing-api-key']);

        $responseBody = '{"error":"sensitive response body"}';
        Http::fake([
            'https://generativelanguage.googleapis.com/*' => Http::response($responseBody, 503),
        ]);
        Log::spy();

        $result = app(GeminiService::class)->generateContent([
            ['role' => 'user', 'parts' => [['text' => 'private prompt']]],
        ]);

        $this->assertSame(['error' => 'DEPENDENCY_ERROR'], $result);
        Log::shouldHaveReceived('error')
            ->once()
            ->with('Gemini API request failed.', [
                'status' => 503,
                'response_size' => strlen($responseBody),
                'response_body' => $responseBody,
            ]);
    }

    public function test_it_keeps_the_signature_and_skips_reasoning_summaries(): void
    {
        config(['services.gemini.api_key' => 'testing-api-key']);
        Http::fake(['*' => Http::response(['candidates' => [['content' => ['parts' => [
            ['text' => 'Pensando en voz alta', 'thought' => true],
            ['functionCall' => ['id' => 'call-1', 'name' => 'check_stock', 'args' => ['product_identifier' => '1']], 'thoughtSignature' => 'firma-1'],
        ]]]]])]);

        $this->assertSame([[
            'type' => 'function_call',
            'name' => 'check_stock',
            'args' => ['product_identifier' => '1'],
            'id' => 'call-1',
            'thought_signature' => 'firma-1',
        ]], app(GeminiService::class)->generateContent([['role' => 'user', 'parts' => [['text' => 'Hola']]]]));
    }

    public function test_it_uses_the_fallback_model_when_the_main_one_has_no_quota_and_never_puts_the_key_in_the_url(): void
    {
        config([
            'services.gemini.api_key' => 'testing-api-key',
            'services.gemini.model' => 'principal',
            'services.gemini.fallback_model' => 'respaldo',
        ]);
        Http::fake([
            '*/models/principal:*' => Http::response(['error' => []], 429),
            '*/models/respaldo:*' => Http::response(['candidates' => [['content' => ['parts' => [['text' => 'Hola']]]]]]),
        ]);

        $service = app(GeminiService::class);
        $contents = [['role' => 'user', 'parts' => [['text' => 'Hola']]]];

        $this->assertSame([['type' => 'text', 'text' => 'Hola']], $service->generateContent($contents));
        $service->generateContent($contents);

        // La segunda llamada va directo al modelo que respondió.
        Http::assertSentCount(3);
        Http::assertSent(fn (Request $request): bool => $request->hasHeader('x-goog-api-key', 'testing-api-key')
            && ! str_contains($request->url(), 'testing-api-key'));
    }

    public function test_it_does_not_try_the_fallback_model_when_the_key_is_rejected(): void
    {
        config(['services.gemini.api_key' => 'testing-api-key']);
        Http::fake(['*' => Http::response(['error' => []], 403)]);

        $result = app(GeminiService::class)->generateContent([['role' => 'user', 'parts' => [['text' => 'Hola']]]]);

        $this->assertSame(['error' => 'DEPENDENCY_ERROR'], $result);
        Http::assertSentCount(1);
    }

    public function test_a_slow_main_model_leaves_time_for_the_fallback(): void
    {
        config([
            'services.gemini.api_key' => 'testing-api-key',
            'services.gemini.model' => 'principal',
            'services.gemini.fallback_model' => 'respaldo',
            'services.gemini.timeout' => 15,
        ]);
        $timeouts = [];
        Http::fake(function (Request $request, array $options) use (&$timeouts) {
            $timeouts[] = $options['timeout'];
            if (str_contains($request->url(), 'principal')) {
                throw new \Illuminate\Http\Client\ConnectionException('cURL error 28: Operation timed out');
            }

            return Http::response(['candidates' => [['content' => ['parts' => [['text' => 'Hola']]]]]]);
        });

        $result = app(GeminiService::class)->generateContent([['role' => 'user', 'parts' => [['text' => 'Hola']]]]);

        $this->assertSame([['type' => 'text', 'text' => 'Hola']], $result);
        $this->assertSame([8, 15], $timeouts);
    }
}
