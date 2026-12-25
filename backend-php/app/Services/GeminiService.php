<?php

namespace App\Services;

use GuzzleHttp\Psr7\Utils;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Psr\Http\Message\StreamInterface;
use RuntimeException;
use Throwable;

class GeminiService
{
    /** Estados en los que otro modelo sí podría responder: sin cupo, retirado o saturado. */
    private const RETRYABLE_STATUSES = [404, 429, 500, 502, 503, 504];

    /** Espera máxima del modelo principal cuando queda uno de respaldo por probar. */
    private const FIRST_ATTEMPT_TIMEOUT = 8;

    /** Si el modelo deja de escribir por este tiempo, la respuesta se da por cortada. */
    private const STREAM_IDLE_TIMEOUT = 15;

    /** Lo más que puede escribir en una respuesta, en tokens. Cuida la cuota si alguien pide un texto eterno. */
    private const MAX_OUTPUT_TOKENS = 8192;

    private ?string $apiKey;

    /** Modelo que ya respondió: las firmas de una conversación pertenecen a un solo modelo. */
    private ?string $workingModel = null;

    public function __construct()
    {
        $this->apiKey = config('services.gemini.api_key');
    }

    /**
     * Genera una respuesta de texto utilizando Gemini AI.
     */
    public function generateResponse(string $prompt): string
    {
        if (!$this->apiKey) {
            Log::warning("Gemini API Key no configurada.");
            return "¡Hola! Estoy en modo de mantenimiento por ahora. ¿En qué puedo ayudarte?";
        }

        $data = $this->request(['contents' => [['role' => 'user', 'parts' => [['text' => $prompt]]]]]);

        if ($data === null) {
            return "Parece que mi cerebro está un poco lento hoy. ¡Inténtalo de nuevo en un momento!";
        }

        $texts = array_column(
            array_filter($this->normalizeParts($data), fn (array $part): bool => $part['type'] === 'text'),
            'text',
        );

        return $texts !== []
            ? implode("\n", $texts)
            : "No pude procesar tu solicitud, pero estoy aprendiendo rápido. ¿Puedes repetir eso?";
    }

    /**
     * Envía contenido estructurado a Gemini y normaliza las partes de la respuesta.
     *
     * @param array<int, array<string, mixed>> $contents
     * @param array<int, array<string, mixed>> $tools
     * @param array<string, mixed> $toolConfig
     * @param string $instruction Lo que la tienda le indica al modelo, aparte de la conversación.
     * @return array<int, array<string, mixed>>|array{error: string}
     */
    public function generateContent(array $contents, array $tools = [], array $toolConfig = [], string $instruction = ''): array
    {
        return $this->contentParts($contents, $tools, $toolConfig, $instruction);
    }

    /**
     * Igual que generateContent(), pero entrega el texto a medida que el modelo lo escribe.
     *
     * @param array<int, array<string, mixed>> $contents
     * @param array<int, array<string, mixed>> $tools
     * @param array<string, mixed> $toolConfig
     * @param callable(string): void $onText
     * @return array<int, array<string, mixed>>|array{error: string}
     */
    public function streamContent(array $contents, array $tools, array $toolConfig, callable $onText, string $instruction = ''): array
    {
        return $this->contentParts($contents, $tools, $toolConfig, $instruction, $onText);
    }

    /**
     * @param array<int, array<string, mixed>> $contents
     * @param array<int, array<string, mixed>> $tools
     * @param array<string, mixed> $toolConfig
     * @return array<int, array<string, mixed>>|array{error: string}
     */
    private function contentParts(array $contents, array $tools, array $toolConfig, string $instruction, ?callable $onText = null): array
    {
        if (!$this->apiKey) {
            Log::error('Gemini API request failed.', [
                'status' => null,
                'response_size' => 0,
            ]);

            return ['error' => 'DEPENDENCY_ERROR'];
        }

        $payload = ['contents' => $contents];

        if ($instruction !== '') {
            $payload['systemInstruction'] = ['parts' => [['text' => $instruction]]];
        }

        if ($tools !== []) {
            $payload['tools'] = $tools;
        }

        if ($toolConfig !== []) {
            $payload['toolConfig'] = $toolConfig;
        }

        $data = $this->request($payload, $onText);

        return $data === null ? ['error' => 'DEPENDENCY_ERROR'] : $this->normalizeParts($data);
    }

