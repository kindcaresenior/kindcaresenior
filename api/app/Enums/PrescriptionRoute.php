<?php

namespace App\Enums;

enum PrescriptionRoute: string
{
    case Oral = 'oral';
    case Ophthalmic = 'ophthalmic';
    case Subcutaneous = 'subcutaneous';
    case Intramuscular = 'intramuscular';
    case Intravenous = 'intravenous';
    case Topical = 'topical';
    case Inhalation = 'inhalation';
    case Nasal = 'nasal';
    case Intradermal = 'intradermal';
    case Sublingual = 'sublingual';
    case Buccal = 'buccal';
    case Otic = 'otic';
    case Rectal = 'rectal';
    case Vaginal = 'vaginal';
    case Transdermal = 'transdermal';
    case Other = 'other';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
