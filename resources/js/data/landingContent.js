import {
    BadgeCheck,
    Camera,
    ClipboardCheck,
    EyeOff,
    FileCheck,
    Handshake,
    History,
    Lock,
    MessagesSquare,
    Receipt,
    Search,
    TrendingUp,
    Truck,
    Wallet,
} from 'lucide-react';

/** Commodities with reference prices from Bank Indonesia (matches KomoditasSeeder). */
export const commodities = [
    'Beras',
    'Gula Pasir',
    'Minyak Goreng',
    'Bawang Merah',
    'Bawang Putih',
    'Cabai Merah',
    'Cabai Rawit',
    'Telur Ayam',
    'Daging Ayam',
    'Daging Sapi',
];

export const features = [
    {
        id: 'harga-pagu',
        tab: 'Harga Pagu',
        icon: TrendingUp,
        role: 'Purchasing & Owner',
        title: 'Tahu batas harga wajar sebelum menawar',
        description:
            'Data harga pangan Bank Indonesia diolah dengan regresi linier menjadi rekomendasi Harga Pagu, lengkap dengan indikator selisih kewajaran harga saat menyusun Purchase Order.',
        points: [
            'Tren harga pangan Bank Indonesia',
            'Rekomendasi Harga Pagu otomatis',
            'Indikator warna kewajaran harga saat buat PO',
        ],
        mockup: 'price',
    },
    {
        id: 'negosiasi',
        tab: 'Negosiasi',
        icon: MessagesSquare,
        role: 'Pembeli & Vendor',
        title: 'Tawar harga per item, lalu kunci kesepakatan',
        description:
            'Penawaran harga diajukan dan ditanggapi langsung per item secara terstruktur. Saat seluruh item aktif disepakati, harga dikunci dan negosiasi selesai.',
        points: [
            'Penawaran harga terstruktur per item',
            'Vendor tidak melihat Harga Pagu',
            'Harga dan dokumen PO dikunci saat sepakat',
        ],
        mockup: 'negotiation',
    },
    {
        id: 'pengiriman',
        tab: 'Pengiriman',
        icon: Truck,
        role: 'Vendor',
        title: 'Vendor laporkan armada & pantau tiba',
        description:
            'Vendor mengisi data armada, jalur pengiriman, dan perkiraan tiba di portal. Kuantitas PO terkunci permanen hingga armada dikonfirmasi tiba di tujuan.',
        points: [
            'Pelaporan armada, plat nomor, & jalur pengiriman',
            'Kuantitas PO terkunci saat dikirim',
            'Konfirmasi tiba di tujuan sebelum inspeksi QC',
        ],
        mockup: 'shipping',
    },
    {
        id: 'inspeksi',
        tab: 'Inspeksi QC',
        icon: ClipboardCheck,
        role: 'QC Gudang',
        title: 'Periksa barang tiba, simpan bukti foto',
        description:
            'Pesanan yang telah tiba di tujuan masuk antrean pemeriksaan. QC Gudang mencocokkan plat armada lalu mencatat jumlah diterima atau ditolak beserta foto bukti.',
        points: [
            'Antrean khusus pesanan tiba di tujuan',
            'Pencocokan plat nomor armada di gudang',
            'Penolakan item otomatis membuka Log Sengketa',
        ],
        mockup: 'inspection',
    },
    {
        id: 'matching',
        tab: 'Verifikasi Tagihan',
        icon: FileCheck,
        role: 'Purchasing & Owner',
        title: 'Cocokkan tiga dokumen sebelum bayar',
        description:
            'Purchase Order, penerimaan gudang, dan tagihan pemasok dicocokkan otomatis tanpa toleransi selisih sebelum pembayaran dibuka via Midtrans.',
        points: [
            'Pencocokan PO, QC Gudang, dan Tagihan Pemasok',
            'Tautan langsung ke dokumen PO dan hasil inspeksi',
            'Selisih otomatis membuka Log Sengketa',
        ],
        mockup: 'matching',
    },
];

