<?php

namespace App\Services;

use App\Exceptions\UserFacingException;
use App\Models\Order;
use App\Models\StripeWebhookEvent;
use App\Repositories\StripeWebhookEventRepository;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Stripe\ErrorObject;
use Stripe\Exception\InvalidRequestException;
use Stripe\HttpClient\CurlClient;
use Stripe\StripeClient;
use Throwable;

class StripeService
{
    private ?StripeClient $stripe = null;

    /** @var (\Closure(string): object)|null */
    private ?\Closure $paymentIntentRetriever = null;

    public function __construct(
        private ?StripeWebhookEventRepository $webhookEvents = null,
    ) {
        $this->webhookEvents ??= new StripeWebhookEventRepository;
    }

    /**
     * Replaces remote retrieval for deterministic tests or an approved adapter.
     * No test needs to contact Stripe.
     *
     * @param  \Closure(string): object  $retriever
     */
    public function setPaymentIntentRetriever(\Closure $retriever): void
    {
        $this->paymentIntentRetriever = $retriever;
    }

    /** @return object Stripe PaymentIntent-compatible object */
    public function retrievePaymentIntent(string $paymentIntentId): object
    {
        if ($this->paymentIntentRetriever !== null) {
            return ($this->paymentIntentRetriever)($paymentIntentId);
        }

        return $this->stripeClient()->paymentIntents->retrieve($paymentIntentId, []);
    }

    /**
     * Crea un PaymentIntent en Stripe para una orden específica.
     */
    public function createPaymentIntent(Order $order): string
    {
        try {
            $paymentIntent = $this->stripeClient()->paymentIntents->create([
                'amount' => (int) $order->total,
                'currency' => 'clp',
                'description' => "Orden #{$order->order_number} - iStore Chile",
                'metadata' => [
                    'order_id' => $order->id,
                    'order_number' => $order->order_number,
                ],
                'automatic_payment_methods' => ['enabled' => true],
            ], [
                // Un cobro anulado no revive: el que lo reemplaza lleva otra clave o Stripe devolvería el mismo.
                'idempotency_key' => $order->stripe_payment_id === null
                    ? "checkout-order-{$order->id}"
                    : "checkout-order-{$order->id}-after-{$order->stripe_payment_id}",
            ]);

            $order->update(['stripe_payment_id' => $paymentIntent->id]);

            return $paymentIntent->client_secret;
        } catch (Throwable $exception) {
            Log::error('PaymentIntent creation failed.', [
                'order_id' => $order->id,
                'exception_class' => $exception::class,
            ]);

            throw new UserFacingException('No pudimos conectar con Stripe. Tu pedido quedó guardado: inténtalo de nuevo.', 0, $exception);
        }
    }

    /**
     * Anula un cobro pendiente para que ya no se pueda pagar. Devuelve false si Stripe ya lo cobró o lo está cobrando.
     */
    public function cancelPaymentIntent(string $paymentIntentId): bool
    {
        try {
            try {
                $this->stripeClient()->paymentIntents->cancel($paymentIntentId, ['cancellation_reason' => 'abandoned']);

                return true;
            } catch (InvalidRequestException $exception) {
                // Stripe también se niega si ya estaba anulado, y uno que no existe tampoco se puede pagar.
                return $exception->getStripeCode() === 'resource_missing'
                    || $this->stringProperty($this->retrievePaymentIntent($paymentIntentId), 'status') === 'canceled';
            }
        } catch (Throwable $exception) {
            Log::error('PaymentIntent cancellation failed.', [
                'payment_intent_id' => $paymentIntentId,
                'exception_class' => $exception::class,
            ]);

            throw new UserFacingException('No pudimos anular el cobro en Stripe. Inténtalo de nuevo en un momento.', 0, $exception);
        }
    }

