<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\VerificationStatus;
use App\Helpers\LocationHelper;
use Database\Factories\VendorFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $uuid
 * @property string $slug
 * @property string $company_name
 * @property string|null $business_entity
 * @property string|null $tax_number
 * @property bool $is_pkp
 * @property string|null $contact_email
 * @property string|null $phone
 * @property string|null $address
 * @property string|null $city
 * @property string|null $province
 * @property string|null $postal_code
 * @property string|null $logo_path
 * @property string|null $kategori_komoditas
 * @property VerificationStatus $verification_status
 * @property bool $is_active
 * @property string|null $block_reason
 * @property int|null $blocked_by
 * @property Carbon|null $blocked_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 */
#[Fillable([
    'uuid',
    'slug',
    'company_name',
    'business_entity',
    'tax_number',
    'is_pkp',
    'contact_email',
    'phone',
    'address',
    'city',
    'province',
    'postal_code',
    'logo_path',
    'kategori_komoditas',
    'verification_status',
    'is_active',
    'block_reason',
    'blocked_by',
    'blocked_at',
])]
#[Hidden(['id'])]
class Vendor extends Model
{
    /** @use HasFactory<VendorFactory> */
    use HasFactory, HasUuids, SoftDeletes;

    /**
     * The table associated with the model.
     *
     * @var string
     */
    protected $table = 'vendors';

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'uuid',
        'slug',
        'company_name',
        'business_entity',
        'tax_number',
        'is_pkp',
        'contact_email',
        'phone',
        'address',
        'city',
        'province',
        'postal_code',
        'logo_path',
        'kategori_komoditas',
        'verification_status',
        'is_active',
        'block_reason',
        'blocked_by',
        'blocked_at',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'id',
    ];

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
     * Get the route key for the model.
     */
    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'verification_status' => VerificationStatus::class,
            'is_active' => 'boolean',
            'is_pkp' => 'boolean',
            'blocked_at' => 'datetime',
        ];
    }

    /**
     * User who blocked this vendor if applicable.
     */
    public function blockedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'blocked_by');
    }

    /**
     * Legal documents submitted by this vendor.
     */
    public function legalDocuments(): HasMany
    {
        return $this->hasMany(DokumenLegalitasVendor::class, 'vendor_id');
    }

    /**
     * Users associated with this vendor.
     */
    public function users(): HasMany
    {
        return $this->hasMany(User::class, 'vendor_id');
    }

    /**
     * Invoices issued by this vendor.
     */
    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class, 'vendor_id');
    }

    /**
     * Partnerships (kemitraan) established with buyer tenants.
     */
    public function partnerships(): HasMany
    {
        return $this->hasMany(KerjaSama::class, 'vendor_id');
    }

    /**
     * Purchase orders associated with this vendor.
     */
    public function purchaseOrders(): HasMany
    {
        return $this->hasMany(PurchaseOrder::class, 'vendor_id');
    }

    /**
     * Commodity categories provided by this vendor.
     */
    public function commodityCategories(): BelongsToMany
    {
        return $this->belongsToMany(
            CommodityCategory::class,
            'vendor_commodity_categories',
            'vendor_id',
            'commodity_category_id'
        );
    }

    /**
     * Format full structured address (street address, city, province, postal code).
     */
    public function fullAddress(): ?string
    {
        return LocationHelper::formatFullAddress(
            $this->address,
            $this->city,
            $this->province,
            $this->postal_code,
        );
    }
}
