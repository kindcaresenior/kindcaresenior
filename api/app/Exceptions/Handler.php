<?php

namespace App\Exceptions;

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Exceptions\Handler as HandlerBase;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

class Handler extends HandlerBase
{
    /**
     * Render an exception into an HTTP response.
     */
    public function render(Request $request, \Throwable $exception): Response
    {
        // Authorization exception (403 Policy failure)
        if ($exception instanceof AuthorizationException) {
            return new JsonResponse([
                'message' => 'This operation is not authorized.',
            ], 403);
        }

        // Authentication exception (401 - invalid or missing token)
        if ($exception instanceof AuthenticationException) {
            return new JsonResponse([
                'message' => 'Unauthenticated.',
            ], 401);
        }

        // Model not found (404)
        if ($exception instanceof ModelNotFoundException) {
            return new JsonResponse([
                'message' => 'Resource not found.',
            ], 404);
        }

        // Resource not found via route (404)
        if ($exception instanceof NotFoundHttpException) {
            return new JsonResponse([
                'message' => 'Resource not found.',
            ], 404);
        }

        // Fallback to the default handler for unexpected errors
        return parent::render($request, $exception);
    }
}
