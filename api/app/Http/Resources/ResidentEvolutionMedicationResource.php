<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ResidentEvolutionMedicationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $scheduled = $this->resource['scheduled'];

        return [
            'period' => $this->resource['period']->toArray(),
            'scheduled' => [
                'administered' => $scheduled['administered'],
                'cancelled' => $scheduled['cancelled'],
                'not_administered' => $scheduled['not_administered'],
                'cancellations' => array_map(fn (array $cancellation) => [
                    'scheduled_at' => $cancellation['scheduled_at']->toISOString(),
                    'medication' => $cancellation['medication'],
                    'reason' => $cancellation['reason'],
                ], $scheduled['cancellations']),
            ],
            'as_needed' => $this->resource['as_needed'],
        ];
    }
}
