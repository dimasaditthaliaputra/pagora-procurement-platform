<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Enums\NegotiationStatus;
use App\Helpers\LocationHelper;
use App\Models\PurchaseOrder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin PurchaseOrder
 */
class PurchaseOrderResource extends JsonResource
{
    /**
     * @var array<int, float>
     */
    private array $ceilingsByCommodityId = [];

    /**
     * Attach latest Harga Pagu values keyed by commodity ID (Tenant-only, BR-02).
     *
     * @param  array<int, float>  $ceilingsByCommodityId
     */
    public function withCeilings(array $ceilingsByCommodityId): self
    {
        $this->ceilingsByCommodityId = $ceilingsByCommodityId;

        return $this;
    }

    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $user = $request->user();
        $isVendorUser = $user?->isVendor() ?? false;

        $items = $this->poItems->map(function ($item) use ($isVendorUser) {
            $komoditas = $item->komoditas;
            $ceilingValue = $isVendorUser
                ? null
                : ($this->ceilingsByCommodityId[(int) $item->komoditas_id] ?? null);
            $hargaPagu = $ceilingValue !== null ? (float) round((float) $ceilingValue) : null;
            // Vendor sees Purchasing's proposal/final price only; Tenant falls back to its internal estimate (BR-02).
            $hargaSatuan = $item->harga_satuan_po !== null
                ? (float) round((float) $item->harga_satuan_po)
                : ($isVendorUser ? null : (float) round((float) $item->estimated_unit_price));
            $removed = $item->status_item === NegotiationStatus::Removed;

            return [
                'uuid' => $item->uuid,
                'komoditas_uuid' => $komoditas?->uuid,
                'nama_komoditas' => $komoditas?->name ?? 'Komoditas',
                'satuan' => $komoditas?->unit ?? 'kg',
                'jumlah_pesanan' => (float) $item->jumlah_pesanan,
                'harga_satuan_po' => $hargaSatuan,
                'estimasi_harga_satuan' => $isVendorUser ? null : (float) round((float) $item->estimated_unit_price),
                'harga_tawar_vendor' => $item->harga_tawar_vendor !== null ? (float) round((float) $item->harga_tawar_vendor) : null,
                'subtotal' => $hargaSatuan !== null && ! $removed ? (float) round((float) $item->jumlah_pesanan * $hargaSatuan) : null,
                'harga_pagu' => $isVendorUser ? null : $hargaPagu,
                'status_item' => $item->status_item?->value,
                'status_item_label' => $item->status_item?->label(),
            ];
        });

        $totalPo = (float) round((float) $items->sum('subtotal'));
        $hasAnyCeiling = ! $isVendorUser && $items->contains(
            fn (array $i): bool => $i['status_item'] !== NegotiationStatus::Removed->value && $i['harga_pagu'] !== null
        );
        $totalPagu = $hasAnyCeiling
            ? (float) round((float) $items
                ->filter(fn (array $i): bool => $i['status_item'] !== NegotiationStatus::Removed->value && $i['harga_pagu'] !== null)
                ->sum(fn (array $i): float => round((float) $i['jumlah_pesanan'] * (float) $i['harga_pagu'])))
            : null;

        $statusValue = $this->status?->value ?? (string) $this->status;
        $statusLabel = method_exists($this->status, 'label')
            ? $this->status->label()
            : ucfirst($statusValue);

        $chat = $this->relationLoaded('chatNegosiasi')
            ? $this->chatNegosiasi->map(function ($chat) use ($user) {
                $pengirim = $chat->pengirim;
                $isVendor = $pengirim?->vendor_id !== null;

                return [
                    'uuid' => $chat->uuid,
                    'pesan_teks' => $chat->message,
                    'nominal_tawar' => $chat->offer_amount !== null ? (float) $chat->offer_amount : null,
                    'created_at' => $chat->created_at?->toISOString(),
                    'pengirim' => [
                        'uuid' => $pengirim?->uuid,
                        'nama' => $pengirim?->name ?? 'Pengguna',
                        'peran' => $isVendor ? 'vendor' : 'buyer',
                        'role' => $pengirim?->role?->name ?? 'user',
                        'role_label' => $pengirim?->roleName()?->label() ?? 'Pengguna',
                        'is_me' => $user !== null && (int) $user->id === (int) $chat->sender_id,
                    ],
                ];
            })->values()->all()
            : [];

