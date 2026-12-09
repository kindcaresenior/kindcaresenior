<?php

use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

// Passwords that pass the password policy (TASK-781a), shared by the auth tests.
const STRONG_PASSWORD = 'SenhaForte123';
const NEW_PASSWORD = 'NovaSenha456';

// Migrates once per process and rolls each test back.
pest()->extend(TestCase::class)
    ->use(RefreshDatabase::class)
    ->in('Feature', 'Unit');

// Only for tests that need a real outermost transaction: it migrates on every
// test, which is slow. Everything else belongs in Feature or Unit.
pest()->extend(TestCase::class)
    ->use(DatabaseMigrations::class)
    ->in('RealTransactions');
