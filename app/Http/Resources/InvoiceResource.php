<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Enums\CreditNoteStatus;
use App\Enums\PaymentStatus;
use App\Enums\StatusPurchaseOrder;
use App\Models\CreditNote;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Invoice
 */
class InvoiceResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'nomor_invoice_vendor' => $this->nomor_invoice_vendor,
            'tanggal_invoice' => $this->tanggal_invoice?->format('Y-m-d'),
            'jumlah_tagihan' => $this->jumlah_tagihan,
            'file_invoice' => $this->file_invoice,
            'status_matching' => is_object($this->status_matching) ? $this->status_matching->value : $this->status_matching,
            'matching_result' => $this->matching_result,
            'diverifikasi_pada' => $this->diverifikasi_pada?->toISOString(),

            'verifikator' => $this->whenLoaded(
                'verifikator',
                fn () => [
                    'uuid' => $this->verifikator?->uuid,
                    'name' => $this->verifikator?->name,
                ]
            ),

            'purchase_order' => $this->whenLoaded(
                'purchaseOrder',
                function (): array {
                    $po = $this->purchaseOrder;
                    $statusValue = $po?->status instanceof \BackedEnum ? $po->status->value : $po?->status;
                    $statusLabel = $po?->status instanceof StatusPurchaseOrder
                        ? $po->status->label()
                        : (StatusPurchaseOrder::tryFrom((string) $statusValue)?->label() ?? $statusValue);

                    $latestReceipt = null;
                    if ($po !== null && $po->relationLoaded('penerimaanBarang')) {
                        $latestReceipt = $po->penerimaanBarang->first();
                    } elseif ($po !== null && $po->relationLoaded('poItems')) {
                        $latestReceipt = $po->resolveActivePoItems()
                            ->flatMap(fn ($item) => $item->relationLoaded('penerimaanBarangItems') ? $item->penerimaanBarangItems : collect())
                            ->map(fn ($pbi) => $pbi->relationLoaded('goodsReceipt') ? $pbi->goodsReceipt : null)
                            ->filter()
                            ->sortByDesc('id')
                            ->first();
                    }

                    return [
                        'uuid' => $po?->uuid,
                        'nomor_po' => $po?->nomor_po,
                        'status' => $statusValue,
                        'status_label' => $statusLabel,
                        'latest_goods_receipt_uuid' => $latestReceipt?->uuid,
                    ];
                }
            ),

            'vendor' => $this->whenLoaded(
                'vendor',
                fn () => [
                    'uuid' => $this->vendor?->uuid,
                    'company_name' => $this->vendor?->company_name,
                    'contact_email' => $this->vendor?->contact_email,
                    'phone' => $this->vendor?->phone,
                ]
            ),

            'items' => InvoiceItemResource::collection(
                $this->whenLoaded('items', fn () => $this->items->filter(
                    static fn (InvoiceItem $item): bool => ! (
                        $item->relationLoaded('purchaseOrderItem')
                        && $item->purchaseOrderItem?->isRemoved()
                        && (float) $item->subtotal === 0.0
                    )
                )->values())
            ),

            'sengketa' => $this->whenLoaded(
                'sengketa',
                fn () => $this->sengketa->map(fn ($s) => [
                    'uuid' => $s->uuid,
                    'trigger_type' => $s->trigger_type,
                    'trigger_label' => $s->triggerLabel(),
                    'reason' => $s->reason,
                    'status' => is_object($s->status) ? $s->status->value : $s->status,
                    'opened_at' => $s->opened_at?->toISOString(),
                ])
            ),

            // Credit notes reduce the bill only once the Vendor confirmed them (BR-16, BR-26).
            'credit_notes' => $this->whenLoaded('creditNotes', fn () => $this->creditNotes->map(fn (CreditNote $note): array => [
                'uuid' => $note->uuid,
                'number' => $note->credit_note_number,
                'date' => $note->credit_date?->format('Y-m-d'),
                'amount' => (float) $note->amount,
                'reason' => $note->reason,
                'status' => $note->status->value,
                'status_label' => $note->status->label(),
            ])->values()),
            'confirmed_credit_total' => $this->whenLoaded('creditNotes', fn (): float => (float) $this->creditNotes
                ->filter(fn (CreditNote $note): bool => $note->status === CreditNoteStatus::Confirmed)
                ->sum('amount')),

            // Gateway payments (FR-39); only `paid` ones count towards the bill (BR-26).
            'payments' => $this->whenLoaded('payments', fn () => $this->payments->map(fn (Payment $payment): array => [
                'uuid' => $payment->uuid,
                'number' => $payment->payment_number,
                'amount' => (float) $payment->amount,
                'method' => $payment->payment_method,
                'status' => $payment->payment_status->value,
                'status_label' => $payment->payment_status->label(),
                'reference_number' => $payment->reference_number,
                'paid_at' => $payment->payment_date?->toISOString(),
                'created_at' => $payment->created_at?->toISOString(),
            ])->values()),
            'paid_total' => $this->whenLoaded('payments', fn (): float => (float) $this->payments
                ->filter(fn (Payment $payment): bool => $payment->payment_status === PaymentStatus::Paid)
                ->sum('amount')),

            'can_verify' => $request->user()?->can('verify', $this->resource) ?? false,

            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
