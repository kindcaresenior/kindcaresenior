<?php

namespace Database\Seeders;

use App\Models\AuditLog;
use App\Models\NursingNote;
use App\Models\Resident;
use App\Models\User;
use Illuminate\Database\Seeder;

class AuditLogSeeder extends Seeder
{
    public function run(): void
    {
        $nurse = User::whereHas('roles', fn ($q) => $q->where('name', 'nurse'))->first();
        $admin = User::whereHas('roles', fn ($q) => $q->where('name', 'admin'))->first();
        $activeResidents = Resident::where('status', 'active')->take(10)->get();
        $notes = NursingNote::latest()->take(10)->get();

        foreach ($notes as $note) {
            AuditLog::create([
                'user_id' => $nurse?->id ?? 1,
                'resident_id' => $note->resident_id,
                'model_type' => NursingNote::class,
                'model_id' => $note->id,
                'action' => 'create',
                'created_at' => $note->recorded_at ?? now()->subMinutes(rand(1, 60)),
            ]);
        }

        foreach ($activeResidents as $resident) {
            AuditLog::create([
                'user_id' => $admin?->id ?? 1,
                'resident_id' => $resident->id,
                'model_type' => Resident::class,
                'model_id' => $resident->id,
                'action' => 'update',
                'created_at' => now()->subHours(rand(1, 24)),
            ]);
        }
    }
}
