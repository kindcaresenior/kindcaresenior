<?php

namespace App\Notifications\Channels;

use Illuminate\Mail\MailManager;
use Illuminate\Support\ConfigurationUrlParser;
use InvalidArgumentException;
use Psr\Log\NullLogger;

class InvitationMailManager extends MailManager
{
    public function __construct($app, MailManager $defaultManager)
    {
        parent::__construct($app);
        $this->customCreators = $defaultManager->customCreators;
    }

    public static function isComposite(?string $transport): bool
    {
        return in_array($transport, ['failover', 'roundrobin'], true);
    }

    public static function transport(string $mailer): ?string
    {
        return self::configuredTransport($mailer, self::mailerConfig($mailer));
    }

    public static function canSend(string $mailer, array $visited = []): bool
    {
        $config = self::mailerConfig($mailer);
        $transport = self::configuredTransport($mailer, $config);

        if ($transport === null || $transport === 'log' || in_array($mailer, $visited, true)) {
            return false;
        }

        if (! self::isComposite($transport)) {
            return true;
        }

        $visited[] = $mailer;
        $children = (array) ($config['mailers'] ?? []);

        foreach ($children as $child) {
            if (! is_string($child) || ! self::canSend($child, $visited)) {
                return false;
            }
        }

        return $children !== [];
    }

    private static function mailerConfig(string $mailer): array
    {
        return (array) config(config('mail.driver') ? 'mail' : "mail.mailers.$mailer");
    }

    private static function configuredTransport(string $mailer, array $config): ?string
    {
        if (isset($config['url'])) {
            if (! is_string($config['url'])) {
                return null;
            }

            try {
                return (new ConfigurationUrlParser)->parseConfiguration($config)['driver'] ?? null;
            } catch (InvalidArgumentException) {
                return null;
            }
        }

        return config('mail.driver') ? $mailer : ($config['transport'] ?? null);
    }

    protected function createRoundrobinTransportOfClass(array $config, string $class)
    {
        $transports = [];

        foreach ($config['mailers'] as $name) {
            $child = $this->getConfig($name);

            if ($child === null) {
                throw new InvalidArgumentException('The invitation mail transport is not configured.');
            }

            $transports[] = $this->createSymfonyTransport(config('mail.driver') ? [...$child, 'transport' => $name] : $child);
        }

        // Symfony otherwise logs each original transport exception before the
        // channel can discard its potentially sensitive diagnostics.
        return new $class($transports, $config['retry_after'] ?? 60, new NullLogger);
    }
}
