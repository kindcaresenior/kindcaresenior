<?php

namespace App\Exceptions;

use Illuminate\Http\Exceptions\HttpResponseException;

class TemporaryPasswordExpired extends HttpResponseException
{
    public function __construct(int $status = 422)
    {
        parent::__construct(response()->json([
            'message' => 'The temporary password has expired. Ask an administrator for a new password.',
            'code' => 'temporary_password_expired',
        ], $status));
    }
}