    /**
     * Llama al modelo configurado y, si no está disponible, al de respaldo.
     *
     * @param array<string, mixed> $payload
     * @param (callable(string): void)|null $onText Recibe el texto a medida que llega.
     * @return array<string, mixed>|null
     */
    private function request(array $payload, ?callable $onText = null): ?array
    {
        // Con texto ya entregado no se puede empezar de nuevo con otro modelo.
        $started = false;
        $listen = $onText === null ? null : function (string $text) use ($onText, &$started): void {
            $started = true;
            $onText($text);
        };
        $payload['generationConfig'] = [
            'maxOutputTokens' => self::MAX_OUTPUT_TOKENS,
            'thinkingConfig' => ['thinkingLevel' => config('services.gemini.thinking_level', 'low')],
        ];

        $models = $this->workingModel !== null
            ? [$this->workingModel]
            : [config('services.gemini.model'), config('services.gemini.fallback_model')];
        $models = array_values(array_unique(array_filter($models)));

        foreach ($models as $index => $model) {
            $timeout = (int) config('services.gemini.timeout');
            if ($index !== array_key_last($models)) {
                $timeout = min($timeout, self::FIRST_ATTEMPT_TIMEOUT);
            }

            try {
                $response = $this->send((string) $model, $payload, $timeout, $listen !== null);

                if ($response->successful()) {
                    $this->workingModel = $model;

                    return $listen === null
                        ? $response->json() ?? []
                        : $this->readStream($response->toPsrResponse()->getBody(), $listen);
                }

                $canRetry = in_array($response->status(), self::RETRYABLE_STATUSES, true);
                $body = $response->body();
                $context = [
                    'status' => $response->status(),
                    'response_size' => strlen($body),
                    'response_body' => $body,
                ];
            } catch (Throwable $e) {
                $canRetry = ! $started;
                $context = [
                    'status' => null,
                    'response_size' => 0,
                    'exception_message' => $e->getMessage(),
                ];
            }

            if (! $canRetry || $index === array_key_last($models)) {
                Log::error('Gemini API request failed.', $context);

                return null;
            }

            Log::warning('Gemini model unavailable, trying the fallback model.', [
                'model' => $model,
                'status' => $context['status'],
            ]);
        }

        return null;
    }

    /** @param array<string, mixed> $payload */
    private function send(string $model, array $payload, int $timeout, bool $stream): Response
    {
        $url = sprintf(
            '%s/models/%s:%s',
            rtrim((string) config('services.gemini.base_url'), '/'),
            rawurlencode($model),
            $stream ? 'streamGenerateContent?alt=sse' : 'generateContent',
        );

        // La clave va en un encabezado: en la URL quedaría escrita en los mensajes de error.
        return Http::withHeaders(['x-goog-api-key' => $this->apiKey])
            ->timeout($timeout)
            ->withOptions($stream ? ['stream' => true, 'read_timeout' => self::STREAM_IDLE_TIMEOUT] : [])
            ->post($url, $payload);
    }

    /**
     * Junta los trozos de una respuesta por partes en una sola, con el formato de siempre.
     *
     * @param callable(string): void $onText
     * @return array<string, mixed>
     */
    private function readStream(StreamInterface $body, callable $onText): array
    {
        $parts = [];
        $finished = false;

        while (! $body->eof()) {
            // Línea por línea: pedir más bytes dejaría a PHP esperando hasta completarlos.
            $line = trim(Utils::readLine($body));

            if ($body->getMetadata('timed_out') === true) {
                break;
            }
            if (! str_starts_with($line, 'data:')) {
                continue;
            }

            $candidate = json_decode(substr($line, 5), true)['candidates'][0] ?? [];
            $finished = $finished || isset($candidate['finishReason']);

            foreach ($candidate['content']['parts'] ?? [] as $part) {
                $last = array_key_last($parts);

                if (isset($part['text']) && ($part['thought'] ?? false) !== true) {
                    if ($part['text'] === '') {
                        continue;
                    }

                    $onText($part['text']);

                    if ($last !== null && array_keys($parts[$last]) === ['text']) {
                        $parts[$last]['text'] .= $part['text'];
                        continue;
                    }

                    $part = ['text' => $part['text']];
                }

                $parts[] = $part;
            }
        }

        if (! $finished) {
            throw new RuntimeException('Gemini cut the response before finishing it.');
        }

        return ['candidates' => [['content' => ['parts' => $parts]]]];
    }

    /**
     * @param array<string, mixed> $data
     * @return list<array<string, mixed>>
     */
    private function normalizeParts(array $data): array
    {
        $parts = $data['candidates'][0]['content']['parts'] ?? [];
        $normalized = [];

        foreach (is_array($parts) ? $parts : [] as $part) {
            // Los resúmenes de razonamiento no son parte de la respuesta al cliente.
            if (! is_array($part) || ($part['thought'] ?? false) === true) {
                continue;
            }

            if (isset($part['functionCall']) && is_array($part['functionCall'])) {
                $call = [
                    'type' => 'function_call',
                    'name' => (string) ($part['functionCall']['name'] ?? ''),
                    'args' => (array) ($part['functionCall']['args'] ?? []),
                ];

                // Gemini 3 rechaza el turno siguiente si no se le devuelven tal como llegaron.
                if (isset($part['functionCall']['id'])) {
                    $call['id'] = (string) $part['functionCall']['id'];
                }
                if (isset($part['thoughtSignature'])) {
                    $call['thought_signature'] = (string) $part['thoughtSignature'];
                }

                $normalized[] = $call;
            } elseif (array_key_exists('text', $part)) {
                $normalized[] = ['type' => 'text', 'text' => (string) $part['text']];
            }
        }

        return $normalized;
    }
}
