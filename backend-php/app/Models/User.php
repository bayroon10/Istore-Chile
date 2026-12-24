<?php

namespace App\Models;

use App\Notifications\RecuperarContrasena;
use App\Services\CorreoService;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Str;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'password',
        'role',           // 'admin' | 'vendor' | 'customer'
        'phone',
        'avatar',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected $casts = [
        'email_verified_at' => 'datetime',
        'password'          => 'hashed',
    ];

    // -------------------------------------------------------
    // Helpers de rol (evita comparar strings crudos en el código)
    // -------------------------------------------------------
    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }

    public function isVendor(): bool
    {
        return $this->role === 'vendor';
    }

    public function isCustomer(): bool
    {
        return $this->role === 'customer';
    }

    /** Laravel la llama al pedir el enlace para recuperar la contraseña. */
    public function sendPasswordResetNotification($token): void
    {
        $this->notify(new RecuperarContrasena($token));
    }

    /**
     * A dónde le llegan los correos, o null si a ninguna parte. Nunca a las cuentas de administración: la de ejemplo usa
     * una dirección inventada, y quien la tenga de verdad podría quedarse con la tienda.
     */
    public function routeNotificationForMail(): ?string
    {
        return $this->role === 'admin' || ! CorreoService::disponible() ? null : $this->email;
    }

    /** Su primer nombre. Al registrarse se puede escribir cualquier cosa: si no parece un nombre, es null. */
    public function firstName(): ?string
    {
        $nombre = Str::before($this->name, ' ');

        return preg_match('/^[\p{L}\'’-]{2,30}$/u', $nombre) ? $nombre : null;
    }

    /** El saludo de sus correos. */
    public function saludo(): string
    {
        $nombre = $this->firstName();

        return $nombre === null ? 'Hola.' : "Hola, {$nombre}.";
    }

    /** El último pedido pagado en que compró este producto, o null si no lo ha comprado. */
    public function purchaseOf(Product $product): ?Order
    {
        return $this->orders()
            ->whereIn('status', Order::PAID_STATUSES)
            ->whereHas('items', fn ($items) => $items->where('product_id', $product->id))
            ->latest('id')
            ->first();
    }

    // -------------------------------------------------------
    // Relaciones
    // -------------------------------------------------------

    public function addresses(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(Address::class);
    }

    public function orders(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function cart(): \Illuminate\Database\Eloquent\Relations\HasOne
    {
        return $this->hasOne(Cart::class);
    }

    public function reviews(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(Review::class);
    }
}