<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\StatusPurchaseOrder;
use Database\Factories\PurchaseOrderFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable([
    'uuid',
    'nomor_po',
    'vendor_id',
    'created_by',
    'prediksi_harga_id',
    'perusahaan_buyer_id',
    'harga_pagu_acuan',
    'status',
    'tanggal_po',
    'catatan',
    'alasan_pembatalan',
    'locked_at',
])]
#[Hidden(['id'])]
class PurchaseOrder extends Model
{
    /** @use HasFactory<PurchaseOrderFactory> */
    use HasFactory, HasUuids, SoftDeletes;

    protected $table = 'purchase_order';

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
            'status' => StatusPurchaseOrder::class,
            'harga_pagu_acuan' => 'decimal:2',
            'tanggal_po' => 'date',
            'locked_at' => 'datetime',
        ];
    }

    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class, 'vendor_id');
    }

    public function pembuat(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function prediksiHarga(): BelongsTo
    {
        return $this->belongsTo(PrediksiHarga::class, 'prediksi_harga_id');
    }

    public function perusahaanBuyer(): BelongsTo
    {
        return $this->belongsTo(PerusahaanBuyer::class, 'perusahaan_buyer_id');
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(PerusahaanBuyer::class, 'perusahaan_buyer_id');
    }

    public function poItems(): HasMany
    {
        return $this->hasMany(PoItem::class, 'purchase_order_id');
    }

    /**
     * Active PO items relationship excluding items removed during negotiation.
     */
    public function activePoItems(): HasMany
    {
        $relation = $this->poItems();
        PoItem::filterActive($relation);

        return $relation;
    }

    /**
     * Return active PO items from the loaded relation (or query them when unloaded),
     * excluding any item dropped/removed from the order.
     *
     * @return EloquentCollection<int, PoItem>
     */
    public function resolveActivePoItems(): EloquentCollection
    {
        $items = $this->relationLoaded('poItems')
            ? $this->poItems
            : $this->activePoItems()->get();

        $active = $items
            ->filter(static fn (PoItem $item): bool => $item->isActive())
            ->values()
            ->all();

        return new EloquentCollection($active);
    }

    public function chatNegosiasi(): HasMany
    {
        return $this->hasMany(ChatNegosiasi::class, 'purchase_order_id')->orderBy('created_at')->orderBy('id');
    }

    public function pengiriman(): HasMany
    {
        return $this->hasMany(Pengiriman::class, 'purchase_order_id')->orderByDesc('created_at')->orderByDesc('id');
    }

    public function shipments(): HasMany
    {
        return $this->pengiriman();
    }

    /**
     * Determine whether PO document & item quantities are permanently locked after shipment (BR-07, FR-23).
     */
    public function isQuantityLocked(): bool
    {
        if (in_array($this->status, [
            StatusPurchaseOrder::DalamPengiriman,
            StatusPurchaseOrder::PartiallyReceived,
            StatusPurchaseOrder::DiterimaGudang,
            StatusPurchaseOrder::Ditagih,
            StatusPurchaseOrder::ReadyToPay,
            StatusPurchaseOrder::Lunas,
            StatusPurchaseOrder::Sengketa,
        ], true)) {
            return true;
        }

        if ($this->relationLoaded('pengiriman')) {
            return $this->pengiriman->isNotEmpty();
        }

        return false;
    }

    public function penerimaanBarang(): HasMany
    {
        return $this->hasMany(PenerimaanBarang::class, 'purchase_order_id')->orderByDesc('inspected_at')->orderByDesc('id');
    }

    public function goodsReceipts(): HasMany
    {
        return $this->penerimaanBarang();
    }

    public function sengketa(): HasMany
    {
        return $this->hasMany(Sengketa::class, 'purchase_order_id')->orderByDesc('opened_at')->orderByDesc('id');
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class, 'purchase_order_id');
    }

    public function purchaseReturns(): HasMany
    {
        return $this->hasMany(PurchaseReturn::class, 'purchase_order_id');
    }
}
