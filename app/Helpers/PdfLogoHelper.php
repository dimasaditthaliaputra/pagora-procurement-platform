<?php

declare(strict_types=1);

namespace App\Helpers;

class PdfLogoHelper
{
    /**
     * Get PAGORA logo as a DomPDF-compatible base64 PNG/JPEG data URI.
     */
    public static function getLogoDataUri(): ?string
    {
        $candidates = [
            resource_path('js/assets/logo/logo.webp'),
            public_path('images/logo.png'),
        ];

        foreach ($candidates as $path) {
            if (! is_file($path)) {
                continue;
            }

            $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));

            if ($ext === 'webp' && function_exists('imagecreatefromwebp')) {
                $img = @imagecreatefromwebp($path);
                if ($img !== false) {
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

            if (in_array($ext, ['png', 'jpg', 'jpeg'], true)) {
                $raw = @file_get_contents($path);
                if ($raw !== false && $raw !== '') {
                    $mime = $ext === 'png' ? 'image/png' : 'image/jpeg';

                    return "data:{$mime};base64,".base64_encode($raw);
                }
            }
        }

        return null;
    }
}