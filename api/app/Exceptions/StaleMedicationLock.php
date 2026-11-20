<?php

namespace App\Exceptions;

use RuntimeException;

/**
 * Internal signal: the medication ids discovered before locking no longer
 * match the locked row. Never reaches the client; the coordinator restarts.
 */
class StaleMedicationLock extends RuntimeException {}
