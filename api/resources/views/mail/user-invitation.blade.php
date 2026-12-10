@extends('mail.layout')

@section('title', 'Convite de acesso')

@section('content')
    <h1 style="margin: 0 0 16px; font-size: 24px; line-height: 32px;">Olá!</h1>
    <p style="margin: 0 0 20px; color: #3e4947; font-size: 16px; line-height: 24px;">
        Você foi convidado para acessar o {{ config('app.name') }}. Use o botão abaixo para criar a sua senha:
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        <tr>
            <td align="center">
                <table role="presentation" cellspacing="0" cellpadding="0">
                    <tr>
                        <td align="center" bgcolor="#004e47" style="border-radius: 8px;">
                            <a href="{{ $url }}" style="display: inline-block; padding: 14px 28px; border: 1px solid #004e47; border-radius: 8px; color: #ffffff; font-size: 16px; line-height: 24px; font-weight: bold; text-decoration: none;">Criar senha</a>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
    <p style="margin: 20px 0; color: #3e4947; font-size: 16px; line-height: 24px;">
        Este link expira em {{ $expiresIn }} horas e só pode ser usado uma vez.
    </p>
    <p style="margin: 0 0 20px; color: #4f5b59; font-size: 13px; line-height: 20px;">
        Se o botão não funcionar, copie este endereço e cole no navegador:<br>
        <a href="{{ $url }}" style="color: #004e47; overflow-wrap: anywhere; word-break: break-all;">{{ $url }}</a>
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        <tr>
            <td bgcolor="#fff1df" style="padding: 14px 16px; border-left: 4px solid #825100; border-radius: 0 8px 8px 0; color: #653e00; font-size: 14px; line-height: 21px;">
                <strong>Se você não esperava este convite, pode ignorar este e-mail.</strong> Nenhuma senha é criada sem o link.
            </td>
        </tr>
    </table>
@endsection
