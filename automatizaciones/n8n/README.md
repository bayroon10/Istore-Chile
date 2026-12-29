# Automatización con n8n

Cuando Stripe confirma un pago, Laravel avisa a n8n y el flujo escribe un mensaje listo para enviar.

```text
Stripe → Laravel (guarda el pago) → n8n (comprueba la firma) → mensaje → Telegram
```

- **Es opcional.** Sin `N8N_WEBHOOK_URL` y `N8N_WEBHOOK_SECRET`, la tienda no envía nada.
- **No bloquea la venta.** El aviso sale después de responderle a Stripe. Si n8n falla, el pedido queda pagado igual y el error se registra. No se reintenta.
- **Va firmado.** Laravel firma la hora y el cuerpo con HMAC-SHA256. El flujo responde 401 si la firma no calza o si pasaron más de 5 minutos.
- **No lleva datos personales.** Solo el número de pedido, el monto y los productos.

Santi no pasa por n8n: su lógica está en Laravel, donde puede consultar el catálogo y el stock.

## Probarlo en local

Necesitas Docker. En PowerShell, desde esta carpeta:

```powershell
$env:N8N_WEBHOOK_SECRET = "una-clave-larga-al-azar"
docker compose up -d
```

Abre http://localhost:5690, crea tu usuario local e importa `pedido-pagado.json`. Después publica el flujo.

En `backend-php/.env`:

```dotenv
N8N_WEBHOOK_URL=http://localhost:5690/webhook/istore
N8N_WEBHOOK_SECRET=una-clave-larga-al-azar
```

El último paso, **Enviar por Telegram**, viene desactivado. Para usarlo, agrega tu credencial y el identificador del chat en n8n, y actívalo. Las credenciales quedan en n8n, no en este repositorio.
