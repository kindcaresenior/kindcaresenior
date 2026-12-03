<!doctype html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <title>Redefinição de senha</title>
</head>
<body>
    <p>Olá!</p>
    <p>Recebemos um pedido para redefinir a senha da sua conta.</p>
    <p><a href="{{ $url }}">Redefinir senha</a></p>
    <p>Este link expira em {{ $expiresIn }} minutos.</p>
    <p>Se você não fez esse pedido, pode ignorar este e-mail.</p>
    <p>{{ config('app.name') }}</p>
</body>
</html>
