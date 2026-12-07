<?php

it('keeps the routing error message for an unknown API route', function () {
    $this->getJson('/api/unknown-route')
        ->assertNotFound()
        ->assertJsonPath('message', 'The route api/unknown-route could not be found.');
});
