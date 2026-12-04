<!doctype html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Código de verificação · {{ config('app.name') }}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f9f9f8; color: #1a1c1c; font-family: 'Nunito Sans', Arial, sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f9f9f8">
        <tr>
            <td align="center" style="padding: 32px 16px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; margin: 0 auto;">
                    <tr>
                        <td style="background-color: #ffffff; border: 1px solid #eeeeed; border-top: 4px solid #004e47; border-radius: 8px; box-shadow: 0 2px 5px rgba(26, 28, 28, 0.06);">
                            <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                                <tr>
                                    <td style="padding: 24px; border-bottom: 1px solid #eeeeed;">
                                        <table role="presentation" cellspacing="0" cellpadding="0">
                                            <tr>
                                                @isset($message)
                                                    <td style="padding-right: 12px;">
                                                        <img src="{{ $message->embed(resource_path('views/mail/kindcare-logo.png')) }}" width="40" height="40" alt="" style="display: block; border: 0; border-radius: 8px;">
                                                    </td>
                                                @endisset
                                                <td style="color: #004e47; font-size: 24px; line-height: 32px; font-weight: bold; overflow-wrap: anywhere;">
                                                    {{ config('app.name') }}
                                                </td>
                                            </tr>
                                        </table>
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding: 28px 24px;">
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
                                        <p style="margin: 24px 0 0; padding-top: 16px; border-top: 1px solid #eeeeed; font-size: 14px; line-height: 20px; font-weight: bold;">
                                            Equipe {{ config('app.name') }}
                                        </p>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    <tr>
                        <td align="center" style="padding: 20px 12px 0; color: #4f5b59; font-size: 13px; line-height: 20px;">
                            <p style="margin: 0 0 4px;">Esta é uma mensagem automática. Por favor, não responda a este e-mail.</p>
                            <p style="margin: 0;">&copy; {{ now()->year }} {{ config('app.name') }}</p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
