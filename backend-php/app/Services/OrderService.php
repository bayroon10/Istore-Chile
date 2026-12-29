<?php

namespace App\Services;

use App\Exceptions\BagChangedException;
use App\Exceptions\UserFacingException;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Review;
use App\Models\User;
use App\Notifications\DetallePedido;
use Exception;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

class OrderService
{
    /** Stripe cobra hasta 8 cifras por pago. */
    private const MAX_TOTAL = 99_999_999;

    private const CANCELLED = 'Este pedido se anuló y sus productos volvieron a la tienda. Agrégalos otra vez a tu bolsa.';

    public function __construct(
        private StripeService $stripeService,
    ) {
    }

    /**
     * Crea o recupera de forma idempotente una orden desde el carrito del usuario.
     * Stripe se invoca solo después de confirmar la transacción local.
     *
     * @throws Exception si el carrito está vacío, el stock es insuficiente o el pago no se puede preparar.
     */
    public function createOrderFromCart(
        User $user,
        array $shippingData,
        string $idempotencyKey,
        string $paymentMethod = 'stripe',
    ): array {
        $existingOrder = $this->findCheckoutOrder($user, $idempotencyKey);
        if ($existingOrder !== null) {
            return $this->checkoutResult($existingOrder, true);
        }

        try {
            $checkout = DB::transaction(function () use ($user, $shippingData, $idempotencyKey, $paymentMethod) {
                // Releer dentro de la sección protegida cubre solicitudes que llegaron en paralelo.
                $existingOrder = $this->findCheckoutOrder($user, $idempotencyKey, true);
                if ($existingOrder !== null) {
                    return ['order' => $existingOrder, 'replayed' => true];
                }

                $cart = Cart::query()
                    ->where('user_id', $user->id)
                    ->lockForUpdate()
                    ->first();

                if ($cart === null) {
                    throw new BagChangedException('Tu bolsa está vacía. Agrega productos antes de pagar.');
                }

                $cartItems = CartItem::query()
                    ->where('cart_id', $cart->id)
                    ->where('quantity', '>', 0)
                    ->lockForUpdate()
                    ->get();

                if ($cartItems->isEmpty()) {
                    throw new BagChangedException('Tu bolsa está vacía. Agrega productos antes de pagar.');
                }

                $productIds = $cartItems->pluck('product_id')->unique()->sort()->values()->all();
                $products = Product::query()
                    ->with('primaryImage')
                    ->whereIn('id', $productIds)
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id');

                $subtotal = 0;
                $orderItemsData = [];

                foreach ($cartItems as $cartItem) {
                    $product = $products->get($cartItem->product_id);
                    if ($product === null) {
                        throw new BagChangedException('Un producto de tu bolsa ya no existe. Quítalo para seguir.');
                    }

                    if (! $product->is_active) {
                        throw new BagChangedException("«{$product->name}» ya no está a la venta. Quítalo de tu bolsa para seguir.");
                    }

                    if ($product->stock < $cartItem->quantity) {
                        throw new BagChangedException("{$product->stockNotice()} Ajusta tu bolsa para seguir.");
                    }

                    $itemSubtotal = $product->price * $cartItem->quantity;
                    $subtotal += $itemSubtotal;
                    $orderItemsData[] = [
                        'product_id' => $product->id,
                        'product_name' => $product->name,
                        'product_price' => $product->price,
                        'product_image' => $product->primaryImage?->image_url,
                        'quantity' => $cartItem->quantity,
                        'subtotal' => $itemSubtotal,
                    ];
                }

                $shippingCost = match ($shippingData['shipping_method']) {
                    'Starken' => 3990,
                    'Chilexpress' => 4500,
                    'Retiro' => 0,
                };
                $discount = 0;
                $total = $subtotal + $shippingCost - $discount;

                if ($total > self::MAX_TOTAL) {
                    throw new BagChangedException('En un pago caben hasta $99.999.999. Lleva menos unidades o haz dos pedidos.');
                }

                $order = $this->createPendingOrder([
                    'user_id' => $user->id,
                    'shipping_name' => $shippingData['shipping_name'],
                    'shipping_phone' => $shippingData['shipping_phone'],
                    'shipping_street' => $shippingData['shipping_street'],
                    'shipping_city' => $shippingData['shipping_city'],
                    'shipping_region' => $shippingData['shipping_region'],
                    'shipping_method' => $shippingData['shipping_method'],
                    'status' => 'pending',
                    'subtotal' => $subtotal,
                    'shipping_cost' => $shippingCost,
                    'discount' => $discount,
                    'total' => $total,
                    'payment_method' => $paymentMethod,
                    'checkout_idempotency_key' => $idempotencyKey,
                    'currency' => 'clp',
                    'notes' => $shippingData['notes'] ?? null,
                    'paid_at' => null,
                ]);

                foreach ($orderItemsData as $item) {
                    OrderItem::create([...$item, 'order_id' => $order->id]);
                }

                foreach ($cartItems as $cartItem) {
                    $product = $products->get($cartItem->product_id);
                    $product->decrement('stock', $cartItem->quantity);
                    $product->increment('sales_count', $cartItem->quantity);
                }

                CartItem::query()->where('cart_id', $cart->id)->delete();

                return ['order' => $order, 'replayed' => false];
            });
        } catch (QueryException $exception) {
            if (! $this->isCheckoutIdempotencyCollision($exception)) {
                throw $exception;
            }

            $winningOrder = $this->findCheckoutOrder($user, $idempotencyKey);
            if ($winningOrder === null) {
                throw $exception;
            }

            return $this->checkoutResult($winningOrder, true);
        }

        return $this->checkoutResult($checkout['order'], $checkout['replayed']);
    }

