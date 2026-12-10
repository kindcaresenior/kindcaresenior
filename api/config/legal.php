<?php

/*
|--------------------------------------------------------------------------
| Legal document revisions
|--------------------------------------------------------------------------
|
| The revision of the Terms of Use text that ships with this version of the
| system. It lives in code (not in the environment) because the text belongs
| to the product, not the installation: every installation of the same
| version records acceptances of the same revision.
|
| `final` is false while the Terms are a draft: nobody is asked to accept
| them. Publishing the final text (a product decision) flips it to true in
| the same change that updates the revision.
|
| `content_hashes` carries the SHA-256 of the approved Terms text for each
| locale, over the canonical form computed by the frontend (the catalog
| keys and values in order). An acceptance records the hash of the text the
| person actually read.
|
| Keep in sync with `web/src/modules/legal/` (constants and messages):
| the Vitest parity tests fail when the two sides diverge.
|
*/

return [

    'terms' => [
        'revision' => '2026-12-09',
        // False while the Terms are a draft: nobody is asked to accept them.
        // Publishing the final text (a product decision made with the text
        // change) flips it to true in the same commit.
        'final' => false,
        // SHA-256 of the approved Terms text per locale, over the canonical
        // form computed by the frontend (legal/hash.ts). Changing the text
        // requires updating these in the same change: the Vitest parity test
        // recomputes them and fails when they diverge.
        'content_hashes' => [
            'pt-BR' => '0d3e73ad3ffdc8750add38b283ca832c91004af290e941343e8735859cf59bc0',
            'en' => 'ee54ac24c297c03c3f39ce43f59aac4291d558dc9848f7b5e48f20ecd84be168',
        ],
    ],

];
