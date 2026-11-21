<?php

/*
 * Regression guard for ISSUE-002 (docs/issues/ISSUE-002-padronizar-api-em-ingles.md).
 *
 * AGENTS.md: everything under api/ is English-only — test titles, comments,
 * messages and enum names. This test fails when a Portuguese test title or a
 * Portuguese/accented comment shows up in api/app, api/config, api/routes or
 * api/tests.
 *
 * Out of scope (allowed to stay in Portuguese): string data such as person
 * names, medication names and other Brazilian domain fixtures, inside expect()
 * calls, datasets, seeders and factories. Those are never scanned — only the
 * title literal of it()/test()/describe() and comment lines are inspected.
 *
 * The word list is best-effort; accented characters are the reliable signal.
 * Add a justified false positive to $allowed below (path => snippets).
 */

$allowed = [
    // 'tests/Feature/SomeFile.php' => ['snippet'],
];

$portugueseWords = 'nao|não|retorna|retornam|retornar|rejeita|rejeitar|rejeitado|rejeitada|'
    .'lista|listar|listados|cria|criar|criacao|atualiza|atualizar|atualizacao|'
    .'exclui|excluir|exclusao|permite|permitir|nega|negar|deve|deveria|quando|'
    .'usuario|usuarios|usuário|usuários|unidade|unidades|enfermeiro|enfermeira|'
    .'cuidador|cuidadora|residente|residentes|paciente|pacientes|preenche|escolhe|'
    .'mantem|mantém|carrega|busca|envia|valida|validacao|proibe|proibido|falta|falha|'
    .'apos|após|pelo|pela|dos|das|sem|com|para|ativo|inativo|ativos|inativos|'
    .'cadastro|permissao|permissão|autenticado|autenticacao|logado|senha|nome|dados|erro|erros|campo|campos';

$accents = '[áàâãéêíóôõúçÁÀÂÃÉÊÍÓÔÕÚÇ]';

/**
 * Returns a description when the line carries Portuguese, null otherwise.
 * Only test titles and comment lines are inspected; any other line is data.
 */
$findPortuguese = function (string $line) use ($portugueseWords, $accents): ?string {
    if (preg_match('/^\s*(?:it|test|describe)\s*\(\s*(?:sprintf\s*\(\s*)?([\'"])(.*?)\1/s', $line, $m) === 1) {
        $title = $m[2];
        if (preg_match('/'.$accents.'/u', $title) === 1) {
            return 'accented test title: '.$title;
        }
        if (preg_match('/\b(?:'.$portugueseWords.')\b/iu', $title, $w) === 1) {
            return 'Portuguese test title ("'.$w[0].'"): '.$title;
        }

        return null;
    }

    if (preg_match('/^\s*(?:\/\/|\/\*+|\*)(.*)$/', $line, $m) === 1) {
        $text = trim($m[1]);
        if ($text === '') {
            return null;
        }
        // Proper names can contain accents in otherwise English comments.
        $textWithoutProperNames = str_replace('São Paulo', 'Sao Paulo', $text);
        if (preg_match('/'.$accents.'/u', $textWithoutProperNames) === 1) {
            return 'accented comment: '.$text;
        }
        if (preg_match('/\b(?:'.$portugueseWords.')\b/iu', $text, $w) === 1) {
            return 'Portuguese comment ("'.$w[0].'"): '.$text;
        }
    }

    return null;
};

it('detects Portuguese only in titles and comments', function () use ($findPortuguese) {
    expect($findPortuguese("it('rejeita usuario sem token', function () {"))->not->toBeNull()
        ->and($findPortuguese("    test('lista os medicamentos ativos', function () {"))->not->toBeNull()
        ->and($findPortuguese('// deve retornar 404'))->not->toBeNull()
        ->and($findPortuguese(' * Returns 404 when the medication is missing'))->toBeNull()
        ->and($findPortuguese('// The clock uses São Paulo time.'))->toBeNull()
        ->and($findPortuguese("it('returns 201 and creates the medication', function () {"))->toBeNull()
        ->and($findPortuguese("    expect(\$name)->toBe('José da Silva');"))->toBeNull()
        ->and($findPortuguese('    $status = \'inativo\';'))->toBeNull();
});

it('keeps test titles and comments in English across the API sources', function () use ($findPortuguese, $allowed) {
    $root = dirname(__DIR__, 2);
    $violations = [];

    foreach (['app', 'config', 'routes', 'tests'] as $dir) {
        $iterator = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($root.'/'.$dir, FilesystemIterator::SKIP_DOTS)
        );

        foreach ($iterator as $file) {
            if (! $file->isFile() || $file->getExtension() !== 'php') {
                continue;
            }

            $relativePath = str_replace($root.'/', '', $file->getPathname());
            $exempt = $allowed[$relativePath] ?? [];

            foreach (file($file->getPathname()) ?: [] as $index => $line) {
                $found = $findPortuguese($line);
                if ($found === null) {
                    continue;
                }

                $isAllowed = false;
                foreach ($exempt as $snippet) {
                    if (str_contains($line, $snippet)) {
                        $isAllowed = true;
                        break;
                    }
                }

                if (! $isAllowed) {
                    $violations[] = $relativePath.':'.($index + 1).' — '.$found;
                }
            }
        }
    }

    expect(implode("\n", $violations))->toBe('');
});
