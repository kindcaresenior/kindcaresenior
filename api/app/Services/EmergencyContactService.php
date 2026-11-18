<?php

namespace App\Services;

use App\Enums\EmergencyContactType;
use App\Models\EmergencyContact;
use App\Models\Facility;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class EmergencyContactService
{
    /** @param  array<string, mixed>  $data  validated payload */
    public function create(User $actor, array $data): EmergencyContact
    {
        return EmergencyContact::create([
            ...$data,
            // Never taken from the payload.
            'facility_id' => $actor->facility_id,
        ])->refresh();
    }

    /**
     * @param  array<string, mixed>  $data  validated payload
     *
     * @throws ValidationException when a scheduled doctor would change type
     */
    public function update(EmergencyContact $contact, array $data): EmergencyContact
    {
        return DB::transaction(function () use ($contact, $data) {
            $this->lockFacility($contact);

            // The given model was loaded before the lock and may be stale.
            $contact = EmergencyContact::query()->whereKey($contact->id)->lockForUpdate()->firstOrFail();

            $staysDoctor = ($data['type'] ?? $contact->type->value) === EmergencyContactType::OnCallDoctor->value;

            if ($contact->type === EmergencyContactType::OnCallDoctor
                && ! $staysDoctor
                && $contact->hasCurrentOrUpcomingShifts()) {
                throw ValidationException::withMessages([
                    'type' => 'A doctor with current or upcoming on-call shifts cannot change type.',
                ]);
            }

            $contact->update($data);

            return $contact->refresh();
        });
    }

    /** @throws ConflictHttpException when the contact is still on the on-call list */
    public function delete(EmergencyContact $contact): void
    {
        DB::transaction(function () use ($contact) {
            $this->lockFacility($contact);

            if ($contact->hasCurrentOrUpcomingShifts()) {
                throw new ConflictHttpException('This contact has current or upcoming on-call shifts.');
            }

            $contact->delete();
        });
    }

    /** Serializes with on-call shift writes, which take the same lock. */
    private function lockFacility(EmergencyContact $contact): void
    {
        Facility::query()->whereKey($contact->facility_id)->lockForUpdate()->first();
    }
}
