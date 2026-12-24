import { Link } from '@inertiajs/react';
import { ArrowRight, ArrowUpRight, ChevronDown } from 'lucide-react';
import { features } from '@/data/landingContent';
import VelocityMarquee from './VelocityMarquee';

const FOOTER_COLUMNS = [
    {
        title: 'Produk',
        links: features.map((feature) => ({ label: feature.tab, href: `#fitur-${feature.id}` })),
    },
    {
        title: 'Platform',
        links: [
            { label: 'Alur kerja', href: '#alur' },
            { label: 'Peran pengguna', href: '#peran' },
            { label: 'Keamanan data', href: '#keamanan' },
            { label: 'Buku panduan', href: '/files/docs/pagora-manual-book.pdf', external: true },
            { label: 'Syarat & ketentuan', href: '/syarat-dan-ketentuan' },
        ],
    },
];

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-offblack';

function FooterLink({ href, external = false, className, children }) {
    if (external) {
        return (
            <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
                {children}
            </a>
        );
    }

    if (href.startsWith('#')) {
        const onHome = typeof window === 'undefined' || window.location.pathname === '/';

        return (
            <a href={onHome ? href : `/${href}`} className={className}>
                {children}
            </a>
        );
    }

    return (
        <Link href={href} className={className}>
            {children}
        </Link>
    );
}

// Setiap tautan satu baris penuh bergaris, sehingga lebar kolom terisi dan area klik lebih besar.
function LinkList({ links }) {
    return (
        <ul>
            {links.map((link) => (
                <li key={link.label} className="border-t border-brand-offblack/15">
                    <FooterLink
                        href={link.href}
                        external={link.external}
                        className={`group relative flex items-center justify-between gap-4 py-3 type-body-m ${FOCUS}`}
                    >
                        {/* Garis yang tergambar dari kiri, menimpa garis pembatas baris */}
                        <span
                            aria-hidden="true"
                            className="absolute inset-x-0 -top-px h-0.5 origin-left scale-x-0 bg-brand-offblack transition-transform duration-300 ease-out group-hover:scale-x-100 group-focus-visible:scale-x-100 motion-reduce:transition-none"
                        />
                        <span className="transition-transform duration-300 ease-out group-hover:translate-x-2 group-focus-visible:translate-x-2 motion-reduce:transform-none motion-reduce:transition-none">
                            {link.label}
                        </span>
                        {link.external ? (
                            <ArrowUpRight
                                aria-hidden="true"
                                className="size-4 shrink-0 transition-transform duration-300 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none"
                            />
                        ) : (
                            <ArrowRight
                                aria-hidden="true"
                                className="size-4 shrink-0 -translate-x-2 opacity-0 transition duration-300 ease-out group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 motion-reduce:transition-none"
                            />
                        )}
                    </FooterLink>
                </li>
            ))}
        </ul>
    );
}

export default function LandingFooter({ appName, logoUrl }) {
    return (
        <footer className="overflow-hidden bg-brand-lime pt-10 text-brand-offblack desk:pt-14">
            <div className="landing-container grid gap-10 desk:grid-cols-12 desk:gap-8">
                <div className="flex flex-col items-start desk:col-span-6 desk:pr-12">
                    <Link href="/" className={`inline-flex items-center gap-2 rounded-xsmall ${FOCUS}`}>
                        <img src={logoUrl} alt="" className="size-8 object-contain" />
                        <span className="text-xl font-bold tracking-[-0.03em]">{appName}</span>
                    </Link>

                    <p className="mt-5 max-w-[460px] text-[26px] leading-[1.2] font-medium tracking-[-0.025em] desk:text-[32px]">
                        Portal e-procurement B2B untuk pengadaan bahan baku industri.
                    </p>
                </div>

                <div className="hidden grid-cols-2 gap-8 desk:col-span-6 desk:grid">
                    {FOOTER_COLUMNS.map((column) => (
                        <nav key={column.title} aria-label={column.title}>
                            <p className="mb-3 type-body-m font-semibold">{column.title}</p>
                            <LinkList links={column.links} />
                        </nav>
                    ))}
                </div>

                <div className="border-b border-brand-offblack/20 desk:hidden">
                    {FOOTER_COLUMNS.map((column) => (
                        <details key={column.title} className="group/details border-t border-brand-offblack/20">
                            <summary className="flex cursor-pointer list-none items-center justify-between py-4 type-body-m font-semibold [&::-webkit-details-marker]:hidden">
                                {column.title}
                                <ChevronDown className="size-5 transition-transform duration-300 group-open/details:rotate-180" />
                            </summary>
                            <div className="pb-3">
                                <LinkList links={column.links} />
                            </div>
                        </details>
                    ))}
                </div>
            </div>

            <div className="mt-10 border-y border-brand-offblack/20 py-2 desk:mt-12" aria-hidden="true">
                <VelocityMarquee baseVelocity={-3} maxSkew={8}>
                    <p className="shrink-0 pr-12 text-[64px] leading-[1.15] font-medium tracking-[-0.045em] whitespace-nowrap desk:pr-20 desk:text-[120px]">
                        Pengadaan yang terkendali
                    </p>
                </VelocityMarquee>
            </div>

            <div className="landing-container flex flex-col gap-2 py-5 type-body-xs tab:flex-row tab:items-center tab:justify-between">
                <p>
                    © {new Date().getFullYear()} {appName}. Seluruh hak cipta dilindungi.
                </p>
                <p>Data harga acuan bersumber dari Bank Indonesia.</p>
            </div>
        </footer>
    );
}