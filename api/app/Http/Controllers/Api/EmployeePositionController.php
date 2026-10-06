<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreEmployeePositionRequest;
use App\Http\Requests\UpdateEmployeePositionRequest;
use App\Http\Resources\EmployeePositionResource;
use App\Models\EmployeePosition;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class EmployeePositionController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $this->authorize('viewAny', EmployeePosition::class);

        $positions = EmployeePosition::query()
            ->when($request->boolean('active'), fn ($query) => $query->where('status', 'active'))
            ->orderBy('name')
            ->get();

        return EmployeePositionResource::collection($positions);
    }

    public function store(StoreEmployeePositionRequest $request): JsonResponse
    {
        $this->authorize('create', EmployeePosition::class);

        $position = EmployeePosition::create($request->validated());

        return EmployeePositionResource::make($position->refresh())->response()->setStatusCode(201);
    }

    public function show(EmployeePosition $employeePosition): EmployeePositionResource
    {
        $this->authorize('view', $employeePosition);

        return EmployeePositionResource::make($employeePosition);
    }

    public function update(UpdateEmployeePositionRequest $request, EmployeePosition $employeePosition): EmployeePositionResource
    {
        $this->authorize('update', $employeePosition);

        $employeePosition->update($request->validated());

        return EmployeePositionResource::make($employeePosition->refresh());
    }

    public function destroy(EmployeePosition $employeePosition): JsonResponse
    {
        $this->authorize('delete', $employeePosition);

        $employeePosition->update(['status' => 'inactive']);

        return response()->json([
            'message' => 'Position deactivated.',
            'id' => $employeePosition->id,
        ]);
    }
}
