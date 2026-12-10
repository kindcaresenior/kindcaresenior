<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

class TermsRevisionMismatch extends RuntimeException
{
    public function __construct(private readonly string $field, string $message)
    {
        parent::__construct($message);
    }

    public function render(): JsonResponse
    {
        return response()->json([
            'message' => $this->getMessage(),
            'code' => 'terms_revision_mismatch',
            'errors' => [$this->field => [$this->getMessage()]],
        ], 422);
    }
}
