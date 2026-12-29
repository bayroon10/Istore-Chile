<?php

namespace App\Notifications;

use App\Models\Order;
use App\Models\User;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Lo que lleva un pedido pagado. No incluye la dirección ni el teléfono: basta con lo que se compró. */
class DetallePedido extends Notification
{
    public function __construct(private Order $order) {}

    /** @return list<string> */
    public function via(): array
    {
        return ['mail'];
    }

    public function toMail(User $user): MailMessage
    {
        $numero = $this->order->order_number;
        $fecha = $this->order->created_at->timezone('America/Santiago')->locale('es')->isoFormat('D [de] MMMM [de] YYYY');

        return (new MailMessage)
            ->subject("Tu pedido {$numero} de iStore Chile")
            ->view(['correos.pedido', 'correos.pedido-texto'], [
                'foto' => 'santi-feliz.jpg',
                'titulo' => 'Tu pedido',
                'texto' => "{$user->saludo()} Este es el detalle del pedido {$numero}, del {$fecha}.",
                'productos' => $this->order->items->map(fn ($item) => [
                    'nombre' => $item->product_name,
                    'cantidad' => $item->quantity === 1 ? '1 unidad' : "{$item->quantity} unidades",
                    'precio' => $this->enPesos($item->subtotal),
                ]),
                'envio' => $this->order->shipping_method === 'Retiro' ? 'Retiro en tienda' : "Envío por {$this->order->shipping_method}",
                'costoEnvio' => (int) $this->order->shipping_cost === 0 ? 'Gratis' : $this->enPesos($this->order->shipping_cost),
                'total' => $this->enPesos($this->order->total),
                'boton' => 'Ver mi pedido',
                'enlace' => config('app.frontend_url')."/mi-cuenta?order_id={$this->order->id}",
                'nota' => 'Si no lo pediste tú, alguien usó tu correo en esta tienda de prueba. No hagas nada: aquí no se cobra dinero.',
            ]);
    }

    private function enPesos(string|int|float $monto): string
    {
        return '$'.number_format((float) $monto, 0, ',', '.');
    }
}