    protected function findCheckoutOrder(User $user, string $idempotencyKey, bool $lockForUpdate = false): ?Order
    {
        $query = Order::query()
            ->where('user_id', $user->id)
            ->where('checkout_idempotency_key', $idempotencyKey);

        if ($lockForUpdate) {
            $query->lockForUpdate();
        }

        return $query->first();
    }

    /** @param array<string, mixed> $attributes */
    protected function createPendingOrder(array $attributes): Order
    {
        return Order::create($attributes);
    }

    private function checkoutResult(Order $order, bool $replayed): array
    {
        if ($order->isCancelled()) {
            throw new UserFacingException(self::CANCELLED);
        }

        $clientSecret = $order->isPending() && $order->payment_method === 'stripe'
            ? $this->clientSecretFor($order, $this->findPayment($order))
            : null;

        return [
            'order' => $order->load('items'),
            'client_secret' => $clientSecret,
            'replayed' => $replayed,
        ];
    }

    /** Lo que el navegador necesita para pagar. Crea el cobro si falta o si el anterior se anuló. */
    private function clientSecretFor(Order $order, ?object $paymentIntent): ?string
    {
        if ($paymentIntent === null || ($paymentIntent->status ?? null) === 'canceled') {
            // Stripe deduplica esta provisión con checkout-order-{order_id}.
            $clientSecret = $this->stripeService->createPaymentIntent($order);

            if (! $order->refresh()->isPending()) {
                $this->voidCharge($order);

                if ($order->isCancelled()) {
                    throw new UserFacingException(self::CANCELLED);
                }

                return null;
            }

            return $clientSecret;
        }

        $clientSecret = $paymentIntent->client_secret ?? null;
        if (! is_string($clientSecret) || $clientSecret === '') {
            throw new Exception('No se pudo recuperar la información de pago.');
        }

        return $clientSecret;
    }

    private function isCheckoutIdempotencyCollision(QueryException $exception): bool
    {
        $message = strtolower($exception->getMessage());

        return str_contains($message, 'unique')
            && (
                str_contains($message, 'checkout_idempotency_key')
                || str_contains($message, 'orders_user_checkout_idempotency_unique')
            );
    }

