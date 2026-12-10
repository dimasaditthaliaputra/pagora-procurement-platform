<?php

declare(strict_types=1);

namespace App\Services;

use App\Helpers\NotificationAccessHelper;
use App\Models\Notification;
use App\Models\User;
use App\Repositories\Contracts\NotificationRepositoryInterface;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

class NotificationService
{
    public function __construct(
        protected NotificationRepositoryInterface $notificationRepository,
    ) {}

    /**
     * Get recent notifications for user dropdown/popover.
     *
     * @return Collection<int, Notification>
     */
    public function getRecentNotifications(User $user, int $limit = 10): Collection
    {
        return $this->notificationRepository->getRecentForUser($user, $limit);
    }

    /**
     * Get paginated notifications for the notification page.
     *
     * @return LengthAwarePaginator<Notification>
     */
    public function getPaginatedNotifications(User $user, ?string $filter = null, int $perPage = 15): LengthAwarePaginator
    {
        return $this->notificationRepository->paginateForUser($user, $filter, $perPage);
    }

    /**
     * Get unread notification count.
     */
    public function getUnreadCount(User $user): int
    {
        return $this->notificationRepository->countUnreadForUser($user);
    }

    /**
     * Mark a specific notification as read by uuid.
     *
     * @throws NotFoundHttpException
     * @throws AuthorizationException
     */
    public function markAsRead(User $user, string $uuid): Notification
    {
        $notification = $this->notificationRepository->findByUuid($uuid);

        if (! $notification) {
            throw new NotFoundHttpException('Notifikasi tidak ditemukan.');
        }

        if (
            $notification->user_id !== $user->id
            || ! NotificationAccessHelper::isVisibleToUser($user, (string) $notification->type, $notification->action_url)
        ) {
            throw new AuthorizationException('Anda tidak memiliki akses ke notifikasi ini.');
        }

        return $this->notificationRepository->markAsRead($notification);
    }

    /**
     * Mark all notifications as read for the user.
     */
    public function markAllAsRead(User $user): int
    {
        return $this->notificationRepository->markAllAsReadForUser($user);
    }

    /**
     * Determine whether the given user can access the target URL based on their role and active RBAC permissions.
     * If false, the notification cannot be navigated to (or is hidden for domain notifications).
     */
    public function canUserAccessUrl(User $user, ?string $url): bool
    {
        return NotificationAccessHelper::canAccessUrl($user, $url);
    }

    /**
     * Send in-app notification to a single user.
     *
     * @param  array<string, mixed>|null  $data
     */
    public function send(
        User $recipient,
        string $type,
        string $title,
        string $message,
        ?string $actionUrl = null,
        ?array $data = null,
    ): Notification {
        return $this->notificationRepository->createForUser($recipient, [
            'type' => $type,
            'title' => $title,
            'message' => $message,
            'action_url' => $actionUrl,
            'data' => $data,
        ]);
    }

    /**
     * Send in-app notification to a single user only when their role and permissions allow accessing it.
     *
     * @param  array<string, mixed>|null  $data
     */
    public function sendIfEligible(
        User $recipient,
        string $type,
        string $title,
        string $message,
        ?string $actionUrl = null,
        ?array $data = null,
    ): ?Notification {
        if (! NotificationAccessHelper::isVisibleToUser($recipient, $type, $actionUrl)) {
            return null;
        }

        return $this->send($recipient, $type, $title, $message, $actionUrl, $data);
    }

    /**
     * Send in-app notification to multiple eligible users without duplicating recipients.
     *
     * @param  iterable<User>  $recipients
     * @param  array<string, mixed>|null  $data
     */
    public function sendToMany(
        iterable $recipients,
        string $type,
        string $title,
        string $message,
        ?string $actionUrl = null,
        ?array $data = null,
    ): void {
        DB::transaction(function () use ($recipients, $type, $title, $message, $actionUrl, $data): void {
            $sentUserIds = [];

            foreach ($recipients as $recipient) {
                if (! $recipient instanceof User) {
                    continue;
                }

                $userId = (int) $recipient->getKey();
                if (isset($sentUserIds[$userId])) {
                    continue;
                }

                if (! NotificationAccessHelper::isVisibleToUser($recipient, $type, $actionUrl)) {
                    continue;
                }

                $sentUserIds[$userId] = true;
                $this->send($recipient, $type, $title, $message, $actionUrl, $data);
            }
        });
    }
}
