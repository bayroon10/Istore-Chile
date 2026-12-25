# Cómo está hecha iStore Chile

El problema, cómo está armada y por qué. En la [página del proyecto](https://istore-chile.vercel.app/proyecto) está lo mismo con dibujos y cosas para probar.

## El problema

Vender por internet parece fácil hasta que dos personas quieren la última unidad, se corta la conexión justo al pagar o alguien intenta mirar el pedido de otro. iStore es una tienda de prueba, pero esos problemas los tiene igual que una de verdad.

Además tiene tres límites:

- Funciona con servicios gratis, y el servidor se duerme cuando nadie entra.
- Cualquiera tiene que poder probarla sin poner una tarjeta de verdad.
- El asistente usa una IA, que a veces no responde, inventa o se deja convencer.

## Cómo está armada

```mermaid
flowchart LR
  navegador["Navegador: React"] -->|"páginas y fotos"| vercel["Vercel"]
  vercel -->|"pedidos a la API"| laravel["Render: Laravel"]
  laravel --> base[("Neon: PostgreSQL")]
  laravel --> gemini["Gemini"]
  navegador -->|"la tarjeta"| stripe["Stripe"]
  stripe -->|"aviso de pago"| laravel
  laravel -.-> otros["Opcionales: Cloudinary, Brevo y n8n"]
```

- **Vercel** entrega la tienda y le reenvía `/api` al servidor. Para el navegador todo es un solo sitio, y la cookie de la sesión no anda dando vueltas entre dos dominios.
- **Laravel** decide lo importante: precios, stock, permisos y en qué va cada pedido. Al navegador no se le cree nada de eso.
- **Stripe** recibe la tarjeta directo desde el navegador. El número nunca pasa por mi servidor.

## Decisiones y por qué

### Lo que se puede calcular no pasa por la IA

Los saludos, las cuentas y los setups con presupuesto se resuelven en el navegador. La IA queda para las preguntas abiertas.

**Por qué:** es gratis, es inmediato y no se equivoca al sumar. Y si la IA se cae, Santi sigue respondiendo.

**Lo malo:** esas reglas hay que mantenerlas a mano. Por eso Santi tiene su propia prueba, que está más abajo.

### La IA propone, el servidor decide

Santi tiene cuatro herramientas: buscar productos, ver el stock, ver tus pedidos y dejar una propuesta. No puede pagar, cancelar ni cambiar un precio.

Los permisos están en el código de cada herramienta y no en las instrucciones. A una IA la pueden convencer con un mensaje; al código, no. Cuando Santi pide los pedidos ni siquiera dice de quién: el servidor usa la cuenta que está abierta.

**Lo malo:** si lo engañan, todavía puede *decir* una tontería. Lo que no puede es hacerla.

### El producto se bloquea mientras se descuenta

Al crear un pedido, la base de datos bloquea esos productos (`lockForUpdate`) hasta terminar. Si dos personas van por la última unidad, la segunda espera un momento y después le avisan que se agotó.

**Por qué no revisar el stock y después descontarlo:** entre una cosa y la otra alcanza a entrar otra compra.

Se bloquean siempre en el mismo orden, por número. Si no, dos pedidos con los mismos productos se podrían quedar esperando el uno al otro.

### Quien compra sin cuenta igual tiene una

Para comprar no hay que registrarse. Al confirmar, el servidor abre una cuenta sin nombre ni correo, le pasa la bolsa y la deja abierta en ese navegador. Después la persona le puede poner sus datos y conservarla.

**Por qué no dejar pedidos sin dueño:** habría que revisar en cada parte si el pedido es de alguien o no, y ahí es donde se escapan los permisos. Así hay una sola regla para todos: cada uno ve lo de su cuenta.

**Lo malo:** si alguien compra así y borra sus cookies, no puede volver a ver su pedido. La página lo avisa antes de salir.

### El pedido avanza solo

Como nadie despacha en una tienda de prueba, los pedidos se quedaban en «Pagado» para siempre. Ahora se preparan a los 2 minutos, salen a los 3 y llegan a los 5, y la página los va moviendo.

No hay una tarea que los mueva, porque el servidor gratis se duerme. La etapa se calcula cuando alguien mira su pedido, con la hora en que lo pagó. Al navegador le digo cuándo viene la próxima, y pregunta justo ahí en vez de estar preguntando todo el rato.

**Lo malo:** en el panel, un pedido se ve sin despachar hasta que su dueño lo mira. Con las claves de verdad de Stripe esto se apaga solo, porque ahí sí habría que despachar.

### Cada compra lleva una clave única

El navegador inventa una clave (`Idempotency-Key`) por cada compra. Si se corta internet o alguien aprieta dos veces, llega la misma clave y el servidor devuelve el mismo pedido en vez de crear otro.

### El pago lo confirma Stripe, no el navegador

Que la página diga «pagado» no sirve, porque cualquiera puede cambiar lo que manda su navegador. El servidor le pregunta a Stripe y compara el monto y la moneda. El aviso que manda Stripe viene firmado, y si llega repetido no hace nada.

### La sesión va en una cookie que el código no puede leer

**Por qué:** si alguien lograra meter un script en la página, no podría llevarse la sesión. Antes la tienda guardaba una clave de acceso en el navegador, y la saqué.

La página también trae escrito de qué sitios puede sacar cosas. Un script metido no corre, y no puede mandar nada a otro lado.

**Lo malo:** con cookies, otro sitio podría mandar formularios en tu nombre. Para eso está el token XSRF. Y si un día uso otro servicio, tengo que agregarlo a esa lista o no carga.

### Una copia del catálogo viaja con la tienda

**Por qué:** el servidor gratis se duerme y puede tardar cerca de un minuto en volver. Con la copia se ve todo al tiro, y los precios y el stock se confirman cuando responde.

**Lo malo:** la copia puede quedar vieja. Por eso la página avisa que es una copia y no muestra el stock hasta confirmarlo.

### La primera pantalla se escribe al compilar

No hay un servidor armando cada página. Al compilar, Vite deja escrita en el HTML la primera pantalla de la portada y de cada producto, y React sigue desde ahí.

**Por qué:** en un celular lento se ve algo mucho antes, y sigue funcionando con un alojamiento gratis.

**Lo malo:** los botones se ven antes de que puedan responder, y en un celular lento eso dura un par de segundos. Por eso la página anota el toque que llega antes, y la tienda lo cumple apenas parte.

### Sin internet se puede mirar, pero no comprar

El navegador guarda el código de la tienda y las fotos que ya viste. La bolsa, la cuenta y los pagos no se guardan nunca.

**Por qué:** en un computador compartido, dejar guardados los pedidos de alguien es peor que mostrar un aviso.

**Lo malo:** el archivo que hace esto (`sw.js`) se queda instalado en cada navegador. Si un día hay que sacarlo, no basta con borrarlo: hay que publicar uno que borre lo guardado y se desinstale solo.

### El panel de prueba usa las mismas páginas que el de verdad

Solo cambia el servidor: el de prueba es un archivo de JavaScript que vive en la memoria del navegador.

**Por qué:** cualquiera puede despachar un pedido sin que yo publique una clave, y nada llega a la tienda.

**Lo malo:** cuando cambia el servidor de verdad, hay que cambiar también el de prueba.

### Se cuentan los temas, no se guardan las conversaciones

El panel muestra qué le preguntan a Santi y qué buscaron que no hay. Para eso basta con un número por tema: «celulares, 19».

**Por qué:** en un mensaje puede venir un nombre o un teléfono. Lo que no se guarda no se puede filtrar.

### Las pruebas del servidor corren con PostgreSQL

Es la misma base que usa la tienda publicada. Con SQLite son más rápidas, pero hay errores que ahí no aparecen: [este fue uno](incidents/2026-08-10-pdo-emulate-prepares-pgbouncer.md).

## Cómo sé que Santi responde bien

Con `npm run santi` se le hacen 267 preguntas y se revisa cada respuesta. Mide dos cosas: si acierta y si inventa. En la segunda no se perdona ninguna: un precio falso o una promesa que la tienda no cumple hace fallar todo.

Esas 267 las acierta todas, pero no dice mucho, porque con ellas lo fui arreglando. Por eso hay un examen aparte, con 66 preguntas que escribí al final y que nunca usé para corregirlo. Ahí respondió bien 52 y no inventó en ninguna. Ahora son 53: la de comprar sin cuenta la ganó cuando la tienda empezó a permitirlo. Las 13 malas están a la vista en la página del proyecto.

Todo esto es sin la IA, o sea, con lo que Santi sabe por su cuenta.

Para los engaños hay otra prueba, en `SantiAttacksTest.php`. Ahí la IA es de mentira y le obedece en todo a quien ataca: pide pedidos ajenos, precios de $1, productos ocultos, SQL. Son más de 50 intentos y ninguno puede pasar.

También probé las pruebas: saqué las defensas del servidor de a una y revisé que en cada caso fallara algo. Si saco una defensa y nada falla, esa prueba no sirve.

## Qué cambió con números

| Qué | Antes | Ahora | Cómo lo medí |
|---|---|---|---|
| Doce compras al mismo tiempo | pasaban 1 o 2 | pasan las 12 | En mi computador, con PostgreSQL |
| Tiempo hasta ver algo en la portada | 3,7 s | 1,3 s | Celular lento simulado, servidor local |
| Lo mismo en un producto | 2,9 s | 1,4 s | Igual |
| Preguntas nuevas que Santi responde sin IA | 46 de 74 | 58 de 74 | El mismo examen con el motor antiguo y el nuevo. El de 66 es posterior |
| Preguntas sobre las fichas que Santi responde sin IA | 324 de 602 | 602 de 602 | Pregunté cada dato de los 48 productos de dos formas |

## Lo que falta

- **Medir a Santi con la IA de verdad.** El comando está listo (`npm run santi -- --ia`), pero gasta cuota.
- **Probarla con gente y en celulares de verdad.** Los tiempos son de un celular simulado.
- **Que el servidor no se duerma.** Eso se arregla pagando un plan. Por ahora la tienda avisa y muestra la copia del catálogo.