    /**
     * Obtiene el historial de órdenes de un usuario.
     */
    public function getUserOrders(User $user, int $perPage = 10)
    {
        SimulatedDelivery::catchUp($user);

        return Order::where('user_id', $user->id)
            ->notDraft()
            ->with(['items'])
            ->latest()
            ->orderByDesc('id')
            ->paginate($perPage);
    }

    /**
     * Obtiene una orden específica del usuario.
     */
    public function getUserOrder(User $user, int $orderId): Order
    {
        SimulatedDelivery::catchUp($user);

        $order = Order::where('user_id', $user->id)
            ->notDraft()
            ->with(['items'])
            ->find($orderId);

        if (!$order) {
            throw new Exception('Orden no encontrada.');
        }

        return $order;
    }

    /**
     * Obtiene todas las órdenes (para admin).
     */
    public function getAllOrders(int $perPage = 15, ?string $status = null)
    {
        $query = Order::notDraft()
            ->with(['items', 'user'])
            ->latest()
            ->orderByDesc('id');

        if ($status) {
            $query->where('status', $status);
        }

        return $query->paginate($perPage);
    }

    /**
     * Actualiza el estado de una orden (para admin).
     */
    public function updateOrderStatus(int $orderId, string $status): Order
    {
        if (! in_array($status, ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'], true)) {
            throw new Exception("Estado '{$status}' no es válido.");
        }

        $order = Order::notDraft()->findOrFail($orderId);

        if ($status === 'cancelled' && $order->isPending()) {
            return $this->cancelUnpaid($order);
        }

        if ($status === 'cancelled' && $order->isPaid()) {
            return $this->cancelPaid($order, $this->stripeService->refund($order));
        }

        // Un pedido que el equipo da por pagado ya no se puede pagar en línea.
        if ($order->isPending() && $status !== 'pending') {
            $this->voidCharge($order);
        }

        return $this->changeStatus($order, $status);
    }

    /**
     * Retoma el pago de un pedido pendiente. Si Stripe ya lo cobró, lo deja pagado sin esperar su aviso.
     *
     * @return array{order: Order, client_secret: ?string}
     */
    public function resumePayment(User $user, int $orderId): array
    {
        $order = $this->getUserOrder($user, $orderId);

        if ($order->isCancelled()) {
            throw new UserFacingException(self::CANCELLED);
        }

        if (! $order->isPending()) {
            return ['order' => $order, 'client_secret' => null];
        }

        $paymentIntent = $this->checkPayment($order);

        if (in_array($paymentIntent->status ?? null, ['succeeded', 'processing'], true)) {
            return ['order' => $order->refresh()->load('items'), 'client_secret' => null];
        }

        // Quien vuelve a pagar tiene otra vez el plazo completo.
        $order->touch();

        return ['order' => $order, 'client_secret' => $this->clientSecretFor($order, $paymentIntent)];
    }

    /**
     * Cancela un pedido propio mientras la tienda no lo empiece a preparar. Si ya estaba pagado, la plata vuelve a la tarjeta.
     */
    public function cancelUserOrder(User $user, int $orderId): Order
    {
        $order = $this->getUserOrder($user, $orderId);

        if ($order->status !== 'paid') {
            return $this->cancelUnpaid($order);
        }

        if (! $this->stripeService->refund($order)) {
            throw new UserFacingException('Este pedido no se pagó con tarjeta en la tienda, así que no se puede cancelar desde tu cuenta.');
        }

        return $this->cancelPaid($order, refunded: true);
    }

    /**
     * Manda el detalle de un pedido pagado al correo de su cuenta, a lo más una vez por hora. Sale solo si lo piden:
     * en una tienda de prueba muchas cuentas usan un correo inventado, que rebota o es de otra persona.
     */
    public function emailReceipt(User $user, int $orderId): void
    {
        $order = $this->getUserOrder($user, $orderId);

        if (! $order->isPaid()) {
            throw new UserFacingException('Este pedido no está pagado.');
        }

        if ($user->routeNotificationForMail() === null) {
            throw new UserFacingException('Esta cuenta no recibe correos.');
        }

        $sent = "order-receipt:{$order->id}";
        if (! Cache::add($sent, true, now()->addHour())) {
            return;
        }

        try {
            $user->notify(new DetallePedido($order));
        } catch (Throwable $exception) {
            Cache::forget($sent);
            Log::error('Order receipt could not be emailed.', ['order_id' => $order->id, 'exception_class' => $exception::class]);

            throw new UserFacingException('No pudimos mandar el correo. Inténtalo de nuevo en un momento.', 0, $exception);
        }
    }

    /**
     * Anula los pedidos que nadie pagó a tiempo, si es que tomaron stock.
     */
    public function expireUnpaidOrders(int $limit = 10): int
    {
        $overdue = Order::query()
            ->where('status', 'pending')
            ->whereNotNull('checkout_idempotency_key')
            ->where('updated_at', '<', now()->subMinutes(Order::PAYMENT_WINDOW_MINUTES))
            ->orderBy('updated_at')
            ->limit($limit)
            ->get();

        $expired = 0;
        foreach ($overdue as $order) {
            try {
                $current = $order->fresh();
                if (! $current?->payUntil()?->isPast()) {
                    continue;
                }

                $this->cancelUnpaid($current);
                $expired++;
            } catch (Throwable $exception) {
                // Pasa al final de la fila, para que uno con problemas no detenga a los demás.
                $order->touch();
                Log::warning('Unpaid order could not be expired.', [
                    'order_id' => $order->id,
                    'exception_class' => $exception::class,
                    'exception_message' => $exception->getMessage(),
                ]);
            }
        }

        return $expired;
    }

    private function cancelUnpaid(Order $order): Order
    {
        if ($order->isCancelled()) {
            return $order;
        }

        if (! $order->isPending()) {
            throw new UserFacingException('La tienda ya empezó a preparar este pedido, así que no se puede cancelar desde tu cuenta.');
        }

        // Primero se anula el cobro, para que nadie pague algo que ya no se le guarda.
        if (! $this->voidCharge($order)) {
            $this->checkPayment($order);

            throw new UserFacingException('Stripe ya recibió el pago de este pedido. Si todavía quieres cancelarlo, inténtalo otra vez y te lo devolvemos.');
        }

        return $this->changeStatus($order, 'cancelled', onlyIfUntouched: true);
    }

    /**
     * Va después de devolver el pago: si Stripe falla, el pedido queda como estaba y se puede intentar de nuevo.
     * Si mientras tanto avanzó de etapa se cancela igual, porque la plata ya no está.
     */
    private function cancelPaid(Order $order, bool $refunded): Order
    {
        return $this->changeStatus($order, 'cancelled', refunded: $refunded);
    }

    /** Devuelve false si Stripe ya lo cobró o lo está cobrando. */
    private function voidCharge(Order $order): bool
    {
        return $order->stripe_payment_id === null || $this->stripeService->cancelPaymentIntent($order->stripe_payment_id);
    }

    /** El cobro del pedido como está ahora en Stripe, o null si todavía no tiene. */
    private function findPayment(Order $order): ?object
    {
        if ($order->stripe_payment_id === null) {
            return null;
        }

        try {
            return $this->stripeService->retrievePaymentIntent($order->stripe_payment_id);
        } catch (Throwable $exception) {
            Log::error('PaymentIntent retrieval failed.', [
                'order_id' => $order->id,
                'exception_class' => $exception::class,
            ]);

            throw new UserFacingException('No pudimos conectar con Stripe. Tu pedido sigue guardado: inténtalo de nuevo.', 0, $exception);
        }
    }

    /** Pregunta a Stripe cómo va el cobro y, si ya lo recibió, deja el pedido como pagado. */
    private function checkPayment(Order $order): ?object
    {
        $paymentIntent = $this->findPayment($order);

        if (($paymentIntent->status ?? null) === 'succeeded') {
            $this->stripeService->settle($order, $paymentIntent);
        }

        return $paymentIntent;
    }

    /**
     * Cambia el estado y deja el stock al día: un pedido cancelado devuelve sus unidades y uno que se reactiva
     * las toma otra vez. El bloqueo evita que dos cambios a la vez las muevan dos veces.
     *
     * @param  bool  $onlyIfUntouched  Exige que siga con el estado y el cobro que tenía `$seen` al leerlo.
     * @param  bool  $refunded  Deja anotado que el pago se devolvió. Desde ahí el pedido no cambia más.
     */
    private function changeStatus(Order $seen, string $status, bool $onlyIfUntouched = false, bool $refunded = false): Order
    {
        return DB::transaction(function () use ($seen, $status, $onlyIfUntouched, $refunded) {
            $order = Order::query()->with('items')->lockForUpdate()->findOrFail($seen->id);

            if ($order->status !== $status) {
                if ($order->refunded_at !== null) {
                    throw new UserFacingException('El pago de este pedido ya se devolvió, así que no se puede reactivar.');
                }

                $untouched = $order->status === $seen->status && $order->stripe_payment_id === $seen->stripe_payment_id;
                if ($onlyIfUntouched && ! $untouched) {
                    throw new UserFacingException('Este pedido acaba de cambiar. Recarga la página para ver cómo quedó.');
                }

                if ($order->tookStock() && $status === 'cancelled') {
                    $this->returnStock($order);
                } elseif ($order->tookStock() && $order->isCancelled()) {
                    $this->takeStock($order);
                }

                $order->status = $status;
                $order->refunded_at = $refunded ? now() : null;
                $order->dateStage();
                $order->save();

                if ($status === 'cancelled') {
                    $this->hideReviews($order);
                }
            }

            return $order->load(['items', 'user']);
        });
    }

    /** Opina solo quien compró. Si la compra se deshace, su opinión sale de la tienda, a menos que lo haya comprado otra vez. */
    private function hideReviews(Order $order): void
    {
        $reviews = Review::query()
            ->approved()
            ->where('user_id', $order->user_id)
            ->whereIn('product_id', $order->items->pluck('product_id'))
            ->with(['product', 'user'])
            ->orderBy('product_id')
            ->get();

        foreach ($reviews as $review) {
            if ($review->user->purchaseOf($review->product) === null) {
                $review->update(['is_approved' => false]);
            }
        }
    }

    private function returnStock(Order $order): void
    {
        foreach ($this->lockProducts($order) as [$product, $quantity]) {
            $product->increment('stock', $quantity);
            $product->decrement('sales_count', min($quantity, $product->sales_count));
        }
    }

    private function takeStock(Order $order): void
    {
        foreach ($this->lockProducts($order) as [$product, $quantity]) {
            if ($product->stock < $quantity) {
                throw new UserFacingException("{$product->stockNotice()} No alcanza para reactivar este pedido.");
            }

            $product->decrement('stock', $quantity);
            $product->increment('sales_count', $quantity);
        }
    }

    /**
     * Los productos del pedido que siguen existiendo, con sus unidades. Se bloquean en el mismo orden que en el checkout,
     * para que dos pedidos no se queden esperando entre sí.
     *
     * @return list<array{Product, int}>
     */
    private function lockProducts(Order $order): array
    {
        $quantities = $order->items->whereNotNull('product_id')->groupBy('product_id')->map->sum('quantity');

        return Product::query()
            ->whereIn('id', $quantities->keys())
            ->orderBy('id')
            ->lockForUpdate()
            ->get()
            ->map(fn (Product $product) => [$product, (int) $quantities[$product->id]])
            ->all();
    }
}
