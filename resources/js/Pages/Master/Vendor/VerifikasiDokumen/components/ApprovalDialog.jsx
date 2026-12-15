import { useState } from 'react';
import { router } from '@inertiajs/react';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/Components/ui/alert-dialog';
import { LoadingButton } from '@/Components/loading-button';
import { ShieldCheck } from 'lucide-react';
import { notify } from '@/lib/notify';

export function ApprovalDialog({ document, vendor, open, onOpenChange, actionUrl }) {
    const [loading, setLoading] = useState(false);

    const isBulkVendor = Boolean(vendor);
    const target = vendor || document;
    if (!target) return null;

    const vendorName = vendor?.company_name ?? document?.vendor?.company_name ?? 'Vendor';
    const pendingDocsCount = isBulkVendor
        ? (vendor?.documents ?? []).filter((doc) => doc.verification_status === 'pending').length
        : 0;

    const handleApprove = () => {
        setLoading(true);
        router.post(
            actionUrl ||
                (isBulkVendor
                    ? `/manajemen/mitra-industri/vendor/${vendor.uuid}/verifikasi-semua`
                    : `/master/vendor/verifikasi-dokumen/${document.uuid}/verifikasi`),
            {
                aksi: 'approve',
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setLoading(false);
                    onOpenChange(false);
                },
                onError: (errors) => {
                    setLoading(false);
                    notify.error(
                        errors.aksi ||
                        errors.verification_status ||
                        'Gagal memproses persetujuan dokumen.'
                    );
                },
            }
        );
    };

    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent className="max-w-md">
                <AlertDialogHeader>
                    <div className="flex items-center gap-2 text-emerald-600">
                        <div className="flex size-10 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-950/40">
                            <ShieldCheck className="size-5" />
                        </div>
                        <AlertDialogTitle>
                            {isBulkVendor ? 'Setujui Vendor' : 'Setujui Dokumen Legalitas'}
                        </AlertDialogTitle>
                    </div>
                    <AlertDialogDescription className="pt-2 text-sm text-muted-foreground leading-relaxed">
                        {isBulkVendor ? (
                            <>
                                Apakah Anda yakin ingin menyetujui seluruh dokumen legalitas (
                                <strong className="text-foreground">{pendingDocsCount} dokumen</strong>) milik{' '}
                                <strong className="text-foreground">{vendorName}</strong>?
                                <br />
                                <span className="block mt-2 text-xs">
                                    Vendor akan berstatus{' '}
                                    <span className="font-semibold text-emerald-600">Disetujui</span> dan email
                                    pemberitahuan akan dikirimkan setelah proses selesai.
                                </span>
                            </>
                        ) : (
                            <>
                                Apakah Anda yakin ingin menyetujui dokumen legalitas{' '}
                                <strong className="text-foreground">{document?.document_type}</strong>{' '}
                                milik <strong className="text-foreground">{vendorName}</strong>?
                                <br />
                                <span className="block mt-2 text-xs">
                                    Dokumen akan berstatus{' '}
                                    <span className="font-semibold text-emerald-600">Disetujui</span>. Vendor disetujui
                                    dan diberi email pemberitahuan setelah <strong>semua</strong> dokumennya disetujui.
                                </span>
                            </>
                        )}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter className="mt-4 gap-2">
                    <AlertDialogCancel disabled={loading}>
                        Batal
                    </AlertDialogCancel>
                    <LoadingButton
                        onClick={handleApprove}
                        loading={loading}
                        loadingText="Menyetujui..."
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                        {isBulkVendor ? 'Ya, Setujui Semua' : 'Ya, Setujui Dokumen'}
                    </LoadingButton>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
