<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\AcceptTermsRequest;
use App\Services\TermsService;
use Illuminate\Http\JsonResponse;

class TermsController extends Controller
{
    public function __construct(private readonly TermsService $terms) {}

    /**
     * Revision and state of the Terms shipped with this version. Public:
     * visitors read the same revision the acceptance records.
     */
    public function show(): JsonResponse
    {
        return response()->json([
            'revision' => $this->terms->currentRevision(),
            'final' => $this->terms->isFinal(),
        ])->header('Cache-Control', 'no-store');
    }

    public function accept(AcceptTermsRequest $request): JsonResponse
    {
        $acceptance = $this->terms->accept(
            $request->user(),
            $request->validated('revision'),
            $request->validated('locale'),
            $request->validated('content_hash'),
            $request,
        );

        return response()->json([
            'message' => 'Terms accepted.',
            'revision' => $acceptance->terms_revision->format('Y-m-d'),
            'accepted_at' => $acceptance->accepted_at->toIso8601String(),
        ]);
    }
}
