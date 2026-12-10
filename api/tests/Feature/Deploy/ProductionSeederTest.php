<?php

use App\Enums\UserRole;
use App\Models\Allergy;
use App\Models\EmployeePosition;
use App\Models\Facility;
use App\Models\Resident;
use App\Models\User;
use Database\Seeders\ProductionSeeder;
use Illuminate\Support\Facades\Hash;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    config([
        'app.admin.email' => 'admin@example.com',
        'app.admin.password' => 'S3nha-forte!',
        'app.admin.facility_name' => 'Residencial Teste',
    ]);
});

it('creates the roles, the catalogs, the first facility and an active admin', function () {
    $this->seed(ProductionSeeder::class);

    foreach (UserRole::cases() as $role) {
        expect(Role::where('name', $role->value)->exists())->toBeTrue();
    }

    $admin = User::where('email', 'admin@example.com')->sole();
    expect($admin->hasRole(UserRole::Admin->value))->toBeTrue()
        ->and(Hash::check('S3nha-forte!', $admin->password))->toBeTrue()
        ->and($admin->password_must_change)->toBeTrue()
        ->and($admin->temporary_password_expires_at->isFuture())->toBeTrue()
        ->and($admin->facility->name)->toBe('Residencial Teste')
        ->and(EmployeePosition::count())->toBeGreaterThan(0)
        ->and(Allergy::count())->toBeGreaterThan(0);
});

it('seeds in the production environment', function () {
    app()->detectEnvironment(fn () => 'production');

    try {
        (new ProductionSeeder)->setContainer(app())->run();
    } finally {
        // Back to testing before teardown (production asks to confirm DB commands).
        app()->detectEnvironment(fn () => 'testing');
    }

    expect(User::where('email', 'admin@example.com')->sole()->hasRole(UserRole::Admin->value))->toBeTrue();
});

it('creates no demo records', function () {
    $this->seed(ProductionSeeder::class);

    expect(Resident::count())->toBe(0)
        ->and(User::count())->toBe(1)
        ->and(Facility::count())->toBe(1);
});

it('does not duplicate anything when it runs again', function () {
    $this->seed(ProductionSeeder::class);
    $counts = [User::count(), Facility::count(), Role::count(), EmployeePosition::count(), Allergy::count()];

    $this->seed(ProductionSeeder::class);

    expect([User::count(), Facility::count(), Role::count(), EmployeePosition::count(), Allergy::count()])
        ->toBe($counts);
});

it('keeps the password of an admin that already exists', function () {
    $this->seed(ProductionSeeder::class);
    config(['app.admin.password' => 'outra-senha']);

    $this->seed(ProductionSeeder::class);

    expect(Hash::check('S3nha-forte!', User::where('email', 'admin@example.com')->sole()->password))->toBeTrue();
});

it('refuses to run without the admin e-mail or password', function (string $key) {
    config([$key => null]);

    expect(fn () => $this->seed(ProductionSeeder::class))
        ->toThrow(RuntimeException::class, 'ADMIN_EMAIL and ADMIN_PASSWORD');
    expect(User::count())->toBe(0);
})->with(['app.admin.email', 'app.admin.password']);
