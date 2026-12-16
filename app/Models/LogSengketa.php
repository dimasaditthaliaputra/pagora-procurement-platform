<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'uuid',
    'dispute_id',
    'user_id',
    'type',
    'message',
    'attachment_path',
])]
#[Hidden([
    'id',
    'dispute_id',
    'user_id',
])]
class LogSengketa extends Model
{
    use HasUuids;

    public const UPDATED_AT = null;

    protected $table = 'dispute_logs';

    /**
     * Columns that store UUIDs.
     *
     * @return list<string>
     */
    public function uniqueIds(): array
    {
        return ['uuid'];
    }

    /**
     * Get route key name for model binding.
     */
    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, mixed>
     */
    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
        ];
    }

    /**
     * Records are immutable: block updates at the application level.
     *
     * @param  array<string, mixed>  $attributes
     * @param  array<string, mixed>  $options
     */
    public function update(array $attributes = [], array $options = []): bool
    {
        throw new \LogicException('LogSengketa bersifat immutable dan tidak dapat diubah.');
    }

    /**
     * Records are immutable: block deletes at the application level.
     */
    public function delete(): ?bool
    {
        throw new \LogicException('LogSengketa bersifat immutable dan tidak dapat dihapus.');
    }

    public function sengketa(): BelongsTo
    {
        return $this->belongsTo(Sengketa::class, 'dispute_id');
    }

    public function penulis(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * Consolidate split follow-up photo logs (`Lampiran foto bukti ... ke-N`) into their
     * preceding parent entry so notes and all related attachments appear in one timeline item.
     *
     * @param  iterable<int, self>  $logs
     * @param  callable(self): ?string  $attachmentUrlResolver
     * @return list<array{
     *     uuid: string,
     *     type: string,
     *     type_label: string,
     *     message: ?string,
     *     author_name: string,
     *     author_role_label: string,
     *     has_attachment: bool,
     *     attachment_name: ?string,
     *     attachment_is_image: bool,
     *     attachment_url: ?string,
     *     attachments: list<array{uuid: string, filename: string, is_image: bool, url: ?string}>,
     *     created_at: ?string,
     * }>
     */
    public static function consolidateTimeline(iterable $logs, callable $attachmentUrlResolver): array
    {
        $entries = [];
        $lastRawUserId = null;

        foreach ($logs as $log) {
            if (! $log instanceof self) {
                continue;
            }

            $attachment = self::buildAttachmentPayload($log, $attachmentUrlResolver);
            $lastIndex = count($entries) - 1;

            if ($lastIndex >= 0 && $attachment !== null && self::isContinuationPhotoLog($log, $lastRawUserId)) {
                $entries[$lastIndex]['attachments'][] = $attachment;
                $entries[$lastIndex]['has_attachment'] = true;
                if ($entries[$lastIndex]['attachment_url'] === null) {
                    $entries[$lastIndex]['attachment_url'] = $attachment['url'];
                    $entries[$lastIndex]['attachment_name'] = $attachment['filename'];
                    $entries[$lastIndex]['attachment_is_image'] = $attachment['is_image'];
                }

                continue;
            }

            $author = $log->relationLoaded('penulis') ? $log->penulis : null;
            $type = (string) ($log->type ?? 'note');

            $entries[] = [
                'uuid' => $log->uuid,
                'type' => $type,
                'type_label' => self::resolveTypeLabel($type),
                'message' => $log->message,
                'author_name' => $author?->name ?? 'Sistem Otomatis',
                'author_role_label' => $author?->roleName()?->label() ?? 'Sistem',
                'has_attachment' => $attachment !== null,
                'attachment_name' => $attachment['filename'] ?? null,
                'attachment_is_image' => $attachment['is_image'] ?? false,
                'attachment_url' => $attachment['url'] ?? null,
                'attachments' => $attachment !== null ? [$attachment] : [],
                'created_at' => $log->created_at?->toISOString(),
            ];
            $lastRawUserId = $log->user_id;
        }

        return $entries;
    }

    /**
     * @param  callable(self): ?string  $attachmentUrlResolver
     * @return array{uuid: string, filename: string, is_image: bool, url: ?string}|null
     */
    private static function buildAttachmentPayload(self $log, callable $attachmentUrlResolver): ?array
    {
        if (! is_string($log->attachment_path) || $log->attachment_path === '') {
            return null;
        }

        $ext = strtolower(pathinfo($log->attachment_path, PATHINFO_EXTENSION));

        return [
            'uuid' => $log->uuid,
            'filename' => basename($log->attachment_path),
            'is_image' => in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif'], true),
            'url' => $attachmentUrlResolver($log),
        ];
    }

    private static function isContinuationPhotoLog(self $log, ?int $previousUserId): bool
    {
        if (($log->type ?? '') !== 'evidence' || $log->user_id !== $previousUserId) {
            return false;
        }

        $message = trim((string) ($log->message ?? ''));

        return str_starts_with($message, 'Lampiran foto bukti kerusakan ke-')
            || str_starts_with($message, 'Lampiran foto bukti tambahan kerusakan ke-');
    }

    private static function resolveTypeLabel(string $type): string
    {
        return match ($type) {
            'status_change' => 'Perubahan Status',
            'evidence' => 'Bukti Tambahan',
            'chat_snapshot' => 'Snapshot Negosiasi',
            'resolution' => 'Penyelesaian',
            default => 'Catatan Tinjauan atau Mediasi',
        };
    }
}
