<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class AvatarService
{
    public function store(UploadedFile $file): string
    {
        $filename = Str::uuid()->toString().'.'.$file->getClientOriginalExtension();

        $file->storeAs('', $filename, 'avatars');

        return $filename;
    }

    public function delete(?string $filename): void
    {
        if ($filename) {
            Storage::disk('avatars')->delete($filename);
        }
    }

    public function url(?string $filename): ?string
    {
        if (! $filename) {
            return null;
        }

        if (Str::startsWith($filename, ['http://', 'https://', '/'])) {
            return $filename;
        }

        return asset('images/avatar/'.$filename);
    }
}