    /**
     * Devuelve a la tarjeta todo lo que se cobró por un pedido. Devuelve false si no hay nada que devolver, porque se pagó
     * por fuera. La clave hace que pedirlo otra vez, si la respuesta se perdió, no lo devuelva dos veces.
     */
    public function refund(Order $order): bool
    {
        if ($order->stripe_payment_id === null) {
            return false;
        }

        try {
            $status = $this->stringProperty($this->retrievePaymentIntent($order->stripe_payment_id), 'status');

            if ($status === 'succeeded') {
                $this->stripeClient()->refunds->create([
                    'payment_intent' => $order->stripe_payment_id,
                    'reason' => 'requested_by_customer',
                    'metadata' => ['order_id' => $order->id],
                ], ['idempotency_key' => "refund-order-{$order->id}-{$order->stripe_payment_id}"]);
            }
        } catch (Throwable $exception) {
            $code = $exception instanceof InvalidRequestException ? $exception->getStripeCode() : null;

            // Alguien ya lo devolvió desde el panel de Stripe, o Stripe no conoce ese cobro.
            if (in_array($code, [ErrorObject::CODE_CHARGE_ALREADY_REFUNDED, ErrorObject::CODE_RESOURCE_MISSING], true)) {
                return $code === ErrorObject::CODE_CHARGE_ALREADY_REFUNDED;
            }

            Log::error('Refund failed.', ['order_id' => $order->id, 'exception_class' => $exception::class]);

            throw new UserFacingException('No pudimos devolver el pago en Stripe, así que el pedido sigue como estaba. Inténtalo de nuevo en un momento.', 0, $exception);
        }

        if ($status === 'processing') {
            throw new UserFacingException('Stripe todavía está cobrando este pedido. Inténtalo de nuevo en un minuto.');
        }

        return $status === 'succeeded';
    }

    /**
     * Marca como pagado un pedido que Stripe ya cobró, sin esperar su aviso. Revisa lo mismo que el aviso:
     * el cobro, el monto, la moneda y el pedido.
     */
    public function settle(Order $order, object $paymentIntent): bool
    {
        return DB::transaction(function () use ($order, $paymentIntent) {
            $order = Order::query()->lockForUpdate()->findOrFail($order->id);

            if ($order->isPaid()) {
                return true;
            }

            $rejectionCode = $this->paymentIntentRejectionCode($order, (string) $order->stripe_payment_id, $paymentIntent);
            if ($rejectionCode !== null) {
                Log::warning('Stripe payment could not be settled.', ['order_id' => $order->id, 'rejection_code' => $rejectionCode]);

                return false;
            }

            $this->markAsPaid($order);

            return true;
        });
    }

    private function markAsPaid(Order $order): void
    {
        $order->forceFill([
            'status' => 'paid',
            'paid_at' => $order->paid_at ?? now(),
        ])->save();

        // Después de confirmar la transacción y de responder, para no hacer esperar a nadie. También si la respuesta es un
        // error, como la que recibe quien intenta cancelar un pedido que Stripe ya cobró.
        DB::afterCommit(fn () => defer(fn () => app(AutomatizacionService::class)->pedidoPagado($order), always: true));
    }

