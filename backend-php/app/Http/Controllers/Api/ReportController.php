<?php

namespace App\Http\Controllers\Api;

use App\Exports\ProductsExport;
use App\Http\Controllers\Controller;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ReportController extends Controller
{
    /** GET /api/reports/products: el inventario en Excel. */
    public function exportProducts(): BinaryFileResponse
    {
        return Excel::download(new ProductsExport, 'Inventario_iStore.xlsx');
    }
}
