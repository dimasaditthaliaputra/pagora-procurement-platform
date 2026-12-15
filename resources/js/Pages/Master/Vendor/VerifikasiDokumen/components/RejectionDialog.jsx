import { useState, useEffect } from 'react';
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
import { Textarea } from '@/Components/ui/textarea';
import { Label } from '@/Components/ui/label';
import { LoadingButton } from '@/Components/loading-button';
import { ShieldAlert } from 'lucide-react';
import { notify } from '@/lib/notify';
import { cn } from '@/lib/utils';

export function RejectionDialog({ document, vendor, open, onOpenChange, actionUrl }) {
    const [reason, setReason] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open) {
            setReason('');
            setError('');
            setLoading(false);
        }
    }, [open]);

    const isBulkVendor = Boolean(vendor);
    const target = vendor || document;
    if (!target) return null;

    const vendorName = vendor?.company_name ?? document?.vendor?.company_name ?? 'Vendor';

    const handleReject = (e) => {
        e.preventDefault();

        const trimmed = reason.trim();
        if (!trimmed) {
            setError('Alasan penolakan wajib diisi agar vendor mengetahui poin perbaikan.');
            notify.validationFailed();
            return;
        }

        if (trimmed.length > 600) {
            setError('Alasan penolakan maksimal 600 karakter.');
            notify.validationFailed();
            return;
        }

        setError('');
        setLoading(true);

        router.post(
            actionUrl ||
                (isBulkVendor
                    ? `/manajemen/mitra-industri/vendor/${vendor.uuid}/verifikasi-semua`
                    : `/master/vendor/verifikasi-dokumen/${document.uuid}/verifikasi`),
            {
                aksi: 'reject',
                rejection_reason: trimmed,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setLoading(false);
                    onOpenChange(false);
                },
                onError: (errors) => {
                    setLoading(false);
                    if (errors.rejection_reason) {
                        setError(errors.rejection_reason);
                        notify.validationFailed();
                    } else {
                        notify.error(
                            errors.aksi ||
                            errors.verification_status ||
                            'Gagal memproses penolakan dokumen.'
                        );
                    }
                },
            }
        );
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <div className="flex items-center gap-2 text-destructive">
                        <div className="flex size-10 items-center justify-center rounded-full bg-destructive/10">
                            <ShieldAlert className="size-5" />
                        </div>
                        <DialogTitle>
                            {isBulkVendor ? 'Tolak Vendor' : 'Tolak Dokumen Legalitas'}
                        </DialogTitle>
                    </div>
                    <DialogDescription className="pt-2 text-sm text-muted-foreground leading-relaxed">
                        {isBulkVendor ? 'Tolak pengajuan legalitas untuk ' : 'Tolak pengajuan dokumen legalitas untuk '}
                        <strong className="text-foreground">{vendorName}</strong>. Berikan
                        alasan yang jelas dan objektif.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleReject} noValidate className="space-y-4 pt-2">
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <Label htmlFor="rejection_reason" className="text-xs font-medium">
                                Alasan Penolakan <span className="text-destructive">*</span>
                            </Label>
                            <span className="text-[11px] text-muted-foreground">
                                {reason.length}/600
                            </span>
                        </div>
                        <Textarea
                            id="rejection_reason"
                            maxLength={600}
                            value={reason}
                            onChange={(e) => {
                                setReason(e.target.value.slice(0, 600));
                                if (error) setError('');
                            }}
                            placeholder="Contoh: Dokumen scan SIUP/NIB buram dan nomor izin operasional telah kedaluwarsa."
                            rows={4}
                            aria-invalid={!!error}
                            className={cn(
                                'resize-none text-sm leading-relaxed',
                                error && 'border-destructive focus-visible:ring-destructive'
                            )}
                            disabled={loading}
                        />
                        {error && (
                            <p className="text-xs text-destructive font-medium">
                                {error}
                            </p>
                        )}
                    </div>

                    <DialogFooter className="gap-2 sm:gap-0 pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={loading}
                        >
                            Batal
                        </Button>
                        <LoadingButton
                            type="submit"
                            variant="destructive"
                            loading={loading}
                            loadingText="Menolak..."
                        >
                            Tolak Dokumen
                        </LoadingButton>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
