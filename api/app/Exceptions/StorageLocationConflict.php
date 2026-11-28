<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

class StorageLocationConflict extends RuntimeException
{
    public const HAS_MEDICATIONS = 'STORAGE_LOCATION_HAS_MEDICATIONS';

    public const LAST_ACTIVE = 'STORAGE_LOCATION_LAST_ACTIVE';

    private function __construct(
        public readonly string $errorCode,
        string $message,
        public readonly ?int $linkedMedicationsCount = null,
    ) {
        parent::__construct($message);
    }

    public static function hasMedications(int $count): self
    {
        return new self(
            self::HAS_MEDICATIONS,
            'The storage location has linked medications. Move them to another storage location first.',
            $count,
        );
    }

    public static function lastActive(): self
    {
        return new self(
            self::LAST_ACTIVE,
            'The facility must keep at least one active storage location.',
        );
    }

    public function render(): JsonResponse
    {
        return response()->json(array_filter([
            'code' => $this->errorCode,
            'message' => $this->getMessage(),
            'linked_medications_count' => $this->linkedMedicationsCount,
        ], fn ($value) => $value !== null), 409);
    }
}
