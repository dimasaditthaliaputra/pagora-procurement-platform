import { expect, request as playwrightRequest, test } from '@playwright/test';
import { BASE_URL } from '../support/env.js';
import { statePath } from '../support/auth.js';
import { fixture } from '../support/fixtures.js';

/**
 * Role-based access matrix. Expectations come from PRD §3 (Aktor & Hak Akses) and §9.2, not from the
 * behaviour of the app. Only cells the PRD states unambiguously are listed.
 *
 * 'allow' = the page renders (200). 'deny' = the server refuses it (403, per RULES.md Policy convention).
 */
const MATRIX = [
    // Semua aktor terautentikasi
    ['/dashboard', { superadmin: 'allow', owner: 'allow', manajemen: 'allow', purchasing: 'allow', qc: 'allow', vendor: 'allow' }],
    ['/profil', { superadmin: 'allow', owner: 'allow', manajemen: 'allow', purchasing: 'allow', qc: 'allow', vendor: 'allow' }],
    ['/notifikasi', { superadmin: 'allow', owner: 'allow', manajemen: 'allow', purchasing: 'allow', qc: 'allow', vendor: 'allow' }],

    // UC-09 Master komoditas: Superadmin (global); Manajemen & Owner (aktivasi per Tenant)
    ['/master/komoditas', { superadmin: 'allow', owner: 'allow', manajemen: 'allow', vendor: 'deny' }],

    // UC-11 Harga Pagu: Purchasing & Owner; BR-02 tidak pernah terlihat Vendor
    ['/analitik-harga', { purchasing: 'allow', owner: 'allow', vendor: 'deny' }],

    // UC-12 PO: Purchasing & Owner membuat; Manajemen, QC, Vendor tidak boleh mengubah PO
    ['/purchase-order', { purchasing: 'allow', owner: 'allow', vendor: 'allow' }],
    ['/purchase-order/create', { purchasing: 'allow', owner: 'allow', manajemen: 'deny', qc: 'deny', vendor: 'deny' }],

    // UC-14 Pengiriman: hanya Vendor mengisi form
    ['/pengiriman/create', { vendor: 'allow', purchasing: 'deny', manajemen: 'deny', qc: 'deny' }],

    // UC-15 Inspeksi: QC Gudang & Owner; Purchasing & Vendor tidak boleh
    ['/inspeksi-qc/create', { qc: 'allow', owner: 'allow', purchasing: 'deny', vendor: 'deny' }],

    // UC-16 Invoice hanya dibuat Vendor; UC-17 verifikasi tagihan oleh Purchasing & Owner
    ['/invoice/create', { vendor: 'allow', purchasing: 'deny', qc: 'deny' }],
    ['/verifikasi-tagihan', { purchasing: 'allow', owner: 'allow', vendor: 'deny', qc: 'deny' }],

    // UC-07 / UC-08: profil perusahaan & anggota dikelola Owner
    // Vendor tidak diuji di sini: seeder memberi Vendor izin kelola perusahaan/pengguna lingkup vendornya sendiri
    // (lihat uji isolasi AUTHZ-ISO-*), sedangkan PRD UC-07/08 hanya menyebut Owner.
    ['/manajemen/perusahaan', { owner: 'allow' }],
    ['/manajemen/pengguna', { owner: 'allow', manajemen: 'deny', purchasing: 'deny', qc: 'deny' }],

    // UC-18 Sengketa: Owner, Manajemen, Purchasing meninjau; Vendor menanggapi
    ['/log-sengketa', { owner: 'allow', manajemen: 'allow', purchasing: 'allow', vendor: 'allow' }],

    // UC-19 / UC-20: blokir & undang vendor per Tenant; Vendor tidak boleh
    ['/master/vendor', { owner: 'allow', manajemen: 'allow', vendor: 'deny' }],

    // UC-21 + Pengaturan platform: hanya Superadmin
    ['/master/vendor/verifikasi-dokumen', { superadmin: 'allow', owner: 'deny', manajemen: 'deny', purchasing: 'deny', qc: 'deny', vendor: 'deny' }],
    ['/master/tenant/verifikasi-dokumen', { superadmin: 'allow', owner: 'deny', manajemen: 'deny', purchasing: 'deny', qc: 'deny', vendor: 'deny' }],
    ['/manajemen/mitra-industri', { superadmin: 'allow', owner: 'deny', manajemen: 'deny', purchasing: 'deny', qc: 'deny', vendor: 'deny' }],
    ['/pengaturan/profil', { superadmin: 'allow', owner: 'deny', manajemen: 'deny', purchasing: 'deny', qc: 'deny', vendor: 'deny' }],
];

