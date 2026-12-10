<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * E-mail invitation to create the first password (TASK-781c). Only the
 * SHA-256 of the token is stored.
 */
class UserInvitation extends Model
{
    public const PENDING = 'pending';

    public const SENT = 'sent';

    public const SEND_FAILED = 'send_failed';

    public const ACCEPTED = 'accepted';

    public const EXPIRED = 'expired';

    public const REVOKED = 'revoked';

    protected $fillable = [
        'user_id',
        'invited_by',
        'token_hash',
        'expires_at',
        'sent_at',
        'send_failed_at',
        'accepted_at',
        'revoked_at',
    ];

    protected $hidden = [
        'token_hash',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function inviter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'invited_by');
    }

    /** Not accepted nor revoked; it may still have expired. */
    public function scopeOpen(Builder $query): void
    {
        $query->whereNull('accepted_at')->whereNull('revoked_at');
    }

    /** Can still be accepted. */
    public function isUsable(): bool
    {
        return $this->accepted_at === null && $this->revoked_at === null && $this->expires_at->isFuture();
    }

    public function status(): string
    {
        return match (true) {
            $this->accepted_at !== null => self::ACCEPTED,
            $this->revoked_at !== null => self::REVOKED,
            $this->expires_at->lte(now()) => self::EXPIRED,
            $this->send_failed_at !== null => self::SEND_FAILED,
            $this->sent_at !== null => self::SENT,
            default => self::PENDING,
        };
    }

    public static function hashToken(string $token): string
    {
        return hash('sha256', $token);
    }

    /** Revokes the open invitation of the account, if any. */
    public static function revokeOpenFor(int $userId): void
    {
        static::query()->where('user_id', $userId)->open()->update(['revoked_at' => now()]);
    }

    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime',
            'sent_at' => 'datetime',
            'send_failed_at' => 'datetime',
            'accepted_at' => 'datetime',
            'revoked_at' => 'datetime',
        ];
    }
}
