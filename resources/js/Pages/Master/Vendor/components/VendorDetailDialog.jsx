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
import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import { Label } from '@/Components/ui/label';
import { Textarea } from '@/Components/ui/textarea';
import { LoadingButton } from '@/Components/loading-button';
import { notify } from '@/lib/notify';
import { cn } from '@/lib/utils';
import { limitNpwpInput } from '@/lib/validators';
import {
    AlertCircle,
    Building2,
    CheckCircle2,
    Download,
    FileText,
    Handshake,
    Mail,
    MapPin,
    Phone,
    Send,
    ShieldAlert,
    XCircle,
} from 'lucide-react';
import { PartnershipStatusBadge } from '../columns';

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

const BUSINESS_ENTITY_LABELS = {
    pt: 'Perseroan Terbatas (PT)',
    cv: 'Commanditaire Vennootschap (CV)',
    firma: 'Firma',
    koperasi: 'Koperasi',
    perorangan: 'Perorangan',
    ud: 'Usaha Dagang (UD)',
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

export function VendorDetailDialog({ vendor, open, onOpenChange, canManage = false }) {
    const [mode, setMode] = useState('view'); // 'view' | 'reject' | 'end'
    const [inviteConfirmOpen, setInviteConfirmOpen] = useState(false);
    const [inviteMessage, setInviteMessage] = useState('');
    const [inviteError, setInviteError] = useState('');
    const [rejectionReason, setRejectionReason] = useState('');
    const [rejectionError, setRejectionError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!open) {
            setMode('view');
            setInviteConfirmOpen(false);
            setInviteMessage('');
            setInviteError('');
            setRejectionReason('');
            setRejectionError('');
            setSubmitting(false);
        }
    }, [open, vendor?.uuid]);

    if (!vendor) return null;

    const documents = (vendor.documents ?? []).filter(
        (doc) => !['ktp', 'ktp_penanggung_jawab'].includes(String(doc.document_type ?? '').toLowerCase())
    );
    const partnership = vendor.partnership ?? null;
    const canInvite =
        !partnership ||
        partnership.status === 'rejected' ||
        partnership.status === 'cancelled';
    const isIncomingPending =
        partnership?.status === 'pending' && partnership?.requested_by === 'vendor';
    const isOutgoingPending =
        partnership?.status === 'pending' && partnership?.requested_by === 'tenant';
    const isAgreed = partnership?.status === 'agreed';
    const businessEntityLabel = vendor.business_entity
        ? BUSINESS_ENTITY_LABELS[String(vendor.business_entity).toLowerCase()] ||
          String(vendor.business_entity).toUpperCase()
        : null;

    const handleOpenChange = (nextOpen) => {
        if (submitting) return;
        onOpenChange(nextOpen);
    };

    const handleConfirmInvite = (e) => {
        e?.preventDefault();
        const trimmed = inviteMessage.trim();
        if (trimmed.length > 600) {
            setInviteError('Pesan undangan maksimal 600 karakter.');
            notify.validationFailed();
            return;
        }

        setSubmitting(true);
        router.post(
            `/master/vendor/${vendor.uuid}/kemitraan/undang`,
            { message: trimmed || null },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setInviteConfirmOpen(false);
                    onOpenChange(false);
                },
                onError: (errs) => {
                    if (errs?.message) {
                        setInviteError(errs.message);
                    }
                    notify.validationFailed();
                },
                onFinish: () => setSubmitting(false),
            }
        );
    };

    const handleAccept = () => {
        setSubmitting(true);
        router.post(
            `/master/vendor/${vendor.uuid}/kemitraan/respon`,
            { action: 'accept' },
            {
                preserveScroll: true,
                onSuccess: () => onOpenChange(false),
                onError: () => notify.validationFailed(),
                onFinish: () => setSubmitting(false),
            }
        );
    };

    const handleConfirmReject = (e) => {
        e.preventDefault();
        const trimmed = rejectionReason.trim();
        if (!trimmed) {
            setRejectionError('Alasan penolakan kemitraan wajib diisi.');
            notify.validationFailed();
            return;
        }
        if (trimmed.length > 1000) {
            setRejectionError('Alasan penolakan maksimal 1000 karakter.');
            notify.validationFailed();
            return;
        }

        setSubmitting(true);
        router.post(
            `/master/vendor/${vendor.uuid}/kemitraan/respon`,
            { action: 'reject', rejection_reason: trimmed },
            {
                preserveScroll: true,
                onSuccess: () => onOpenChange(false),
                onError: (errs) => {
                    if (errs?.rejection_reason) {
                        setRejectionError(errs.rejection_reason);
                    }
                    notify.validationFailed();
                },
                onFinish: () => setSubmitting(false),
            }
        );
    };

    const handleConfirmEndPartnership = () => {
        setSubmitting(true);
        router.post(
            `/master/vendor/${vendor.uuid}/kemitraan/akhiri`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => onOpenChange(false),
                onFinish: () => setSubmitting(false),
            }
        );
    };

    const hasFooterActions =
        canManage && mode === 'view' && (canInvite || isIncomingPending || isAgreed);

    return (
        <>
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent
                className="sm:max-w-2xl max-h-[90vh] overflow-y-auto"
                onPointerDownOutside={(e) => submitting && e.preventDefault()}
                onEscapeKeyDown={(e) => submitting && e.preventDefault()}
            >
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <FileText className="size-5 text-emerald-600" />
                        Detail Rekanan Vendor
                    </DialogTitle>
                    <DialogDescription>
                        Profil rekanan vendor terverifikasi, dokumen legalitas, dan status kemitraan.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-2 text-sm">
                    {/* Profil Vendor */}
                    <div className="rounded-lg border bg-muted/30 p-3.5 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 font-semibold text-foreground min-w-0">
                                <Building2 className="size-4 text-emerald-600 shrink-0" />
                                <span className="truncate">{vendor.company_name}</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                <Badge
                                    variant="outline"
                                    className="bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25 font-medium inline-flex items-center gap-1"
                                >
                                    <CheckCircle2 className="size-3.5" />
                                    Terverifikasi
                                </Badge>
                                <PartnershipStatusBadge partnership={partnership} />
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 text-xs text-muted-foreground pt-2 border-t">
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

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs pt-2 border-t">
                            {businessEntityLabel && (
                                <div>
                                    <span className="text-muted-foreground">Bentuk Usaha: </span>
                                    <span className="font-medium text-foreground">{businessEntityLabel}</span>
                                </div>
                            )}
                            <div>
                                <span className="text-muted-foreground">Status PKP: </span>
                                <span
                                    className={cn(
                                        'inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium',
                                        vendor.is_pkp
                                            ? 'bg-primary/10 text-primary'
                                            : 'bg-muted text-muted-foreground'
                                    )}
                                >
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

                    {/* Status Banner / Catatan Kemitraan */}
                    {isIncomingPending && (
                        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300 space-y-1.5">
                            <div className="flex items-start gap-2">
                                <AlertCircle className="size-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                                <span>
                                    Vendor ini mengajukan permohonan kemitraan ke perusahaan Anda. Tinjau berkas legalitas sebelum menerima atau menolak pengajuan.
                                </span>
                            </div>
                            {partnership?.message && (
                                <p className="text-foreground bg-background/70 rounded p-2 border border-amber-500/20 italic whitespace-pre-wrap">
                                    &ldquo;{partnership.message}&rdquo;
                                </p>
                            )}
                        </div>
                    )}

                    {isOutgoingPending && (
                        <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground space-y-1.5">
                            <div className="flex items-start gap-2">
                                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                                <span>
                                    Undangan kemitraan telah dikirim ke vendor dan sedang menunggu tanggapan.
                                </span>
                            </div>
                            {partnership?.message && (
                                <p className="text-foreground bg-background/70 rounded p-2 border italic whitespace-pre-wrap">
                                    &ldquo;{partnership.message}&rdquo;
                                </p>
                            )}
                        </div>
                    )}

                    {partnership?.status === 'rejected' && partnership?.rejection_reason && (
                        <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-xs space-y-1">
                            <div className="flex items-center gap-1.5 font-semibold text-destructive">
                                <XCircle className="size-3.5" />
                                <span>Alasan Penolakan Kemitraan:</span>
                            </div>
                            <p className="text-foreground leading-relaxed whitespace-pre-wrap">
                                {partnership.rejection_reason}
                            </p>
                        </div>
                    )}

                    {partnership?.status === 'blocked' && partnership?.block_reason && (
                        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs space-y-1">
                            <div className="flex items-center gap-1.5 font-semibold text-destructive">
                                <ShieldAlert className="size-3.5" />
                                <span>Alasan Pemblokiran Kemitraan:</span>
                            </div>
                            <p className="text-foreground leading-relaxed whitespace-pre-wrap">
                                {partnership.block_reason}
                            </p>
                        </div>
                    )}

                    {/* Berkas Legalitas */}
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
                                    const docNumber =
                                        doc.document_type === 'npwp' && doc.document_number
                                            ? limitNpwpInput(doc.document_number)
                                            : doc.document_number;

                                    return (
                                        <div
                                            key={doc.uuid}
                                            className="rounded-md border bg-muted/30 p-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                                <FileText className="size-4 text-emerald-600 shrink-0" />
                                                <div className="min-w-0 flex-1 space-y-0.5">
                                                    <p className="text-xs font-medium text-foreground truncate">
                                                        {docLabel}
                                                    </p>
                                                    <p className="font-mono text-[11px] text-muted-foreground truncate">
                                                        {docNumber ? `No: ${docNumber}` : 'Nomor dokumen tidak dicantumkan'}
                                                    </p>
                                                </div>
                                            </div>

                                            {doc.file_url && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    asChild
                                                    className="h-7 gap-1.5 px-2.5 text-xs shrink-0"
                                                >
                                                    <a href={doc.file_url} target="_blank" rel="noreferrer">
                                                        <Download className="size-3.5" />
                                                        Unduh Berkas
                                                    </a>
                                                </Button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <p className="text-xs text-muted-foreground italic">
                                Belum ada berkas legalitas tersimpan.
                            </p>
                        )}
                    </div>

                    {/* Inline Form: Konfirmasi Penolakan Kemitraan */}
                    {mode === 'reject' && (
                        <form
                            onSubmit={handleConfirmReject}
                            noValidate
                            className="rounded-lg border border-destructive/30 bg-destructive/5 p-3.5 space-y-3"
                        >
                            <div className="space-y-1.5">
                                <Label htmlFor="partnership_rejection_reason" className="text-xs font-semibold text-destructive">
                                    Alasan Penolakan Kemitraan <span className="text-destructive">*</span>
                                </Label>
                                <Textarea
                                    id="partnership_rejection_reason"
                                    rows={3}
                                    maxLength={1000}
                                    value={rejectionReason}
                                    onChange={(e) => {
                                        setRejectionReason(e.target.value.slice(0, 1000));
                                        if (rejectionError) setRejectionError('');
                                    }}
                                    disabled={submitting}
                                    placeholder="Tuliskan alasan penolakan pengajuan kemitraan untuk diinformasikan ke vendor..."
                                    aria-invalid={Boolean(rejectionError)}
                                    className={cn(
                                        'text-sm resize-none bg-background',
                                        rejectionError && 'border-destructive focus-visible:ring-destructive'
                                    )}
                                />
                                {rejectionError && (
                                    <p className="text-xs font-medium text-destructive">{rejectionError}</p>
                                )}
                            </div>
                            <div className="flex items-center justify-end gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={submitting}
                                    onClick={() => {
                                        setMode('view');
                                        setRejectionError('');
                                    }}
                                >
                                    Batal
                                </Button>
                                <LoadingButton
                                    type="submit"
                                    variant="destructive"
                                    size="sm"
                                    loading={submitting}
                                    loadingText="Menolak..."
                                >
                                    Konfirmasi Penolakan
                                </LoadingButton>
                            </div>
                        </form>
                    )}

                    {/* Inline Form: Konfirmasi Akhiri Kemitraan */}
                    {mode === 'end' && (
                        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3.5 space-y-3">
                            <div className="space-y-1 text-xs">
                                <p className="font-semibold text-destructive flex items-center gap-1.5">
                                    <ShieldAlert className="size-4 shrink-0" />
                                    Akhiri Kemitraan dengan {vendor.company_name}?
                                </p>
                                <p className="text-muted-foreground leading-relaxed">
                                    Setelah kemitraan diakhiri, pembuatan Purchase Order baru dengan vendor ini akan dihentikan. Aksi hanya dapat dilanjutkan apabila tidak ada PO aktif atau sengketa terbuka.
                                </p>
                            </div>
                            <div className="flex items-center justify-end gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={submitting}
                                    onClick={() => setMode('view')}
                                >
                                    Batal
                                </Button>
                                <LoadingButton
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    loading={submitting}
                                    loadingText="Memproses..."
                                    onClick={handleConfirmEndPartnership}
                                >
                                    Ya, Akhiri Kemitraan
                                </LoadingButton>
                            </div>
                        </div>
                    )}
                </div>

                {hasFooterActions && (
                    <DialogFooter className="flex items-center justify-end gap-2 pt-2">
                        {canInvite && (
                            <Button
                                type="button"
                                size="sm"
                                disabled={submitting}
                                className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                                onClick={() => {
                                    setInviteError('');
                                    setInviteConfirmOpen(true);
                                }}
                            >
                                <Handshake className="size-3.5" />
                                Kerja Sama
                            </Button>
                        )}

                        {isIncomingPending && (
                            <>
                                <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    disabled={submitting}
                                    className="gap-1.5 cursor-pointer"
                                    onClick={() => setMode('reject')}
                                >
                                    <XCircle className="size-3.5" />
                                    Tolak
                                </Button>
                                <LoadingButton
                                    type="button"
                                    size="sm"
                                    loading={submitting}
                                    loadingText="Menyetujui..."
                                    className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                                    onClick={handleAccept}
                                >
                                    <CheckCircle2 className="size-3.5" />
                                    Terima Kemitraan
                                </LoadingButton>
                            </>
                        )}

                        {isAgreed && (
                            <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                disabled={submitting}
                                className="gap-1.5 cursor-pointer"
                                onClick={() => setMode('end')}
                            >
                                <XCircle className="size-3.5" />
                                Akhiri Kemitraan
                            </Button>
                        )}
                    </DialogFooter>
                )}
            </DialogContent>
        </Dialog>

        <Dialog
            open={inviteConfirmOpen}
            onOpenChange={(nextOpen) => {
                if (submitting) return;
                setInviteConfirmOpen(nextOpen);
                if (!nextOpen) {
                    setInviteError('');
                }
            }}
        >
            <DialogContent
                className="sm:max-w-md"
                onPointerDownOutside={(e) => submitting && e.preventDefault()}
                onEscapeKeyDown={(e) => submitting && e.preventDefault()}
            >
                <form onSubmit={handleConfirmInvite} noValidate>
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Handshake className="size-5 text-emerald-600" />
                            Konfirmasi Kerja Sama
                        </DialogTitle>
                        <DialogDescription>
                            Kirim undangan kerja sama pengadaan kepada{' '}
                            <span className="font-medium text-foreground">{vendor.company_name}</span>.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-1.5 py-4">
                        <Label htmlFor="tenant_invitation_message" className="text-xs font-semibold">
                            Pesan Undangan (Opsional)
                        </Label>
                        <Textarea
                            id="tenant_invitation_message"
                            rows={4}
                            maxLength={600}
                            value={inviteMessage}
                            onChange={(e) => {
                                setInviteMessage(e.target.value.slice(0, 600));
                                if (inviteError) setInviteError('');
                            }}
                            disabled={submitting}
                            placeholder="Tuliskan pesan pengantar atau kebutuhan pasokan untuk vendor (maksimal 600 karakter)..."
                            aria-invalid={Boolean(inviteError)}
                            className={cn(
                                'text-sm resize-none',
                                inviteError && 'border-destructive focus-visible:ring-destructive'
                            )}
                        />
                        <div className="flex items-center justify-between gap-2 text-xs">
                            {inviteError ? (
                                <p className="font-medium text-destructive">{inviteError}</p>
                            ) : (
                                <span className="text-muted-foreground">Maksimal 600 karakter.</span>
                            )}
                            <span className="text-muted-foreground tabular-nums shrink-0">
                                {inviteMessage.length}/600
                            </span>
                        </div>
                    </div>

                    <DialogFooter className="gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={submitting}
                            onClick={() => setInviteConfirmOpen(false)}
                        >
                            Batal
                        </Button>
                        <LoadingButton
                            type="submit"
                            size="sm"
                            loading={submitting}
                            loadingText="Mengirim Undangan..."
                            className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                        >
                            <Send className="size-3.5" />
                            Kirim Undangan
                        </LoadingButton>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
        </>
    );
}
