/**
 * Demo accounts created by database/seeders/UserSeeder.php (APP_ENV=testing).
 * The shared demo password can be overridden with E2E_PASSWORD when the seeder changes.
 */
export const PASSWORD = process.env.E2E_PASSWORD ?? 'password';

export const ACCOUNTS = {
    superadmin: { email: 'superadmin@pagora.test', name: 'Super Administrator' },
    owner: { email: 'owner@pagora.test', name: 'Owner Perusahaan' },
    manajemen: { email: 'manajemen@pagora.test', name: 'Admin Manajemen' },
    purchasing: { email: 'buyer@pagora.test', name: 'Staff Purchasing' },
    qc: { email: 'qc@pagora.test', name: 'Petugas QC Gudang' },
    vendor: { email: 'vendor1@pagora.test', name: 'Budi Santoso (Mitra Agro)' },
    vendor2: { email: 'vendor2@pagora.test', name: 'Siti Rahayu (Sumber Pangan)' },
    inactive: { email: 'blokir@pagora.test', name: 'Akun Nonaktif (Demo)' },
};

/** Roles that get a pre-authenticated storage state from global setup. */
export const STATE_ROLES = ['superadmin', 'owner', 'manajemen', 'purchasing', 'qc', 'vendor', 'vendor2'];
