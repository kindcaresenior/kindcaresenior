<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        // The suite does not depend on whether the shipped Terms are final:
        // publishing them must not turn every test into a Terms refusal. The
        // Terms tests switch it on themselves (TASK-781b).
        config(['legal.terms.final' => false]);
    }
}
