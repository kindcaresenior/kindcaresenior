<?php

use App\Rules\StrongPassword;

require dirname(__DIR__, 2).'/vendor/autoload.php';

if ($argc !== 2 || ! is_readable($argv[1])) {
    fwrite(STDERR, "Usage: php prepare-common-passwords.php <downloaded-list>\n");
    exit(1);
}

$passwords = [];
foreach (file($argv[1], FILE_IGNORE_NEW_LINES) as $entry) {
    $normalized = StrongPassword::normalize($entry);
    if (mb_strlen($normalized, 'UTF-8') >= StrongPassword::MIN_LENGTH) {
        $passwords[$normalized] = true;
    }
}

$result = file_put_contents(__DIR__.'/common-passwords.txt', implode("\n", array_keys($passwords))."\n");
exit($result === false ? 1 : 0);
