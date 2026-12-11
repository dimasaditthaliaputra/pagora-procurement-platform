<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    /*
     * PAGORA price service (FastAPI, repo `pagora-price-service`): Bank Indonesia PIHPS
     * prices and the forecast behind Harga Pagu (UC-11). The API key must match its API_KEY.
     */
    'price_service' => [
        'url' => env('PRICE_SERVICE_URL'),
        'key' => env('PRICE_SERVICE_API_KEY'),
        'timeout' => (int) env('PRICE_SERVICE_TIMEOUT', 120),
    ],

    /*
     * Midtrans Snap (FR-29, NFR-06). Keys come from the Midtrans dashboard → Settings → Access Keys;
     * `is_production` switches the same code between Sandbox and Production.
     */
    'midtrans' => [
        'merchant_id' => env('MIDTRANS_MERCHANT_ID'),
        'client_key' => env('MIDTRANS_CLIENT_KEY'),
        'server_key' => env('MIDTRANS_SERVER_KEY'),
        'is_production' => (bool) env('MIDTRANS_IS_PRODUCTION', false),
        'timeout' => (int) env('MIDTRANS_TIMEOUT', 20),
        // Overrides the dashboard Notification URL, for a Midtrans account shared with another app.
        'notification_url' => env('MIDTRANS_NOTIFICATION_URL'),
    ],

    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'redirect' => env('GOOGLE_REDIRECT_URI', 'http://localhost:8000/auth/google/callback'),
    ],

];
