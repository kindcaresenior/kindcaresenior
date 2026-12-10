<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\DashboardSummaryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardSummaryController extends Controller
{
    public function index(Request $request, DashboardSummaryService $summary): JsonResponse
    {
        $user = $request->user();

        $this->authorize('dashboard.view');

        return response()->json(['data' => $summary->forUser($user)]);
    }
}
