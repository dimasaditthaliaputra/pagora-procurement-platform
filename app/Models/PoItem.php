<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\NegotiationStatus;
use Database\Factories\PoItemFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\Relation;

/**
 * @method static Builder<static> active()
 */
#[Fillable([
    'uuid',
    'purchase_order_id',
    'komoditas_id',
    'jumlah_pesanan',
    'estimated_unit_price',
    'harga_satuan_po',
    'subtotal',
    'harga_tawar_vendor',
    'status_item',
])]
// Estimate is Tenant-internal (BR-02); expose it only through Tenant resources.
#[Hidden(['id', 'estimated_unit_price'])]
class PoItem extends Model
{
    /** @use HasFactory<PoItemFactory> */
    use HasFactory, HasUuids;

    protected $table = 'po_item';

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
            'jumlah_pesanan' => 'decimal:3',
            'estimated_unit_price' => 'decimal:2',
            'harga_satuan_po' => 'decimal:2',
            'subtotal' => 'decimal:2',
            'harga_tawar_vendor' => 'decimal:2',
            'status_item' => NegotiationStatus::class,
        ];
    }

    public function purchaseOrder(): BelongsTo
    {
        return $this->belongsTo(PurchaseOrder::class, 'purchase_order_id');
    }

    public function komoditas(): BelongsTo
    {
        return $this->belongsTo(Komoditas::class, 'komoditas_id');
    }

    public function penerimaanBarangItems(): HasMany
    {
        return $this->hasMany(PenerimaanBarangItem::class, 'purchase_order_item_id');
    }

    public function sengketa(): HasMany
    {
        return $this->hasMany(Sengketa::class, 'purchase_order_item_id');
    }

    public function invoiceItems(): HasMany
    {
        return $this->hasMany(InvoiceItem::class, 'purchase_order_item_id');
    }

    /**
     * Restrict an Eloquent query or relation to active PO items (excluding removed items).
     */
    public static function filterActive(Builder|Relation $query): void
    {
        $builder = $query instanceof Relation ? $query->getQuery() : $query;
        $column = $builder->qualifyColumn('status_item');

        $builder->where(static function (Builder $q) use ($column): void {
            $q->whereNull($column)
                ->orWhere($column, '!=', NegotiationStatus::Removed->value);
        });
    }

    /**
     * Scope query to active PO items that were not removed during negotiation.
     *
     * @param  Builder<PoItem>  $query
     * @return Builder<PoItem>
     */
    public function scopeActive(Builder $query): Builder
    {
        self::filterActive($query);

        return $query;
    }

    /**
     * Determine whether this PO item was removed or dropped from the order.
     */
    public function isRemoved(): bool
    {
        if ($this->status_item instanceof NegotiationStatus) {
            return $this->status_item === NegotiationStatus::Removed;
        }

        return (string) $this->status_item === NegotiationStatus::Removed->value;
    }

    /**
     * Determine whether this PO item remains active in the order.
     */
    public function isActive(): bool
    {
        return ! $this->isRemoved();
    }
}
