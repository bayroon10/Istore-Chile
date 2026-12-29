<?php

namespace Tests\Support;

use Stripe\ApiRequestor;
use Stripe\Exception\ApiConnectionException;
use Stripe\HttpClient\ClientInterface;

/** Stripe en memoria: le responde a su librería oficial como lo haría su API, sin salir a internet. */
final class FakeStripe implements ClientInterface
{
    private const CANCELABLE = ['requires_payment_method', 'requires_confirmation', 'requires_action'];

    /** @var array<string, array<string, mixed>> */
    public array $charges = [];

    /** @var array<string, int> Cuánto se devolvió de cada cobro. */
    public array $refunds = [];

    public bool $offline = false;

    /** Hace los cambios que se le piden, pero la conexión se corta antes de que llegue su respuesta. */
    public bool $dropsReplies = false;

    public bool $dropNextReply = false;

    public ?int $maxNetworkRetries = null;

    /** @var array<string, string> */
    private array $keys = [];

    public static function install(): self
    {
        ApiRequestor::setHttpClient($stripe = new self);

        return $stripe;
    }

    public static function uninstall(): void
    {
        ApiRequestor::setHttpClient(null);
    }

    public function request($method, $absUrl, $headers, $params, $hasFile, $apiMode = 'v1', $maxNetworkRetries = null): array
    {
        $this->maxNetworkRetries = $maxNetworkRetries;
        if ($this->offline) {
            throw new ApiConnectionException('Sin conexión.');
        }

        [, $resource, $id, $action] = [...explode('/', trim(parse_url($absUrl, PHP_URL_PATH), '/')), null, null];
        for ($attempt = 0; $attempt <= ($maxNetworkRetries ?? 0); $attempt++) {
            $answer = $resource === 'refunds' ? $this->refund($params, $headers) : $this->charge($id, $action, $params, $headers);
            if ($method !== 'post' || (! $this->dropsReplies && ! $this->dropNextReply)) {
                return $answer;
            }

            $this->dropNextReply = false;
        }

        throw new ApiConnectionException('Se cortó.');
    }

    private function charge(?string $id, ?string $action, array $params, array $headers): array
    {
        if ($id === null) {
            return $this->answer($this->create($params, $headers));
        }
        if (! isset($this->charges[$id])) {
            return $this->reject(404, 'resource_missing');
        }
        if ($action === 'cancel') {
            if (! in_array($this->charges[$id]['status'], self::CANCELABLE, true)) {
                return $this->reject(400, 'payment_intent_unexpected_state');
            }
            $this->charges[$id]['status'] = 'canceled';
        }

        return $this->answer($this->charges[$id]);
    }

    /** Lo que pasa cuando alguien paga con su tarjeta. */
    public function pay(string $id): void
    {
        $this->charges[$id] = [...$this->charges[$id], 'status' => 'succeeded', 'amount_received' => $this->charges[$id]['amount']];
    }

    /** La misma clave de idempotencia devuelve siempre el mismo cobro. */
    private function create(array $params, array $headers): array
    {
        $id = $this->keys[$this->key($headers)] ??= 'pi_'.(count($this->keys) + 1);

        return $this->charges[$id] ??= [
            'id' => $id,
            'object' => 'payment_intent',
            'status' => 'requires_payment_method',
            'client_secret' => "{$id}_secret",
            'amount' => $params['amount'],
            'amount_received' => 0,
            'currency' => $params['currency'],
            'metadata' => array_map(strval(...), $params['metadata']),
        ];
    }

    /** Un cobro se devuelve una sola vez. Repetir el pedido con la misma clave entrega la misma devolución. */
    private function refund(array $params, array $headers): array
    {
        $charge = $params['payment_intent'];
        if (isset($this->refunds[$charge]) && ! isset($this->keys[$this->key($headers)])) {
            return $this->reject(400, 'charge_already_refunded');
        }

        $id = $this->keys[$this->key($headers)] ??= "re_{$charge}";
        $this->refunds[$charge] = $this->charges[$charge]['amount_received'];

        return $this->answer(['id' => $id, 'object' => 'refund', 'status' => 'succeeded', 'amount' => $this->refunds[$charge], 'payment_intent' => $charge]);
    }

    private function key(array $headers): string
    {
        return collect($headers)->first(fn (string $header) => str_starts_with($header, 'Idempotency-Key:'));
    }

    private function answer(array $body, int $status = 200): array
    {
        return [json_encode($body), $status, []];
    }

    private function reject(int $status, string $code): array
    {
        return $this->answer(['error' => ['type' => 'invalid_request_error', 'code' => $code, 'message' => $code]], $status);
    }
}