        $shipments = $this->relationLoaded('pengiriman')
            ? $this->pengiriman->map(function ($shipment): array {
                $shipStatusValue = $shipment->status?->value ?? (string) $shipment->status;
                $shipStatusLabel = method_exists($shipment->status, 'label')
                    ? $shipment->status->label()
                    : ucfirst(str_replace('_', ' ', $shipStatusValue));
                $reporter = $shipment->relationLoaded('reporter') ? $shipment->reporter : null;

                return [
                    'uuid' => $shipment->uuid,
                    'route' => $shipment->route,
                    'carrier_name' => $shipment->carrier_name,
                    'vehicle_plate_number' => $shipment->vehicle_plate_number,
                    'estimated_arrival_date' => $shipment->estimated_arrival_date?->format('Y-m-d') ?? (string) $shipment->estimated_arrival_date,
                    'status' => $shipStatusValue,
                    'status_label' => $shipStatusLabel,
                    'is_reshipment' => $shipment->dispute_id !== null,
                    'reported_by_name' => $reporter?->name ?? 'Vendor',
                    'created_at' => $shipment->created_at?->toISOString(),
                ];
            })->values()->all()
            : [];

        return [
            'uuid' => $this->uuid,
            'nomor_po' => $this->nomor_po,
            'tanggal_po' => $this->tanggal_po?->format('Y-m-d') ?? (string) $this->tanggal_po,
            'catatan' => $this->catatan,
            'alasan_pembatalan' => $this->alasan_pembatalan,
            'status' => $statusValue,
            'status_label' => $statusLabel,
            'is_editable' => $statusValue === 'draft',
            'quantity_locked' => $this->isQuantityLocked(),
            'current_role' => $isVendorUser ? 'vendor' : 'buyer',
            'harga_pagu_acuan' => $isVendorUser ? null : ($this->harga_pagu_acuan !== null ? (float) round((float) $this->harga_pagu_acuan) : $totalPagu),
            'dibuat_oleh' => $this->pembuat?->name ?? 'User',
            'tenant' => [
                'uuid' => $this->tenant?->uuid,
                'nama_perusahaan' => $this->tenant?->company_name ?? 'Tenant',
                'tax_number' => $this->tenant?->tax_number,
                'address' => LocationHelper::formatFullAddress(
                    $this->tenant?->address,
                    $this->tenant?->city,
                    $this->tenant?->province,
                    $this->tenant?->postal_code,
                ),
            ],
            'vendor' => [
                'uuid' => $this->vendor?->uuid,
                'nama_perusahaan' => $this->vendor?->company_name ?? 'Vendor',
                'contact_email' => $this->vendor?->contact_email,
                'phone' => $this->vendor?->phone,
                'address' => LocationHelper::formatFullAddress(
                    $this->vendor?->address,
                    $this->vendor?->city,
                    $this->vendor?->province,
                    $this->vendor?->postal_code,
                ),
            ],
            'items' => $items->values()->all(),
            'shipments' => $shipments,
            'chat' => $chat,
            'total_po' => (float) $totalPo,
            'total_pagu' => $totalPagu,
            'locked_at' => $this->locked_at?->toISOString(),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
            'can' => [
                'update' => (bool) $user?->can('update', $this->resource),
                'delete' => (bool) $user?->can('delete', $this->resource),
                'konfirmasi' => (bool) $user?->can('konfirmasi', $this->resource),
                'negosiasi' => (bool) $user?->can('negosiasi', $this->resource),
                'tawar' => (bool) $user?->can('tawar', $this->resource),
                'setujui' => (bool) $user?->can('setujui', $this->resource),
                'batalkan' => (bool) $user?->can('batalkan', $this->resource),
                'kirim' => (bool) $user?->can('kirim', $this->resource),
            ],
        ];
    }
}
