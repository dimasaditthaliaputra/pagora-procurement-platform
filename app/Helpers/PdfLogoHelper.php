<?php

declare(strict_types=1);

namespace App\Helpers;

use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

class PdfLogoHelper
{
    /**
     * Get the official PAGORA platform logo as a DomPDF-compatible base64 PNG/JPEG data URI.
     */
    public static function getLogoDataUri(): ?string
    {
        $candidates = [
            resource_path('assets/logo/logo.png'),
            resource_path('assets/logo/logo.webp'),
            public_path('images/logo.png'),
        ];

        foreach ($candidates as $path) {
            if (! is_file($path)) {
                continue;
            }

            $raw = @file_get_contents($path);
            if ($raw === false || $raw === '') {
                continue;
            }

            $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
            $dataUri = self::toDataUriFromBytes($raw, $ext);
            if ($dataUri !== null) {
                return $dataUri;
            }
        }

        return null;
    }

    /**
     * Get a Tenant or Vendor company logo from the public storage disk as a DomPDF-compatible base64 data URI.
     */
    public static function getCompanyLogoDataUri(?string $path): ?string
    {
        if (! is_string($path) || trim($path) === '') {
            return null;
        }

        $trimmed = trim($path);
        if (Str::startsWith($trimmed, ['http://', 'https://', 'data:'])) {
            return null;
        }

        try {
            $disk = Storage::disk('public');
            if (! $disk->exists($trimmed)) {
                return null;
            }

            $raw = $disk->get($trimmed);
            if (! is_string($raw) || $raw === '') {
                return null;
            }

            $ext = strtolower(pathinfo($trimmed, PATHINFO_EXTENSION));

            return self::toDataUriFromBytes($raw, $ext);
        } catch (Throwable) {
            return null;
        }
    }

    /**
     * Convert raw image bytes into a DomPDF-safe PNG or JPEG data URI.
     */
    private static function toDataUriFromBytes(string $raw, string $extensionHint = ''): ?string
    {
        $imageInfo = @getimagesizefromstring($raw);
        $imageType = is_array($imageInfo) ? ($imageInfo[2] ?? null) : null;

        if ($imageType === IMAGETYPE_PNG || ($imageType === null && $extensionHint === 'png')) {
            return 'data:image/png;base64,'.base64_encode($raw);
        }

        if ($imageType === IMAGETYPE_JPEG || ($imageType === null && in_array($extensionHint, ['jpg', 'jpeg'], true))) {
            return 'data:image/jpeg;base64,'.base64_encode($raw);
        }

        $isWebp = $imageType === IMAGETYPE_WEBP || ($imageType === null && $extensionHint === 'webp');
        if ($isWebp && function_exists('imagecreatefromstring')) {
            $img = @imagecreatefromstring($raw);
            if ($img !== false) {
                imagealphablending($img, false);
                imagesavealpha($img, true);
                ob_start();
                imagepng($img);
                $pngData = ob_get_clean();
                imagedestroy($img);

                if ($pngData !== false && $pngData !== '') {
                    return 'data:image/png;base64,'.base64_encode($pngData);
                }
            }
        }

        return null;
    }
}
