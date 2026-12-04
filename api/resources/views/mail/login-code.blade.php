<!doctype html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <title>Código de acesso</title>
</head>
<body>
    <p>Olá!</p>
    <p>Use este código para concluir a entrada na sua conta:</p>
    <p style="font-size: 28px; font-weight: bold; letter-spacing: 4px;">{{ $code }}</p>
    <p>Ele vale por {{ $expiresIn }} minutos a partir do pedido. Não o informe a ninguém.</p>
    <p>Se você não tentou entrar, alguém sabe a sua senha: troque-a agora, em Configurações ou por "Esqueci minha senha" na tela de login.</p>
    <p>{{ config('app.name') }}</p>
</body>
</html>
