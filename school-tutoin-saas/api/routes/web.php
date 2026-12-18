<?php

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;

// Serve the standalone Vue 3 SaaS Admin ERP directly at root (https://demo.kairaligrandhashala.in/) and /erp
$serveErp = function () {
    $indexFile = public_path('erp/index.html');
    if (File::exists($indexFile)) {
        return response(File::get($indexFile), 200, ['Content-Type' => 'text/html; charset=UTF-8']);
    }

    return view('welcome');
};

Route::get('/', $serveErp);
Route::get('/erp/{any?}', $serveErp)->where('any', '.*');
