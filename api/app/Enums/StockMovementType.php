<?php

namespace App\Enums;

enum StockMovementType: string
{
    case OpeningBalance = 'opening_balance';
    case Entry = 'entry';
    case InitialEntry = 'initial_entry';
    case Adjustment = 'adjustment';
    case DoseDeduction = 'dose_deduction';
    case UnitChange = 'unit_change';
}
