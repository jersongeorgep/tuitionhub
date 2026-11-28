<?php
namespace Tests\Feature;
use Illuminate\Foundation\Testing\RefreshDatabase; use Tests\TestCase; use Database\Seeders\DatabaseSeeder;
class MarketplaceTest extends TestCase {use RefreshDatabase; public function test_marketplace_shows_published_listing():void{$this->seed(DatabaseSeeder::class);$this->get('/marketplace')->assertOk()->assertSee('Mathematics tuition for Class 9');}}
