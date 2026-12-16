<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Enums\StatusKerjaSama;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\PoItem;
use App\Models\PurchaseOrder;
use App\Models\Vendor;
use App\Repositories\Contracts\InvoiceRepositoryInterface;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class InvoiceRepository implements InvoiceRepositoryInterface
{
    public function __construct(
        protected Invoice $model
    ) {}

    /**
     * Paginate invoices belonging to a vendor.
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginateForVendor(
        int $vendorId,
        array $filters,
        int $perPage = 10
    ): LengthAwarePaginator {
        $sort = in_array(
            $filters['sort'] ?? null,
            ['nomor_invoice_vendor', 'tanggal_invoice', 'jumlah_tagihan', 'created_at'],
            true
        ) ? (string) $filters['sort'] : 'created_at';

        $direction = strtolower((string) ($filters['direction'] ?? 'desc')) === 'asc'
            ? 'asc'
            : 'desc';

        return $this->model->newQuery()
            ->where('vendor_id', $vendorId)
            ->with([
                'purchaseOrder:id,uuid,nomor_po,status',
                'items.purchaseOrderItem.komoditas:id,uuid,name,unit',
            ])
            ->when(! empty($filters['search']), function ($query) use ($filters): void {
                $term = '%'.trim((string) $filters['search']).'%';

                $query->where(function ($q) use ($term): void {
                    $q->where('nomor_invoice_vendor', 'ilike', $term)
                        ->orWhereHas('purchaseOrder', function ($po) use ($term): void {
                            $po->where('nomor_po', 'ilike', $term);
                        });
                });
            })
            ->when(
                ! empty($filters['status_matching']) &&
                $filters['status_matching'] !== 'all',
                fn ($query) => $query->where(
                    'status_matching',
                    $filters['status_matching']
                )
            )
            ->orderBy($sort, $direction)
            ->orderBy('id', $direction)
            ->paginate(min($perPage, 100))
            ->withQueryString();
    }

    /**
     * Find a purchase order belonging to a vendor.
     */
    public function findPurchaseOrderForVendor(
        string $uuid,
        int $vendorId
    ): ?PurchaseOrder {
        return PurchaseOrder::query()
            ->where('uuid', $uuid)
            ->where('vendor_id', $vendorId)
            ->with([
                'tenant:id,uuid,company_name',
                'poItems.komoditas:id,uuid,name,unit',
            ])
            ->first();
    }

    /**
     * Get PO items with accepted QC quantities and invoiced quantities.
     *
     * @return Collection<int, PoItem>
     */
    public function getAvailableItems(PurchaseOrder $purchaseOrder): Collection
    {
        $itemsQuery = PoItem::query();
        PoItem::filterActive($itemsQuery);

        $items = $itemsQuery
            ->where('purchase_order_id', $purchaseOrder->id)
            ->whereHas('penerimaanBarangItems', function ($query) use ($purchaseOrder): void {
                $query->whereIn('status', ['accepted', 'diterima', 'ditolak_sebagian'])
                    ->whereHas('penerimaanBarang', function ($receipt) use ($purchaseOrder): void {
                        $receipt->where('purchase_order_id', $purchaseOrder->id);
                    });
            })
            ->with([
                'komoditas:id,uuid,name,unit',
                'penerimaanBarangItems' => function ($query) use ($purchaseOrder): void {
                    $query->whereIn('status', ['accepted', 'diterima', 'ditolak_sebagian'])
                        ->whereHas('penerimaanBarang', function ($receipt) use ($purchaseOrder): void {
                            $receipt->where('purchase_order_id', $purchaseOrder->id);
                        });
                },
                'invoiceItems',
            ])
            ->get();

        return $items->map(function (PoItem $item): PoItem {
            $acceptedQuantity = (float) $item->penerimaanBarangItems->sum(function ($pbi) {
                return (float) ($pbi->received_quantity ?? $pbi->jumlah_diterima ?? 0);
            });
            $invoicedQuantity = (float) $item->invoiceItems->sum('quantity');

            $item->setAttribute(
                'jumlah_lolos_qc',
                number_format($acceptedQuantity, 3, '.', '')
            );

            $item->setAttribute(
                'jumlah_sudah_ditagihkan',
                number_format($invoicedQuantity, 3, '.', '')
            );

            $item->setAttribute(
                'jumlah_tersedia_ditagihkan',
                number_format(
                    max(0, $acceptedQuantity - $invoicedQuantity),
                    3,
                    '.',
                    ''
                )
            );

            return $item;
        })->filter(
            fn (PoItem $item): bool => (float) $item->getAttribute('jumlah_tersedia_ditagihkan') > 0
        )->values();
    }

    /**
     * Find an invoice by UUID, scoped to its vendor.
     */
    public function findByUuid(
        string $uuid,
        int $vendorId
    ): ?Invoice {
        return $this->model->newQuery()
            ->where('uuid', $uuid)
            ->where('vendor_id', $vendorId)
            ->with([
                'purchaseOrder:id,uuid,nomor_po,status',
                'vendor:id,uuid,company_name',
                'items.purchaseOrderItem.komoditas:id,uuid,name,unit',
                'creditNotes',
                'payments',
            ])
            ->first();
    }

    /**
     * Create an invoice with its invoice items.
     *
     * @param  array<string, mixed>  $attributes
     * @param  list<array<string, mixed>>  $items
     */
    public function createWithItems(
        array $attributes,
        array $items
    ): Invoice {
        return DB::transaction(function () use ($attributes, $items): Invoice {
            $invoice = $this->model->newQuery()->create($attributes);

            foreach ($items as $item) {
                InvoiceItem::query()->create([
                    'uuid' => (string) Str::uuid(),
                    'invoice_id' => $invoice->id,
                    'purchase_order_item_id' => $item['purchase_order_item_id'],
                    'quantity' => $item['quantity'],
                    'unit_price' => $item['unit_price'],
                    'subtotal' => $item['subtotal'],
                ]);
            }

            return $invoice->load([
                'purchaseOrder',
                'items.purchaseOrderItem.komoditas',
            ]);
        });
    }

    /**
     * Get purchase orders belonging to a vendor that have available items.
     *
     * @return Collection<int, PurchaseOrder>
     */
    public function getPurchaseOrdersForVendorWithAvailableItems(
        int $vendorId
    ): Collection {
        return PurchaseOrder::query()
            ->where('vendor_id', $vendorId)
            ->whereHas('poItems', function (Builder $poItemQ): void {
                PoItem::filterActive($poItemQ);
                $poItemQ->whereHas('penerimaanBarangItems', function ($query): void {
                    $query->whereIn('status', ['accepted', 'diterima', 'ditolak_sebagian'])
                        ->whereHas('penerimaanBarang', function ($receipt): void {
                            $receipt->whereColumn(
                                'goods_receipts.purchase_order_id',
                                'purchase_order.id'
                            );
                        });
                });
            })
            ->with([
                'tenant:id,uuid,company_name',
                'poItems.komoditas:id,uuid,name,unit',
            ])
            ->orderByDesc('created_at')
            ->get()
            ->filter(
                fn (PurchaseOrder $purchaseOrder): bool => $this->getAvailableItems($purchaseOrder)->isNotEmpty()
            )
            ->values();
    }

    /**
     * Paginate invoices belonging to a buyer company (tenant).
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginateForTenant(
        int $tenantId,
        array $filters,
        int $perPage = 10
    ): LengthAwarePaginator {
        $sort = in_array(
            $filters['sort'] ?? null,
            ['nomor_invoice_vendor', 'tanggal_invoice', 'jumlah_tagihan', 'created_at'],
            true
        ) ? (string) $filters['sort'] : 'created_at';

        $direction = strtolower((string) ($filters['direction'] ?? 'desc')) === 'asc'
            ? 'asc'
            : 'desc';

        $driver = DB::getDriverName();
        $op = $driver === 'pgsql' ? 'ilike' : 'like';

        return $this->model->newQuery()
            ->whereHas('purchaseOrder', function ($poQuery) use ($tenantId): void {
                $poQuery->where('perusahaan_buyer_id', $tenantId);
            })
            ->with([
                'purchaseOrder:id,uuid,nomor_po,status,perusahaan_buyer_id',
                'vendor:id,uuid,company_name,contact_email,phone',
                'verifikator:id,uuid,name',
                'items.purchaseOrderItem.komoditas:id,uuid,name,unit',
                'sengketa:id,uuid,invoice_id,status',
            ])
            ->when(! empty($filters['search']), function ($query) use ($filters, $op): void {
                $term = '%'.trim((string) $filters['search']).'%';

                $query->where(function ($q) use ($term, $op): void {
                    $q->where('nomor_invoice_vendor', $op, $term)
                        ->orWhereHas('purchaseOrder', function ($po) use ($term, $op): void {
                            $po->where('nomor_po', $op, $term);
                        })
                        ->orWhereHas('vendor', function ($vendor) use ($term, $op): void {
                            $vendor->where('company_name', $op, $term);
                        });
                });
            })
            ->when(
                ! empty($filters['status_matching']) &&
                $filters['status_matching'] !== 'all',
                fn ($query) => $query->where(
                    'status_matching',
                    $filters['status_matching']
                )
            )
            ->when(
                ! empty($filters['vendor_uuid']) &&
                $filters['vendor_uuid'] !== 'all',
                fn ($query) => $query->whereHas('vendor', function ($vendor) use ($filters): void {
                    $vendor->where('uuid', $filters['vendor_uuid']);
                })
            )
            ->when(! empty($filters['start_date']), fn ($query) => $query->whereDate('tanggal_invoice', '>=', $filters['start_date']))
            ->when(! empty($filters['end_date']), fn ($query) => $query->whereDate('tanggal_invoice', '<=', $filters['end_date']))
            ->orderBy($sort, $direction)
            ->orderBy('id', $direction)
            ->paginate(min($perPage, 100))
            ->withQueryString();
    }

    /**
     * Find an invoice by UUID, scoped to buyer company (tenant).
     */
    public function findByUuidForTenant(
        string $uuid,
        int $tenantId
    ): ?Invoice {
        return $this->model->newQuery()
            ->where('uuid', $uuid)
            ->whereHas('purchaseOrder', function ($poQuery) use ($tenantId): void {
                $poQuery->where('perusahaan_buyer_id', $tenantId);
            })
            ->with([
                'purchaseOrder.tenant',
                'purchaseOrder.poItems.komoditas',
                'purchaseOrder.poItems.penerimaanBarangItems.goodsReceipt',
                'purchaseOrder.penerimaanBarang:id,uuid,purchase_order_id,inspected_at',
                'vendor',
                'verifikator',
                'items.purchaseOrderItem.komoditas',
                'items.purchaseOrderItem.penerimaanBarangItems.goodsReceipt',
                'sengketa.logs.penulis',
                'creditNotes',
                'payments',
            ])
            ->first();
    }

    /**
     * Get aggregate matching status counts for a buyer company (tenant).
     *
     * @return array{total: int, pending: int, matched: int, mismatched: int}
     */
    public function getMatchingCountsForTenant(int $tenantId): array
    {
        $raw = $this->model->newQuery()
            ->whereHas('purchaseOrder', fn ($q) => $q->where('perusahaan_buyer_id', $tenantId))
            ->selectRaw("
                COUNT(*) as total,
                SUM(CASE WHEN status_matching = 'pending' THEN 1 ELSE 0 END) as pending,
                SUM(CASE WHEN status_matching = 'matched' THEN 1 ELSE 0 END) as matched,
                SUM(CASE WHEN status_matching = 'mismatched' THEN 1 ELSE 0 END) as mismatched
            ")
            ->first();

        return [
            'total' => (int) ($raw?->total ?? 0),
            'pending' => (int) ($raw?->pending ?? 0),
            'matched' => (int) ($raw?->matched ?? 0),
            'mismatched' => (int) ($raw?->mismatched ?? 0),
        ];
    }

    /**
     * Update invoice matching verification fields.
     *
     * @param  array<string, mixed>  $attributes
     */
    public function updateMatching(
        Invoice $invoice,
        array $attributes
    ): bool {
        return $invoice->update($attributes);
    }

    public function lockForPurchaseOrder(int $purchaseOrderId, string $uuid): ?Invoice
    {
        return $this->model->newQuery()
            ->where('purchase_order_id', $purchaseOrderId)
            ->where('uuid', $uuid)
            ->lockForUpdate()
            ->first();
    }

    /**
     * Get partner and billed vendor options for the buyer company filter bar.
     *
     * @return list<array{value: string, label: string}>
     */
    public function getFilterVendorOptionsForTenant(int $tenantId): array
    {
        return Vendor::query()
            ->where(function ($query) use ($tenantId): void {
                $query->whereHas('partnerships', function ($partnershipQ) use ($tenantId): void {
                    $partnershipQ->where('tenant_id', $tenantId)
                        ->whereIn('status', [StatusKerjaSama::Agreed->value, StatusKerjaSama::Blocked->value]);
                })->orWhereHas('purchaseOrders', function ($poQ) use ($tenantId): void {
                    $poQ->where('perusahaan_buyer_id', $tenantId)
                        ->whereHas('invoices');
                });
            })
            ->orderBy('company_name')
            ->get(['uuid', 'company_name'])
            ->map(fn (Vendor $vendor): array => [
                'value' => $vendor->uuid,
                'label' => $vendor->company_name,
            ])
            ->values()
            ->all();
    }
}
