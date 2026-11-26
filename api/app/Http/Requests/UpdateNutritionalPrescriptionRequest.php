<?php

namespace App\Http\Requests;

use App\Models\NutritionalPrescription;
use App\Policies\NutritionalPrescriptionPolicy;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdateNutritionalPrescriptionRequest extends FormRequest
{
    public function authorize(): bool
    {
        $prescription = $this->route('nutritional_prescription');

        return $prescription instanceof NutritionalPrescription
            && app(NutritionalPrescriptionPolicy::class)->update($this->user(), $prescription);
    }

    public function validationData(): array
    {
        return $this->isJson() ? $this->json()->all() : $this->request->all();
    }

    public function rules(): array
    {
        return [
            'is_active' => [
                'sometimes',
                'required',
                function (string $attribute, mixed $value, Closure $fail): void {
                    if ($value !== false) {
                        $fail('The is active field must be false.');
                    }
                },
            ],
            'notes' => ['sometimes', 'nullable', 'string'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $fields = array_keys($validator->getData());
                if ($fields === []) {
                    $validator->errors()->add('prescription', 'Provide is_active or notes to update the prescription.');
                }

                foreach (array_diff($fields, ['is_active', 'notes']) as $field) {
                    $validator->errors()->add((string) $field, 'This field is not allowed.');
                }
            },
        ];
    }
}
