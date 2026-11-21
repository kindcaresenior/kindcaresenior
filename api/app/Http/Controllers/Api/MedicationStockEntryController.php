<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreStockEntryRequest;
use App\Http\Resources\MedicationResource;
use App\Models\Medication;
use App\Services\MedicationStockService;
use Illuminate\Http\JsonResponse;

class MedicationStockEntryController extends Controller
{
    public function store(StoreStockEntryRequest $request, Medication $medication, MedicationStockService $stock): JsonResponse
    {
        return (new MedicationResource($stock->addEntry($medication, $request->validated(), $request->user())))
            ->response()->setStatusCode(201);
    }
}
