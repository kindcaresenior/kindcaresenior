<?php

namespace App\Events;

use Illuminate\Foundation\Events\Dispatchable;

final class RecordModified
{
    use Dispatchable;

    public function __construct(
        public string $modelClass,
        public ?string $modelId,
        public ?string $residentId,
        public ?string $userId,
        public string $action
    ) {}
}
