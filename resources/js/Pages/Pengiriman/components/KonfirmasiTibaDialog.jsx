import { useState } from 'react';
import { router } from '@inertiajs/react';
import { PackageCheck } from 'lucide-react';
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

export function KonfirmasiTibaDialog({ shipment, open, onOpenChange }) {
    const [processing, setProcessing] = useState(false);

    if (!shipment) {
        return null;
    }

    const poNumber = shipment.purchase_order?.po_number ?? '-';

    const handleConfirm = () => {
        router.patch(
            `/pengiriman/${shipment.uuid}/tiba`,
            {},
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: () => onOpenChange(false),
            }
        );
    };

    return (
        <AlertDialog
            open={open}
            onOpenChange={(val) => {
                if (!processing) {
                    onOpenChange(val);
                }
            }}
        >
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle className="flex items-start gap-2.5 leading-snug">
                        <PackageCheck className="size-5 shrink-0 mt-0.5 text-emerald-600" />
                        <span>Konfirmasi Pengiriman Tiba di Tujuan</span>
                    </AlertDialogTitle>
                    <AlertDialogDescription asChild>
                        <div className="space-y-2.5 text-sm leading-relaxed text-muted-foreground">
                            <p>
                                Anda akan mengonfirmasi bahwa armada pengiriman{' '}
                                <strong className="font-mono text-foreground">{poNumber}</strong>{' '}
                                ({shipment.carrier_name ?? '-'} -{' '}
                                <span className="uppercase">{shipment.vehicle_plate_number ?? '-'}</span>
                                ) telah tiba di gudang tujuan.
                            </p>
                            <p>
                                Setelah dikonfirmasi, status pengiriman berubah menjadi{' '}
                                <strong className="text-foreground">Tiba di Tujuan</strong> dan
                                pesanan masuk ke antrean inspeksi penerimaan barang QC Gudang.
                            </p>
                        </div>
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={processing} className="cursor-pointer">
                        Batal
                    </AlertDialogCancel>
                    <LoadingButton
                        type="button"
                        loading={processing}
                        loadingText="Memproses..."
                        onClick={handleConfirm}
                        className="cursor-pointer"
                    >
                        Ya, Konfirmasi Tiba
                    </LoadingButton>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

export default KonfirmasiTibaDialog;
