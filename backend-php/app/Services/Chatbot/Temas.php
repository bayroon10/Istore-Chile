<?php

namespace App\Services\Chatbot;

use App\Models\Order;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Cuenta de qué le hablan a Santi, para que la tienda sepa qué le piden y qué le falta vender.
 *
 * Guarda el día, un tema de esta lista y cuántas veces salió. Nunca lo que la persona escribió ni quién era: la lista es
 * cerrada para que no se pueda colar un dato personal como si fuera un tema.
 */
final class Temas
{
    public const OTRO = 'Otra cosa';

    /** Vale el primero que calza, así que lo más específico va antes. */
    private const TEMAS = [
        'Pedidos' => '\b(mi|mis|un|el|los)\s+(pedidos?|compras?|[oó]rden(es)?)\b|seguimiento',
        'Envíos y retiro' => 'env[ií]o|env[ií]an|despach|retir[oa]|a domicilio',
        'Pagos' => '\bpag(o|os|ar|a|an)\b|cuotas|tarjeta de (cr[eé]dito|d[eé]bito)|transferencia|boleta|factura',
        'Garantía y cambios' => 'garant[ií]a|devoluci|devolver|cambiarlo|reembolso',
        'Relojes' => 'smart ?watch|reloj',
        'Tablets' => '\btablets?\b|\bipad',
        'Celulares' => 'celular|smart ?phone|iphone|tel[eé]fono',
        'Impresoras' => 'impresora',
        'Televisores' => 'televis|\btv\b|smart ?tv',
        'Consolas' => 'consola|play ?station|\bps[45]\b|xbox|nintendo',
        'Parlantes' => 'parlante|barra de sonido',
        'Sillas' => '\bsillas?\b',
        'Internet en casa' => 'router|\bwi-?fi\b',
        'Micrófonos' => 'micr[oó]fono',
        'Audífonos' => 'aud[ií]fono|auricular|headset|\bbuds\b|airpods|wh-?1000',
        'Notebooks' => 'notebook|laptop|port[aá]til|macbook|thinkpad|computador',
        'Monitores' => 'monitor|pantalla',
        'Teclados' => 'teclado',
        'Mouse' => '\bmouses?\b|rat[oó]n',
        'Cámaras' => 'c[aá]mara|webcam',
        'Tarjetas gráficas' => 'tarjetas? (gr[aá]fica|de video)|\b(gpu|rtx|radeon)\b',
        'Procesadores' => 'procesador|\bcpu\b|ryzen',
        'Memoria y discos' => '\b(ram|ssd|nvme)\b|disco|almacenamiento',
        'Otros componentes' => 'placa madre|fuente de poder|disipador|componente',
        'Setups' => 'setup|escritorio',
    ];

    /**
     * Suma uno al tema de esta pregunta. Si no nombra ninguno, como «¿y el más barato?», vale el de la anterior.
     *
     * @param list<array{role: string, text: string}> $history
     */
    public static function contar(string $message, array $history, AgentResult $result): void
    {
        $column = match (true) {
            $result->resultType !== AgentResult::RESULT_TYPE_OK => 'failed',
            $result->foundNothing => 'not_found',
            default => 'answered',
        };
        $previous = array_column(array_filter($history, fn (array $turn): bool => $turn['role'] === 'user'), 'text');

        // Suma dentro de la misma orden: dos preguntas a la vez no se pisan.
        DB::table('santi_topics')->upsert(
            [['day' => now(Order::TIMEZONE)->toDateString(), 'topic' => self::de([$message, ...array_reverse($previous)]), $column => 1]],
            ['day', 'topic'],
            [$column => DB::raw("santi_topics.{$column} + 1")],
        );
    }

    /**
     * Lo de los últimos días, con lo más preguntado primero.
     *
     * @return Collection<int, object{topic: string, answered: int, not_found: int, failed: int}>
     */
    public static function delMes(): Collection
    {
        $column = fn (string $name): string => "CAST(SUM({$name}) AS INTEGER) AS {$name}";

        return DB::table('santi_topics')
            ->where('day', '>', now(Order::TIMEZONE)->subDays(30)->toDateString())
            ->groupBy('topic')
            ->selectRaw("topic, {$column('answered')}, {$column('not_found')}, {$column('failed')}")
            ->orderByRaw('SUM(answered + not_found + failed) DESC')
            ->orderBy('topic')
            ->get();
    }

    /** @param list<string> $texts */
    private static function de(array $texts): string
    {
        foreach ($texts as $text) {
            foreach (self::TEMAS as $topic => $pattern) {
                if (preg_match("/{$pattern}/iu", $text) === 1) {
                    return $topic;
                }
            }
        }

        return self::OTRO;
    }
}
