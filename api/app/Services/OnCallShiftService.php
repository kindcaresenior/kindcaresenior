<?php

namespace App\Services;

use App\Enums\EmergencyContactType;
use App\Models\EmergencyContact;
use App\Models\Facility;
use App\Models\OnCallShift;
use App\Models\User;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class OnCallShiftService
{
    private const MAX_DAYS = 7;

    /**
     * @param  array<string, mixed>  $data  validated payload
     *
     * @throws ValidationException when the period is invalid or overlaps another
     */
    public function create(User $actor, array $data): OnCallShift
    {
        return DB::transaction(function () use ($actor, $data) {
            $this->lockFacility($actor->facility_id);

            return $this->createOne($actor, $data);
        });
    }

    /**
     * All or nothing: each saved period is seen by the overlap check of the
     * next ones, and any failure rolls the whole list back.
     *
     * @param  list<array<string, mixed>>  $shifts  validated payload items
     * @return Collection<int, OnCallShift>
     *
     * @throws ValidationException when a period is invalid or overlaps another
     */
    public function createMany(User $actor, array $shifts): Collection
    {
        return DB::transaction(function () use ($actor, $shifts) {
            $this->lockFacility($actor->facility_id);

            $created = new Collection;

            foreach (array_values($shifts) as $index => $data) {
                $created->push($this->createOne($actor, $data, "shifts.{$index}."));
            }

            return $created;
        });
    }

    /**
     * @param  array<string, mixed>  $data  validated payload
     *
     * @throws ValidationException when the result is invalid or overlaps another
     */
    public function update(OnCallShift $shift, array $data): OnCallShift
    {
        return DB::transaction(function () use ($shift, $data) {
            $this->lockFacility($shift->facility_id);

            // The given model was loaded before the lock and may be stale.
            $shift = OnCallShift::query()->whereKey($shift->id)->lockForUpdate()->firstOrFail();

            $startsAt = isset($data['starts_at']) ? $this->parse($data['starts_at']) : $shift->starts_at->toImmutable();
            $endsAt = isset($data['ends_at']) ? $this->parse($data['ends_at']) : $shift->ends_at->toImmutable();

            // A finished shift may keep a doctor who has since been removed.
            if (isset($data['emergency_contact_id'])
                || $endsAt->format('Y-m-d H:i:s') > OnCallShift::localTime(now())) {
                $this->assertActiveDoctor(
                    $shift->facility_id,
                    (int) ($data['emergency_contact_id'] ?? $shift->emergency_contact_id),
                );
            }

            $this->assertValidPeriod($shift->facility_id, $startsAt, $endsAt, '', $shift->id);

            $shift->update([
                ...$data,
                'starts_at' => $startsAt,
                'ends_at' => $endsAt,
            ]);

            return $shift->refresh();
        });
    }

    public function delete(OnCallShift $shift): void
    {
        $shift->delete();
    }

    /** The period running at `$at`, in the facility's local time. */
    public function current(int $facilityId, CarbonInterface $at): ?OnCallShift
    {
        $now = OnCallShift::localTime($at);

        return OnCallShift::query()
            ->with('emergencyContact')
            ->where('facility_id', $facilityId)
            ->where('starts_at', '<=', $now)
            ->where('ends_at', '>', $now)
            ->first();
    }

    /** @param  array<string, mixed>  $data */
    private function createOne(User $actor, array $data, string $errorPrefix = ''): OnCallShift
    {
        $startsAt = $this->parse($data['starts_at']);
        $endsAt = $this->parse($data['ends_at']);

        $this->assertActiveDoctor($actor->facility_id, (int) $data['emergency_contact_id'], $errorPrefix);
        $this->assertValidPeriod($actor->facility_id, $startsAt, $endsAt, $errorPrefix);

        return OnCallShift::create([
            'emergency_contact_id' => $data['emergency_contact_id'],
            'user_id' => $data['user_id'] ?? null,
            'starts_at' => $startsAt,
            'ends_at' => $endsAt,
            // Never taken from the payload.
            'facility_id' => $actor->facility_id,
        ]);
    }

    /**
     * Repeats the request validation under the facility lock: the contact may
     * have been deleted or changed type while this write waited for it.
     */
    private function assertActiveDoctor(int $facilityId, int $contactId, string $errorPrefix = ''): void
    {
        $isActiveDoctor = EmergencyContact::query()
            ->whereKey($contactId)
            ->where('facility_id', $facilityId)
            ->where('type', EmergencyContactType::OnCallDoctor->value)
            ->exists();

        if (! $isActiveDoctor) {
            throw ValidationException::withMessages([
                "{$errorPrefix}emergency_contact_id" => 'The selected doctor is not an on-call contact of your facility.',
            ]);
        }
    }

    private function assertValidPeriod(
        int $facilityId,
        CarbonImmutable $startsAt,
        CarbonImmutable $endsAt,
        string $errorPrefix,
        ?int $ignoreId = null,
    ): void {
        if ($endsAt->lessThanOrEqualTo($startsAt)) {
            throw ValidationException::withMessages([
                "{$errorPrefix}ends_at" => 'The end must be after the start.',
            ]);
        }

        if ($endsAt->greaterThan($startsAt->addDays(self::MAX_DAYS))) {
            throw ValidationException::withMessages([
                "{$errorPrefix}ends_at" => 'An on-call period cannot exceed '.self::MAX_DAYS.' days.',
            ]);
        }

        $overlaps = OnCallShift::query()
            ->where('facility_id', $facilityId)
            ->when($ignoreId, fn ($query) => $query->whereKeyNot($ignoreId))
            ->where('starts_at', '<', $endsAt->format('Y-m-d H:i:s'))
            ->where('ends_at', '>', $startsAt->format('Y-m-d H:i:s'))
            ->exists();

        if ($overlaps) {
            throw ValidationException::withMessages([
                "{$errorPrefix}starts_at" => 'This period overlaps another on-call shift.',
            ]);
        }
    }

    /** Wall-clock value: no timezone conversion happens here. */
    private function parse(string $value): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('Y-m-d H:i', $value)->startOfMinute();
    }

    /** Serializes writes, so concurrent requests cannot save overlapping periods. */
    private function lockFacility(int $facilityId): void
    {
        Facility::query()->whereKey($facilityId)->lockForUpdate()->first();
    }
}
