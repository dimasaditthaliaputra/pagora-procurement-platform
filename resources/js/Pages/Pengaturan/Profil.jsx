import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import { cn } from '@/lib/utils';
import { notify } from '@/lib/notify';
import { uploadingLabel } from '@/lib/file';
import { useUploadFeedback } from '@/hooks/use-upload-feedback';
import { Input } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
import { FileDropzone } from '@/Components/file-dropzone';
import { LoadingButton } from '@/Components/loading-button';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/Components/ui/card';
import { PengaturanLayout } from '@/Pages/Pengaturan/components/PengaturanLayout';

function Field({ id, label, required = false, error, showErrorText = true, className, children }) {
    return (
        <div className={cn('grid grid-cols-1 gap-1.5 min-w-0', className)}>
            <Label htmlFor={id} className={cn('text-sm', error && 'text-destructive')}>
                {label} {required && <span className="text-destructive">*</span>}
            </Label>
            {children}
            {showErrorText && error && <p className="text-xs font-medium text-destructive">{error}</p>}
        </div>
    );
}

export default function PengaturanProfil({ pengaturan = {} }) {
    const form = useForm({
        nama_aplikasi: pengaturan.nama_aplikasi ?? '',
        tagline: pengaturan.tagline ?? '',
        logo: null,
        hapus_logo: false,
    });
    const { data, setData, post, processing, errors, setError, clearErrors } = form;
    const logoFeedback = useUploadFeedback(form, 'logo');

    const logoPreview = data.logo ?? (data.hapus_logo ? null : pengaturan.logo_url);

    const bind = (field) => ({
        id: field,
        value: data[field],
        onChange: (e) => {
            setData(field, e.target.value);
            if (errors[field]) clearErrors(field);
        },
        'aria-invalid': Boolean(errors[field]),
        className: cn('h-9', errors[field] && 'border-destructive focus-visible:ring-destructive'),
    });

    const handleSubmit = (e) => {
        e.preventDefault();

        let hasError = false;
        const trimmedName = data.nama_aplikasi.trim();
        if (!trimmedName) {
            setError('nama_aplikasi', 'Nama aplikasi wajib diisi.');
            hasError = true;
        } else if (trimmedName.length > 50) {
            setError('nama_aplikasi', 'Nama aplikasi maksimal 50 karakter.');
            hasError = true;
        }

        if (data.tagline && data.tagline.trim().length > 100) {
            setError('tagline', 'Tagline maksimal 100 karakter.');
            hasError = true;
        }

        if (hasError) {
            notify.validationFailed();
            return;
        }

        post('/pengaturan/profil', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => setData((prev) => ({ ...prev, logo: null, hapus_logo: false })),
            onError: () => notify.validationFailed(),
        });
    };

    return (
        <PengaturanLayout title="Profil Aplikasi">
            <form noValidate onSubmit={handleSubmit} className="w-full">
                <Card className="w-full shadow-sm flex flex-col">
                    <CardHeader className="py-3.5 px-5 border-b">
                        <CardTitle className="text-base font-semibold">Identitas Aplikasi</CardTitle>
                        <CardDescription className="text-xs">
                            Nama, tagline, dan logo tampil di sidebar serta halaman aplikasi.
                        </CardDescription>
                    </CardHeader>

                    <CardContent className="p-5 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <Field id="nama_aplikasi" label="Nama Aplikasi" required error={errors.nama_aplikasi}>
                                <Input maxLength={50} placeholder="Contoh: PAGORA" {...bind('nama_aplikasi')} />
                            </Field>
                            <Field id="tagline" label="Tagline" error={errors.tagline}>
                                <Input maxLength={100} placeholder="Contoh: E-Procurement" {...bind('tagline')} />
                            </Field>
                        </div>

                        <Field id="logo" label="Logo Aplikasi" error={errors.logo} showErrorText={false}>
                            <FileDropzone
                                value={logoPreview}
                                onChange={(file) => {
                                    setData((prev) => ({
                                        ...prev,
                                        logo: file,
                                        hapus_logo: file === null && Boolean(pengaturan.logo_url),
                                    }));
                                    clearErrors('logo');
                                }}
                                onError={(message) => {
                                    setError('logo', message);
                                    notify.validationFailed();
                                }}
                                error={errors.logo}
                                accept={{
                                    'image/png': ['.png'],
                                    'image/jpeg': ['.jpg', '.jpeg'],
                                    'image/webp': ['.webp'],
                                }}
                                label="Unggah Logo"
                                description="Format PNG, JPG, JPEG, atau WEBP (Maksimal 2 MB). Disarankan rasio persegi."
                                {...logoFeedback}
                            />
                        </Field>
                    </CardContent>

                    <CardFooter className="py-3 px-5 border-t bg-muted/20 flex justify-end">
                        <LoadingButton
                            type="submit"
                            loading={processing}
                            loadingText={uploadingLabel(logoFeedback.progress, 'Menyimpan Perubahan...')}
                            className="gap-2 cursor-pointer shadow-sm h-9"
                        >
                            <Save className="size-4" />
                            Simpan Perubahan
                        </LoadingButton>
                    </CardFooter>
                </Card>
            </form>
        </PengaturanLayout>
    );
}
