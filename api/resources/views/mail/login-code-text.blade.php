Olá!

Use este código para concluir a entrada na sua conta: {{ $code }}

@if ($resent)
Use apenas este código. O prazo de {{ $expiresIn }} minutos continua valendo desde o primeiro pedido.
@else
O código vale por {{ $expiresIn }} minutos a partir do pedido.
@endif
Guarde o código para você.

Se você não tentou entrar, troque sua senha. Use Configurações ou a opção “Esqueci minha senha” na tela de login.

Equipe {!! config('app.name') !!}

Esta é uma mensagem automática. Por favor, não responda a este e-mail.
© {{ now()->year }} {!! config('app.name') !!}
