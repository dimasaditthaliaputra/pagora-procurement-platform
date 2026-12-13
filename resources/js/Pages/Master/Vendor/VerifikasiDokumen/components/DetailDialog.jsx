import { useEffect, useState } from 'react';
import { router } from '@inertiajs/react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';
import { Button } from '@/Components/ui/button';
import { Label } from '@/Components/ui/label';
import { Textarea } from '@/Components/ui/textarea';
import {
    AlertTriangle,
    Building2,
    CheckCircle2,
    Download,
    FileText,
    Loader2,
    Mail,
    MapPin,
    Phone,
    ShieldAlert,
    ShieldCheck,
    XCircle,
} from 'lucide-react';
import { VerificationStatusBadge } from '../columns';

const VENDOR_DOCUMENT_LABELS = {
    npwp: 'NPWP Perusahaan',
    nib: 'NIB',
    ktp: 'KTP Penanggung Jawab',
    ktp_penanggung_jawab: 'KTP Penanggung Jawab',
    sppkp: 'SPPKP',
    dokumen_sppkp: 'SPPKP',
    siup: 'SIUP',
    akta: 'Akta Pendirian',
    akta_pendirian: 'Akta Pendirian',
    sk_kemenkumham: 'SK Kemenkumham',
};

function formatDocumentLabel(type) {
    if (!type) return 'Dokumen';
    const normalized = String(type).toLowerCase().trim();
    if (VENDOR_DOCUMENT_LABELS[normalized]) {
        return VENDOR_DOCUMENT_LABELS[normalized];
    }

    return normalized
        .split('_')
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

export function DetailDialog({
    vendor,
    open,
    onOpenChange,
    bulkVerifyUrl,
    onBlock,
    onUnblock,
}) {
    const [rejectMode, setRejectMode] = useState(false);
    const [rejectionReason, setRejectionReason] = useState('');
    const [reasonError, setReasonError] = useState('');
    const [submittingAction, setSubmittingAction] = useState(null); // 'approve' | 'reject' | null

    // Reset form alasan penolakan saat berganti vendor atau modal ditutup
    useEffect(() => {
        setRejectMode(false);
        setRejectionReason('');
        setReasonError('');
        setSubmittingAction(null);
    }, [vendor?.uuid, open]);

    if (!vendor) return null;

    const documents = vendor.documents ?? [];
    const pendingDocuments = documents.filter((doc) => doc.verification_status === 'pending');
    const hasPendingDocs = pendingDocuments.length > 0;
    const isBlocked = vendor.is_active === false;
    const isApproved = vendor.verification_status === 'approved';
    const isPending = vendor.verification_status === 'pending';

    const targetUrl =
        bulkVerifyUrl || `/master/vendor/verifikasi-dokumen/vendor/${vendor.uuid}/verifikasi`;

    const handleBulkApprove = () => {
        if (submittingAction || !hasPendingDocs) return;
        setSubmittingAction('approve');
        setReasonError('');

        router.post(
            targetUrl,
            { aksi: 'approve' },
            {
                preserveScroll: true,
                preserveState: true,
                onFinish: () => {
                    setSubmittingAction(null);
                },
            }
        );
    };

    const handleBulkReject = (e) => {
        e?.preventDefault();
        if (submittingAction || !hasPendingDocs) return;

        const trimmed = rejectionReason.trim();
        if (!trimmed) {
            setReasonError('Alasan penolakan wajib diisi sebelum mengonfirmasi penolakan.');
            return;
        }

        setSubmittingAction('reject');
        setReasonError('');

        router.post(
            targetUrl,
            {
                aksi: 'reject',
                rejection_reason: trimmed,
            },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    setRejectMode(false);
                    setRejectionReason('');
                },
                onError: (errors) => {
                    if (errors?.rejection_reason) {
                        setReasonError(errors.rejection_reason);
                    }
                },
                onFinish: () => {
                    setSubmittingAction(null);
                },
            }
        );
    };

    const showBlockFooter = (isApproved && !isBlocked && onBlock) || (isBlocked && onUnblock);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <FileText className="size-5 text-emerald-600" />
                        Detail Legalitas Vendor
                    </DialogTitle>
                    <DialogDescription>
                        Profil calon vendor dan seluruh dokumen legalitas yang diunggah.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-2 text-sm">
                    {/* Warning Duplikasi Dokumen */}
                    {vendor.has_duplicate_documents && Array.isArray(vendor.duplicate_warnings) && vendor.duplicate_warnings.length > 0 && (
                        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-2.5">
                            <div className="flex items-start gap-2.5 text-amber-800 dark:text-amber-300">
                                <AlertTriangle className="size-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                                <div>
                                    <h4 className="font-semibold text-xs sm:text-sm">
                                        Peringatan: Duplikasi Nomor Dokumen Legalitas
                                    </h4>
                                    <p className="text-[11px] leading-relaxed opacity-90 mt-0.5">
                                        Nomor dokumen pada pendaftaran ini terdeteksi telah digunakan oleh entitas lain. Pastikan verifikasi hubungan resmi (misalnya kantor cabang atau direksi yang sama) untuk mencegah impersonation.
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-1.5 pt-1 border-t border-amber-500/20 text-xs">
                                {vendor.duplicate_warnings.map((warn, wIdx) => (
                                    <div key={wIdx} className="p-2 rounded bg-background/80 border border-amber-500/20 space-y-1">
                                        <div className="flex items-center justify-between text-[11px]">
                                            <span className="font-medium text-foreground">{warn.document_label}: <strong className="font-mono">{warn.document_number}</strong></span>
                                            <span className="text-[10px] text-muted-foreground">{warn.matches?.length || 0} entitas serupa</span>
                                        </div>
                                        <div className="space-y-1 pl-2 border-l-2 border-amber-500/40 text-[11px]">
                                            {warn.matches?.map((match, mIdx) => (
                                                <div key={mIdx} className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
                                                    <span className="font-medium text-foreground">{match.company_name}</span>
                                                    <span className="capitalize px-1 py-0.2 rounded bg-muted text-[10px]">
                                                        {match.entity_type === 'vendor' ? 'Vendor (Pemasok)' : 'Tenant (Pembeli)'}
                                                    </span>
                                                    <span className="text-[10px]">
                                                        ({match.verification_status === 'approved' ? 'Terverifikasi' : 'Menunggu Verifikasi'})
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Profil Vendor */}
                    <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 font-semibold text-foreground">
                                <Building2 className="size-4 text-emerald-600 shrink-0" />
                                <span>{vendor.company_name}</span>
                            </div>
                            <VerificationStatusBadge status={vendor.verification_status} isActive={vendor.is_active ?? true} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 text-xs text-muted-foreground pt-1.5 border-t">
                            <div className="flex items-center gap-1.5 min-w-0">
                                <Mail className="size-3.5 shrink-0" />
                                <span className="truncate text-foreground">{vendor.contact_email || '-'}</span>
                            </div>
                            <div className="flex items-center gap-1.5 min-w-0">
                                <Phone className="size-3.5 shrink-0" />
                                <span className="text-foreground">{vendor.phone || '-'}</span>
                            </div>
                        </div>
                        {vendor.kategori_komoditas && (
                            <div className="text-xs">
                                <span className="text-muted-foreground">Komoditas: </span>
                                <span className="font-medium text-foreground">
                                    {vendor.kategori_komoditas}
                                </span>
                            </div>
                        )}
                        <div className="flex items-center gap-3 text-xs pt-1 border-t">
                            <div>
                                <span className="text-muted-foreground">Status PKP: </span>
                                <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium ${vendor.is_pkp ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                                    {vendor.is_pkp ? 'PKP (PPN)' : 'Non-PKP (Non PPN)'}
                                </span>
                            </div>
                        </div>
                        {vendor.address && (
                            <div className="flex items-start gap-1.5 text-xs text-muted-foreground">
                                <MapPin className="size-3.5 shrink-0 mt-0.5" />
                                <span>{vendor.address}</span>
                            </div>
                        )}
                    </div>

                    {/* Informasi Pemblokiran (saat status vendor Diblokir) */}
                    {isBlocked && (
                        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3.5 space-y-1.5 text-xs">
                            <div className="flex items-center gap-1.5 font-semibold text-destructive">
                                <ShieldAlert className="size-4 shrink-0" />
                                <span>Vendor Sedang Diblokir</span>
                            </div>
                            {vendor.block_reason && (
                                <p className="text-foreground leading-relaxed whitespace-pre-wrap">
                                    Alasan: {vendor.block_reason}
                                </p>
                            )}
                            {(vendor.blocked_at || vendor.blocked_by?.name) && (
                                <p className="text-[11px] text-muted-foreground">
                                    {vendor.blocked_at && (
                                        <>Diblokir pada {new Date(vendor.blocked_at).toLocaleString('id-ID')}</>
                                    )}
                                    {vendor.blocked_by?.name && <> oleh {vendor.blocked_by.name}</>}
                                </p>
                            )}
                        </div>
                    )}

                    {/* Berkas Legalitas (tanpa tombol Setujui/Tolak per dokumen) */}
                    <div className="rounded-lg border p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between">
                            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                                <FileText className="size-3.5" />
                                Berkas Legalitas
                            </h4>
                            <span className="text-xs text-muted-foreground">
                                {documents.length} Dokumen
                            </span>
                        </div>

                        {documents.length > 0 ? (
                            <div className="space-y-2">
                                {documents.map((doc) => {
                                    const docLabel = formatDocumentLabel(doc.document_type);

                                    return (
                                        <div key={doc.uuid} className="rounded-md border bg-muted/30 p-2.5 space-y-2">
                                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                                    <FileText className="size-4 text-emerald-600 shrink-0" />
                                                    <div className="min-w-0 flex-1 space-y-0.5">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <p className="text-xs font-medium text-foreground truncate">
                                                                {docLabel}
                                                            </p>
                                                            <VerificationStatusBadge status={doc.verification_status} />
                                                        </div>
                                                        <p className="font-mono text-[11px] text-muted-foreground truncate">
                                                            {doc.document_number
                                                                ? `No: ${doc.document_number}`
                                                                : 'Nomor dokumen tidak dicantumkan'}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    {doc.file_url && (
                                                        <Button variant="outline" size="sm" asChild className="h-7 gap-1.5 px-2.5 text-xs">
                                                            <a href={doc.file_url} target="_blank" rel="noreferrer">
                                                                <Download className="size-3.5" />
                                                                Unduh Berkas
                                                            </a>
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>

                                            {doc.verified_at && (
                                                <p className="text-[11px] text-muted-foreground">
                                                    Diverifikasi pada{' '}
                                                    <span className="font-medium text-foreground">
                                                        {new Date(doc.verified_at).toLocaleString('id-ID')}
                                                    </span>
                                                    {doc.verifier?.name && <> oleh {doc.verifier.name}</>}
                                                </p>
                                            )}

                                            {doc.rejection_reason && (
                                                <div className="rounded-md border border-destructive/20 bg-destructive/5 p-2 text-xs space-y-1">
                                                    <div className="flex items-center gap-1.5 font-semibold text-destructive">
                                                        <ShieldAlert className="size-3.5" />
                                                        <span>Alasan Penolakan:</span>
                                                    </div>
                                                    <p className="text-foreground leading-relaxed whitespace-pre-wrap">
                                                        {doc.rejection_reason}
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <p className="text-xs text-muted-foreground italic">
                                Belum ada berkas legalitas yang diunggah.
                            </p>
                        )}
                    </div>

                    {/* Form Alasan Penolakan (muncul tepat di bawah daftar berkas sebelum konfirmasi Tolak) */}
                    {hasPendingDocs && rejectMode && (
                        <form
                            id="bulk-reject-legalitas-form"
                            onSubmit={handleBulkReject}
                            className="rounded-lg border border-destructive/30 bg-destructive/5 p-3.5 space-y-2.5"
                        >
                            <div className="space-y-1">
                                <Label htmlFor="rejection_reason" className="text-xs font-semibold text-destructive flex items-center gap-1.5">
                                    <ShieldAlert className="size-3.5" />
                                    Alasan Penolakan Legalitas Vendor <span className="text-destructive">*</span>
                                </Label>
                                <p className="text-[11px] text-muted-foreground">
                                    Alasan ini akan dicatat pada {pendingDocuments.length} dokumen yang belum diverifikasi dan dikirimkan kepada vendor.
                                </p>
                            </div>
                            <Textarea
                                id="rejection_reason"
                                rows={3}
                                maxLength={600}
                                value={rejectionReason}
                                onChange={(e) => {
                                    setRejectionReason(e.target.value.slice(0, 600));
                                    if (reasonError) setReasonError('');
                                }}
                                placeholder="Contoh: Nomor NPWP tidak terbaca jelas atau file NIB yang diunggah sudah kedaluwarsa..."
                                className="bg-background text-xs resize-none"
                                disabled={submittingAction !== null}
                                autoFocus
                            />
                            {reasonError && (
                                <p className="text-[11px] font-medium text-destructive">
                                    {reasonError}
                                </p>
                            )}
                        </form>
                    )}

                    {isPending && !rejectMode && (
                        <p className="text-xs text-muted-foreground">
                            Tindakan di bawah akan memproses seluruh dokumen berstatus <strong>Menunggu Verifikasi</strong> ({pendingDocuments.length} dokumen) sekaligus. Email persetujuan dikirim ke vendor setelah semua dokumen disetujui.
                        </p>
                    )}
                </div>

                {/* Footer Aksi: Dirangkap di bawah modal tanpa menutup modal */}
                {(hasPendingDocs || showBlockFooter) && (
                    <DialogFooter className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t">
                        {hasPendingDocs && !rejectMode && (
                            <>
                                <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    className="gap-1.5 cursor-pointer"
                                    disabled={submittingAction !== null}
                                    onClick={() => setRejectMode(true)}
                                >
                                    <XCircle className="size-3.5" />
                                    Tolak Legalitas
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                                    disabled={submittingAction !== null}
                                    onClick={handleBulkApprove}
                                >
                                    {submittingAction === 'approve' ? (
                                        <Loader2 className="size-3.5 animate-spin" />
                                    ) : (
                                        <CheckCircle2 className="size-3.5" />
                                    )}
                                    Setujui Semua ({pendingDocuments.length})
                                </Button>
                            </>
                        )}

                        {hasPendingDocs && rejectMode && (
                            <>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="cursor-pointer"
                                    disabled={submittingAction !== null}
                                    onClick={() => {
                                        setRejectMode(false);
                                        setRejectionReason('');
                                        setReasonError('');
                                    }}
                                >
                                    Batal
                                </Button>
                                <Button
                                    type="submit"
                                    form="bulk-reject-legalitas-form"
                                    variant="destructive"
                                    size="sm"
                                    className="gap-1.5 cursor-pointer"
                                    disabled={submittingAction !== null}
                                >
                                    {submittingAction === 'reject' ? (
                                        <Loader2 className="size-3.5 animate-spin" />
                                    ) : (
                                        <XCircle className="size-3.5" />
                                    )}
                                    Konfirmasi Tolak
                                </Button>
                            </>
                        )}

                        {isApproved && !isBlocked && onBlock && (
                            <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                className="gap-1.5 cursor-pointer"
                                onClick={() => {
                                    onOpenChange(false);
                                    onBlock(vendor);
                                }}
                            >
                                <ShieldAlert className="size-3.5" />
                                Blokir Vendor
                            </Button>
                        )}
                        {isBlocked && onUnblock && (
                            <Button
                                type="button"
                                size="sm"
                                className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                                onClick={() => {
                                    onOpenChange(false);
                                    onUnblock(vendor);
                                }}
                            >
                                <ShieldCheck className="size-3.5" />
                                Buka Blokir
                            </Button>
                        )}
                    </DialogFooter>
                )}
            </DialogContent>
        </Dialog>
    );
}