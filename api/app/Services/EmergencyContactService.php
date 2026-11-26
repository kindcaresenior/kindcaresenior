<?php

namespace App\Services;

use App\Enums\EmergencyContactType;
use App\Enums\ResidentStatus;
use App\Models\EmergencyContact;
use App\Models\Facility;
use App\Models\Resident;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class EmergencyContactService
{
    private const RESIDENT_CONTACTS_LIMIT = 20;

    /**
     * Active residents of the actor's facility with a contact to call: the
     * one on their record or one linked to them.
     *
     * @return Collection<int, Resident>
     */
    public function residentContacts(User $actor, ?string $search = null): Collection
    {
        if ($actor->facility_id === null) {
            return new Collection;
        }

        $linked = EmergencyContact::query()
            ->where('facility_id', $actor->facility_id)
            ->whereNotNull('resident_id')
            ->select('resident_id');

        return Resident::query()
            ->where('facility_id', $actor->facility_id)
            ->where('status', ResidentStatus::Active->value)
            ->where(fn ($query) => $query
                ->where(fn ($primary) => $primary
                    ->where('emergency_contact_name', '<>', '')
                    ->where('emergency_contact_phone', '<>', ''))
                ->orWhereIn('id', $linked))
            ->when($search, fn ($query, $term) => $query
                ->where('name', 'like', '%'.addcslashes($term, '%_\\').'%'))
            ->orderBy('name')
            ->limit(self::RESIDENT_CONTACTS_LIMIT)
            ->get(['id', 'name', 'room', 'birth_date', 'emergency_contact_name', 'emergency_contact_phone']);
    }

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