export const problems = [
    {
        id: 'harga',
        image: 'masalah-harga',
        label: 'Harga',
        color: 'bg-brand-orange',
        problem: 'Harga tidak transparan',
        detail: 'Negosiasi berjalan tanpa data pembanding, sehingga harga rawan di-mark-up.',
        solution: 'Harga Pagu dari data Bank Indonesia menjadi acuan sebelum dan selama negosiasi harga.',
    },
    {
        id: 'dokumen',
        image: 'masalah-dokumen',
        label: 'Dokumen',
        color: 'bg-brand-cyan',
        problem: 'Dokumen tercecer',
        detail: 'PO, surat jalan, dan tagihan tersebar di pesan dan kertas, sehingga mudah salah catat.',
        solution: 'PO, riwayat penawaran, pengiriman, inspeksi QC, tagihan, dan pembayaran tersimpan di satu portal.',
    },
    {
        id: 'pembayaran',
        image: 'masalah-pembayaran',
        label: 'Pembayaran',
        color: 'bg-brand-pink',
        problem: 'Bayar tanpa validasi',
        detail: 'Tagihan dibayar sebelum dicocokkan dengan barang yang benar-benar diterima gudang.',
        solution: 'Verifikasi Tagihan mencocokkan PO, penerimaan gudang, dan tagihan pemasok sebelum pelunasan.',
    },
    {
        id: 'sengketa',
        image: 'masalah-sengketa',
        label: 'Sengketa',
        color: 'bg-brand-purple',
        problem: 'Sengketa tanpa bukti',
        detail: 'Barang ditolak, tetapi bukti dan riwayat penyelesaiannya tidak tercatat di satu tempat.',
        solution: 'Log Sengketa permanen menyimpan riwayat penawaran, mediasi, credit note, retur, dan foto bukti QC.',
    },
];

export const workflowSteps = [
    {
        title: 'Kemitraan',
        image: 'kemitraan',
        role: 'Owner, Manajemen & Vendor',
        icon: Handshake,
        color: 'bg-brand-cyan',
        description: 'Perusahaan dan vendor menjalin kerja sama sampai disepakati. Menjadi syarat wajib sebelum PO dibuat.',
    },
    {
        title: 'Riset harga',
        image: 'riset-harga',
        role: 'Purchasing & Owner',
        icon: Search,
        color: 'bg-brand-lime',
        description: 'Purchasing dan Owner memantau tren harga pangan Bank Indonesia serta rekomendasi Harga Pagu di dasbor.',
    },
    {
        title: 'Draf PO',
        image: 'draf-po',
        role: 'Purchasing & Owner',
        icon: Receipt,
        color: 'bg-brand-yellow',
        description: 'PO multi-item disusun dengan indikator selisih Harga Pagu. Draf masih bisa diubah atau dihapus sebelum dikirim.',
    },
    {
        title: 'Negosiasi',
        image: 'negosiasi',
        role: 'Pembeli & Vendor',
        icon: MessagesSquare,
        color: 'bg-brand-pink',
        description: 'Setiap item ditawar terstruktur hingga disepakati atau dikeluarkan. Saat sepakat, harga PO dikunci.',
    },
    {
        title: 'Pengiriman',
        image: 'pengiriman',
        role: 'Vendor & Gudang',
        icon: Truck,
        color: 'bg-brand-orange',
        description: 'Vendor melaporkan armada dan perkiraan tiba. Setelah barang datang, status dikonfirmasi Tiba di Tujuan.',
    },
    {
        title: 'Inspeksi QC',
        image: 'inspeksi',
        role: 'QC Gudang',
        icon: Camera,
        color: 'bg-brand-purple',
        description: 'QC Gudang mencocokkan plat armada dan memeriksa tiap item. Penolakan barang disertai foto bukti dan buka sengketa.',
    },
    {
        title: 'Tagihan & verifikasi',
        image: 'invoice',
        role: 'Vendor & Purchasing',
        icon: FileCheck,
        color: 'bg-brand-cyan',
        description: 'Vendor menerbitkan tagihan untuk barang lolos QC, lalu sistem mencocokkan PO, penerimaan, dan tagihan pemasok.',
    },
    {
        title: 'Pelunasan',
        image: 'pelunasan',
        role: 'Purchasing & Owner',
        icon: Wallet,
        color: 'bg-brand-lime',
        description: 'Tagihan yang sesuai dibayar aman via payment gateway Midtrans hingga status PO tercatat Lunas.',
    },
];

