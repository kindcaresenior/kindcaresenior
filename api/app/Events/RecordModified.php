<?php

namespace App\Events;

use Illuminate\Foundation\Events\Dispatchable;

class RecordModified
{
    use Dispatchable;

    public function __construct(
        public string $modelClass,
        public int|string|null $modelId,
        public int|string $residentId,
        public int|string $userId,
        public string $action,
    ) {}
}