let counter = 0;

test.describe('Otorisasi: matriks akses halaman per role (PRD §3)', () => {
    for (const [path, cells] of MATRIX) {
        for (const [role, expected] of Object.entries(cells)) {
            const id = `AUTHZ-${String(++counter).padStart(2, '0')}`;

            test(`[${id}] ${role} ${expected === 'allow' ? 'dapat' : 'ditolak (403) untuk'} membuka ${path}`, async () => {
                const api = await playwrightRequest.newContext({ baseURL: BASE_URL, storageState: statePath(role) });

                try {
                    const response = await api.get(path, { maxRedirects: 0 });

                    expect(response.status(), `GET ${path} sebagai ${role}`).toBe(expected === 'allow' ? 200 : 403);
                } finally {
                    await api.dispose();
                }
            });
        }
    }
});

test.describe('Otorisasi: akses tanpa sesi', () => {
    test(`[AUTHZ-GUEST] aksi POST tanpa login ditolak dan tidak mengubah data`, async () => {
        const api = await playwrightRequest.newContext({ baseURL: BASE_URL });

        try {
            const response = await api.post('/master/komoditas', { form: { name: 'Tidak Boleh' }, maxRedirects: 0 });

            // Tamu tidak pernah mencapai controller: CSRF (419) atau redirect ke login (302) keduanya menolak.
            expect([302, 419]).toContain(response.status());
        } finally {
            await api.dispose();
        }
    });
});

test.describe('Otorisasi: isolasi data antar pihak (NFR-02)', () => {
    // Perubahan di main: Vendor tidak lagi punya akses Manajemen Pengguna (PRD UC-08 hanya menyebut Owner).
    test('[AUTHZ-ISO-01] Vendor tidak dapat membuka Manajemen Pengguna dan tidak ada akun yang bocor', async () => {
        const vendor = await playwrightRequest.newContext({ baseURL: BASE_URL, storageState: statePath('vendor') });

        try {
            const response = await vendor.get('/manajemen/pengguna', { maxRedirects: 0 });
            const body = await response.text();

            expect(response.status()).toBe(403);
            for (const account of ['owner@pagora.test', 'buyer@pagora.test', 'superadmin@pagora.test', 'vendor2@pagora.test']) {
                expect(body).not.toContain(account);
            }
        } finally {
            await vendor.dispose();
        }
    });

    test('[AUTHZ-ISO-02] detail akun Tenant tidak terbuka bagi Vendor dan datanya tidak bocor', async () => {
        const { uuid } = fixture('user-uuid', { email: 'owner@pagora.test' });
        const vendor = await playwrightRequest.newContext({ baseURL: BASE_URL, storageState: statePath('vendor') });

        try {
            const response = await vendor.get(`/manajemen/pengguna/${uuid}`, { maxRedirects: 0 });

            expect(response.status()).not.toBe(200);
            expect(await response.text()).not.toContain('owner@pagora.test');
        } finally {
            await vendor.dispose();
        }
    });

    // RULES.md §12: isolasi Tenant harus menghasilkan 404 (atau 403).
    test('[AUTHZ-ISO-03] akses lintas pihak dijawab 403/404 sesuai konvensi RULES.md', async () => {
        const { uuid } = fixture('user-uuid', { email: 'owner@pagora.test' });
        const vendor = await playwrightRequest.newContext({ baseURL: BASE_URL, storageState: statePath('vendor') });

        try {
            // Detail dimuat UI lewat XHR; untuk request JSON controller menjawab dengan kode status asli.
            const response = await vendor.get(`/manajemen/pengguna/${uuid}`, {
                maxRedirects: 0,
                headers: { Accept: 'application/json' },
            });

            expect([403, 404]).toContain(response.status());
        } finally {
            await vendor.dispose();
        }
    });
});
