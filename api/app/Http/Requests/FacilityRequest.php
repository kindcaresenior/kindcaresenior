<?php

namespace App\Http\Requests;

use App\Rules\Cnpj;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\DB;

abstract class FacilityRequest extends FormRequest
{
    public static function duplicateCnpjMessage(): string
    {
        return trans('validation.unique', ['attribute' => 'cnpj']);
    }

    protected function prepareForValidation(): void
    {
        $cnpj = $this->input('cnpj');
        if (is_string($cnpj)) {
            $trimmed = trim($cnpj);
            if ($trimmed === '') {
                $this->merge(['cnpj' => null]);

                return;
            }

            $normalized = Cnpj::normalize($trimmed);
            // A nullable rule skips empty strings: keep the raw value when it
            // has no A-Z0-9 so Cnpj rejects it instead of clearing the field.
            $this->merge(['cnpj' => $normalized === '' ? $trimmed : $normalized]);
        }
    }

    protected function uniqueCnpj(?int $facilityId = null): Closure
    {
        return function (string $attribute, string $value, Closure $fail) use ($facilityId): void {
            // Existing records can still contain punctuation from older forms.
            // Compare normalized values in PHP so the rule behaves the same on
            // MySQL and SQLite (no REGEXP_REPLACE dependency).
            $found = DB::table('facilities')
                ->when($facilityId !== null, fn ($query) => $query->where('id', '!=', $facilityId))
                ->whereNotNull('cnpj')
                ->pluck('cnpj')
                ->contains(fn ($candidate) => Cnpj::normalize((string) $candidate) === $value);

            if ($found) {
                $fail(self::duplicateCnpjMessage());
            }
        };
    }
}
