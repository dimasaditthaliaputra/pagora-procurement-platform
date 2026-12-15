<?php

declare(strict_types=1);

namespace App\Services;

use Closure;
use GuzzleHttp\Promise\PromiseInterface;
use GuzzleHttp\Promise\Utils;
use Illuminate\Filesystem\AwsS3V3Adapter;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

/**
 * Upload storage helpers shared by modules: store, roll back newly stored files when the
 * database write fails, and remove replaced files without touching external URLs.
 */
class FileStorageService
{
    /**
     * Store an upload under a random name and return its path.
     *
     * @throws RuntimeException When the disk refuses the file.
     */
    public function store(UploadedFile $file, string $directory, string $disk, bool $uuidName = false, ?string $customFilename = null): string
    {
        if ($customFilename !== null && $customFilename !== '') {
            $path = $file->storeAs($directory, $customFilename, $disk);
        } else {
            $path = $uuidName
                ? $file->storeAs($directory, Str::uuid()->toString().'.'.strtolower($file->guessExtension() ?: 'bin'), $disk)
                : $file->store($directory, $disk);
        }

        if (! is_string($path) || $path === '') {
            throw new RuntimeException('File gagal disimpan ke penyimpanan.');
        }

        return $path;
    }

    /**
     * Store multiple uploads, running S3/R2 uploads concurrently to avoid web timeouts.
     * Rolls back any files stored in this batch if any upload fails.
     *
     * @param  array<int|string, array{file: UploadedFile, directory: string, disk: string, uuidName?: bool, customFilename?: string|null}>  $items
     * @return array<int|string, string>
     *
     * @throws RuntimeException When any disk refuses a file.
     */
    public function storeMany(array $items): array
    {
        if ($items === []) {
            return [];
        }

        $storedPaths = [];
        $asyncPromises = [];
        $asyncMeta = [];
        $streams = [];

        try {
            foreach ($items as $key => $item) {
                $disk = $item['disk'];
                $directory = trim($item['directory'], '/');
                $file = $item['file'];
                $adapter = Storage::disk($disk);

                if ($adapter instanceof AwsS3V3Adapter) {
                    $filename = $this->resolveFilename(
                        $file,
                        (bool) ($item['uuidName'] ?? false),
                        $item['customFilename'] ?? null
                    );
                    $relativePath = $directory !== '' ? "{$directory}/{$filename}" : $filename;
                    $stream = fopen($file->getRealPath(), 'rb');
                    if ($stream === false) {
                        throw new RuntimeException('File gagal dibaca sebelum diunggah.');
                    }
                    $streams[] = $stream;

                    $params = [
                        'Bucket' => (string) config("filesystems.disks.{$disk}.bucket"),
                        'Key' => $adapter->path($relativePath),
                        'Body' => $stream,
                        'ContentType' => $file->getMimeType() ?: 'application/octet-stream',
                    ];

                    if (config("filesystems.disks.{$disk}.visibility") === 'public') {
                        $params['ACL'] = 'public-read';
                    }

                    /** @var PromiseInterface $promise */
                    $promise = $adapter->getClient()->putObjectAsync($params);
                    $asyncPromises[$key] = $promise;
                    $asyncMeta[$key] = ['disk' => $disk, 'path' => $relativePath];
                } else {
                    $path = $this->store(
                        $file,
                        $directory,
                        $disk,
                        (bool) ($item['uuidName'] ?? false),
                        $item['customFilename'] ?? null
                    );
                    $storedPaths[$key] = $path;
                    $asyncMeta[$key] = ['disk' => $disk, 'path' => $path];
                }
            }

            if ($asyncPromises !== []) {
                $results = Utils::settle($asyncPromises)->wait();
                $firstFailure = null;

                foreach ($results as $key => $result) {
                    if ($result['state'] === 'fulfilled') {
                        $storedPaths[$key] = $asyncMeta[$key]['path'];
                    } elseif ($firstFailure === null) {
                        $firstFailure = $result['reason'] ?? new RuntimeException('File gagal disimpan ke penyimpanan.');
                    }
                }

                if ($firstFailure !== null) {
                    throw $firstFailure instanceof Throwable
                        ? new RuntimeException('File gagal disimpan ke penyimpanan.', 0, $firstFailure)
                        : new RuntimeException('File gagal disimpan ke penyimpanan.');
                }
            }

            return $storedPaths;
        } catch (Throwable $e) {
            foreach ($storedPaths as $key => $path) {
                $this->delete($asyncMeta[$key]['disk'], $path);
            }

            throw $e;
        } finally {
            foreach ($streams as $stream) {
                if (is_resource($stream)) {
                    fclose($stream);
                }
            }
        }
    }

    private function resolveFilename(UploadedFile $file, bool $uuidName, ?string $customFilename): string
    {
        if ($customFilename !== null && $customFilename !== '') {
            return $customFilename;
        }

        if ($uuidName) {
            return Str::uuid()->toString().'.'.strtolower($file->guessExtension() ?: 'bin');
        }

        return $file->hashName();
    }

    /**
     * Run a database write; when it throws, delete the files stored for it and rethrow.
     *
     * @template T
     *
     * @param  list<string|null>|string|null  $storedPaths
     * @param  Closure(): T  $callback
     * @return T
     */
    public function rollbackOnFailure(string $disk, array|string|null $storedPaths, Closure $callback): mixed
    {
        try {
            return $callback();
        } catch (Throwable $e) {
            foreach ((array) $storedPaths as $path) {
                $this->delete($disk, $path);
            }

            throw $e;
        }
    }

    /**
     * Delete a stored file. Empty values and external URLs (e.g. Google avatars) are ignored;
     * a failed delete is logged instead of breaking the request that already succeeded.
     */
    public function delete(string $disk, ?string $path): void
    {
        if (! $this->isStoredPath($path)) {
            return;
        }

        try {
            Storage::disk($disk)->delete($path);
        } catch (Throwable $e) {
            Log::warning('Gagal menghapus file dari penyimpanan.', [
                'disk' => $disk,
                'path' => $path,
                'error' => $e->getMessage(),
            ]);
        }
    }

    /**
     * Whether the value is a path on our disks rather than empty or an external URL.
     */
    public function isStoredPath(?string $path): bool
    {
        return filled($path) && ! Str::startsWith($path, ['http://', 'https://']);
    }
}
