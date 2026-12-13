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
import {
    AlertCircle,
    Building2,
    Calendar,
    CheckCircle2,
    Clock,
    FileText,
    Handshake,
    Mail,
    MapPin,
    Phone,
    Send,
    ShieldAlert,
    XCircle,
} from 'lucide-react';
import { CalonMitraPartnershipBadge } from '../columns';

function formatDate(isoString) {
    if (!isoString) return '-';
    try {
        return new Intl.DateTimeFormat('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        }).format(new Date(isoString));
    } catch {
        return isoString;
    }
}

export function CalonMitraDetailDialog({ buyer, open, onOpenChange }) {
    const [mode, setMode] = useState('view'); // 'view' | 'reject' | 'cancel' | 'end'
    const [applyConfirmOpen, setApplyConfirmOpen] = useState(false);
    const [introMessage, setIntroMessage] = useState('');
    const [introError, setIntroError] = useState('');
    const [rejectionReason, setRejectionReason] = useState('');
    const [rejectionError, setRejectionError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!open) {
            setMode('view');
            setApplyConfirmOpen(false);
            setIntroMessage('');
            setIntroError('');
            setRejectionReason('');
            setRejectionError('');
            setSubmitting(false);
        }
    }, [open, buyer?.uuid]);

    if (!buyer) return null;

    const partnership = buyer.partnership ?? null;
    const isAgreed = partnership?.status === 'agreed';
    const isIncomingInvitation =
        partnership?.status === 'pending' && partnership?.requested_by === 'tenant';
    const isOutgoingPending =
        partnership?.status === 'pending' && partnership?.requested_by === 'vendor';
    const isBlocked = partnership?.status === 'blocked';
    const canApply =
        !partnership ||
        partnership.status === 'rejected' ||
        partnership.status === 'cancelled';

    const handleOpenChange = (nextOpen) => {
        if (submitting) return;
        onOpenChange(nextOpen);
    };

    const handleSubmitApplication = (e) => {
        e?.preventDefault();
        if (introMessage.trim().length > 600) {
            setIntroError('Pesan pengajuan maksimal 600 karakter.');
            notify.validationFailed();
            return;
        }

        setSubmitting(true);
        router.post(
            `/kerja-sama/calon-mitra/${buyer.uuid}/ajukan`,
            { message: introMessage.trim() || null },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setApplyConfirmOpen(false);
                    onOpenChange(false);
                },
                onError: (errs) => {
                    if (errs?.message) setIntroError(errs.message);
                    notify.validationFailed();
                },
                onFinish: () => setSubmitting(false),
            }
        );
    };

    const handleAcceptInvitation = () => {
        setSubmitting(true);
        router.post(
            `/kerja-sama/calon-mitra/${buyer.uuid}/tanggapi`,
            { action: 'accept' },
            {
                preserveScroll: true,
                onSuccess: () => onOpenChange(false),
                onError: () => notify.validationFailed(),
                onFinish: () => setSubmitting(false),
            }
        );
    };

    const handleConfirmRejectInvitation = (e) => {
        e.preventDefault();
        const trimmed = rejectionReason.trim();
        if (!trimmed) {
            setRejectionError('Alasan penolakan undangan wajib diisi.');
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
            `/kerja-sama/calon-mitra/${buyer.uuid}/tanggapi`,
            { action: 'reject', rejection_reason: trimmed },
            {
                preserveScroll: true,
                onSuccess: () => onOpenChange(false),
                onError: (errs) => {
                    if (errs?.rejection_reason) setRejectionError(errs.rejection_reason);
                    notify.validationFailed();
                },
                onFinish: () => setSubmitting(false),
            }
        );
    };

    const handleConfirmCancelApplication = () => {
        setSubmitting(true);
        router.post(
            `/kerja-sama/calon-mitra/${buyer.uuid}/batalkan`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => onOpenChange(false),
                onFinish: () => setSubmitting(false),
            }
        );
    };

    const handleConfirmEndPartnership = () => {
        setSubmitting(true);
        router.post(
            `/kerja-sama/calon-mitra/${buyer.uuid}/akhiri`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => onOpenChange(false),
                onFinish: () => setSubmitting(false),
            }
        );
    };

    const hasFooterActions =
        mode === 'view' && (canApply || isIncomingInvitation || isOutgoingPending || isAgreed);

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
                        <Building2 className="size-5 text-emerald-600" />
                        Detail Perusahaan Pembeli
                    </DialogTitle>
                    <DialogDescription>
                        Informasi profil resmi perusahaan pembeli dan pengelolaan status kemitraan.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-2 text-sm">
                    {/* Profil Perusahaan */}
                    <div className="rounded-lg border bg-muted/30 p-3.5 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 font-semibold text-foreground min-w-0">
                                <Building2 className="size-4 text-emerald-600 shrink-0" />
                                <span className="truncate">{buyer.company_name}</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                <Badge
                                    variant="outline"
                                    className="bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25 font-medium inline-flex items-center gap-1"
                                >
                                    <CheckCircle2 className="size-3.5" />
                                    Terverifikasi
                                </Badge>
                                <CalonMitraPartnershipBadge partnership={partnership} />
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 text-xs text-muted-foreground pt-2 border-t">
                            <div className="flex items-center gap-1.5 min-w-0">
                                <Mail className="size-3.5 shrink-0" />
                                <span className="truncate text-foreground">{buyer.contact_email || '-'}</span>
                            </div>
                            <div className="flex items-center gap-1.5 min-w-0">
                                <Phone className="size-3.5 shrink-0" />
                                <span className="text-foreground">{buyer.phone || '-'}</span>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 text-xs text-muted-foreground pt-2 border-t">
                            <div className="flex items-center gap-1.5">
                                <MapPin className="size-3.5 shrink-0" />
                                <span>
                                    Lokasi:{' '}
                                    <strong className="font-medium text-foreground">
                                        {buyer.city && buyer.province
                                            ? buyer.province.toLowerCase().includes(buyer.city.toLowerCase())
                                                ? buyer.province
                                                : `${buyer.city}, ${buyer.province}`
                                            : buyer.province || buyer.city || '-'}
                                    </strong>
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <Calendar className="size-3.5 shrink-0" />
                                <span>
                                    Tergabung Sejak:{' '}
                                    <strong className="font-medium text-foreground">{formatDate(buyer.joined_at)}</strong>
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Informasi Administrasi PO & Tagihan (Khusus Kemitraan Aktif) */}
                    {isAgreed && (
                        <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.04] p-3.5 space-y-2.5 text-xs">
                            <div className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                                <FileText className="size-4 shrink-0" />
                                <span>Informasi Kemitraan Aktif (Kebutuhan PO &amp; Tagihan)</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-emerald-500/15">
                                <div className="space-y-0.5">
                                    <span className="text-muted-foreground">Nomor NPWP Perusahaan</span>
                                    <p className="font-mono font-semibold text-foreground">
                                        {buyer.tax_number || '-'}
                                    </p>
                                </div>
                                <div className="space-y-0.5 sm:col-span-2">
                                    <span className="text-muted-foreground">Alamat Pengiriman Lengkap</span>
                                    <p className="text-foreground leading-relaxed">
                                        {buyer.address || '-'}
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Undangan Masuk dari Tenant */}
                    {isIncomingInvitation && (
                        <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3.5 space-y-1.5 text-xs">
                            <div className="flex items-center gap-1.5 font-semibold text-sky-800 dark:text-sky-300">
                                <Mail className="size-4 shrink-0" />
                                <span>Undangan Kemitraan dari Perusahaan Pembeli</span>
                            </div>
                            <p className="text-foreground leading-relaxed whitespace-pre-wrap">
                                {partnership.message ||
                                    'Perusahaan ini mengundang Anda untuk menjalin kemitraan pengadaan barang dan bahan baku.'}
                            </p>
                        </div>
                    )}

                    {/* Pengajuan Menunggu dari Vendor */}
                    {isOutgoingPending && (
                        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-1.5 text-xs">
                            <div className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
                                <Clock className="size-4 shrink-0" />
                                <span>Pengajuan Kemitraan Sedang Menunggu Persetujuan</span>
                            </div>
                            <p className="text-muted-foreground leading-relaxed">
                                Pengajuan kerja sama Anda telah dikirimkan dan sedang menunggu tinjauan dari perusahaan pembeli.
                            </p>
                            {partnership.message && (
                                <p className="text-foreground bg-background/70 rounded p-2 border border-amber-500/20 italic">
                                    &ldquo;{partnership.message}&rdquo;
                                </p>
                            )}
                        </div>
                    )}

                    {/* Informasi Ditolak / Diblokir sebelumnya */}
                    {partnership?.status === 'rejected' && partnership?.rejection_reason && (
                        <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-xs space-y-1">
                            <div className="flex items-center gap-1.5 font-semibold text-destructive">
                                <XCircle className="size-3.5" />
                                <span>Catatan Penolakan Sebelumnya:</span>
                            </div>
                            <p className="text-foreground leading-relaxed whitespace-pre-wrap">
                                {partnership.rejection_reason}
                            </p>
                        </div>
                    )}

                    {isBlocked && (
                        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs space-y-1">
                            <div className="flex items-center gap-1.5 font-semibold text-destructive">
                                <ShieldAlert className="size-3.5" />
                                <span>Kemitraan Diblokir oleh Perusahaan Pembeli</span>
                            </div>
                            {partnership.block_reason && (
                                <p className="text-foreground leading-relaxed whitespace-pre-wrap">
                                    Alasan: {partnership.block_reason}
                                </p>
                            )}
                        </div>
                    )}

                    {/* Inline Form: Tolak Undangan Masuk */}
                    {mode === 'reject' && (
                        <form
                            onSubmit={handleConfirmRejectInvitation}
                            noValidate
                            className="rounded-lg border border-destructive/30 bg-destructive/5 p-3.5 space-y-3"
                        >
                            <div className="space-y-1.5">
                                <Label htmlFor="invitation_rejection_reason" className="text-xs font-semibold text-destructive">
                                    Alasan Penolakan Undangan <span className="text-destructive">*</span>
                                </Label>
                                <Textarea
                                    id="invitation_rejection_reason"
                                    rows={3}
                                    maxLength={1000}
                                    value={rejectionReason}
                                    onChange={(e) => {
                                        setRejectionReason(e.target.value.slice(0, 1000));
                                        if (rejectionError) setRejectionError('');
                                    }}
                                    disabled={submitting}
                                    placeholder="Tuliskan alasan penolakan undangan kemitraan..."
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

                    {/* Inline Confirmation: Batalkan Pengajuan */}
                    {mode === 'cancel' && (
                        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3.5 space-y-3">
                            <div className="space-y-1 text-xs">
                                <p className="font-semibold text-destructive flex items-center gap-1.5">
                                    <AlertCircle className="size-4 shrink-0" />
                                    Batalkan Pengajuan Kerja Sama dengan {buyer.company_name}?
                                </p>
                                <p className="text-muted-foreground leading-relaxed">
                                    Pengajuan yang dibatalkan dapat diajukan kembali kapan saja jika perusahaan Anda berminat bermitra di kemudian hari.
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
                                    Kembali
                                </Button>
                                <LoadingButton
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    loading={submitting}
                                    loadingText="Membatalkan..."
                                    onClick={handleConfirmCancelApplication}
                                >
                                    Ya, Batalkan Pengajuan
                                </LoadingButton>
                            </div>
                        </div>
                    )}

                    {/* Inline Confirmation: Akhiri Kemitraan */}
                    {mode === 'end' && (
                        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3.5 space-y-3">
                            <div className="space-y-1 text-xs">
                                <p className="font-semibold text-destructive flex items-center gap-1.5">
                                    <ShieldAlert className="size-4 shrink-0" />
                                    Akhiri Kemitraan dengan {buyer.company_name}?
                                </p>
                                <p className="text-muted-foreground leading-relaxed">
                                    Setelah kemitraan diakhiri, penerbitan Purchase Order baru akan dihentikan. Pengakhiran hanya dapat dilakukan apabila tidak ada transaksi PO aktif atau sengketa terbuka.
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
                        {canApply && (
                            <Button
                                type="button"
                                size="sm"
                                disabled={submitting}
                                className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                                onClick={() => {
                                    setIntroError('');
                                    setApplyConfirmOpen(true);
                                }}
                            >
                                <Handshake className="size-3.5" />
                                Kerja Sama
                            </Button>
                        )}

                        {isIncomingInvitation && (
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
                                    loadingText="Menerima..."
                                    className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                                    onClick={handleAcceptInvitation}
                                >
                                    <CheckCircle2 className="size-3.5" />
                                    Terima Undangan
                                </LoadingButton>
                            </>
                        )}

                        {isOutgoingPending && (
                            <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                disabled={submitting}
                                className="gap-1.5 cursor-pointer"
                                onClick={() => setMode('cancel')}
                            >
                                <XCircle className="size-3.5" />
                                Batalkan Pengajuan
                            </Button>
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
            open={applyConfirmOpen}
            onOpenChange={(nextOpen) => {
                if (submitting) return;
                setApplyConfirmOpen(nextOpen);
                if (!nextOpen) {
                    setIntroError('');
                }
            }}
        >
            <DialogContent
                className="sm:max-w-md"
                onPointerDownOutside={(e) => submitting && e.preventDefault()}
                onEscapeKeyDown={(e) => submitting && e.preventDefault()}
            >
                <form onSubmit={handleSubmitApplication} noValidate>
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Handshake className="size-5 text-emerald-600" />
                            Konfirmasi Kerja Sama
                        </DialogTitle>
                        <DialogDescription>
                            Ajukan kerja sama pengadaan kepada{' '}
                            <span className="font-medium text-foreground">{buyer.company_name}</span>.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-1.5 py-4">
                        <Label htmlFor="calon_mitra_message" className="text-xs font-semibold">
                            Pesan Pengajuan (Opsional)
                        </Label>
                        <Textarea
                            id="calon_mitra_message"
                            rows={4}
                            maxLength={600}
                            value={introMessage}
                            onChange={(e) => {
                                setIntroMessage(e.target.value.slice(0, 600));
                                if (introError) setIntroError('');
                            }}
                            disabled={submitting}
                            placeholder="Tuliskan pesan pengantar atau penawaran pasokan perusahaan Anda (maksimal 600 karakter)..."
                            aria-invalid={Boolean(introError)}
                            className={cn(
                                'text-sm resize-none',
                                introError && 'border-destructive focus-visible:ring-destructive'
                            )}
                        />
                        <div className="flex items-center justify-between gap-2 text-xs">
                            {introError ? (
                                <p className="font-medium text-destructive">{introError}</p>
                            ) : (
                                <span className="text-muted-foreground">Maksimal 600 karakter.</span>
                            )}
                            <span className="text-muted-foreground tabular-nums shrink-0">
                                {introMessage.length}/600
                            </span>
                        </div>
                    </div>

                    <DialogFooter className="gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={submitting}
                            onClick={() => setApplyConfirmOpen(false)}
                        >
                            Batal
                        </Button>
                        <LoadingButton
                            type="submit"
                            size="sm"
                            loading={submitting}
                            loadingText="Mengirim Pengajuan..."
                            className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                        >
                            <Send className="size-3.5" />
                            Ajukan Kerja Sama
                        </LoadingButton>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
        </>
    );
}
