import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Building2, Handshake, MapPin, Send, ShieldCheck } from 'lucide-react';
import { Button } from '@/Components/ui/button';
import { Badge } from '@/Components/ui/badge';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';
import { Label } from '@/Components/ui/label';
import { Textarea } from '@/Components/ui/textarea';
import { LoadingButton } from '@/Components/loading-button';
import { notify } from '@/lib/notify';
import { cn } from '@/lib/utils';

export default function Show({ buyer }) {
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (message.trim().length > 600) {
            setError('Pesan pengajuan maksimal 600 karakter.');
            notify.validationFailed();
            return;
        }

        setSubmitting(true);
        router.post(
            `/kerja-sama/calon-mitra/${buyer.uuid}/ajukan`,
            { message: message.trim() || null },
            {
                onSuccess: () => {
                    setConfirmOpen(false);
                },
                onError: (errs) => {
                    if (errs?.message) setError(errs.message);
                    notify.validationFailed();
                },
                onFinish: () => setSubmitting(false),
            }
        );
    };

    return (
        <>
            <Head title="Detail Calon Mitra" />

            <div className="space-y-6 p-6">
                <div>
                    <Button variant="ghost" asChild>
                        <Link href="/kerja-sama/calon-mitra">
                            <ArrowLeft className="mr-2 size-4" />
                            Kembali ke Daftar
                        </Link>
                    </Button>
                </div>

                <div className="rounded-lg border bg-white p-6 shadow-sm">
                    <div className="flex items-start gap-4">
                        <div className="rounded-lg bg-primary/10 p-3">
                            <Building2 className="size-8 text-primary" />
                        </div>

                        <div className="flex-1 space-y-2">
                            <h1 className="text-2xl font-bold">
                                {buyer.company_name}
                            </h1>

                            <div className="flex flex-wrap gap-2">
                                <Badge variant="secondary">
                                    <ShieldCheck className="mr-1 size-3" />
                                    Terverifikasi
                                </Badge>

                                <Badge variant="outline">
                                    Aktif
                                </Badge>
                            </div>
                        </div>
                    </div>

                    <div className="mt-6 border-t pt-6">
                        <h2 className="mb-3 font-semibold">
                            Informasi Perusahaan
                        </h2>

                        <div className="flex items-start gap-2 text-sm text-muted-foreground">
                            <MapPin className="mt-0.5 size-4 shrink-0" />
                            <span>{buyer.address || 'Alamat belum tersedia'}</span>
                        </div>
                    </div>

                    <div className="mt-6 flex justify-end border-t pt-6">
                        <Button
                            onClick={() => {
                                setError('');
                                setConfirmOpen(true);
                            }}
                            className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                        >
                            <Handshake className="size-4" />
                            Kerja Sama
                        </Button>
                    </div>
                </div>
            </div>

            <Dialog
                open={confirmOpen}
                onOpenChange={(nextOpen) => {
                    if (submitting) return;
                    setConfirmOpen(nextOpen);
                    if (!nextOpen) setError('');
                }}
            >
                <DialogContent className="sm:max-w-md">
                    <form onSubmit={handleSubmit} noValidate>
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
                            <Label htmlFor="calon_mitra_show_message" className="text-xs font-semibold">
                                Pesan Pengajuan (Opsional)
                            </Label>
                            <Textarea
                                id="calon_mitra_show_message"
                                rows={4}
                                maxLength={600}
                                value={message}
                                onChange={(e) => {
                                    setMessage(e.target.value.slice(0, 600));
                                    if (error) setError('');
                                }}
                                disabled={submitting}
                                placeholder="Tuliskan pesan pengantar atau penawaran pasokan perusahaan Anda (maksimal 600 karakter)..."
                                aria-invalid={Boolean(error)}
                                className={cn(
                                    'text-sm resize-none',
                                    error && 'border-destructive focus-visible:ring-destructive'
                                )}
                            />
                            <div className="flex items-center justify-between gap-2 text-xs">
                                {error ? (
                                    <p className="font-medium text-destructive">{error}</p>
                                ) : (
                                    <span className="text-muted-foreground">Maksimal 600 karakter.</span>
                                )}
                                <span className="text-muted-foreground tabular-nums shrink-0">
                                    {message.length}/600
                                </span>
                            </div>
                        </div>

                        <DialogFooter className="gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={submitting}
                                onClick={() => setConfirmOpen(false)}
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