export const roleCards = [
    {
        eyebrow: 'Owner & Manajemen',
        title: 'Kendali penuh perusahaan dan mitra',
        description:
            'Kelola profil perusahaan, akun tim internal, komoditas aktif, dan kerja sama vendor. Tinjau sengketa dan tetapkan penyelesaiannya.',
        link: { label: 'Daftar perusahaan', href: '/register' },
        color: 'bg-brand-purple',
        image: 'peran-owner',
    },
    {
        eyebrow: 'Purchasing',
        title: 'Belanja terukur, bayar sesuai bukti',
        description:
            'Pantau Harga Pagu, susun PO, lakukan penawaran harga per item, lalu verifikasi tiga dokumen sebelum pembayaran dilakukan.',
        link: { label: 'Lihat fitur Harga Pagu', href: '#fitur' },
        color: 'bg-brand-lime',
        image: 'peran-purchasing',
    },
    {
        eyebrow: 'QC Gudang',
        title: 'Periksa barang tiba dengan bukti jelas',
        description:
            'Cocokkan plat armada yang tiba di tujuan, lalu catat kuantitas diterima atau ditolak beserta foto bukti kerusakan.',
        link: { label: 'Lihat alur inspeksi', href: '#alur' },
        color: 'bg-brand-orange',
        image: 'peran-qc',
    },
    {
        eyebrow: 'Vendor',
        title: 'Tawar, kirim, dan tagih di satu portal',
        description:
            'Tanggapi ajuan harga PO per item, laporkan armada pengiriman, konfirmasi penyelesaian sengketa, dan terbitkan tagihan item lolos QC.',
        link: { label: 'Daftar sebagai vendor', href: '/register/vendor' },
        color: 'bg-brand-cyan',
        image: 'peran-vendor',
    },
];

export const safeguards = [
    {
        icon: Lock,
        image: 'aman-isolasi',
        color: 'bg-brand-lime',
        title: 'Data antar-perusahaan terisolasi',
        description: 'Setiap perusahaan hanya melihat datanya sendiri. Vendor tidak bisa membuka halaman internal perusahaan.',
    },
    {
        icon: EyeOff,
        image: 'aman-harga-pagu',
        color: 'bg-brand-pink',
        title: 'Harga Pagu tidak terlihat vendor',
        description: 'Acuan harga internal tidak pernah dikirim ke halaman vendor, sehingga posisi tawar tetap aman.',
    },
    {
        icon: History,
        image: 'aman-riwayat',
        color: 'bg-brand-cyan',
        title: 'Riwayat tidak bisa dihapus',
        description: 'Data transaksi tidak dihapus permanen. Log Sengketa menyimpan riwayat penawaran, mediasi, dan foto bukti untuk audit.',
    },
    {
        icon: BadgeCheck,
        image: 'aman-verifikasi',
        color: 'bg-brand-orange',
        title: 'Akun & legalitas diverifikasi',
        description: 'Perusahaan pembeli dan dokumen legalitas vendor diverifikasi Superadmin sebelum bisa bertransaksi.',
    },
];

/** PO status labels, as defined in App\Enums\StatusPurchaseOrder. */
export const poStatuses = [
    'Draft',
    'Menunggu Tanggapan',
    'Negosiasi',
    'Disepakati',
    'Dalam Pengiriman',
    'Diterima Sebagian',
    'Diterima Lengkap',
    'Ditagih',
    'Siap Dibayar',
    'Lunas',
];

export const navigation = [
    {
        label: 'Produk',
        items: features.map((feature) => ({
            label: feature.tab,
            description: feature.title,
            role: feature.role,
            href: `#fitur-${feature.id}`,
            icon: feature.icon,
        })),
    },
    { label: 'Alur Kerja', href: '#alur' },
    { label: 'Peran', href: '#peran' },
    { label: 'Keamanan', href: '#keamanan' },
];
