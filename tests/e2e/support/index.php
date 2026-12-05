<?php

/**
 * Front controller for the E2E docroot (copied to tests/e2e/.runtime/public by serve.js).
 * Same as public/index.php, but the public path points at the E2E docroot.
 */

use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

$root = dirname(__DIR__, 4);

require $root.'/vendor/autoload.php';

$app = require_once $root.'/bootstrap/app.php';
$app->usePublicPath(__DIR__);

$app->handleRequest(Request::capture());
