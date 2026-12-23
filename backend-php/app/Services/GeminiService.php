<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class GeminiService
{
    private const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent';

    /** Estados en los que otro modelo sí podría responder: sin cupo, retirado o saturado. */
    private const RETRYABLE_STATUSES = [404, 429, 500, 502, 503, 504];

    /** Espera máxima del modelo principal cuando queda uno de respaldo por probar. */
    private const FIRST_ATTEMPT_TIMEOUT = 8;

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
     * @return array<int, array<string, mixed>>|array{error: string}
     */
    public function generateContent(array $contents, array $tools = [], array $toolConfig = []): array
    {
        if (!$this->apiKey) {
            Log::error('Gemini API request failed.', [
                'status' => null,
                'response_size' => 0,
            ]);

            return ['error' => 'DEPENDENCY_ERROR'];
        }

        $payload = ['contents' => $contents];

        if ($tools !== []) {
            $payload['tools'] = $tools;
        }

        if ($toolConfig !== []) {
            $payload['toolConfig'] = $toolConfig;
        }

        $data = $this->request($payload);

        return $data === null ? ['error' => 'DEPENDENCY_ERROR'] : $this->normalizeParts($data);
    }

    /**
     * Llama al modelo configurado y, si no está disponible, al de respaldo.
     *
     * @param array<string, mixed> $payload
     * @return array<string, mixed>|null
     */
    private function request(array $payload): ?array
    {
        $payload['generationConfig'] = [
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
                // La clave va en un encabezado: en la URL quedaría escrita en los mensajes de error.
                $response = Http::withHeaders(['x-goog-api-key' => $this->apiKey])
                    ->timeout($timeout)
                    ->post(sprintf(self::BASE_URL, rawurlencode((string) $model)), $payload);

                if ($response->successful()) {
                    $this->workingModel = $model;

                    return $response->json() ?? [];
                }

                $canRetry = in_array($response->status(), self::RETRYABLE_STATUSES, true);
                $context = [
                    'status' => $response->status(),
                    'response_size' => strlen($response->body()),
                    'response_body' => $response->body(),
                ];
            } catch (Throwable $e) {
                $canRetry = true;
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
