<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\Chatbot\Temas;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;

/** Las cifras del panel: ventas y qué le preguntan a Santi. Las del stock las saca la tienda de la lista de productos. */
class DashboardController extends Controller
{
    private const DAYS = ['Dom', 'Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab'];

    /** GET /api/estadisticas: lo vendido desde el principio. */
    public function index(): JsonResponse
    {
        $paid = Order::whereIn('status', Order::PAID_STATUSES);

        return response()->json([
            'kpis' => [
                'total_revenue' => (int) $paid->sum('total'),
                'total_orders' => $paid->count(),
            ],
        ]);
    }

    /**
     * GET /api/admin/stats/sales-trend: lo vendido en cada uno de los últimos siete días, con hoy al final.
     *
     * Los días son los de Chile. El servidor usa otra hora, y con esa lo vendido de noche aparecería al día siguiente.
     */
    public function salesTrend(): JsonResponse
    {
        $from = CarbonImmutable::now(Order::TIMEZONE)->startOfDay()->subDays(6);

        $sales = Order::whereIn('status', Order::PAID_STATUSES)
            ->whereRaw('COALESCE(paid_at, created_at) >= ?', [$from->utc()])
            ->get(['total', 'paid_at', 'created_at'])
            ->groupBy(fn (Order $order) => ($order->paid_at ?? $order->created_at)->timezone(Order::TIMEZONE)->toDateString())
            ->map->sum('total');

        return response()->json(array_map(function (int $offset) use ($from, $sales): array {
            $day = $from->addDays($offset);

            return [
                'dia' => self::DAYS[$day->dayOfWeek],
                'fecha' => $day->format('d/m'),
                'ingresos' => $sales->get($day->toDateString(), 0),
            ];
        }, range(0, 6)));
    }

    /** GET /api/admin/stats/santi: de qué le hablaron a Santi en los últimos 30 días, sin lo que escribió nadie. */
    public function santiTopics(): JsonResponse
    {
        return response()->json(['data' => Temas::delMes()]);
    }
}
