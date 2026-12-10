<?php

namespace App\Services;

use App\Exceptions\TermsRevisionMismatch;
use App\Models\TermsAcceptance;
use App\Models\User;
use Illuminate\Http\Request;

class TermsService
{
    /** Revision of the Terms text shipped with this version (TASK-781b). */
    public function currentRevision(): string
    {
        return (string) config('legal.terms.revision');
    }

    public function isFinal(): bool
    {
        return (bool) config('legal.terms.final');
    }

    /**
     * Records an acceptance of the current revision for accounts prepared by
     * the test and demonstration seeders, which never go through the screen.
     */
    public function acceptCurrentFor(User $user, string $locale = 'pt-BR'): TermsAcceptance
    {
        return $user->termsAcceptances()->createOrFirst([
            'terms_revision' => $this->currentRevision(),
        ], [
            'locale' => $locale,
            'content_hash' => (string) config("legal.terms.content_hashes.$locale"),
            'accepted_at' => now(),
        ]);
    }

    public function accept(User $user, string $revision, string $locale, string $contentHash, Request $request): TermsAcceptance
    {
        $hash = config("legal.terms.content_hashes.$locale");

        if (! $this->isFinal() || $revision !== $this->currentRevision()) {
            throw new TermsRevisionMismatch('revision', 'The current final Terms of Use revision is required.');
        }

        if (! is_string($hash) || ! hash_equals($hash, $contentHash)) {
            throw new TermsRevisionMismatch('content_hash', 'The accepted text does not match the published Terms.');
        }

        // The unique index keeps the original record on retries.
        return $user->termsAcceptances()->createOrFirst([
            'terms_revision' => $revision,
        ], [
            'locale' => $locale,
            'content_hash' => $contentHash,
            'accepted_at' => now(),
            'ip_address' => $request->ip(),
            'user_agent' => mb_substr(mb_scrub((string) $request->userAgent(), 'UTF-8'), 0, 255, 'UTF-8') ?: null,
        ]);
    }
}
