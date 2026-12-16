<?php

declare(strict_types=1);

namespace App\Services;

use App\Enums\CreditNoteStatus;
use App\Enums\PemicuSengketa;
use App\Enums\RoleName;
use App\Enums\StatusItemPenerimaan;
use App\Enums\StatusMatching;
use App\Enums\StatusPurchaseOrder;
use App\Enums\StatusSengketa;
use App\Models\CreditNote;
use App\Models\Invoice;
use App\Models\LogSengketa;
use App\Models\PoItem;
use App\Models\PurchaseOrder;
use App\Models\Role;
use App\Models\Sengketa;
use App\Models\User;
use App\Repositories\Contracts\InvoiceRepositoryInterface;
use App\Repositories\Contracts\SengketaRepositoryInterface;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class InvoiceService
{
    private const INVOICE_DISK = 'local';

    private const INVOICE_DIRECTORY = 'vendors/invoices';

    public function __construct(
        private readonly InvoiceRepositoryInterface $invoiceRepository,
        private readonly FileStorageService $fileStorage,
        private readonly SengketaRepositoryInterface $sengketaRepository,
        private readonly ?NotificationService $notificationService = null,
        private readonly ?DashboardService $dashboardService = null,
    ) {}

    /**
     * Menghapus cache dashboard yang terdampak perubahan invoice.
     */
    private function invalidateInvoiceDashboards(
        int $tenantId,
        int $vendorId,
    ): void {
        $this->dashboardService?->invalidateTenantDashboards($tenantId);
        $this->dashboardService?->invalidateVendorDashboard($vendorId);
    }

    /**
     * Get the authenticated vendor's invoices.
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginateForVendor(
        User $actor,
        array $filters = [],
        int $perPage = 10
    ): LengthAwarePaginator {
        return $this->invoiceRepository->paginateForVendor(
            $this->getVendorId($actor),
            $filters,
            $perPage
        );
    }

    /**
     * Get purchase orders that still have accepted QC quantities available.
     *
     * @return Collection<int, PurchaseOrder>
     */
    public function getPurchaseOrdersForInvoice(User $actor): Collection
    {
        return $this->invoiceRepository
            ->getPurchaseOrdersForVendorWithAvailableItems(
                $this->getVendorId($actor)
            );
    }

    /**
     * Find an invoice scoped to the authenticated vendor.
     */
    public function findInvoiceForVendor(
        User $actor,
        string $invoiceUuid
    ): Invoice {
        $invoice = $this->invoiceRepository->findByUuid(
            $invoiceUuid,
            $this->getVendorId($actor)
        );

        if ($invoice === null) {
            throw (new ModelNotFoundException)->setModel(Invoice::class);
        }

        return $invoice;
    }

    /**
     * Find an invoice scoped to the authenticated user (Vendor or Buyer Tenant) and authorize view.
     *
     * @throws AuthorizationException|ModelNotFoundException
     */
    public function findInvoiceForUser(
        User $actor,
        string $invoiceUuid
    ): Invoice {
        if ($actor->isVendor() && $actor->vendor_id !== null) {
            $invoice = $this->findInvoiceForVendor($actor, $invoiceUuid);
        } elseif ($actor->tenant_id !== null) {
            $invoice = $this->findInvoiceForTenant($actor, $invoiceUuid);
        } else {
            throw new AuthorizationException('Anda tidak memiliki akses ke dokumen invoice ini.');
        }

        Gate::forUser($actor)->authorize('view', $invoice);

        return $invoice;
    }

    public function findPurchaseOrderForVendor(
        User $actor,
        string $purchaseOrderUuid
    ): PurchaseOrder {
        $purchaseOrder = $this->invoiceRepository->findPurchaseOrderForVendor(
            $purchaseOrderUuid,
            $this->getVendorId($actor)
        );

        if ($purchaseOrder === null) {
            throw (new ModelNotFoundException)->setModel(PurchaseOrder::class);
        }

        return $purchaseOrder;
    }

    /**
     * Preview accepted QC items that have not been invoiced.
     *
     * @return array{
     *     purchase_order: PurchaseOrder,
     *     items: Collection<int, PoItem>,
     *     total_amount: string
     * }
     */
    public function preview(
        User $actor,
        string $purchaseOrderUuid
    ): array {
        $purchaseOrder = $this->findPurchaseOrderForVendor(
            $actor,
            $purchaseOrderUuid
        );

        $items = $this->invoiceRepository->getAvailableItems($purchaseOrder);

        return [
            'purchase_order' => $purchaseOrder,
            'items' => $items,
            'total_amount' => $this->calculateTotal($items),
        ];
    }

    /**
     * Issue an invoice for all accepted and not-yet-invoiced quantities.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(User $actor, array $data): Invoice
    {
        $vendorId = $this->getVendorId($actor);
        $purchaseOrderUuid = (string) ($data['purchase_order_uuid'] ?? '');

        if ($purchaseOrderUuid === '') {
            throw ValidationException::withMessages([
                'purchase_order_uuid' => 'Purchase Order wajib dipilih.',
            ]);
        }

        $purchaseOrder = $this->invoiceRepository->findPurchaseOrderForVendor(
            $purchaseOrderUuid,
            $vendorId
        );

        if ($purchaseOrder === null) {
            throw ValidationException::withMessages([
                'purchase_order_uuid' => 'Purchase Order tidak ditemukan.',
            ]);
        }

        $tenantId = (int) $purchaseOrder->perusahaan_buyer_id;

        $file = $data['file_invoice'] ?? null;

        if ($file !== null && ! $file instanceof UploadedFile) {
            throw ValidationException::withMessages([
                'file_invoice' => 'File invoice tidak valid.',
            ]);
        }

        $invoiceNumber = trim(
            (string) ($data['nomor_invoice_vendor'] ?? '')
        );

        if ($invoiceNumber === '') {
            throw ValidationException::withMessages([
                'nomor_invoice_vendor' => 'Nomor invoice wajib diisi.',
            ]);
        }

        $invoiceDate = $data['tanggal_invoice'] ?? null;

        if (blank($invoiceDate)) {
            throw ValidationException::withMessages([
                'tanggal_invoice' => 'Tanggal invoice wajib diisi.',
            ]);
        }

        $filePath = $file instanceof UploadedFile
            ? $this->fileStorage->store(
                $file,
                self::INVOICE_DIRECTORY,
                self::INVOICE_DISK,
                uuidName: true
            )
            : null;

        $invoice = $this->fileStorage->rollbackOnFailure(
            self::INVOICE_DISK,
            $filePath,
            fn (): Invoice => DB::transaction(function () use (
                $purchaseOrder,
                $vendorId,
                $invoiceNumber,
                $invoiceDate,
                $filePath
            ): Invoice {
                PurchaseOrder::query()
                    ->whereKey($purchaseOrder->getKey())
                    ->lockForUpdate()
                    ->firstOrFail();

                $availableItems = $this->invoiceRepository->getAvailableItems(
                    $purchaseOrder
                );

                if ($availableItems->isEmpty()) {
                    throw ValidationException::withMessages([
                        'purchase_order_uuid' => 'Tidak ada barang lolos QC yang belum ditagihkan.',
                    ]);
                }

                $invoiceItems = [];

                foreach ($availableItems as $item) {
                    if ($item->isRemoved()) {
                        continue;
                    }

                    $quantity = (float) $item->getAttribute(
                        'jumlah_tersedia_ditagihkan'
                    );

                    $unitPrice = (float) $item->harga_satuan_po;

                    if ($quantity <= 0 || $unitPrice < 0) {
                        continue;
                    }

                    $subtotal = round($quantity * $unitPrice, 2);

                    $invoiceItems[] = [
                        'purchase_order_item_id' => $item->getKey(),
                        'quantity' => number_format($quantity, 3, '.', ''),
                        'unit_price' => number_format($unitPrice, 2, '.', ''),
                        'subtotal' => number_format($subtotal, 2, '.', ''),
                    ];
                }

                if ($invoiceItems === []) {
                    throw ValidationException::withMessages([
                        'purchase_order_uuid' => 'Tidak ada barang yang dapat ditagihkan.',
                    ]);
                }

                $totalAmount = array_sum(array_map(
                    fn (array $item): float => (float) $item['subtotal'],
                    $invoiceItems
                ));

                return $this->invoiceRepository->createWithItems(
                    [
                        'purchase_order_id' => $purchaseOrder->getKey(),
                        'vendor_id' => $vendorId,
                        'nomor_invoice_vendor' => $invoiceNumber,
                        'jumlah_tagihan' => number_format($totalAmount, 2, '.', ''),
                        'file_invoice' => $filePath,
                        'tanggal_invoice' => $invoiceDate,
                        'status_matching' => 'pending',
                    ],
                    $invoiceItems
                );
            })
        );

        // Hapus cache hanya setelah invoice berhasil dibuat.
        $this->invalidateInvoiceDashboards($tenantId, $vendorId);

        if ($this->notificationService !== null) {
            $purchaseOrder->loadMissing('vendor');
            $vendorName = $purchaseOrder->vendor?->company_name ?? 'Vendor';
            $tenantRecipients = $this->getTenantUsersByRoles(
                $tenantId,
                [RoleName::Owner->value, RoleName::Purchasing->value]
            );

            $this->notificationService->sendToMany(
                $tenantRecipients,
                'invoice',
                "Tagihan Baru Masuk: {$invoice->nomor_invoice_vendor}",
                "{$vendorName} baru saja menerbitkan tagihan {$invoice->nomor_invoice_vendor} untuk PO {$purchaseOrder->nomor_po}. Yuk lakukan verifikasi 3-Way Matching!",
                route('verifikasi-tagihan.show', $invoice->uuid, false),
                ['invoice_uuid' => $invoice->uuid, 'po_uuid' => $purchaseOrder->uuid]
            );
        }

        return $invoice;
    }

    /**
     * Get the authenticated buyer tenant's invoices with filters and pagination.
     *
     * @param  array<string, mixed>  $filters
     */
    public function paginateForTenant(
        User $actor,
        array $filters = [],
        int $perPage = 10
    ): LengthAwarePaginator {
        return $this->invoiceRepository->paginateForTenant(
            $this->getTenantId($actor),
            $filters,
            $perPage
        );
    }

    /**
     * Get aggregate matching status counts for the buyer tenant.
     *
     * @return array{total: int, pending: int, matched: int, mismatched: int}
     */
    public function getCountsForTenant(User $actor): array
    {
        return $this->invoiceRepository->getMatchingCountsForTenant(
            $this->getTenantId($actor)
        );
    }

    /**
     * Get vendor filter options for the buyer tenant's invoice verification page.
     *
     * @return list<array{value: string, label: string}>
     */
    public function getIndexVendorOptions(User $actor): array
    {
        if ($actor->tenant_id === null) {
            return [];
        }

        return $this->invoiceRepository->getFilterVendorOptionsForTenant(
            (int) $actor->tenant_id
        );
    }

    /**
     * Find an invoice scoped to the authenticated buyer tenant.
     */
    public function findInvoiceForTenant(
        User $actor,
        string $invoiceUuid
    ): Invoice {
        $invoice = $this->invoiceRepository->findByUuidForTenant(
            $invoiceUuid,
            $this->getTenantId($actor)
        );

        if ($invoice === null) {
            throw (new ModelNotFoundException)->setModel(Invoice::class);
        }

        return $invoice;
    }

    /**
     * Perform 3-Way Matching comparison among PO, Goods Receipt, and Invoice.
     * Tolerance = 0 per BR-12 and PRD Decision Q-31.
     *
     * @return array{
     *     is_matched: bool,
     *     discrepancy_types: list<string>,
     *     items: list<array<string, mixed>>,
     *     summary: array<string, mixed>
     * }
     */
    public function calculateThreeWayMatching(Invoice $invoice): array
    {
        $invoice->loadMissing([
            'creditNotes',
            'purchaseOrder.poItems.komoditas',
            'purchaseOrder.poItems.penerimaanBarangItems.goodsReceipt',
            'items.purchaseOrderItem.komoditas',
            'items.purchaseOrderItem.penerimaanBarangItems',
        ]);

        $itemsResult = [];
        $discrepancyTypes = [];
        $mismatchNotes = [];

        $totalPoAmount = 0.0;
        $totalReceivedAmount = 0.0;
        $totalInvoicedAmount = 0.0;

        foreach ($invoice->items as $item) {
            $poItem = $item->purchaseOrderItem;
            if ($poItem !== null && $poItem->isRemoved() && (float) $item->subtotal === 0.0) {
                continue;
            }
            $commodity = $poItem?->komoditas;
            $commodityName = $commodity?->name ?? 'Komoditas';
            $unit = $commodity?->unit ?? 'kg';

            $invQty = (float) $item->quantity;
            $invUnitPrice = (float) $item->unit_price;
            $invSubtotal = (float) $item->subtotal;

            $poQty = (float) ($poItem?->jumlah_pesanan ?? 0);
            $poUnitPrice = (float) ($poItem?->harga_satuan_po ?? 0);
            $poSubtotal = (float) ($poItem?->subtotal ?? 0);

            $acceptedReceiptItems = $poItem?->penerimaanBarangItems?->filter(function ($pbi) {
                $statusVal = is_object($pbi->status) ? $pbi->status->value : $pbi->status;

                return in_array($statusVal, [StatusItemPenerimaan::Accepted->value, 'accepted', 'diterima'], true);
            }) ?? collect();

            $acceptedQty = (float) $acceptedReceiptItems->sum(function ($pbi) {
                return (float) ($pbi->received_quantity ?? $pbi->jumlah_diterima ?? 0);
            });

            $rejectedReceiptItems = $poItem?->penerimaanBarangItems?->filter(function ($pbi) {
                $statusVal = is_object($pbi->status) ? $pbi->status->value : $pbi->status;

                return in_array($statusVal, [StatusItemPenerimaan::Rejected->value, 'rejected', 'ditolak'], true);
            }) ?? collect();

            $rejectedQty = (float) $rejectedReceiptItems->sum(function ($pbi) {
                return (float) ($pbi->received_quantity ?? $pbi->jumlah_diterima ?? 0);
            });

            $itemNotes = [];
            $qtyMatched = true;
            $priceMatched = true;
            $subtotalMatched = true;

            if ($invQty > $acceptedQty + 0.0001) {
                $qtyMatched = false;
                $msg = "Kuantitas ditagih ({$invQty} {$unit}) melebihi kuantitas yang diterima di gudang ({$acceptedQty} {$unit}) untuk {$commodityName}.";
                $itemNotes[] = $msg;
                $mismatchNotes[] = $msg;
                $discrepancyTypes['quantity_mismatch'] = true;
            } elseif ($invQty > $poQty + 0.0001) {
                $qtyMatched = false;
                $msg = "Kuantitas ditagih ({$invQty} {$unit}) melebihi kuantitas kesepakatan PO ({$poQty} {$unit}) untuk {$commodityName}.";
                $itemNotes[] = $msg;
                $mismatchNotes[] = $msg;
                $discrepancyTypes['quantity_mismatch'] = true;
            } elseif (abs($invQty - $acceptedQty) >= 0.0001) {
                $qtyMatched = false;
                $msg = "Kuantitas ditagih ({$invQty} {$unit}) tidak sama dengan kuantitas yang diterima di gudang ({$acceptedQty} {$unit}) untuk {$commodityName}.";
                $itemNotes[] = $msg;
                $mismatchNotes[] = $msg;
                $discrepancyTypes['quantity_mismatch'] = true;
            }

            if (abs($invUnitPrice - $poUnitPrice) >= 0.01) {
                $priceMatched = false;
                $msg = 'Harga satuan ditagih (Rp '.number_format($invUnitPrice, 0, ',', '.').') tidak sesuai dengan harga kesepakatan PO (Rp '.number_format($poUnitPrice, 0, ',', '.').") untuk {$commodityName}.";
                $itemNotes[] = $msg;
                $mismatchNotes[] = $msg;
                $discrepancyTypes['amount_mismatch'] = true;
            }

            $expectedSubtotal = round($invQty * $poUnitPrice, 2);

            if (abs($invSubtotal - $expectedSubtotal) >= 0.01) {
                $subtotalMatched = false;
                $msg = 'Subtotal ditagih (Rp '.number_format($invSubtotal, 0, ',', '.').') tidak sesuai dengan perhitungan kuantitas x harga PO (Rp '.number_format($expectedSubtotal, 0, ',', '.').") untuk {$commodityName}.";
                $itemNotes[] = $msg;
                $mismatchNotes[] = $msg;
                $discrepancyTypes['amount_mismatch'] = true;
            }

            $itemMatched = $qtyMatched && $priceMatched && $subtotalMatched;

            $receivedSubtotal = round($acceptedQty * $poUnitPrice, 2);
            $totalPoAmount += $poSubtotal;
            $totalReceivedAmount += $receivedSubtotal;
            $totalInvoicedAmount += $invSubtotal;

            $itemsResult[] = [
                'purchase_order_item_id' => $poItem?->id,
                'po_item_uuid' => $poItem?->uuid,
                'commodity_name' => $commodityName,
                'unit' => $unit,
                'po_quantity' => $poQty,
                'received_quantity' => $acceptedQty,
                'rejected_quantity' => $rejectedQty,
                'invoiced_quantity' => $invQty,
                'po_unit_price' => $poUnitPrice,
                'invoiced_unit_price' => $invUnitPrice,
                'po_subtotal' => $poSubtotal,
                'received_subtotal' => $receivedSubtotal,
                'invoiced_subtotal' => $invSubtotal,
                'quantity_matched' => $qtyMatched,
                'price_matched' => $priceMatched,
                'subtotal_matched' => $subtotalMatched,
                'is_matched' => $itemMatched,
                'notes' => $itemNotes,
            ];
        }

        $headerTotal = (float) $invoice->jumlah_tagihan;
        $headerTotalMatched = abs($headerTotal - $totalInvoicedAmount) < 0.01;

        if (! $headerTotalMatched) {
            $msg = 'Total jumlah tagihan pada invoice (Rp '.number_format($headerTotal, 0, ',', '.').') berbeda dengan total rincian barang (Rp '.number_format($totalInvoicedAmount, 0, ',', '.').').';
            $mismatchNotes[] = $msg;
            $discrepancyTypes['amount_mismatch'] = true;
        }

        $isOverallMatched = $headerTotalMatched && collect($itemsResult)->every(fn ($i) => $i['is_matched']);

        $confirmedCreditTotal = (float) $invoice->creditNotes
            ->filter(fn (CreditNote $note): bool => $note->status === CreditNoteStatus::Confirmed)
            ->sum('amount');

        $payableAmount = round($headerTotal - $confirmedCreditTotal, 2);

        $receivedValue = round((float) collect($itemsResult)->sum(
            fn (array $i): float => round(min($i['invoiced_quantity'], $i['received_quantity']) * $i['po_unit_price'], 2)
        ), 2);

        $settledByCreditNote = ! $isOverallMatched
            && $confirmedCreditTotal > 0
            && abs($payableAmount - $receivedValue) < 0.01;

        return [
            'is_matched' => $isOverallMatched || $settledByCreditNote,
            'discrepancy_types' => array_keys($discrepancyTypes),
            'items' => $itemsResult,
            'summary' => [
                'total_po_items' => count($itemsResult),
                'total_po_amount' => $totalPoAmount,
                'total_received_amount' => $totalReceivedAmount,
                'total_invoiced_amount' => $totalInvoicedAmount,
                'invoice_header_amount' => $headerTotal,
                'header_total_matched' => $headerTotalMatched,
                'mismatch_notes' => $mismatchNotes,
                'confirmed_credit_total' => $confirmedCreditTotal,
                'payable_amount' => $payableAmount,
                'received_value' => $receivedValue,
                'settled_by_credit_note' => $settledByCreditNote,
            ],
        ];
    }

    /**
     * Execute 3-Way Matching verification for the given invoice (Buyer side).
     *
     * @return array{
     *     status: string,
     *     message: string,
     *     is_matched: bool,
     *     matching_result: array<string, mixed>,
     *     dispute: ?Sengketa
     * }
     */
    public function verify(User $actor, string $invoiceUuid): array
    {
        $invoice = $this->findInvoiceForTenant($actor, $invoiceUuid);

        Gate::forUser($actor)->authorize('verify', $invoice);

        if ($this->sengketaRepository->hasOpenForInvoice((int) $invoice->id)) {
            throw ValidationException::withMessages([
                'invoice' => 'Tagihan ini masih memiliki sengketa yang belum Selesai.',
            ]);
        }

        $matchingResult = $this->calculateThreeWayMatching($invoice);
        $isMatched = $matchingResult['is_matched'];
        $po = $invoice->purchaseOrder;

        $result = DB::transaction(function () use (
            $invoice,
            $po,
            $actor,
            $matchingResult,
            $isMatched
        ): array {
            $dispute = null;

            if ($isMatched) {
                $this->invoiceRepository->updateMatching($invoice, [
                    'status_matching' => StatusMatching::Matched->value,
                    'matching_result' => $matchingResult,
                    'diverifikasi_oleh' => $actor->id,
                    'diverifikasi_pada' => now(),
                ]);

                $po->update([
                    'status' => StatusPurchaseOrder::ReadyToPay->value,
                ]);

                if ($this->notificationService !== null) {
                    $vendorUsers = User::query()
                        ->where('vendor_id', $invoice->vendor_id)
                        ->where('is_active', true)
                        ->get();

                    $this->notificationService->sendToMany(
                        $vendorUsers,
                        'invoice',
                        'Tagihan Disetujui (3-Way Matching)',
                        "Kabar baik! Tagihan {$invoice->nomor_invoice_vendor} untuk PO {$po->nomor_po} sudah lolos 3-Way Matching dan siap diproses pembayarannya.",
                        route('invoice.show', $invoice->uuid, false)
                    );

                    $buyerRecipients = $this->getTenantUsersByRoles(
                        (int) $po->perusahaan_buyer_id,
                        [RoleName::Owner->value, RoleName::Purchasing->value],
                        (int) $actor->id
                    );

                    $this->notificationService->sendToMany(
                        $buyerRecipients,
                        'invoice',
                        'Verifikasi Tagihan Sesuai',
                        "{$actor->name} memverifikasi tagihan {$invoice->nomor_invoice_vendor} (3-Way Matching cocok). PO {$po->nomor_po} kini siap dibayar!",
                        route('verifikasi-tagihan.show', $invoice->uuid, false)
                    );
                }

                return [
                    'status' => 'matched',
                    'message' => "Verifikasi 3-Way Matching berhasil. Invoice {$invoice->nomor_invoice_vendor} Sesuai dan PO {$po->nomor_po} berstatus Siap Dibayar.",
                    'is_matched' => true,
                    'matching_result' => $matchingResult,
                    'dispute' => null,
                ];
            }

            $this->invoiceRepository->updateMatching($invoice, [
                'status_matching' => StatusMatching::Mismatched->value,
                'matching_result' => $matchingResult,
                'diverifikasi_oleh' => $actor->id,
                'diverifikasi_pada' => now(),
            ]);

            $triggerType = in_array('quantity_mismatch', $matchingResult['discrepancy_types'], true)
                ? PemicuSengketa::QuantityMismatch->value
                : PemicuSengketa::AmountMismatch->value;

            $firstMismatchItem = collect($matchingResult['items'])->first(fn ($i) => ! $i['is_matched']);
            $poItemId = $firstMismatchItem['purchase_order_item_id'] ?? null;

            $notesSummary = implode('; ', $matchingResult['summary']['mismatch_notes']);
            $reason = "Ketidaksesuaian verifikasi 3-Way Matching pada Invoice {$invoice->nomor_invoice_vendor}: {$notesSummary}";

            $dispute = Sengketa::create([
                'uuid' => (string) Str::uuid(),
                'purchase_order_id' => $po->id,
                'purchase_order_item_id' => $poItemId,
                'invoice_id' => $invoice->id,
                'trigger_type' => $triggerType,
                'reason' => $reason,
                'opened_by' => $actor->id,
                'status' => StatusSengketa::Open->value,
                'opened_at' => now(),
                'resolved_at' => null,
            ]);

            LogSengketa::create([
                'uuid' => (string) Str::uuid(),
                'dispute_id' => $dispute->id,
                'user_id' => $actor->id,
                'type' => 'status_change',
                'message' => "Sistem membuka sengketa otomatis akibat ketidaksesuaian 3-Way Matching pada Invoice {$invoice->nomor_invoice_vendor}: {$reason}",
                'attachment_path' => null,
            ]);

            if ($this->notificationService !== null) {
                $vendorUsers = User::query()
                    ->where('vendor_id', $invoice->vendor_id)
                    ->where('is_active', true)
                    ->get();

                $this->notificationService->sendToMany(
                    $vendorUsers,
                    'dispute',
                    'Tagihan Perlu Peninjauan (Sengketa)',
                    "Tagihan {$invoice->nomor_invoice_vendor} belum sesuai hasil 3-Way Matching sehingga masuk ke Log Sengketa. Yuk cek detail selisihnya!",
                    route('log-sengketa.show', $dispute->uuid, false)
                );

                $disputeStakeholders = $this->getTenantUsersByRoles(
                    (int) $po->perusahaan_buyer_id,
                    [RoleName::Owner->value, RoleName::Manajemen->value, RoleName::Purchasing->value],
                    (int) $actor->id
                );

                $this->notificationService->sendToMany(
                    $disputeStakeholders,
                    'dispute',
                    'Sengketa 3-Way Matching Terbuka',
                    "Terdeteksi selisih saat verifikasi tagihan {$invoice->nomor_invoice_vendor} (PO {$po->nomor_po}). Sengketa otomatis dibuka untuk ditindaklanjuti.",
                    route('log-sengketa.show', $dispute->uuid, false)
                );
            }

            return [
                'status' => 'mismatched',
                'message' => 'Hasil 3-Way Matching menunjukkan ketidaksesuaian. Sengketa pengadaan telah dibuka secara otomatis.',
                'is_matched' => false,
                'matching_result' => $matchingResult,
                'dispute' => $dispute,
            ];
        });

        // Hapus cache setelah verifikasi dan perubahan status berhasil.
        $this->invalidateInvoiceDashboards(
            (int) $po->perusahaan_buyer_id,
            (int) $invoice->vendor_id
        );

        return $result;
    }

    /**
     * Get active tenant users by role names, optionally excluding an actor.
     *
     * @param  list<string>  $roleNames
     * @return Collection<int, User>
     */
    private function getTenantUsersByRoles(int $tenantId, array $roleNames, ?int $excludeUserId = null): Collection
    {
        $roleIds = Role::query()->whereIn('name', $roleNames)->pluck('id');

        $query = User::query()
            ->where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->whereIn('role_id', $roleIds);

        if ($excludeUserId !== null) {
            $query->where('id', '!=', $excludeUserId);
        }

        return $query->get();
    }

    /**
     * Get the vendor ID from the authenticated user.
     */
    private function getVendorId(User $actor): int
    {
        $vendorId = $actor->vendor_id;

        if (! $vendorId) {
            abort(403, 'Akun ini tidak memiliki akses sebagai Vendor.');
        }

        return (int) $vendorId;
    }

    /**
     * Get the tenant ID from the authenticated buyer user.
     */
    private function getTenantId(User $actor): int
    {
        $tenantId = $actor->tenant_id;

        if (! $tenantId) {
            abort(403, 'Akun ini tidak memiliki akses sebagai Buyer / Tenant.');
        }

        return (int) $tenantId;
    }

    /**
     * Calculate the total amount of available invoice items.
     *
     * @param  Collection<int, PoItem>  $items
     */
    private function calculateTotal(Collection $items): string
    {
        $total = 0;

        foreach ($items as $item) {
            $quantity = (float) $item->getAttribute(
                'jumlah_tersedia_ditagihkan'
            );

            $unitPrice = (float) $item->harga_satuan_po;

            $total += round($quantity * $unitPrice, 2);
        }

        return number_format($total, 2, '.', '');
    }
}
