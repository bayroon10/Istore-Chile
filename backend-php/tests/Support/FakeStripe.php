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

    public bool $offline = false;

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
        if ($this->offline) {
            throw new ApiConnectionException('Sin conexión.');
        }

        [, , $id, $action] = [...explode('/', trim(parse_url($absUrl, PHP_URL_PATH), '/')), null, null];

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
        $key = collect($headers)->first(fn (string $header) => str_starts_with($header, 'Idempotency-Key:'));
        $id = $this->keys[$key] ??= 'pi_'.(count($this->keys) + 1);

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

    private function answer(array $body, int $status = 200): array
    {
        return [json_encode($body), $status, []];
    }

    private function reject(int $status, string $code): array
    {
        return $this->answer(['error' => ['type' => 'invalid_request_error', 'code' => $code, 'message' => $code]], $status);
    }
}
