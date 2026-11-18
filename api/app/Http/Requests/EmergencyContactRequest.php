<?php

namespace App\Http\Requests;

use App\Enums\EmergencyContactType;
use App\Enums\SosPriority;
use App\Models\EmergencyContact;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * Rules shared by create and update. On update, fields left out of the payload
 * keep their stored value, and rules depending on them read that value.
 */
abstract class EmergencyContactRequest extends FormRequest
{
    private const CRM_FORMAT = '/^\d{1,3}(\.?\d{3})*\/[A-Z]{2}$/';

    /** Mobile, landline, 0800 and short emergency numbers (192, 193). */
    private const PHONE_FORMAT = '/^\d{3,15}$/';

    /** Area code + number, with or without the country code. */
    private const WHATSAPP_FORMAT = '/^\d{10,13}$/';

    protected function prepareForValidation(): void
    {
        $normalized = [];

        foreach (['phone', 'whatsapp'] as $field) {
            if ($this->has($field) && (is_string($this->input($field)) || is_int($this->input($field)))) {
                $digits = preg_replace('/\D+/', '', (string) $this->input($field));
                $normalized[$field] = $digits === '' ? null : $digits;
            }
        }

        if (is_string($this->input('crm'))) {
            $normalized['crm'] = strtoupper(trim($this->input('crm')));
        }

        $sameAsPhone = $this->has('same_as_phone')
            ? $this->boolean('same_as_phone')
            : (bool) $this->contact()?->same_as_phone;
        $phone = array_key_exists('phone', $normalized) ? $normalized['phone'] : $this->contact()?->phone;

        if ($sameAsPhone && $phone !== null) {
            $normalized['whatsapp'] = $phone;
        }

        $this->merge($normalized);
    }

    public function rules(): array
    {
        $required = $this->contact() ? ['sometimes', 'required'] : ['required'];

        return [
            'type' => [...$required, Rule::enum(EmergencyContactType::class)],
            'name' => [...$required, 'string', 'max:255'],
            'crm' => [
                Rule::requiredIf(fn () => $this->effectiveType() === EmergencyContactType::OnCallDoctor->value
                    && blank($this->effective('crm'))),
                'nullable',
                'string',
                'max:20',
                'regex:'.self::CRM_FORMAT,
            ],
            'medical_specialty' => ['nullable', 'string', 'max:255'],
            'phone' => [...$required, 'string', 'regex:'.self::PHONE_FORMAT],
            'whatsapp' => ['nullable', 'string', 'regex:'.self::WHATSAPP_FORMAT],
            'same_as_phone' => ['sometimes', 'boolean'],
            'resident_id' => [
                Rule::requiredIf(fn () => $this->effectiveType() === EmergencyContactType::Family->value
                    && blank($this->effective('resident_id'))),
                'nullable',
                'integer',
                Rule::exists('residents', 'id')
                    ->where('facility_id', $this->user()->facility_id)
                    ->whereNull('deleted_at'),
            ],
            'sos_priority' => [...$required, 'integer', Rule::enum(SosPriority::class)],
            'email' => ['nullable', 'email', 'max:255'],
            'response_time_notes' => ['nullable', 'string', 'max:2000'],
            'contract_notes' => ['nullable', 'string', 'max:2000'],
            'operational_notes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public function messages(): array
    {
        return [
            'crm.regex' => 'The CRM must follow the format 142.890/SP.',
            'phone.regex' => 'The phone number must have between 3 and 15 digits.',
            'whatsapp.regex' => 'The WhatsApp number must have between 10 and 13 digits.',
            'resident_id.exists' => 'The selected resident does not belong to your facility.',
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty() || ! $this->priorityIsTaken()) {
                    return;
                }

                $validator->errors()->add('sos_priority', 'Another contact already has this SOS priority.');
            },
        ];
    }

    protected function contact(): ?EmergencyContact
    {
        $contact = $this->route('emergency_contact');

        return $contact instanceof EmergencyContact ? $contact : null;
    }

    /** Doctors rotate on the on-call list, so several can share a priority. */
    private function priorityIsTaken(): bool
    {
        $type = $this->effectiveType();

        if ($type === EmergencyContactType::OnCallDoctor->value) {
            return false;
        }

        $residentId = $this->effective('resident_id');

        return EmergencyContact::query()
            ->where('facility_id', $this->user()->facility_id)
            ->where('type', $type)
            ->where('sos_priority', $this->effective('sos_priority'))
            ->when(
                $residentId === null,
                fn ($query) => $query->whereNull('resident_id'),
                fn ($query) => $query->where('resident_id', $residentId)
            )
            ->when($this->contact(), fn ($query, $contact) => $query->whereKeyNot($contact->id))
            ->exists();
    }

    private function effectiveType(): mixed
    {
        return $this->effective('type');
    }

    /** The value this field will have once the request is saved. */
    private function effective(string $field): mixed
    {
        return $this->exists($field)
            ? $this->input($field)
            : $this->contact()?->getRawOriginal($field);
    }
}
