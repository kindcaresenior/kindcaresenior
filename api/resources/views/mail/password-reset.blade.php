@extends('mail.layout')

@section('title', 'Redefinição de senha')

@section('content')
    <h1 style="margin: 0 0 16px; font-size: 24px; line-height: 32px;">Olá!</h1>
    <p style="margin: 0 0 20px; color: #3e4947; font-size: 16px; line-height: 24px;">
        Recebemos um pedido para redefinir a senha da sua conta. Use o botão abaixo para criar uma nova senha:
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        <tr>
            <td align="center">
                <table role="presentation" cellspacing="0" cellpadding="0">
                    <tr>
                        <td align="center" bgcolor="#004e47" style="border-radius: 8px;">
                            <a href="{{ $url }}" style="display: inline-block; padding: 14px 28px; border: 1px solid #004e47; border-radius: 8px; color: #ffffff; font-size: 16px; line-height: 24px; font-weight: bold; text-decoration: none;">Redefinir senha</a>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
    <p style="margin: 20px 0; color: #3e4947; font-size: 16px; line-height: 24px;">
        Este link expira em {{ $expiresIn }} minutos.
    </p>
    <p style="margin: 0 0 20px; color: #4f5b59; font-size: 13px; line-height: 20px;">
        Se o botão não funcionar, copie este endereço e cole no navegador:<br>
        <a href="{{ $url }}" style="color: #004e47; overflow-wrap: anywhere; word-break: break-all;">{{ $url }}</a>
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        <tr>
            <td bgcolor="#fff1df" style="padding: 14px 16px; border-left: 4px solid #825100; border-radius: 0 8px 8px 0; color: #653e00; font-size: 14px; line-height: 21px;">
                <strong>Se você não fez esse pedido, pode ignorar este e-mail.</strong> Sua senha continua a mesma.
            </td>
        </tr>
    </table>
@endsection
