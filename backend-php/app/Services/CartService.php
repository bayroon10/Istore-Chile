<?php

namespace App\Services;

use App\Exceptions\UserFacingException;
use App\Models\Cart;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\User;
use Closure;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CartService
{
    /**
     * La bolsa de una cuenta o, sin cuenta, la de una visita. Si no existe, la crea.
     *
     * Hay una sola por persona: la base no deja guardar otra, y si dos consultas llegan juntas la segunda recibe la primera.
     */
    public function getCart(?User $user, ?string $sessionId = null): Cart
    {
        return Cart::firstOrCreate($this->owner($user, $sessionId));
    }

    /**
     * La bolsa con sus productos. Mirarla no la crea: así cada visita que no compra nada no deja una fila vacía.
     */
    public function getCartWithDetails(?User $user, ?string $sessionId = null): Cart
    {
        // Los productos se piden todos juntos, y no uno por uno
        return Cart::firstOrNew($this->owner($user, $sessionId))
            ->load(['items.product.category', 'items.product.primaryImage']);
    }

    /** @return array{user_id: int}|array{session_id: string} */
    private function owner(?User $user, ?string $sessionId): array
    {
        if ($user) {
            return ['user_id' => $user->id];
        }

        if (! $sessionId || ! Str::isUuid($sessionId)) {
            throw new \InvalidArgumentException('Se requiere un session_id en formato UUIDv4 válido para carritos de invitado.');
        }

        return ['session_id' => $sessionId];
    }

    /** Cambia la bolsa de a uno: si llegan dos clics juntos, el segundo espera y parte de lo que dejó el primero. */
    private function change(Cart $cart, Closure $change): void
    {
        DB::transaction(function () use ($cart, $change) {
            Cart::query()->whereKey($cart->id)->lockForUpdate()->first();
            $change();
        });
    }

    /**
     * Agrega un producto al carrito.
     *
     * Si el producto ya existe en el carrito, incrementa la cantidad.
     * Valida stock disponible antes de agregar.
     */
    public function addItem(?User $user, ?string $sessionId, int $productId, int $quantity = 1): Cart
    {
        $cart    = $this->getCart($user, $sessionId);
        $product = Product::findOrFail($productId);

        // Validar que el producto esté activo
        if (!$product->is_active) {
            throw new UserFacingException("«{$product->name}» ya no está a la venta.");
        }

        $this->change($cart, function () use ($cart, $product, $quantity) {
            // Si ya estaba en la bolsa, se suma
            $item = $cart->items()->firstOrNew(['product_id' => $product->id]);
            $newQuantity = ($item->quantity ?? 0) + $quantity;

            if ($product->stock < $newQuantity) {
                throw new UserFacingException($product->stockNotice());
            }

            $item->fill(['quantity' => $newQuantity])->save();
        });

        return $this->getCartWithDetails($user, $sessionId);
    }

    /**
     * Actualiza la cantidad de un ítem específico del carrito.
     *
     * Si la nueva cantidad es 0, elimina el ítem.
     */
    public function updateItemQuantity(?User $user, ?string $sessionId, int $productId, int $quantity): Cart
    {
        $cart = $this->getCart($user, $sessionId);

        if ($quantity <= 0) {
            return $this->removeItem($user, $sessionId, $productId);
        }

        $item = $cart->items()->where('product_id', $productId)->firstOrFail();

        // Validar stock
        $product = Product::findOrFail($productId);
        if ($product->stock < $quantity) {
            throw new UserFacingException($product->stockNotice());
        }

        $item->update(['quantity' => $quantity]);

        return $this->getCartWithDetails($user, $sessionId);
    }

    /**
     * Elimina un ítem del carrito.
     */
    public function removeItem(?User $user, ?string $sessionId, int $productId): Cart
    {
        $cart = $this->getCart($user, $sessionId);

        $cart->items()->where('product_id', $productId)->delete();

        return $this->getCartWithDetails($user, $sessionId);
    }

    /**
     * Vacía todo el carrito.
     */
    public function clearCart(?User $user, ?string $sessionId): Cart
    {
        $cart = $this->getCart($user, $sessionId);

        $cart->items()->delete();

        return $this->getCartWithDetails($user, $sessionId);
    }

    /**
     * Pasa a la cuenta lo que la persona juntó antes de iniciar sesión, y borra la bolsa de la visita.
     *
     * Si un producto está en las dos, suma las unidades hasta donde alcanza el stock. Si se agotó deja una, y al pagar
     * la tienda avisa que ya no queda.
     */
    public function syncGuestCartToUser(User $user, string $sessionId): Cart
    {
        DB::transaction(function () use ($user, $sessionId) {
            // Tomar la bolsa evita que dos avisos juntos sumen lo mismo dos veces: el segundo ya no la encuentra
            $guestCart = Cart::where('session_id', $sessionId)->lockForUpdate()->first();
            $guestItems = $guestCart?->items()->with('product')->get();

            if ($guestItems === null || $guestItems->isEmpty()) {
                return;
            }

            $userCart = $this->getCart($user);

            $this->change($userCart, function () use ($guestItems, $userCart) {
                foreach ($guestItems as $guestItem) {
                    $ownItem = $userCart->items()->where('product_id', $guestItem->product_id)->first();

                    if ($ownItem) {
                        $together = min($ownItem->quantity + $guestItem->quantity, $guestItem->product->stock);
                        $ownItem->update(['quantity' => max(1, $together)]);
                    } else {
                        $guestItem->update(['cart_id' => $userCart->id]);
                    }
                }
            });

            $guestCart->delete();
        });

        return $this->getCartWithDetails($user);
    }
}
