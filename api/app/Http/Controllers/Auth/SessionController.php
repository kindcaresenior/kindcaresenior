<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Resources\SessionResource;
use App\Services\SessionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class SessionController extends Controller
{
    public function __construct(private readonly SessionService $sessions) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        return SessionResource::collection($this->sessions->active($request->user()));
    }

    public function destroy(Request $request, string $session): JsonResponse
    {
        // Also refuses digits beyond the integer range, which cannot be an id.
        $id = filter_var($session, FILTER_VALIDATE_INT);
        abort_if($id === false, 404, 'Resource not found.');

        $this->sessions->end($request->user(), $id);

        return response()->json(['message' => 'Session ended.']);
    }

    public function destroyOthers(Request $request): JsonResponse
    {
        $this->sessions->endOthers($request->user());

        return response()->json(['message' => 'Other sessions ended.']);
    }
}