    /**
     * Processes a Stripe event only after the controller has verified its signature.
     * Returns true when Stripe must retry because a transient dependency failed.
     */
    public function processVerifiedWebhookEvent(object $event, string $payload): bool
    {
        $eventId = (string) ($event->id ?? '');
        $eventType = (string) ($event->type ?? '');

        if ($eventId === '' || $eventType === '') {
            Log::warning('Stripe webhook missing required event identifiers.', [
                'event_id_present' => $eventId !== '',
                'event_type_present' => $eventType !== '',
            ]);

            return false;
        }

        $eventPaymentIntentId = $eventType === 'payment_intent.succeeded'
            ? $this->stringProperty($event->data->object ?? null, 'id')
            : null;

        try {
            $ledgerEvent = $this->webhookEvents->claim(
                stripeEventId: $eventId,
                eventType: $eventType,
                paymentIntentId: $eventPaymentIntentId,
                payloadFingerprint: $this->payloadFingerprint($payload),
            );

            if ($ledgerEvent === null) {
                return false;
            }

            if ($eventType !== 'payment_intent.succeeded') {
                $this->webhookEvents->markProcessed($ledgerEvent->id);
                Log::info('Stripe webhook event ignored.', [
                    'event_id' => $eventId,
                    'event_type' => $eventType,
                ]);

                return false;
            }

            if ($eventPaymentIntentId === null) {
                $this->webhookEvents->markRejected($ledgerEvent->id, 'missing_payment_intent_id');
                $this->logRejected($eventId, $eventType, 'missing_payment_intent_id');

                return false;
            }

            try {
                $paymentIntent = $this->retrievePaymentIntent($eventPaymentIntentId);
            } catch (Throwable $exception) {
                $this->webhookEvents->markRetryableFailed($ledgerEvent->id, 'payment_intent_retrieval_failed');
                Log::error('Stripe PaymentIntent retrieval failed.', [
                    'event_id' => $eventId,
                    'event_type' => $eventType,
                    'exception_class' => $exception::class,
                ]);

                return true;
            }

            $outcome = $this->completePaymentIntentEvent(
                ledgerEventId: $ledgerEvent->id,
                eventId: $eventId,
                eventPaymentIntentId: $eventPaymentIntentId,
                paymentIntent: $paymentIntent,
            );

            if ($outcome !== null) {
                $this->logRejected($eventId, $eventType, $outcome);
            }

            return false;
        } catch (Throwable $exception) {
            try {
                if (isset($ledgerEvent)) {
                    $this->webhookEvents->markRetryableFailed($ledgerEvent->id, 'webhook_processing_failed');
                }
            } catch (Throwable) {
                // The original exception remains the only observable failure.
            }

            Log::error('Stripe webhook processing failed.', [
                'event_id' => $eventId,
                'event_type' => $eventType,
                'exception_class' => $exception::class,
            ]);

            return true;
        }
    }

    /**
     * Returns a rejection code when validation fails, otherwise null.
     */
    private function completePaymentIntentEvent(
        int $ledgerEventId,
        string $eventId,
        string $eventPaymentIntentId,
        object $paymentIntent,
    ): ?string {
        return DB::transaction(function () use ($ledgerEventId, $eventId, $eventPaymentIntentId, $paymentIntent) {
            $ledgerEvent = StripeWebhookEvent::query()->lockForUpdate()->findOrFail($ledgerEventId);

            if ($ledgerEvent->status !== StripeWebhookEvent::PROCESSING) {
                return null;
            }

            $metadataOrderId = $this->stringProperty($this->property($paymentIntent, 'metadata'), 'order_id');
            if ($metadataOrderId === null) {
                $this->rejectWithinTransaction($ledgerEvent, 'missing_order_metadata');

                return 'missing_order_metadata';
            }

            $order = Order::query()->lockForUpdate()->find($metadataOrderId);
            if ($order === null) {
                $this->rejectWithinTransaction($ledgerEvent, 'order_not_found');

                return 'order_not_found';
            }

            $rejectionCode = $this->paymentIntentRejectionCode(
                order: $order,
                eventPaymentIntentId: $eventPaymentIntentId,
                paymentIntent: $paymentIntent,
            );

            // Lo único que no calza es que ya está pagado: la tienda lo confirmó antes que este aviso.
            $alreadySettled = $rejectionCode === 'order_not_admissible' && $order->isPaid();

            if ($rejectionCode !== null && ! $alreadySettled) {
                $this->rejectWithinTransaction($ledgerEvent, $rejectionCode, $order->id);

                return $rejectionCode;
            }

            if (! $alreadySettled) {
                $this->markAsPaid($order);
            }

            $ledgerEvent->forceFill([
                'status' => StripeWebhookEvent::PROCESSED,
                'order_id' => $order->id,
                'lease_expires_at' => null,
                'processed_at' => now(),
            ])->save();

            Log::info('Stripe payment event completed.', [
                'event_id' => $eventId,
                'order_id' => $order->id,
            ]);

            return null;
        });
    }

