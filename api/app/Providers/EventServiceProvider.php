<?php

namespace App\Providers;

use App\Events\RecordAccessed;
use App\Events\RecordModified;
use App\Listeners\RecordAuditLog;
use Illuminate\Foundation\Support\Providers\EventServiceProvider as BaseEventServiceProvider;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\ServiceProvider;

class EventServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        BaseEventServiceProvider::disableEventDiscovery();
    }

    public function boot(): void
    {
        Event::listen(RecordAccessed::class, RecordAuditLog::class);
        Event::listen(RecordModified::class, RecordAuditLog::class);
    }
}
