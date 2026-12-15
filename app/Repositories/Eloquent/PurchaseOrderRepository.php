<?php

declare(strict_types=1);

namespace App\Repositories\Eloquent;

use App\Enums\NegotiationStatus;
use App\Enums\StatusKerjaSama;
use App\Enums\StatusSengketa;
use App\Models\PoItem;
use App\Models\PurchaseOrder;
use App\Models\Vendor;
use App\Repositories\Contracts\PurchaseOrderRepositoryInterface;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PurchaseOrderRepository implements PurchaseOrderRepositoryInterface
{
    /**
     * Whitelist of sortable column names.
     *
     * @var list<string>
     */
    private const SORTABLE = [
        'nomor_po',
        'tanggal_po',
        'status',
        'created_at',
    ];

    public const ACTIVE_STATUSES = [
        'negosiasi',
        'negotiation',
        'menunggu_tanggapan',
        'disepakati',
        'agreed',
        'dalam_pengiriman',
        'in_transit',
        'diterima_gudang',
        'received',
        'partially_received',
        'ditagih',
        'invoiced',
        'ready_to_pay',
        'siap_dibayar',
    ];

    public const RUNNING_COMMITTED_STATUSES = [
        'disepakati',
        'agreed',
        'dalam_pengiriman',
        'in_transit',
        'diterima_gudang',
        'received',
        'partially_received',
        'ditagih',
        'invoiced',
        'ready_to_pay',
        'siap_dibayar',
    ];

    public function __construct(
        protected PurchaseOrder $model
    ) {}

    /**
     * Paginate purchase orders for a specific tenant with filters and sorting.
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginateForTenant(int $tenantId, array $filters, int $perPage = 10): LengthAwarePaginator
    {
        $sort = in_array($filters['sort'] ?? null, self::SORTABLE, true)
            ? (string) $filters['sort']
            : 'created_at';

        $direction = strtolower((string) ($filters['direction'] ?? 'desc')) === 'asc' ? 'asc' : 'desc';
        $driver = DB::getDriverName();
        $like = $driver === 'pgsql' ? 'ilike' : 'like';

        return $this->model->newQuery()
            ->where('perusahaan_buyer_id', $tenantId)
            ->with([
                'vendor:id,uuid,company_name,contact_email,phone',
                'tenant:id,uuid,company_name,tax_number,address,city,province,postal_code',
                'pembuat:id,uuid,name,email',
                'poItems.komoditas:id,uuid,name,unit',
            ])
            ->when(! empty($filters['search']), function ($query) use ($filters, $like): void {
                $term = '%'.trim((string) $filters['search']).'%';
                $query->where(function ($q) use ($term, $like): void {
                    $q->where('nomor_po', $like, $term)
                        ->orWhereHas('vendor', fn ($v) => $v->where('company_name', $like, $term))
                        ->orWhereHas('poItems.komoditas', fn ($k) => $k->where('name', $like, $term));
                });
            })
            ->when(! empty($filters['status']) && $filters['status'] !== 'all', function ($query) use ($filters): void {
                $this->applyStatusFilter($query, (string) $filters['status']);
            })
            ->when(! empty($filters['vendor_uuid']) && $filters['vendor_uuid'] !== 'all', function ($query) use ($filters): void {
                $query->whereHas('vendor', fn ($v) => $v->where('uuid', (string) $filters['vendor_uuid']));
            })
            ->when(! empty($filters['periode']) && $filters['periode'] !== 'all', function ($query) use ($filters): void {
                $this->applyDatePeriodFilter($query, (string) $filters['periode']);
            })
            ->when(! empty($filters['anggaran']) && $filters['anggaran'] !== 'all', function ($query) use ($filters): void {
                $this->applyBudgetFilter($query, (string) $filters['anggaran']);
            })
            ->orderBy($sort, $direction)
            ->paginate(min($perPage, 100))
            ->withQueryString();
    }

    /**
     * Paginate purchase orders for a specific vendor with filters and sorting.
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginateForVendor(int $vendorId, array $filters, int $perPage = 10): LengthAwarePaginator
    {
        $sort = in_array($filters['sort'] ?? null, self::SORTABLE, true)
            ? (string) $filters['sort']
            : 'created_at';

        $direction = strtolower((string) ($filters['direction'] ?? 'desc')) === 'asc' ? 'asc' : 'desc';
        $driver = DB::getDriverName();
        $like = $driver === 'pgsql' ? 'ilike' : 'like';

        return $this->model->newQuery()
            ->where('vendor_id', $vendorId)
            ->where('status', '!=', 'draft') // Drafts are internal to tenant
            ->with([
                'tenant:id,uuid,company_name,tax_number,address,city,province,postal_code',
                'pembuat:id,uuid,name,email',
                'poItems.komoditas:id,uuid,name,unit',
            ])
            ->when(! empty($filters['search']), function ($query) use ($filters, $like): void {
                $term = '%'.trim((string) $filters['search']).'%';
                $query->where(function ($q) use ($term, $like): void {
                    $q->where('nomor_po', $like, $term)
                        ->orWhereHas('tenant', fn ($t) => $t->where('company_name', $like, $term))
                        ->orWhereHas('poItems.komoditas', fn ($k) => $k->where('name', $like, $term));
                });
            })
            ->when(! empty($filters['status']) && $filters['status'] !== 'all', function ($query) use ($filters): void {
                $this->applyStatusFilter($query, (string) $filters['status']);
            })
            ->when(! empty($filters['periode']) && $filters['periode'] !== 'all', function ($query) use ($filters): void {
                $this->applyDatePeriodFilter($query, (string) $filters['periode']);
            })
            ->orderBy($sort, $direction)
            ->paginate(min($perPage, 100))
            ->withQueryString();
    }

    /**
     * Find a purchase order by UUID, optionally scoped to a tenant or vendor.
     */
    public function findByUuid(string $uuid, ?int $tenantId = null, ?int $vendorId = null): ?PurchaseOrder
    {
        return $this->model->newQuery()
            ->when($tenantId !== null, fn ($q) => $q->where('perusahaan_buyer_id', $tenantId))
            ->when($vendorId !== null, fn ($q) => $q->where('vendor_id', $vendorId))
            ->where('uuid', $uuid)
            ->with([
                'vendor:id,uuid,company_name,contact_email,phone,address,city,province,postal_code',
                'tenant:id,uuid,company_name,tax_number,address,city,province,postal_code',
                'pembuat:id,uuid,name,email',
                'poItems.komoditas:id,uuid,name,unit',
                'chatNegosiasi.pengirim.role',
                'pengiriman.reporter:id,uuid,name,email',
            ])
            ->first();
    }

    /**
     * Generate the next unique PO number for the specified year.
     */
    public function getNextPoNumber(int $year): string
    {
        $prefix = sprintf('PO-%04d-', $year);

        $latest = $this->model->newQuery()
            ->withTrashed()
            ->where('nomor_po', 'like', $prefix.'%')
            ->orderByDesc('nomor_po')
            ->value('nomor_po');

        $sequence = 1;

        if ($latest !== null) {
            $parts = explode('-', $latest);
            $lastSeq = end($parts);
            if (is_numeric($lastSeq)) {
                $sequence = ((int) $lastSeq) + 1;
            }
        }

        return sprintf('%s%04d', $prefix, $sequence);
    }

    /**
     * Create a new purchase order.
     *
     * @param  array<string, mixed>  $attributes
     */
    public function create(array $attributes): PurchaseOrder
    {
        return $this->model->newQuery()->create($attributes);
    }

    /**
     * Update an existing purchase order.
     *
     * @param  array<string, mixed>  $attributes
     */
    public function update(PurchaseOrder $purchaseOrder, array $attributes): bool
    {
        return $purchaseOrder->update($attributes);
    }

    /**
     * Soft delete a purchase order.
     */
    public function delete(PurchaseOrder $purchaseOrder): bool
    {
        return (bool) $purchaseOrder->delete();
    }

    /**
     * Sync items for a purchase order.
     *
     * @param  list<array<string, mixed>>  $items
     */
    public function syncItems(PurchaseOrder $purchaseOrder, array $items): void
    {
        $purchaseOrder->poItems()->delete();

        foreach ($items as $item) {
            // The estimate stays internal; the proposed/final price is set during negotiation.
            PoItem::create([
                'uuid' => (string) Str::uuid(),
                'purchase_order_id' => $purchaseOrder->id,
                'komoditas_id' => $item['komoditas_id'],
                'jumlah_pesanan' => (float) $item['jumlah_pesanan'],
                'estimated_unit_price' => (float) $item['estimated_unit_price'],
                'harga_satuan_po' => null,
                'subtotal' => null,
                'status_item' => NegotiationStatus::Pending,
            ]);
        }
    }

    /**
     * Get partner vendor options for purchase order list filtering.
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
                    $poQ->where('perusahaan_buyer_id', $tenantId);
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

    /**
     * Filter purchase orders by preset date period on `tanggal_po`.
     */
    public function applyDatePeriodFilter($query, string $periode): void
    {
        if ($periode === 'this_month') {
            $query->whereDate('tanggal_po', '>=', now()->startOfMonth()->toDateString())
                ->whereDate('tanggal_po', '<=', now()->endOfMonth()->toDateString());
        } elseif ($periode === 'last_30_days') {
            $query->whereDate('tanggal_po', '>=', now()->subDays(30)->toDateString())
                ->whereDate('tanggal_po', '<=', now()->toDateString());
        }
    }

    /**
     * Filter tenant purchase orders by budget variance against Harga Pagu reference.
     */
    public function applyBudgetFilter($query, string $anggaran): void
    {
        if (! in_array($anggaran, ['sesuai_pagu', 'melebihi_pagu'], true)) {
            return;
        }

        $effectiveTotalSql = '(SELECT COALESCE(SUM(ROUND(po_item.jumlah_pesanan * COALESCE(po_item.harga_satuan_po, po_item.estimated_unit_price), 0)), 0) FROM po_item WHERE po_item.purchase_order_id = purchase_order.id AND po_item.status_item != ?)';
        $operator = $anggaran === 'sesuai_pagu' ? '<=' : '>';

        $query->whereNotNull('harga_pagu_acuan')
            ->where('harga_pagu_acuan', '>', 0)
            ->whereRaw("{$effectiveTotalSql} {$operator} purchase_order.harga_pagu_acuan", [
                NegotiationStatus::Removed->value,
            ]);
    }

    /**
     * Apply status filter including preset groupings.
     */
    public function applyStatusFilter($query, string $status): void
    {
        if ($status === 'aktif') {
            $query->whereIn('status', self::ACTIVE_STATUSES);
        } elseif ($status === 'menunggu_tindakan') {
            $this->applyActionNeededScope($query);
        } elseif ($status === 'berjalan') {
            $query->whereIn('status', self::RUNNING_COMMITTED_STATUSES);
        } elseif ($status === 'sengketa') {
            $this->applySengketaScope($query);
        } else {
            $query->where('status', $status);
        }
    }

    /**
     * Apply action needed scope (new offers in negotiation or ready to pay after 3-way matching).
     */
    public function applyActionNeededScope($query): void
    {
        $query->where(function ($q): void {
            // Kondisi 1: PO dalam negosiasi dengan tawaran baru
            $q->where(function ($sub): void {
                $sub->whereIn('status', ['negosiasi', 'negotiation'])
                    ->where(function ($offerQ): void {
                        $offerQ->whereHas('poItems', function (Builder $itemQ): void {
                            PoItem::filterActive($itemQ);
                            $itemQ->whereNotNull('harga_tawar_vendor')
                                ->where('harga_tawar_vendor', '>', 0);
                        })->orWhereHas('chatNegosiasi', function ($chatQ): void {
                            $chatQ->whereNotNull('offer_amount')
                                ->where('offer_amount', '>', 0);
                        });
                    });
            })
            // Kondisi 2: PO siap dibayar pasca lolos 3-Way Matching (belum lunas/selesai)
                ->orWhere(function ($sub): void {
                    $sub->whereNotIn('status', ['lunas', 'paid', 'dibatalkan', 'cancelled', 'sengketa'])
                        ->where(function ($readyQ): void {
                            $readyQ->whereIn('status', ['ready_to_pay', 'siap_dibayar'])
                                ->orWhereHas('invoices', function ($invQ): void {
                                    $invQ->whereIn('status_matching', ['cocok', 'matched']);
                                });
                        });
                });
        });
    }

    /**
     * Apply sengketa / attention scope (dispute status, failed 3-way matching, or rejected QC).
     */
    public function applySengketaScope($query): void
    {
        $query->where(function ($q): void {
            $q->whereIn('status', ['sengketa', 'dispute'])
                ->orWhereHas('invoices', function ($invQ): void {
                    $invQ->whereIn('status_matching', ['gagal', 'mismatched'])
                        ->orWhereHas('sengketa', function ($disputeQ): void {
                            $disputeQ->whereNull('resolved_at')
                                ->where('status', '!=', StatusSengketa::Resolved->value);
                        });
                })
                ->orWhereHas('penerimaanBarang.items', function ($qcQ): void {
                    $qcQ->whereIn('status', ['rejected', 'ditolak']);
                });
        });
    }

    /**
     * Get summary statistics for purchase orders belonging to a tenant.
     *
     * @return array<string, mixed>
     */
    public function getStatisticsForTenant(int $tenantId): array
    {
        $activeCount = $this->model->newQuery()
            ->where('perusahaan_buyer_id', $tenantId)
            ->whereIn('status', self::ACTIVE_STATUSES)
            ->count();

        $draftCount = $this->model->newQuery()
            ->where('perusahaan_buyer_id', $tenantId)
            ->where('status', 'draft')
            ->count();

        $actionNeededCount = $this->model->newQuery()
            ->where('perusahaan_buyer_id', $tenantId)
            ->tap(fn ($q) => $this->applyActionNeededScope($q))
            ->count();

        $runningQuery = PoItem::query();
        PoItem::filterActive($runningQuery);
        $runningTotalAmount = (float) $runningQuery
            ->whereHas('purchaseOrder', function ($q) use ($tenantId): void {
                $q->where('perusahaan_buyer_id', $tenantId)
                    ->whereIn('status', self::RUNNING_COMMITTED_STATUSES);
            })->sum('subtotal');

        $perluPerhatianCount = $this->model->newQuery()
            ->where('perusahaan_buyer_id', $tenantId)
            ->tap(fn ($q) => $this->applySengketaScope($q))
            ->count();

        return [
            'total_aktif' => [
                'count' => $activeCount,
                'draft_count' => $draftCount,
            ],
            'menunggu_tindakan' => [
                'count' => $actionNeededCount,
            ],
            'total_nilai_berjalan' => [
                'amount' => $runningTotalAmount,
                'formatted' => 'Rp '.number_format($runningTotalAmount, 0, ',', '.'),
            ],
            'perlu_perhatian' => [
                'count' => $perluPerhatianCount,
            ],
        ];
    }

    /**
     * Get summary statistics for purchase orders belonging to a vendor.
     *
     * @return array<string, mixed>
     */
    public function getStatisticsForVendor(int $vendorId): array
    {
        $activeCount = $this->model->newQuery()
            ->where('vendor_id', $vendorId)
            ->whereIn('status', self::ACTIVE_STATUSES)
            ->count();

        $actionNeededCount = $this->model->newQuery()
            ->where('vendor_id', $vendorId)
            ->tap(fn ($q) => $this->applyActionNeededScope($q))
            ->count();

        $runningQuery = PoItem::query();
        PoItem::filterActive($runningQuery);
        $runningTotalAmount = (float) $runningQuery
            ->whereHas('purchaseOrder', function ($q) use ($vendorId): void {
                $q->where('vendor_id', $vendorId)
                    ->whereIn('status', self::RUNNING_COMMITTED_STATUSES);
            })->sum('subtotal');

        $perluPerhatianCount = $this->model->newQuery()
            ->where('vendor_id', $vendorId)
            ->tap(fn ($q) => $this->applySengketaScope($q))
            ->count();

        return [
            'total_aktif' => [
                'count' => $activeCount,
                'draft_count' => 0,
            ],
            'menunggu_tindakan' => [
                'count' => $actionNeededCount,
            ],
            'total_nilai_berjalan' => [
                'amount' => $runningTotalAmount,
                'formatted' => 'Rp '.number_format($runningTotalAmount, 0, ',', '.'),
            ],
            'perlu_perhatian' => [
                'count' => $perluPerhatianCount,
            ],
        ];
    }

    /**
     * Reload a purchase order with its items under a row lock, so concurrent negotiation
     * actions on the same PO are applied one after another. Call inside a transaction.
     */
    public function lockForNegotiation(int $purchaseOrderId): PurchaseOrder
    {
        $purchaseOrder = $this->model->newQuery()->whereKey($purchaseOrderId)->lockForUpdate()->firstOrFail();
        $purchaseOrder->setRelation('poItems', $purchaseOrder->poItems()->with('komoditas:id,uuid,name,unit')->orderBy('id')->get());

        return $purchaseOrder;
    }

    /**
     * Update negotiation fields of a single item.
     *
     * @param  array<string, mixed>  $attributes
     */
    public function updateItem(PoItem $item, array $attributes): void
    {
        $item->update($attributes);
    }
}
