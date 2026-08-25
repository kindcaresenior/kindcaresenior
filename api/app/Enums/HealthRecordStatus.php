<?php

namespace App\Enums;

enum HealthRecordStatus: string
{
    case Ativo = 'ativo';
    case Resolvido = 'resolvido';
    case EmAcompanhamento = 'em acompanhamento';
}
