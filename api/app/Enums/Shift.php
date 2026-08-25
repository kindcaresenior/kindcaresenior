<?php

namespace App\Enums;

enum Shift: string
{
    case Morning = 'manhã';
    case Afternoon = 'tarde';
    case Night = 'noite';
}