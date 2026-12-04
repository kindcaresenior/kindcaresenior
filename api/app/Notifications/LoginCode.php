<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use SensitiveParameter;

class LoginCode extends Notification implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable;

    private bool $resent = false;

    public function __construct(
        #[SensitiveParameter] private readonly string $code,
        private readonly int $expiresIn,
        bool $resent = false,
    ) {
        $this->resent = $resent;
        $this->onConnection('transactional')->beforeCommit();
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Código de acesso — '.config('app.name'))
            ->view([
                'html' => 'mail.login-code',
                'text' => 'mail.login-code-text',
            ], ['code' => $this->code, 'expiresIn' => $this->expiresIn, 'resent' => $this->resent]);
    }
}
