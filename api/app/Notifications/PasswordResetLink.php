<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class PasswordResetLink extends Notification implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable;

    public function __construct(private readonly string $url, private readonly int $expiresIn)
    {
        $this->onConnection('transactional')->beforeCommit();
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Redefinição de senha — '.config('app.name'))
            ->view([
                'html' => 'mail.password-reset',
                'text' => 'mail.password-reset-text',
            ], ['url' => $this->url, 'expiresIn' => $this->expiresIn]);
    }
}
