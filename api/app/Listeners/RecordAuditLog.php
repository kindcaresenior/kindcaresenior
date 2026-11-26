<?php

namespace App\Listeners;

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Models\AuditLog;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Queue\InteractsWithQueue;

class RecordAuditLog implements ShouldQueue
{
    use InteractsWithQueue;

    public function handle(RecordAccessed|RecordModified $event): void
    {
        AuditLog::create([
            'user_id' => $event->userId,
            'resident_id' => $event->residentId,
            'model_type' => $event->modelClass,
            'model_id' => $event->modelId,
            'action' => $event->action,
            'ip_address' => request()?->ip(),
        ]);
    }
}
