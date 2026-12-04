@extends('mail.layout')

@section('title', 'Código de verificação')

@section('content')
    <h1 style="margin: 0 0 16px; font-size: 24px; line-height: 32px;">Olá!</h1>
    <p style="margin: 0 0 20px; color: #3e4947; font-size: 16px; line-height: 24px;">
        Use este código para concluir a entrada na sua conta:
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        <tr>
            <td align="center" bgcolor="#f3f4f3" style="padding: 22px 12px; border: 1px solid #bec9c6; border-radius: 8px;">
                <span style="color: #004e47; font-family: Arial, sans-serif; font-size: 36px; line-height: 44px; font-weight: bold; letter-spacing: 0.18em;">{{ $code }}</span>
            </td>
        </tr>
    </table>
    <p style="margin: 20px 0; color: #3e4947; font-size: 16px; line-height: 24px;">
        @if ($resent)
            Use apenas este código. O prazo de {{ $expiresIn }} minutos continua valendo desde o primeiro pedido.
        @else
            O código vale por {{ $expiresIn }} minutos a partir do pedido.
        @endif
        Guarde o código para você.
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        <tr>
            <td bgcolor="#fff1df" style="padding: 14px 16px; border-left: 4px solid #825100; border-radius: 0 8px 8px 0; color: #653e00; font-size: 14px; line-height: 21px;">
                <strong>Se você não tentou entrar, troque sua senha.</strong> Use Configurações ou a opção “Esqueci minha senha” na tela de login.
            </td>
        </tr>
    </table>
@endsection
