<?php

namespace App\Exceptions;

use Illuminate\Foundation\Exceptions\Handler as HandlerBase;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class Handler extends HandlerBase
{
    /**
     * Render an exception into an HTTP response.
     */
    public function render(Request $request, \Throwable $exception): \Illuminate\Http\Response
    {
        // Authorization exception (403 Policy failure)
        if ($exception instanceof AuthorizationException) {
            return new JsonResponse([
                'message' => 'Sua operação não é autorizada.',
            ], 403);
        }

        // Authentication exception (401 - token inválido ou ausente)
        if ($exception instanceof AuthenticationException) {
            return new JsonResponse([
                'message' => 'Não autenticado.',
            ], 401);
        }

        // Model not found (404)
        if ($exception instanceof ModelNotFoundException) {
            return new JsonResponse([
                'message' => 'Recurso não encontrado.',
            ], 404);
        }

        // Resource not found via route (404)
        if ($exception instanceof NotFoundHttpException) {
            return new JsonResponse([
                'message' => 'Recurso não encontrado.',
            ], 404);
        }

        // Fallback para o handler padrão em caso de erro inesperado
        return parent::render($request, $exception);
    }
