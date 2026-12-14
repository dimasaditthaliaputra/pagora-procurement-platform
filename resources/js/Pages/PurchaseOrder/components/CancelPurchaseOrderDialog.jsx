import { useForm } from '@inertiajs/react';
import { cn } from '@/lib/utils';
import { notify } from '@/lib/notify';
import { Label } from '@/Components/ui/label';
import { Textarea } from '@/Components/ui/textarea';
import { LoadingButton } from '@/Components/loading-button';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/Components/ui/alert-dialog';

export function CancelPurchaseOrderDialog({ purchaseOrder, open, onOpenChange, onCancelled }) {
    const { data, setData, post, processing, errors, setError, clearErrors, reset } = useForm({ alasan: '' });

    if (!purchaseOrder) return null;

    const cancel = () => {
        if (data.alasan.trim().length < 5) {
            setError('alasan', 'Alasan pembatalan wajib diisi (minimal 5 karakter).');
            document.getElementById('alasan_pembatalan')?.focus();
            notify.validationFailed();
            return;
        }

        post(`/purchase-order/${purchaseOrder.uuid}/batalkan`, {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                onOpenChange(false);
                onCancelled?.();
            },
            onError: () => notify.validationFailed(),
        });
    };

    return (
        <AlertDialog open={open} onOpenChange={(value) => !processing && onOpenChange(value)}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Batalkan Purchase Order?</AlertDialogTitle>
                    <AlertDialogDescription>
                        <strong className="text-foreground">{purchaseOrder.nomor_po}</strong> akan berstatus Dibatalkan dan ruang
                        negosiasi ditutup. Riwayat chat tetap tersimpan permanen sebagai jejak audit.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <div className="grid gap-1.5">
                    <Label htmlFor="alasan_pembatalan" className={cn('text-sm', errors.alasan && 'text-destructive')}>
                        Alasan Pembatalan *
                    </Label>
                    <Textarea
                        id="alasan_pembatalan"
                        rows={3}
                        maxLength={600}
                        placeholder="Contoh: Penyesuaian anggaran atau perubahan kebutuhan produksi"
                        value={data.alasan}
                        onChange={(e) => {
                            setData('alasan', e.target.value.slice(0, 600));
                            clearErrors('alasan');
                        }}
                        disabled={processing}
                        aria-invalid={Boolean(errors.alasan)}
                        className={cn(errors.alasan && 'border-destructive focus-visible:ring-destructive')}
                    />
                    {errors.alasan && <p className="text-sm text-destructive">{errors.alasan}</p>}
                </div>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={processing}>Kembali</AlertDialogCancel>
                    <LoadingButton variant="destructive" loading={processing} loadingText="Membatalkan..." onClick={cancel}>
                        Ya, batalkan PO
                    </LoadingButton>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