    private function paymentIntentRejectionCode(
        Order $order,
        string $eventPaymentIntentId,
        object $paymentIntent,
    ): ?string {
        if ($eventPaymentIntentId !== (string) $order->stripe_payment_id
            || $this->stringProperty($paymentIntent, 'id') !== $eventPaymentIntentId) {
            return 'payment_intent_mismatch';
        }

        if ($this->stringProperty($paymentIntent, 'status') !== 'succeeded') {
            return 'payment_intent_not_succeeded';
        }

        $expectedAmount = $this->normaliseWholeAmount($order->total);
        if ($expectedAmount === null
            || $this->normaliseWholeAmount($this->property($paymentIntent, 'amount')) !== $expectedAmount) {
            return 'amount_mismatch';
        }

        if ($this->normaliseWholeAmount($this->property($paymentIntent, 'amount_received')) !== $expectedAmount) {
            return 'amount_received_mismatch';
        }

        $paymentIntentCurrency = $this->stringProperty($paymentIntent, 'currency');
        if ($paymentIntentCurrency === null
            || strtolower($paymentIntentCurrency) !== strtolower((string) $order->currency)) {
            return 'currency_mismatch';
        }

        $metadataOrderId = $this->stringProperty($this->property($paymentIntent, 'metadata'), 'order_id');
        if ($metadataOrderId !== (string) $order->id) {
            return 'order_metadata_mismatch';
        }

        if ($order->payment_method !== 'stripe' || $order->status !== 'pending') {
            return 'order_not_admissible';
        }

        return null;
    }

    private function rejectWithinTransaction(
        StripeWebhookEvent $ledgerEvent,
        string $rejectionCode,
        ?int $orderId = null,
    ): void {
        $ledgerEvent->forceFill([
            'status' => StripeWebhookEvent::REJECTED,
            'order_id' => $orderId,
            'lease_expires_at' => null,
            'rejection_code' => $rejectionCode,
        ])->save();
    }

    private function logRejected(string $eventId, string $eventType, string $rejectionCode): void
    {
        Log::warning('Stripe webhook event rejected.', [
            'event_id' => $eventId,
            'event_type' => $eventType,
            'rejection_code' => $rejectionCode,
        ]);
    }

    private function payloadFingerprint(string $payload): string
    {
        $applicationKey = config('app.key');

        if (! is_string($applicationKey) || $applicationKey === '') {
            throw new \LogicException('Application key is unavailable for webhook fingerprinting.');
        }

        return hash_hmac('sha256', $payload, $applicationKey);
    }

    private function normaliseWholeAmount(mixed $amount): ?string
    {
        if (is_int($amount)) {
            return $amount >= 0 ? (string) $amount : null;
        }

        if (! is_string($amount) || ! preg_match('/^\d+(?:\.0+)?$/', $amount)) {
            return null;
        }

        return ltrim(strtok($amount, '.'), '0') ?: '0';
    }

    private function stringProperty(mixed $value, string $property): ?string
    {
        $propertyValue = $this->property($value, $property);

        return is_scalar($propertyValue) ? (string) $propertyValue : null;
    }

    private function property(mixed $value, string $property): mixed
    {
        if (is_array($value)) {
            return $value[$property] ?? null;
        }

        if (is_object($value)) {
            return $value->{$property} ?? null;
        }

        return null;
    }

    private function stripeClient(): StripeClient
    {
        if ($this->stripe !== null) {
            return $this->stripe;
        }

        // Stripe contesta en uno o dos segundos. Con las esperas de fábrica, tres intentos podrían durar cuatro minutos.
        CurlClient::instance()->setConnectTimeout(5)->setTimeout(15);

        $secretKey = config('services.stripe.secret');
        $this->stripe = new StripeClient([
            'api_key' => is_string($secretKey) && $secretKey !== '' ? $secretKey : 'sk_test_dummy_key',
            'max_network_retries' => 2,
        ]);

        return $this->stripe;
    }
}
