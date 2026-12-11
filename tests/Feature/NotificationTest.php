<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Enums\RoleName;
use App\Enums\StatusKerjaSama;
use App\Enums\StatusPurchaseOrder;
use App\Models\Invoice;
use App\Models\KerjaSama;
use App\Models\Komoditas;
use App\Models\Notification;
use App\Models\Permission;
use App\Models\PerusahaanBuyer;
use App\Models\PoItem;
use App\Models\PurchaseOrder;
use App\Models\Role;
use App\Models\TenantCommodity;
use App\Models\User;
use App\Models\Vendor;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class NotificationTest extends TestCase
{
    use RefreshDatabase;

    private User $buyerUser;

    private User $vendorUser;

    private User $otherUser;

    private PerusahaanBuyer $tenant;

    private Vendor $vendor;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);

        $this->tenant = PerusahaanBuyer::factory()->create([
            'company_name' => 'PT Pangan Makmur',
        ]);

        $this->vendor = Vendor::create([
            'company_name' => 'CV Mitra Sejahtera',
            'slug' => 'cv-mitra-sejahtera',
            'tax_number' => '01.234.567.8-123.000',
            'contact_email' => 'kontak@mitra-sejahtera.test',
            'phone' => '081234567890',
            'address' => 'Jl. Pangan No. 10',
            'verification_status' => 'approved',
            'is_active' => true,
        ]);

        $purchasingRole = Role::where('name', RoleName::Purchasing->value)->firstOrFail();
        $vendorRole = Role::where('name', RoleName::Vendor->value)->firstOrFail();

        $this->buyerUser = User::factory()->create([
            'role_id' => $purchasingRole->id,
            'tenant_id' => $this->tenant->id,
            'vendor_id' => null,
            'is_active' => true,
        ]);

        $this->vendorUser = User::factory()->create([
            'role_id' => $vendorRole->id,
            'tenant_id' => null,
            'vendor_id' => $this->vendor->id,
            'is_active' => true,
        ]);

        $this->otherUser = User::factory()->create([
            'role_id' => $purchasingRole->id,
            'is_active' => true,
        ]);
    }

    public function test_guest_cannot_access_notifications(): void
    {
        $response = $this->get('/notifikasi');
        $response->assertRedirect('/login');

        $apiResponse = $this->getJson('/notifications');
        $apiResponse->assertUnauthorized();
    }

    public function test_user_can_view_notification_index_page(): void
    {
        Notification::factory()->create([
            'user_id' => $this->buyerUser->id,
            'type' => 'purchase_order',
            'title' => 'Notifikasi Draf',
            'read_at' => null,
        ]);

        $response = $this->actingAs($this->buyerUser)->get('/notifikasi');

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Notifikasi/Index')
            ->has('notifications.data', 1)
            ->where('unreadCount', 1)
            ->where('filter', 'all')
        );
    }

    public function test_user_can_fetch_recent_notifications_json(): void
    {
        Notification::factory()->count(3)->create([
            'user_id' => $this->buyerUser->id,
            'type' => 'purchase_order',
            'read_at' => null,
        ]);

        Notification::factory()->create([
            'user_id' => $this->otherUser->id,
            'type' => 'purchase_order',
            'read_at' => null,
        ]);

        $response = $this->actingAs($this->buyerUser)->getJson('/notifications?limit=5');

        $response->assertOk();
        $response->assertJsonStructure([
            'notifications' => [
                '*' => [
                    'uuid',
                    'type',
                    'title',
                    'message',
                    'action_url',
                    'can_redirect',
                    'is_reminder',
                    'is_read',
                    'created_at_human',
                ],
            ],
            'unread_count',
        ]);
        $response->assertJsonCount(3, 'notifications');
        $this->assertSame(3, $response->json('unread_count'));
    }

    public function test_user_can_fetch_unread_count(): void
    {
        Notification::factory()->count(2)->create([
            'user_id' => $this->buyerUser->id,
            'type' => 'negotiation',
            'read_at' => null,
        ]);

        Notification::factory()->create([
            'user_id' => $this->buyerUser->id,
            'type' => 'purchase_order',
            'read_at' => now(),
        ]);

        $response = $this->actingAs($this->buyerUser)->getJson('/notifications/unread-count');

        $response->assertOk();
        $response->assertExactJson(['unread_count' => 2]);
    }

    public function test_user_can_mark_notification_as_read_via_api(): void
    {
        $notification = Notification::factory()->create([
            'user_id' => $this->buyerUser->id,
            'type' => 'purchase_order',
            'read_at' => null,
            'action_url' => '/purchase-order',
        ]);

        $this->assertNull($notification->read_at);

        $response = $this->actingAs($this->buyerUser)->postJson("/notifications/{$notification->uuid}/read");

        $response->assertOk();
        $response->assertJson([
            'success' => true,
            'redirect_url' => '/purchase-order',
            'can_redirect' => true,
        ]);

        $this->assertNotNull($notification->fresh()->read_at);
    }

    public function test_user_can_mark_notification_as_read_via_web_redirect(): void
    {
        $notification = Notification::factory()->create([
            'user_id' => $this->buyerUser->id,
            'type' => 'purchase_order',
            'read_at' => null,
            'action_url' => '/purchase-order/PO-123',
        ]);

        $response = $this->actingAs($this->buyerUser)->post("/notifications/{$notification->uuid}/read");

        $response->assertRedirect('/purchase-order/PO-123');
        $this->assertNotNull($notification->fresh()->read_at);
    }

    public function test_inertia_request_receives_redirect_and_not_plain_json(): void
    {
        $notification = Notification::factory()->create([
            'user_id' => $this->buyerUser->id,
            'type' => 'negotiation',
            'read_at' => null,
            'action_url' => '/purchase-order/PO-123/negosiasi',
        ]);

        $response = $this->actingAs($this->buyerUser)
            ->withHeader('X-Inertia', 'true')
            ->post("/notifications/{$notification->uuid}/read");

        $response->assertRedirect('/purchase-order/PO-123/negosiasi');
        $this->assertNotNull($notification->fresh()->read_at);
    }

    public function test_role_scoping_filters_unrelated_notifications_for_purchasing(): void
    {
        // Purchasing role should see negotiation & purchase_order
        Notification::factory()->create([
            'user_id' => $this->buyerUser->id,
            'type' => 'purchase_order',
            'title' => 'PO Aktif',
            'read_at' => null,
        ]);

        // Purchasing role should NOT see partnership or verification
        Notification::factory()->create([
            'user_id' => $this->buyerUser->id,
            'type' => 'partnership',
            'title' => 'Undangan Mitra Masuk',
            'read_at' => null,
        ]);

        Notification::factory()->create([
            'user_id' => $this->buyerUser->id,
            'type' => 'verification',
            'title' => 'Verifikasi Legalitas',
            'read_at' => null,
        ]);

        $response = $this->actingAs($this->buyerUser)->getJson('/notifications?limit=10');

        $response->assertOk();
        // Only 1 notification should be returned because partnership and verification are filtered out for purchasing
        $response->assertJsonCount(1, 'notifications');
        $this->assertSame(1, $response->json('unread_count'));
    }

    public function test_reminder_notification_disables_redirect(): void
    {
        // A restricted URL for purchasing (e.g. user management is owner only)
        $notification = Notification::factory()->create([
            'user_id' => $this->buyerUser->id,
            'type' => 'system',
            'title' => 'Pembaruan Kebijakan Platform',
            'action_url' => '/manajemen/pengguna',
            'read_at' => null,
        ]);

        $response = $this->actingAs($this->buyerUser)->getJson('/notifications?limit=5');
        $response->assertOk();

        $item = $response->json('notifications.0');
        $this->assertFalse($item['can_redirect']);
        $this->assertTrue($item['is_reminder']);
        $this->assertNull($item['action_url']);

        // Marking as read via Inertia returns back(), not the forbidden redirect
        $readResponse = $this->actingAs($this->buyerUser)
            ->withHeader('X-Inertia', 'true')
            ->from('/notifikasi')
            ->post("/notifications/{$notification->uuid}/read");

        $readResponse->assertRedirect('/notifikasi');
        $this->assertNotNull($notification->fresh()->read_at);
    }

    public function test_user_cannot_mark_other_users_notification_as_read(): void
    {
        $notification = Notification::factory()->create([
            'user_id' => $this->otherUser->id,
            'type' => 'purchase_order',
            'read_at' => null,
        ]);

        $response = $this->actingAs($this->buyerUser)->postJson("/notifications/{$notification->uuid}/read");

        $response->assertForbidden();
        $this->assertNull($notification->fresh()->read_at);
    }

    public function test_user_can_mark_all_notifications_as_read(): void
    {
        Notification::factory()->count(3)->create([
            'user_id' => $this->buyerUser->id,
            'type' => 'purchase_order',
            'read_at' => null,
        ]);

        Notification::factory()->create([
            'user_id' => $this->otherUser->id,
            'type' => 'purchase_order',
            'read_at' => null,
        ]);

        $response = $this->actingAs($this->buyerUser)->postJson('/notifications/read-all');

        $response->assertOk();
        $response->assertJson(['success' => true]);

        $this->assertSame(0, Notification::where('user_id', $this->buyerUser->id)->unread()->count());
        $this->assertSame(1, Notification::where('user_id', $this->otherUser->id)->unread()->count());
    }

    public function test_po_events_trigger_in_app_notifications(): void
    {
        $komoditas = Komoditas::factory()->create(['name' => 'Beras Pandan Wangi']);
        TenantCommodity::create([
            'tenant_id' => $this->tenant->id,
            'commodity_id' => $komoditas->id,
            'is_active' => true,
        ]);

        KerjaSama::create([
            'tenant_id' => $this->tenant->id,
            'vendor_id' => $this->vendor->id,
            'status' => StatusKerjaSama::Agreed,
        ]);

        // Create PO
        $po = PurchaseOrder::create([
            'nomor_po' => 'PO-202611-9999',
            'perusahaan_buyer_id' => $this->tenant->id,
            'vendor_id' => $this->vendor->id,
            'created_by' => $this->buyerUser->id,
            'status' => StatusPurchaseOrder::Draft,
            'tanggal_po' => now(),
        ]);

        $item = PoItem::create([
            'purchase_order_id' => $po->id,
            'komoditas_id' => $komoditas->id,
            'jumlah_pesanan' => 100,
            'estimated_unit_price' => 15000,
            'harga_satuan_po' => 15000,
            'subtotal' => 1500000,
        ]);

        // Buyer konfirmasi (ajukan) PO -> should notify vendorUser
        $this->actingAs($this->buyerUser)->post("/purchase-order/{$po->uuid}/konfirmasi");

        $vendorNotif = Notification::where('user_id', $this->vendorUser->id)
            ->where('type', 'purchase_order')
            ->first();

        $this->assertNotNull($vendorNotif);
        $this->assertStringContainsString('PO-202611-9999', $vendorNotif->title);
        $this->assertFalse($vendorNotif->isRead());

        // Vendor kirim tawaran baru untuk item -> should notify buyerUser
        $this->actingAs($this->vendorUser)->postJson("/purchase-order/{$po->uuid}/negosiasi/item/{$item->uuid}/tawar", [
            'offer_amount' => 16000,
            'message' => 'Harga dinaikkan sesuai stok.',
        ])->assertOk();

        $buyerNotif = Notification::where('user_id', $this->buyerUser->id)
            ->where('type', 'negotiation')
            ->first();

        $this->assertNotNull($buyerNotif);
        $this->assertStringContainsString('PO-202611-9999', $buyerNotif->title);
        $this->assertFalse($buyerNotif->isRead());
    }

    public function test_inaccessible_domain_notifications_are_hidden_across_roles_and_rbac_changes(): void
    {
        $qcRole = Role::where('name', RoleName::QcGudang->value)->firstOrFail();
        $ownerRole = Role::where('name', RoleName::Owner->value)->firstOrFail();

        $qcUser = User::factory()->create([
            'role_id' => $qcRole->id,
            'tenant_id' => $this->tenant->id,
            'is_active' => true,
        ]);

        $ownerUser = User::factory()->create([
            'role_id' => $ownerRole->id,
            'tenant_id' => $this->tenant->id,
            'is_active' => true,
        ]);

        // Vendor must NOT see tenant-only (/master/vendor, /verifikasi-tagihan) or superadmin (/manajemen/mitra-industri) links
        $hiddenVendorNotif = Notification::factory()->create([
            'user_id' => $this->vendorUser->id,
            'type' => 'partnership',
            'title' => 'Tautan Internal Tenant',
            'action_url' => '/master/vendor',
        ]);
        Notification::factory()->create([
            'user_id' => $this->vendorUser->id,
            'type' => 'verification',
            'title' => 'Tautan Superadmin',
            'action_url' => '/manajemen/mitra-industri',
        ]);
        $validVendorNotif = Notification::factory()->create([
            'user_id' => $this->vendorUser->id,
            'type' => 'partnership',
            'title' => 'Calon Mitra Baru',
            'action_url' => '/kerja-sama/calon-mitra',
        ]);

        $vendorResponse = $this->actingAs($this->vendorUser)->getJson('/notifications?limit=10');
        $vendorResponse->assertOk()
            ->assertJsonCount(1, 'notifications')
            ->assertJsonPath('unread_count', 1)
            ->assertJsonPath('notifications.0.uuid', $validVendorNotif->uuid);

        // Hidden notifications cannot be marked read via URL guessing
        $this->actingAs($this->vendorUser)
            ->postJson("/notifications/{$hiddenVendorNotif->uuid}/read")
            ->assertForbidden();

        // Owner must NOT see superadmin-only (/manajemen/role-akses, /manajemen/mitra-industri) or vendor-only (/kerja-sama/calon-mitra)
        Notification::factory()->create([
            'user_id' => $ownerUser->id,
            'type' => 'employee',
            'title' => 'Role & Hak Akses',
            'action_url' => '/manajemen/role-akses',
        ]);
        Notification::factory()->create([
            'user_id' => $ownerUser->id,
            'type' => 'partnership',
            'title' => 'Vendor Calon Mitra',
            'action_url' => '/kerja-sama/calon-mitra',
        ]);
        $validOwnerNotif = Notification::factory()->create([
            'user_id' => $ownerUser->id,
            'type' => 'partnership',
            'title' => 'Pengajuan Kemitraan Vendor',
            'action_url' => '/master/vendor',
        ]);

        $this->actingAs($ownerUser)
            ->getJson('/notifications?limit=10')
            ->assertOk()
            ->assertJsonCount(1, 'notifications')
            ->assertJsonPath('unread_count', 1)
            ->assertJsonPath('notifications.0.uuid', $validOwnerNotif->uuid);

        // QC Gudang must NOT see /log-sengketa dispute notifications, while seeing QC inspection links
        Notification::factory()->create([
            'user_id' => $qcUser->id,
            'type' => 'dispute',
            'title' => 'Sengketa Tagihan',
            'action_url' => '/log-sengketa/123',
        ]);
        $validQcNotif = Notification::factory()->create([
            'user_id' => $qcUser->id,
            'type' => 'shipment',
            'title' => 'Perlu Pengecekan QC',
            'action_url' => '/inspeksi-qc/create',
        ]);

        $this->actingAs($qcUser)
            ->getJson('/notifications?limit=10')
            ->assertOk()
            ->assertJsonCount(1, 'notifications')
            ->assertJsonPath('unread_count', 1)
            ->assertJsonPath('notifications.0.uuid', $validQcNotif->uuid);

        // Dynamic RBAC revocation immediately hides affected notifications from Purchasing
        $purchasingNotif = Notification::factory()->create([
            'user_id' => $this->buyerUser->id,
            'type' => 'purchase_order',
            'title' => 'PO Aktif Purchasing',
            'action_url' => '/purchase-order',
        ]);

        $this->actingAs($this->buyerUser)
            ->getJson('/notifications?limit=10')
            ->assertOk()
            ->assertJsonCount(1, 'notifications');

        $purchasingRole = Role::where('name', RoleName::Purchasing->value)->firstOrFail();
        $poViewPermission = Permission::where('name', 'purchase_order.view_any')->firstOrFail();
        $purchasingRole->permissions()->detach($poViewPermission->id);

        $this->actingAs($this->buyerUser->fresh())
            ->getJson('/notifications?limit=10')
            ->assertOk()
            ->assertJsonCount(0, 'notifications')
            ->assertJsonPath('unread_count', 0);

        $this->actingAs($this->buyerUser->fresh())
            ->get('/notifikasi')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('notifications.data', 0)
                ->where('unreadCount', 0)
            );
    }

    public function test_role_workflows_notify_correct_recipients_with_accessible_links_and_friendly_copy(): void
    {
        $ownerRole = Role::where('name', RoleName::Owner->value)->firstOrFail();
        $qcRole = Role::where('name', RoleName::QcGudang->value)->firstOrFail();

        $ownerUser = User::factory()->create([
            'role_id' => $ownerRole->id,
            'tenant_id' => $this->tenant->id,
            'is_active' => true,
        ]);

        $qcUser = User::factory()->create([
            'role_id' => $qcRole->id,
            'tenant_id' => $this->tenant->id,
            'is_active' => true,
        ]);

        $komoditas = Komoditas::factory()->create(['name' => 'Beras Pandan Wangi']);
        TenantCommodity::create([
            'tenant_id' => $this->tenant->id,
            'commodity_id' => $komoditas->id,
            'is_active' => true,
        ]);

        KerjaSama::create([
            'tenant_id' => $this->tenant->id,
            'vendor_id' => $this->vendor->id,
            'status' => StatusKerjaSama::Agreed,
        ]);

        $po = PurchaseOrder::create([
            'nomor_po' => 'PO-202612-0042',
            'perusahaan_buyer_id' => $this->tenant->id,
            'vendor_id' => $this->vendor->id,
            'created_by' => $this->buyerUser->id,
            'status' => StatusPurchaseOrder::Draft,
            'tanggal_po' => now(),
        ]);

        $item = PoItem::create([
            'purchase_order_id' => $po->id,
            'komoditas_id' => $komoditas->id,
            'jumlah_pesanan' => 100,
            'estimated_unit_price' => 15000,
            'harga_satuan_po' => 15000,
            'subtotal' => 1500000,
        ]);

        // 1. Purchasing submits PO -> Vendor sees company & commodity; Owner sees Purchasing submitted it (not actor themselves)
        $this->actingAs($this->buyerUser)->post("/purchase-order/{$po->uuid}/konfirmasi")->assertRedirect();

        $vendorPoNotif = Notification::where('user_id', $this->vendorUser->id)->where('type', 'purchase_order')->first();
        $this->assertNotNull($vendorPoNotif);
        $this->assertStringContainsString('PT Pangan Makmur', $vendorPoNotif->message);
        $this->assertStringContainsString('Beras Pandan Wangi', $vendorPoNotif->message);
        $this->actingAs($this->vendorUser)->get((string) $vendorPoNotif->action_url)->assertOk();

        $ownerPoNotif = Notification::where('user_id', $ownerUser->id)->where('type', 'purchase_order')->first();
        $this->assertNotNull($ownerPoNotif);
        $this->assertStringContainsString($this->buyerUser->name, $ownerPoNotif->message);
        $this->actingAs($ownerUser)->get((string) $ownerPoNotif->action_url)->assertOk();
        $this->assertSame(0, Notification::where('user_id', $this->buyerUser->id)->where('type', 'purchase_order')->count());

        // 2. Vendor responds in negotiation -> Purchasing and Owner receive friendly reply notification and can open link
        $this->actingAs($this->vendorUser)->postJson("/purchase-order/{$po->uuid}/negosiasi/item/{$item->uuid}/tawar", [
            'offer_amount' => 14500,
            'message' => 'Siap kirim besok pagi.',
        ])->assertOk();

        $purchasingReplyNotif = Notification::where('user_id', $this->buyerUser->id)->where('type', 'negotiation')->first();
        $ownerReplyNotif = Notification::where('user_id', $ownerUser->id)->where('type', 'negotiation')->first();
        $this->assertNotNull($purchasingReplyNotif);
        $this->assertNotNull($ownerReplyNotif);
        $this->assertStringContainsString('CV Mitra Sejahtera', $purchasingReplyNotif->message);
        $this->actingAs($this->buyerUser)->get((string) $purchasingReplyNotif->action_url)->assertOk();
        $this->actingAs($ownerUser)->get((string) $ownerReplyNotif->action_url)->assertOk();

        // 3. Purchasing approves item -> PO Disepakati -> Vendor submits shipment -> QC Gudang sees inspection prompt and can open URL
        $this->actingAs($this->buyerUser)->postJson("/purchase-order/{$po->uuid}/negosiasi/item/{$item->uuid}/setujui")->assertOk();

        $this->actingAs($this->vendorUser)->post('/pengiriman', [
            'purchase_order_uuid' => $po->uuid,
            'route' => 'Darat',
            'carrier_name' => 'Ekspedisi Nusantara',
            'vehicle_plate_number' => 'B 1234 XYZ',
            'estimated_arrival_date' => now()->addDay()->toDateString(),
        ])->assertSessionHasNoErrors()->assertRedirect();

        $qcBell = $this->actingAs($qcUser)->getJson('/notifications?limit=10');
        $qcBell->assertOk()
            ->assertJsonCount(1, 'notifications')
            ->assertJsonPath('unread_count', 1)
            ->assertJsonPath('notifications.0.can_redirect', true);

        $qcActionUrl = (string) $qcBell->json('notifications.0.action_url');
        $this->assertStringContainsString('/inspeksi-qc/create', $qcActionUrl);
        $this->actingAs($qcUser)->get($qcActionUrl)->assertOk();

        $ownerShipmentBell = Notification::where('user_id', $ownerUser->id)->where('type', 'shipment')->first();
        $this->assertNotNull($ownerShipmentBell);
        $this->actingAs($ownerUser)->get((string) $ownerShipmentBell->action_url)->assertOk();
    }

    public function test_vendor_invoice_submission_notifies_owner_and_purchasing_with_accessible_link(): void
    {
        $ownerRole = Role::where('name', RoleName::Owner->value)->firstOrFail();
        $ownerUser = User::factory()->create([
            'role_id' => $ownerRole->id,
            'tenant_id' => $this->tenant->id,
            'is_active' => true,
        ]);

        $po = PurchaseOrder::create([
            'nomor_po' => 'PO-202612-0099',
            'perusahaan_buyer_id' => $this->tenant->id,
            'vendor_id' => $this->vendor->id,
            'created_by' => $this->buyerUser->id,
            'status' => StatusPurchaseOrder::DiterimaGudang,
            'tanggal_po' => now(),
        ]);

        $invoice = Invoice::create([
            'purchase_order_id' => $po->id,
            'vendor_id' => $this->vendor->id,
            'nomor_invoice_vendor' => 'INV-2026-0099',
            'jumlah_tagihan' => 1500000,
            'tanggal_invoice' => now()->toDateString(),
            'status_matching' => 'pending',
        ]);

        // Even if a notification with /invoice/{uuid} mistakenly exists on Buyer, it stays hidden
        Notification::factory()->create([
            'user_id' => $ownerUser->id,
            'type' => 'invoice',
            'title' => 'Tautan Khusus Vendor',
            'action_url' => "/invoice/{$invoice->uuid}",
        ]);
        $validBuyerInvoiceNotif = Notification::factory()->create([
            'user_id' => $ownerUser->id,
            'type' => 'invoice',
            'title' => 'Tagihan Baru Masuk: INV-2026-0099',
            'action_url' => "/verifikasi-tagihan/{$invoice->uuid}",
        ]);

        $this->actingAs($ownerUser)
            ->getJson('/notifications?limit=10')
            ->assertOk()
            ->assertJsonCount(1, 'notifications')
            ->assertJsonPath('notifications.0.uuid', $validBuyerInvoiceNotif->uuid);

        $this->actingAs($ownerUser)->get((string) $validBuyerInvoiceNotif->action_url)->assertOk();
    }

    public function test_superadmin_and_partnership_notifications_never_expose_inaccessible_or_404_links(): void
    {
        $superadminRole = Role::where('name', RoleName::Superadmin->value)->firstOrFail();
        $ownerRole = Role::where('name', RoleName::Owner->value)->firstOrFail();

        $superadmin = User::factory()->create([
            'role_id' => $superadminRole->id,
            'is_active' => true,
        ]);

        $ownerUser = User::factory()->create([
            'role_id' => $ownerRole->id,
            'tenant_id' => $this->tenant->id,
            'is_active' => true,
        ]);

        // Superadmin must only see platform verification/master notifications, never buyer/vendor PO/dispute/invoice
        Notification::factory()->create([
            'user_id' => $superadmin->id,
            'type' => 'purchase_order',
            'title' => 'PO Internal Tenant',
            'action_url' => '/purchase-order',
        ]);
        Notification::factory()->create([
            'user_id' => $superadmin->id,
            'type' => 'dispute',
            'title' => 'Sengketa Internal',
            'action_url' => '/log-sengketa/123',
        ]);
        $validSuperadminNotif = Notification::factory()->create([
            'user_id' => $superadmin->id,
            'type' => 'verification',
            'title' => 'Pendaftaran Tenant Baru',
            'action_url' => '/manajemen/mitra-industri?tab=tenant',
        ]);

        $adminBell = $this->actingAs($superadmin)->getJson('/notifications?limit=10');
        $adminBell->assertOk()
            ->assertJsonCount(1, 'notifications')
            ->assertJsonPath('unread_count', 1)
            ->assertJsonPath('notifications.0.uuid', $validSuperadminNotif->uuid)
            ->assertJsonPath('notifications.0.can_redirect', true);
        $this->actingAs($superadmin)->get((string) $validSuperadminNotif->action_url)->assertOk();

        // Tenant partnership response creates valid /master/vendor notification (never broken /kerja-sama 404)
        $invitation = KerjaSama::create([
            'tenant_id' => $this->tenant->id,
            'vendor_id' => $this->vendor->id,
            'requested_by' => 'tenant',
            'status' => StatusKerjaSama::Pending,
        ]);

        $this->actingAs($this->vendorUser)
            ->post("/kerja-sama/undangan-masuk/{$invitation->uuid}/tanggapi", ['action' => 'accept'])
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $ownerPartnershipNotif = Notification::where('user_id', $ownerUser->id)->where('type', 'partnership')->first();
        $this->assertNotNull($ownerPartnershipNotif);
        $this->assertSame('/master/vendor', $ownerPartnershipNotif->action_url);
        $this->actingAs($ownerUser)->get((string) $ownerPartnershipNotif->action_url)->assertOk();
    }
}
