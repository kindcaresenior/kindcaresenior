<?php

namespace App\Notifications\Channels;

use App\Notifications\UserInvitationLink;
use App\Services\UserInvitationService;
use Illuminate\Mail\MailManager;
use Illuminate\Mail\Markdown;
use Illuminate\Mail\SentMessage;
use Illuminate\Mail\Transport\LogTransport;
use Illuminate\Notifications\Channels\MailChannel;
use RuntimeException;
use SensitiveParameter;
use Throwable;

class InvitationMailChannel
{
    public function __construct(private readonly Markdown $markdown) {}

    public function send(#[SensitiveParameter] object $notifiable, #[SensitiveParameter] UserInvitationLink $notification): ?SentMessage
    {
        if (! UserInvitationService::enabled()) {
            throw new RuntimeException('User invitation delivery is disabled.');
        }

        try {
            $mailer = app(MailManager::class);

            if (InvitationMailManager::isComposite(InvitationMailManager::transport($mailer->getDefaultDriver()))) {
                $mailer = new InvitationMailManager(app(), $mailer);
            }

            if ($mailer->mailer()->getSymfonyTransport() instanceof LogTransport) {
                throw new RuntimeException('Invitation mail cannot use the log transport.');
            }

            return (new MailChannel($mailer, $this->markdown))->send($notifiable, $notification);
        } catch (Throwable $exception) {
            // Do not chain the transport exception: the worker reports it and
            // persists it in failed_jobs, and it may contain the entire email.
            throw new RuntimeException('User invitation delivery failed ('.$exception::class.').');
        }
    }
}
