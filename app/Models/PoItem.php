<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\NegotiationStatus;
use Database\Factories\PoItemFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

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
}
