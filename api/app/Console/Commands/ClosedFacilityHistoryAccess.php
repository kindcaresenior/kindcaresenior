<?php

namespace App\Console\Commands;

use App\Enums\Status;
use App\Enums\UserRole;
use App\Models\User;
use App\Policies\ReportPolicy;
use Illuminate\Console\Command;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;

/**
 * Grants or revokes the direct permission to read the nursing evolutions of
 * closed facilities (TASK-768a). Granting requires an existing, active admin.
 * Revoking works for any existing user: an inactive account or a former admin
 * keeps an old grant, which would apply again on reactivation.
 */
class ClosedFacilityHistoryAccess extends Command
{
    protected $signature = 'reports:closed-history-access {email : Email of the user}
        {--revoke : Remove the permission instead of granting it}';

    protected $description = 'Grant or revoke the direct permission to view the history of closed facilities';

    public function handle(PermissionRegistrar $registrar): int
    {
        $permission = Permission::findOrCreate(ReportPolicy::CLOSED_FACILITY_HISTORY_PERMISSION, 'web');
        // Revoking also reaches a deleted account, so a restore never brings an old grant back.
        $user = User::query()
            ->when($this->option('revoke'), fn ($query) => $query->withTrashed())
            ->where('email', $this->argument('email'))
            ->first();

        if ($user === null) {
            $this->error('No user found with this email.');

            return self::FAILURE;
        }

        if ($this->option('revoke')) {
            $user->revokePermissionTo($permission);
            $this->info("Permission revoked from {$user->email}.");
        } else {
            if ($user->status !== Status::Active) {
                $this->error('The user is inactive.');

                return self::FAILURE;
            }

            if (! $user->hasRole(UserRole::Admin->value)) {
                $this->error('The user is not an admin.');

                return self::FAILURE;
            }

            $user->givePermissionTo($permission);
            $this->info("Permission granted to {$user->email}.");
        }

        $registrar->forgetCachedPermissions();
        $this->listHolders($permission);

        return self::SUCCESS;
    }

    private function listHolders(Permission $permission): void
    {
        // Deleted accounts are listed too: a grant left on one can still be revoked.
        $holders = User::query()
            ->withTrashed()
            ->whereHas('permissions', fn ($query) => $query->whereKey($permission->getKey()))
            ->orderBy('email')
            ->get(['id', 'name', 'email', 'status', 'deleted_at']);

        if ($holders->isEmpty()) {
            $this->line('Nobody holds the permission.');

            return;
        }

        $this->table(['ID', 'Name', 'Email', 'Status'], $holders->map(fn (User $user) => [
            $user->id, $user->name, $user->email, $user->trashed() ? 'deleted' : $user->status->value,
        ])->all());
    }
}
