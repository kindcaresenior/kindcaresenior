<?php

it('reports the API as healthy', function () {
    $this->getJson('/api/health')
        ->assertOk()
        ->assertExactJson(['status' => 'ok']);
});

it('no longer serves the legacy homepage at the API root', function () {
    $this->get('/')->assertNotFound();
});
