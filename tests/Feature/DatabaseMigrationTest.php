<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class DatabaseMigrationTest extends TestCase
{
    use RefreshDatabase;

    /**
     * Test that all tables defined in design-db.md are created.
     */
    public function test_all_design_db_tables_exist(): void
    {
        $tables = [
            'roles',
            'tenants',
            'vendors',
            'users',
            'vendor_legal_documents',
            'vendor_invitations',
            'settings',
            'partnerships',
            'commodity_categories',
            'commodities',
            'tenant_commodities',
            'commodity_reference_prices',
            'price_predictions',
            'purchase_order',
            'po_item',
            'negotiation_messages',
            'shipments',
            'goods_receipts',
            'goods_receipt_items',
            'invoice',
            'disputes',
            'dispute_logs',
            'credit_notes',
            'purchase_returns',
            'purchase_return_items',
        ];

        foreach ($tables as $table) {
            $this->assertTrue(Schema::hasTable($table), "Table {$table} does not exist in schema.");
        }
    }

    /**
     * Test key columns on user and transaction tables.
     */
    public function test_table_columns_match_design(): void
    {
        $this->assertTrue(Schema::hasColumns('roles', [
            'id',
            'name',
            'description',
            'created_at',
        ]));

        $this->assertTrue(Schema::hasColumns('tenants', [
            'id',
            'uuid',
            'company_name',
            'tax_number',
            'legal_document_path',
            'address',
            'city',
            'province',
            'postal_code',
            'verification_status',
            'verification_note',
            'verified_by',
            'verified_at',
            'is_active',
            'created_at',
            'updated_at',
            'deleted_at',
        ]));
        $this->assertFalse(Schema::hasColumn('tenants', 'tipe_paket'));

        $this->assertTrue(Schema::hasColumns('partnerships', [
            'id',
            'uuid',
            'tenant_id',
            'vendor_id',
            'requested_by',
            'status',
            'rejection_reason',
            'block_reason',
            'blocked_by',
            'blocked_at',
            'created_at',
            'updated_at',
        ]));

        $this->assertTrue(Schema::hasColumns('vendors', [
            'id',
            'uuid',
            'slug',
            'company_name',
            'tax_number',
            'contact_email',
            'phone',
            'address',
            'city',
            'province',
            'postal_code',
            'kategori_komoditas',
            'verification_status',
            'is_active',
            'block_reason',
            'blocked_by',
            'blocked_at',
            'created_at',
            'updated_at',
            'deleted_at',
        ]));
        $this->assertFalse(Schema::hasColumn('vendors', 'dokumen_legalitas'));

        $this->assertTrue(Schema::hasColumns('users', [
            'id',
            'uuid',
            'name',
            'email',
            'password',
            'google_id',
            'avatar',
            'role_id',
            'tenant_id',
            'vendor_id',
            'is_active',
            'created_at',
            'updated_at',
            'deleted_at',
        ]));

        $this->assertTrue(Schema::hasColumns('vendor_legal_documents', [
            'id',
            'uuid',
            'vendor_id',
            'document_type',
            'document_number',
            'file_path',
            'verification_status',
            'verified_by',
            'verified_at',
            'rejection_reason',
            'created_at',
            'updated_at',
            'deleted_at',
        ]));

        $this->assertTrue(Schema::hasColumns('vendor_invitations', [
            'id',
            'uuid',
            'company_name',
            'email',
            'kategori_komoditas',
            'message',
            'token',
            'status',
            'invited_by',
            'tenant_id',
            'expires_at',
            'registered_at',
            'created_at',
            'updated_at',
            'deleted_at',
        ]));

        $this->assertTrue(Schema::hasColumns('settings', [
            'id',
            'group',
            'key',
            'value',
            'is_encrypted',
            'updated_by',
            'created_at',
            'updated_at',
        ]));

        $this->assertTrue(Schema::hasColumns('commodity_categories', [
            'id',
            'uuid',
            'name',
            'description',
            'is_active',
            'created_at',
            'updated_at',
            'deleted_at',
        ]));

        $this->assertTrue(Schema::hasColumns('commodities', [
            'id',
            'uuid',
            'sku',
            'slug',
            'name',
            'commodity_category_id',
            'unit',
            'default_shrinkage_tolerance',
            'api_reference_code',
            'specification',
            'is_active',
            'created_at',
            'updated_at',
            'deleted_at',
        ]));
        $this->assertFalse(Schema::hasColumn('commodities', 'kategori'));

        $this->assertTrue(Schema::hasColumns('tenant_commodities', [
            'id',
            'tenant_id',
            'commodity_id',
            'is_active',
            'shrinkage_tolerance',
            'created_at',
            'updated_at',
        ]));

        $this->assertTrue(Schema::hasColumns('commodity_reference_prices', [
            'id',
            'uuid',
            'commodity_id',
            'date',
            'price',
            'source',
            'created_at',
        ]));

        $this->assertTrue(Schema::hasColumns('price_predictions', [
            'id',
            'uuid',
            'commodity_id',
            'prediction_date',
            'predicted_price',
            'recommended_ceiling_price',
            'calculated_at',
        ]));

        $this->assertTrue(Schema::hasColumns('purchase_order', [
            'id',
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
            'locked_at',
            'created_at',
            'updated_at',
            'deleted_at',
        ]));

        $this->assertTrue(Schema::hasColumns('po_item', [
            'id',
            'uuid',
            'purchase_order_id',
            'komoditas_id',
            'jumlah_pesanan',
            'estimated_unit_price',
            'harga_satuan_po',
            'subtotal',
            'harga_tawar_vendor',
            'status_item',
            'created_at',
            'updated_at',
        ]));

        $this->assertTrue(Schema::hasColumns('negotiation_messages', [
            'id',
            'uuid',
            'purchase_order_id',
            'purchase_order_item_id',
            'sender_id',
            'type',
            'message',
            'offer_amount',
            'created_at',
        ]));

        $this->assertTrue(Schema::hasColumns('shipments', [
            'id',
            'uuid',
            'purchase_order_id',
            'dispute_id',
            'route',
            'carrier_name',
            'vehicle_plate_number',
            'estimated_arrival_date',
            'status',
            'reported_by',
            'created_at',
            'updated_at',
        ]));
        $this->assertFalse(Schema::hasTable('pengiriman'));

        $this->assertTrue(Schema::hasColumns('goods_receipts', [
            'id',
            'uuid',
            'purchase_order_id',
            'shipment_id',
            'inspected_by',
            'matched_plate_number',
            'inspected_at',
            'notes',
            'created_at',
        ]));
        $this->assertFalse(Schema::hasTable('penerimaan_barang'));

        $this->assertTrue(Schema::hasColumns('goods_receipt_items', [
            'id',
            'uuid',
            'goods_receipt_id',
            'purchase_order_item_id',
            'received_quantity',
            'status',
            'notes',
            'rejection_photos',
            'created_at',
        ]));
        $this->assertFalse(Schema::hasTable('penerimaan_barang_item'));
        $this->assertFalse(Schema::hasColumn('goods_receipt_items', 'foto_bukti_penolakan'));

        $this->assertTrue(Schema::hasColumns('invoice', [
            'id',
            'uuid',
            'purchase_order_id',
            'nomor_invoice_vendor',
            'jumlah_tagihan',
            'file_invoice',
            'tanggal_invoice',
            'status_matching',
            'diverifikasi_oleh',
            'diverifikasi_pada',
            'created_at',
        ]));

        $this->assertTrue(Schema::hasColumns('disputes', [
            'id',
            'uuid',
            'purchase_order_id',
            'purchase_order_item_id',
            'invoice_id',
            'trigger_type',
            'reason',
            'opened_by',
            'status',
            'opened_at',
            'resolution_type',
            'resolution_notes',
            'vendor_confirmed_by',
            'vendor_confirmed_at',
            'resolved_by',
            'resolved_at',
            'created_at',
        ]));

        $this->assertTrue(Schema::hasColumns('dispute_logs', [
            'id',
            'uuid',
            'dispute_id',
            'user_id',
            'type',
            'message',
            'attachment_path',
            'created_at',
        ]));

        $this->assertTrue(Schema::hasColumns('credit_notes', [
            'uuid', 'credit_note_number', 'invoice_id', 'dispute_id', 'credit_date', 'amount',
            'reason', 'status', 'vendor_confirmed_by', 'vendor_confirmed_at', 'created_by',
        ]));

        $this->assertTrue(Schema::hasColumns('purchase_returns', [
            'uuid', 'return_number', 'purchase_order_id', 'dispute_id', 'return_date', 'reason',
            'status', 'vendor_confirmed_by', 'vendor_confirmed_at', 'created_by',
        ]));

        $this->assertTrue(Schema::hasColumns('purchase_return_items', [
            'uuid', 'purchase_return_id', 'purchase_order_item_id', 'goods_receipt_item_id', 'quantity', 'notes',
        ]));
    }
}
