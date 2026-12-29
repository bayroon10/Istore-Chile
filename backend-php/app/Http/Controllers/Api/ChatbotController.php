<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Chatbot\AgentResult;
use App\Services\Chatbot\SantiAgentService;
use App\Services\Chatbot\Temas;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class ChatbotController extends Controller
{
    public function __construct(
        private readonly SantiAgentService $santiAgent,
    ) {
    }

    /**
     * Processes a chat message through the Santi agent.
     */
    public function chat(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'message' => 'required|string|max:500',
            'draft_request_id' => 'nullable|uuid',
            'history' => 'sometimes|array|max:10',
            'history.*.role' => 'required|string|in:user,bot',
            'history.*.text' => 'required|string|max:2000',
        ]);
        $correlationId = (string) Str::uuid();

        try {
            $result = $this->santiAgent->handle(
                $validated['message'],
                $request->user('sanctum'),
                $validated['draft_request_id'] ?? null,
                array_values($validated['history'] ?? []),
            );
        } catch (Throwable $exception) {
            Log::error('santi.agent.unexpected_failure', [
                'correlation_id' => $correlationId,
                'outcome' => 'UNEXPECTED_ERROR',
                'exception_class' => $exception::class,
            ]);

            return response()->json([
                'reply' => 'Perdona, tuve un problema técnico. ¿Lo intentamos de nuevo?',
                'result_type' => AgentResult::RESULT_TYPE_SAFE_RETRY,
            ], 500);
        }

        $this->contarTema($validated, $result);

        return response()->json($result->toArray());
    }

    /**
     * La misma conversación, pero en vivo: envía cada consulta y el texto a medida que aparecen
     * (Server-Sent Events) y termina con el evento `fin`, que trae la respuesta completa.
     */
    public function stream(Request $request): StreamedResponse
    {
        $validated = $request->validate([
            'message' => 'required|string|max:4000',
            'history' => 'sometimes|array|max:20',
            'history.*.role' => 'required|string|in:user,bot',
            'history.*.text' => 'required|string|max:8000',
            'photo' => 'sometimes|nullable|string|max:900000',
            'viewing' => ['sometimes', 'nullable', 'string', 'regex:/^[a-z0-9-]{1,120}$/'],
        ]);
        $photo = isset($validated['photo']) ? $this->photo($validated['photo']) : null;
        $user = $request->user('sanctum');

        return response()->stream(function () use ($validated, $photo, $user): void {
            $send = static function (string $event, array $data): void {
                echo "event: {$event}\ndata: ".json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE)."\n\n";
                ob_get_level() > 0 && ob_flush();
                flush();
            };

            $result = $this->santiAgent->stream(
                $validated['message'],
                $user,
                array_values($validated['history'] ?? []),
                $photo,
                $validated['viewing'] ?? null,
                $send,
            );
            $send('fin', $result->toArray());
            $this->contarTema($validated, $result);
        }, 200, [
            'Content-Type' => 'text/event-stream; charset=UTF-8',
            'Cache-Control' => 'no-cache, no-transform',
            // Sin esto, nginx guarda la respuesta y la entrega toda junta al final.
            'X-Accel-Buffering' => 'no',
        ]);
    }

    /**
     * Suma la pregunta a su tema. Es para el panel: si falla, la persona igual recibe su respuesta.
     *
     * @param array<string, mixed> $validated
     */
    private function contarTema(array $validated, AgentResult $result): void
    {
        rescue(fn () => Temas::contar($validated['message'], array_values($validated['history'] ?? []), $result));
    }

    /**
     * Revisa que la foto sea de verdad una imagen. No se guarda: solo viaja al modelo.
     *
     * @return array{mime: string, data: string}
     */
    private function photo(string $base64): array
    {
        $binary = base64_decode($base64, true);
        $info = $binary === false ? false : @getimagesizefromstring($binary);

        if ($info === false || ! in_array($info['mime'], ['image/jpeg', 'image/png', 'image/webp'], true)) {
            throw ValidationException::withMessages(['photo' => 'La foto debe ser JPG, PNG o WebP.']);
        }

        return ['mime' => $info['mime'], 'data' => $base64];
    }
}
