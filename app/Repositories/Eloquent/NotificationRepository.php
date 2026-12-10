<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Helpers\NotificationAccessHelper;
use App\Models\Notification;
use App\Models\User;
use App\Repositories\Contracts\NotificationRepositoryInterface;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;

class NotificationRepository implements NotificationRepositoryInterface
{
    /**
     * @return Collection<int, Notification>
     */
    public function getRecentForUser(User $user, int $limit = 10): Collection
    {
        $ids = $this->visibleNotificationIds($user, limit: $limit);

        if ($ids === []) {
            return new Collection;
        }

        return Notification::query()
            ->whereIn('id', $ids)
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get();
    }

    /**
     * @return LengthAwarePaginator<Notification>
     */
    public function paginateForUser(User $user, ?string $filter = null, int $perPage = 15): LengthAwarePaginator
    {
        $ids = $this->visibleNotificationIds($user, filter: $filter);

        if ($ids === []) {
            return Notification::query()
                ->whereRaw('1 = 0')
                ->paginate($perPage)
                ->withQueryString();
        }

        return Notification::query()
            ->whereIn('id', $ids)
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    public function countUnreadForUser(User $user): int
    {
        return count($this->visibleNotificationIds($user, filter: 'unread'));
    }

    public function markAsRead(Notification $notification): Notification
    {
        $notification->markAsRead();

        return $notification->fresh();
    }

    public function markAllAsReadForUser(User $user): int
    {
        $ids = $this->visibleNotificationIds($user, filter: 'unread');

        if ($ids === []) {
            return 0;
        }

        return Notification::query()
            ->whereIn('id', $ids)
            ->update(['read_at' => now()]);
    }

    /**
     * Collect IDs of notifications whose type and action URL are permitted for the user.
     *
     * @return list<int>
     */
    protected function visibleNotificationIds(User $user, ?string $filter = null, ?int $limit = null): array
    {
        $query = $this->applyRoleFilter(Notification::query(), $user);

        if ($filter === 'unread') {
            $query->unread();
        } elseif ($filter === 'read') {
            $query->read();
        }

        $ids = [];
        $visibilityCache = [];

        foreach (
            $query->select(['id', 'type', 'action_url'])
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->lazy(100) as $row
        ) {
            $cacheKey = $row->type.'|'.((string) ($row->action_url ?? ''));
            if (! array_key_exists($cacheKey, $visibilityCache)) {
                $visibilityCache[$cacheKey] = NotificationAccessHelper::isVisibleToUser(
                    $user,
                    (string) $row->type,
                    $row->action_url
                );
            }

            if (! $visibilityCache[$cacheKey]) {
                continue;
            }

            $ids[] = (int) $row->id;

            if ($limit !== null && count($ids) >= $limit) {
                break;
            }
        }

        return $ids;
    }

    /**
     * Scope query to only include notification types relevant to the user's role and active permissions.
     *
     * @param  Builder<Notification>  $query
     * @return Builder<Notification>
     */
    protected function applyRoleFilter(Builder $query, User $user): Builder
    {
        $allowedTypes = NotificationAccessHelper::allowedTypesForUser($user);

        return $query->where('user_id', $user->id)->whereIn('type', $allowedTypes);
    }

    public function createForUser(User $user, array $data): Notification
    {
        return Notification::create([
            'user_id' => $user->id,
            'type' => $data['type'] ?? 'system',
            'title' => $data['title'],
            'message' => $data['message'],
            'action_url' => $data['action_url'] ?? null,
            'data' => $data['data'] ?? null,
        ]);
    }

    public function findByUuid(string $uuid): ?Notification
    {
        return Notification::where('uuid', $uuid)->first();
    }
}
