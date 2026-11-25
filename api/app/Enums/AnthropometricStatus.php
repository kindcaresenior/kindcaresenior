<?php

namespace App\Enums;

enum AnthropometricStatus: string
{
    case Valid = 'valid';
    case EnteredInError = 'entered_in_error';
}
