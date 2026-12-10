<?php

namespace App\Notifications;

use App\Models\UserInvitation;
use App\Notifications\Channels\InvitationMailChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use SensitiveParameter;
use Throwable;

/**
 * E-mail invitation to create the first password (TASK-781c). Encrypted on
 * the queue: the link must not be readable in `jobs` nor in `failed_jobs`.
 */
class UserInvitationLink extends Notification implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable;

    /** Attempts before the delivery is marked as failed. */
    public int $tries = 3;

    /** Seconds before the second and the third attempt. */
    public array $backoff = [120, 600];

    public function __construct(
        private readonly int $invitationId,
        #[SensitiveParameter] private readonly string $url,
        private readonly int $expiresInHours,
    ) {
        $this->onConnection('transactional')->beforeCommit();
    }

    public function via(object $notifiable): array
    {
        return [InvitationMailChannel::class];
    }

    /** A revoked, accepted or expired invitation is not delivered anymore. */
    public function shouldSend(object $notifiable, string $channel): bool
    {
        return UserInvitation::query()->find($this->invitationId)?->isUsable() ?? false;
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Convite para acessar o '.config('app.name'))
            ->view([
                'html' => 'mail.user-invitation',
                'text' => 'mail.user-invitation-text',
            ], ['url' => $this->url, 'expiresIn' => $this->expiresInHours]);
    }

    public function afterSending(object $notifiable, string $channel, mixed $response): void
    {
        UserInvitation::query()->whereKey($this->invitationId)->update(['sent_at' => now(), 'send_failed_at' => null]);
    }

    /** Last attempt failed: the admin sees it in the user list and may resend. */
    public function failed(Throwable $exception): void
    {
        UserInvitation::query()->whereKey($this->invitationId)->update(['send_failed_at' => now()]);
    }
}
