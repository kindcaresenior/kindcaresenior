<?php

namespace App\Http\Controllers\Api;

use App\Events\RecordAccessed;
use App\Http\Controllers\Controller;
use App\Http\Resources\MedicationStockAlertResource;
use App\Models\MedicationStockAlert;
use App\Policies\MedicationPolicy;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MedicationStockAlertController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! app(MedicationPolicy::class)->viewAny($user)) {
            abort(403);
        }

        $request->validate([
            'status' => ['nullable', 'in:active,resolved'],
        ]);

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
