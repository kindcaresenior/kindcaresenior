<?php

namespace App\Models;

use App\Enums\Status;
use App\Enums\UserRole;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, HasRoles, Notifiable, SoftDeletes;

    protected $fillable = [
        'name',
        'email',
        'phone',
        'password',
        'password_must_change',
        'password_changed_at',
        'temporary_password_expires_at',
        'facility_id',
        'status',
        'photo_url',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'email_version',
    ];

    public function facility(): BelongsTo
    {
        return $this->belongsTo(Facility::class);
    }

    public function staffShifts(): HasMany
    {
        return $this->hasMany(StaffShift::class);
    }

    /** HR record of the employee, when this user was created from one. */
    public function employee(): HasOne
    {
        return $this->hasOne(Employee::class);
    }

    public function scheduleCycle(): HasOne
    {
        return $this->hasOne(StaffScheduleCycle::class);
    }

    public function invitations(): HasMany
    {
        return $this->hasMany(UserInvitation::class);
    }

    /** The most recent e-mail invitation (TASK-781c). */
    public function latestInvitation(): HasOne
    {
        return $this->hasOne(UserInvitation::class)->latestOfMany();
    }

    public function termsAcceptances(): HasMany
    {
        return $this->hasMany(TermsAcceptance::class);
    }

    /** Draft Terms do not require acceptance. */
    public function hasAcceptedTerms(): bool
    {
        if (! config('legal.terms.final')) {
            return true;
        }

        return $this->termsAcceptances()
            ->where('terms_revision', config('legal.terms.revision'))
            ->exists();
    }

    /**
     * Role names with `head_nurse` first: it also holds `nurse`, and clients
     * read the first role as the user's main one.
     *
     * @return Collection<int, string>
     */
    public function orderedRoleNames(): Collection
    {
        return $this->roles
            ->pluck('name')
            ->sortBy(fn (string $role) => $role === UserRole::HeadNurse->value ? 0 : 1)
            ->values();
    }

    /**
     * Facility to use for people this user lists or saves: an admin may pick
     * any facility; everyone else always uses their own.
     */
    public function facilityIdFor(mixed $requested): ?int
    {
        if ($requested !== null && $this->hasRole(UserRole::Admin->value)) {
            return (int) $requested;
        }

        return $this->facility_id;
    }

    public static function temporaryPasswordAttributes(): array
    {
        return [
            'password_must_change' => true,
            'temporary_password_expires_at' => now()->addHours(config('auth.temporary_password_hours')),
        ];
    }

    public static function completedPasswordAttributes(): array
    {
        return [
            'password_must_change' => false,
            'temporary_password_expires_at' => null,
            'password_changed_at' => now(),
        ];
    }

    public function temporaryPasswordExpired(): bool
    {
        return $this->password_must_change
            && ($this->temporary_password_expires_at === null || $this->temporary_password_expires_at->lte(now()));
    }

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'status' => Status::class,
            'password_must_change' => 'boolean',
            'password_changed_at' => 'datetime',
            'temporary_password_expires_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        // Going back to a previous address must not revive a login code sent to it.
        static::updating(function (User $user) {
            if ($user->isDirty('email')) {
                $user->email_version = Str::random(16);
            }
        });

        // Reset links are stored by address: one sent to an address the account
        // leaves must not work again if the account goes back to it.
        static::updated(function (User $user) {
            if ($user->wasChanged('email')) {
                Password::broker()->deleteToken((new User)->forceFill(['email' => $user->getOriginal('email')]));
            }

            // Any password write (by the admin, the person, a recovery link or
            // a seeder), a new address or a deactivation ends the open e-mail
            // invitation, in the transaction of the change (TASK-781c). An
            // accepted invitation is consumed before its password is written.
            if ($user->wasChanged(['password', 'email'])
                || ($user->wasChanged('status') && $user->status === Status::Inactive)) {
                UserInvitation::revokeOpenFor($user->id);
            }
        });

        static::deleted(function (User $user) {
            UserInvitation::revokeOpenFor($user->id);
        });

        // Roles are assigned right after the insert (UserService, seeders) and
        // the requests already require one, so the check waits for the
        // surrounding transaction and only warns: refusing here would break
        // every user creation.
        static::created(function (User $user) {
            DB::afterCommit(function () use ($user) {
                if ($user->roles()->count() === 0) {
                    logger()->warning("User [{$user->id}] {$user->email} created without any role.", [
                        'user_id' => $user->id,
                        'facility_id' => $user->facility_id,
                    ]);
                }
            });
        });
    }
}
