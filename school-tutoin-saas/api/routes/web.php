<?php

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// Serve the standalone Vue 3 SaaS Admin ERP directly from Laravel at /erp
Route::get('/erp/{any?}', function () {
    $indexFile = public_path('erp/index.html');
    if (File::exists($indexFile)) {
        return response(File::get($indexFile), 200, ['Content-Type' => 'text/html; charset=UTF-8']);
    }

    return redirect('http://localhost:5173');
})->where('any', '.*');
