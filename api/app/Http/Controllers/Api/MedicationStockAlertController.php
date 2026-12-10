<?php

namespace App\Http\Controllers\Api;

use App\Events\RecordAccessed;
use App\Http\Controllers\Controller;
use App\Http\Requests\IndexMedicationStockAlertRequest;
use App\Http\Resources\MedicationStockAlertResource;
use App\Models\MedicationStockAlert;
use Illuminate\Http\JsonResponse;

class MedicationStockAlertController extends Controller
{
    public function index(IndexMedicationStockAlertRequest $request): JsonResponse
    {
        $user = $request->user();

        $query = MedicationStockAlert::with(['medication', 'facility'])
            ->where('facility_id', $user->facility_id);

        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        $alerts = $query->latest('triggered_at')->get();

        RecordAccessed::dispatch(
            MedicationStockAlert::class,
            null,
            null,
            $user->id,
            'view'
        );

        return MedicationStockAlertResource::collection($alerts)->response();
    }
}
