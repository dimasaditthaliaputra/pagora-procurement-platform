import { useEffect, useMemo } from 'react';
import { useForm } from '@inertiajs/react';
import { UserPlus, UserCog, Mail, KeyRound, Building2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { notify } from '@/lib/notify';
import { Combobox } from '@/Components/combobox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';
import { Input } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
import { Switch } from '@/Components/ui/switch';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/Components/ui/select';
import { LoadingButton } from '@/Components/loading-button';
import { Button } from '@/Components/ui/button';
import { isEmail } from '@/lib/validators';

const BUYER_COMPANY_ROLES = new Set(['owner', 'manajemen', 'purchasing', 'qc_gudang']);

export function PegawaiFormModal({
    open,
    onOpenChange,
    pegawai = null,
    role_options = [],
    is_superadmin = false,
    current_perusahaan = null,
    tenant_options = [],
    vendor_options = [],
    currentUserUuid = null,
    default_password = 'password123',
}) {
    const isEdit = Boolean(pegawai);
    const isEditingSelf = Boolean(isEdit && currentUserUuid && pegawai?.uuid === currentUserUuid);

    const {
        data,
        setData,
        post,
        put,
        processing,
        errors,
        setError,
        clearErrors,
        reset,
    } = useForm({
        name: '',
        email: '',
        role: '',
        tenant_uuid: '',
        vendor_uuid: '',
        password: '',
        is_active: true,
    });

    useEffect(() => {
        if (open) {
            if (pegawai) {
                setData({
                    name: pegawai.name ?? '',
                    email: pegawai.email ?? '',
                    role: pegawai.role?.name ?? '',
                    tenant_uuid:
                        pegawai.perusahaan?.tipe === 'buyer' ? (pegawai.perusahaan.uuid ?? '') : '',
                    vendor_uuid:
                        pegawai.perusahaan?.tipe === 'vendor' ? (pegawai.perusahaan.uuid ?? '') : '',
                    password: '',
                    is_active: pegawai.is_active ?? true,
                });
            } else {
                setData({
                    name: '',
                    email: '',
                    role: is_superadmin ? 'superadmin' : (role_options.length === 1 ? role_options[0].value : ''),
                    tenant_uuid: '',
                    vendor_uuid: '',
                    password: '',
                    is_active: true,
                });
            }
            clearErrors();
        }
    }, [open, pegawai]);

    const effectiveRoleOptions = useMemo(() => {
        const list = [...role_options];
        if (isEdit && pegawai?.role?.name && !list.some((o) => o.value === pegawai.role.name)) {
            list.unshift({
                value: pegawai.role.name,
                label: pegawai.role.label ?? pegawai.role.name,
            });
        }
        return list;
    }, [role_options, isEdit, pegawai]);

    const needsBuyerCompany = is_superadmin && BUYER_COMPANY_ROLES.has(data.role);
    const needsVendorCompany = is_superadmin && data.role === 'vendor';

    const handleClose = () => {
        if (processing) return;
        reset();
        clearErrors();
        onOpenChange(false);
    };

    const handleRoleChange = (val) => {
        const nextUpdates = {
            ...data,
            role: val,
        };

        if (val === 'superadmin') {
            nextUpdates.tenant_uuid = '';
            nextUpdates.vendor_uuid = '';
        } else if (val === 'vendor') {
            nextUpdates.tenant_uuid = '';
        } else if (BUYER_COMPANY_ROLES.has(val)) {
            nextUpdates.vendor_uuid = '';
        }

        setData(nextUpdates);
        clearErrors('role', 'tenant_uuid', 'vendor_uuid');
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        let hasError = false;

        if (!data.name.trim()) {
            setError('name', 'Nama lengkap pegawai wajib diisi.');
            hasError = true;
        } else if (data.name.trim().length < 3) {
            setError('name', 'Nama lengkap minimal 3 karakter.');
            hasError = true;
        } else if (data.name.trim().length > 150) {
            setError('name', 'Nama lengkap maksimal 150 karakter.');
            hasError = true;
        }

        if (!data.email.trim()) {
            setError('email', 'Email pegawai wajib diisi.');
            hasError = true;
        } else if (data.email.trim().length > 150) {
            setError('email', 'Email maksimal 150 karakter.');
            hasError = true;
        } else if (!isEmail(data.email)) {
            setError('email', 'Format email tidak valid.');
            hasError = true;
        }

        if (!data.role) {
            setError('role', 'Role pengguna wajib dipilih.');
            hasError = true;
        }

        if (needsBuyerCompany && tenant_options.length > 0 && !data.tenant_uuid) {
            setError('tenant_uuid', 'Perusahaan buyer wajib dipilih untuk role ini.');
            hasError = true;
        }

        if (needsVendorCompany && vendor_options.length > 0 && !data.vendor_uuid) {
            setError('vendor_uuid', 'Perusahaan vendor wajib dipilih untuk role vendor.');
            hasError = true;
        }

        if (isEdit && data.password && data.password.length < 8) {
            setError('password', 'Kata sandi baru minimal 8 karakter.');
            hasError = true;
        }

        if (hasError) {
            notify.validationFailed();
            return;
        }

        if (isEdit) {
            put(`/manajemen/pengguna/${pegawai.uuid}`, {
                preserveScroll: true,
                onSuccess: () => {
                    handleClose();
                },
                onError: () => {
                    notify.validationFailed();
                },
            });
        } else {
            post('/manajemen/pengguna', {
                preserveScroll: true,
                onSuccess: () => {
                    handleClose();
                },
                onError: () => {
                    notify.validationFailed();
                },
            });
        }
    };

    return (
        <Dialog open={open} onOpenChange={(val) => !processing && (val ? onOpenChange(true) : handleClose())}>
            <DialogContent
                className="sm:max-w-[520px] p-0 overflow-hidden"
                onPointerDownOutside={(e) => processing && e.preventDefault()}
                onEscapeKeyDown={(e) => processing && e.preventDefault()}
            >
                <form noValidate onSubmit={handleSubmit}>
                    <DialogHeader className="p-6 pb-4 border-b bg-muted/20">
                        <div className="flex items-center gap-2.5">
                            <div className="p-2 rounded-lg bg-primary/10 text-primary">
                                {isEdit ? <UserCog className="size-5" /> : <UserPlus className="size-5" />}
                            </div>
                            <div>
                                <DialogTitle className="text-lg font-bold">
                                    {isEdit ? 'Ubah Pengguna' : 'Tambah Pengguna'}
                                </DialogTitle>
                                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                                    {isEdit
                                        ? 'Perbarui informasi profil, akses peran, atau setel ulang kata sandi pengguna.'
                                        : is_superadmin
                                          ? 'Tambahkan akun internal pengelola platform baru.'
                                          : 'Buat akun akses pengguna baru dengan kredensial awal.'}
                                </DialogDescription>
                            </div>
                        </div>
                    </DialogHeader>

                    <div className="p-6 space-y-4">
                        {/* Notice Banner for Create */}
                        {!isEdit && (
                            <div className="flex items-start gap-3 p-3.5 rounded-lg border border-sky-500/20 bg-sky-500/10 text-sky-900 dark:text-sky-200">
                                <Mail className="size-4 shrink-0 mt-0.5 text-sky-600 dark:text-sky-400" />
                                <div className="text-xs space-y-1">
                                    <p className="font-semibold">
                                        {is_superadmin
                                            ? 'Informasi Akun & Kredensial'
                                            : 'Otomatisasi Kredensial & Undangan Akun'}
                                    </p>
                                    <p className="leading-relaxed text-muted-foreground dark:text-sky-300">
                                        {is_superadmin
                                            ? 'Akun baru akan otomatis terdaftar sebagai Superadmin. Kata sandi awal dibuat otomatis oleh sistem dan rincian login akan dikirim langsung ke alamat email yang didaftarkan.'
                                            : 'Akun akan dibuat menggunakan email bisnis pengguna dengan kata sandi awal unik yang dibuat otomatis oleh sistem. Surat undangan resmi beserta rincian kredensial masuk akan dikirimkan langsung ke email pengguna.'}
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Info Perusahaan Otomatis untuk Non-Superadmin */}
                        {!is_superadmin && current_perusahaan?.nama && (
                            <div className="flex items-center gap-2.5 p-3 rounded-lg border bg-muted/30 text-xs">
                                <Building2 className="size-4 text-primary shrink-0" />
                                <div className="min-w-0">
                                    <span className="text-muted-foreground">Terdaftar pada perusahaan: </span>
                                    <span className="font-semibold text-foreground">{current_perusahaan.nama}</span>
                                </div>
                            </div>
                        )}

                        {/* Nama Lengkap */}
                        <div className="space-y-1.5">
                            <Label htmlFor="name" className={cn('text-xs font-semibold', errors.name && 'text-destructive')}>
                                Nama Lengkap <span className="text-destructive">*</span>
                            </Label>
                            <Input
                                id="name"
                                maxLength={150}
                                placeholder="Masukkan nama lengkap"
                                value={data.name}
                                onChange={(e) => {
                                    setData('name', e.target.value);
                                    if (errors.name) clearErrors('name');
                                }}
                                disabled={processing}
                                aria-invalid={Boolean(errors.name)}
                                className={cn('h-9 text-sm', errors.name && 'border-destructive focus-visible:ring-destructive')}
                            />
                            {errors.name && (
                                <p className="text-xs font-medium text-destructive">
                                    {errors.name}
                                </p>
                            )}
                        </div>

                        {/* Email Pengguna */}
                        <div className="space-y-1.5">
                            <Label htmlFor="email" className={cn('text-xs font-semibold', errors.email && 'text-destructive')}>
                                Alamat Email <span className="text-destructive">*</span>
                            </Label>
                            <Input
                                id="email"
                                type="email"
                                maxLength={150}
                                placeholder="Masukkan alamat email bisnis"
                                value={data.email}
                                onChange={(e) => {
                                    setData('email', e.target.value);
                                    if (errors.email) clearErrors('email');
                                }}
                                disabled={processing}
                                aria-invalid={Boolean(errors.email)}
                                className={cn('h-9 text-sm', errors.email && 'border-destructive focus-visible:ring-destructive')}
                            />
                            {errors.email && (
                                <p className="text-xs font-medium text-destructive">
                                    {errors.email}
                                </p>
                            )}
                        </div>

                        {/* Role Pengguna (disembunyikan untuk Superadmin karena role otomatis superadmin) */}
                        {!(is_superadmin && !isEdit) && (
                            <div className="space-y-1.5">
                                <Label htmlFor="role" className={cn('text-xs font-semibold', errors.role && 'text-destructive')}>
                                    Role <span className="text-destructive">*</span>
                                </Label>
                                <Select
                                    value={data.role}
                                    onValueChange={handleRoleChange}
                                    disabled={processing || (isEditingSelf && !is_superadmin)}
                                >
                                    <SelectTrigger
                                        id="role"
                                        aria-invalid={Boolean(errors.role)}
                                        className={cn('h-9 text-sm w-full', errors.role && 'border-destructive focus-visible:ring-destructive')}
                                    >
                                        <SelectValue placeholder="Pilih Role Pengguna" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {effectiveRoleOptions.map((opt) => (
                                            <SelectItem key={opt.value} value={opt.value}>
                                                {opt.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.role && (
                                    <p className="text-xs font-medium text-destructive">
                                        {errors.role}
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Superadmin Only: Pilih Perusahaan Buyer */}
                        {needsBuyerCompany && (
                            <div className="space-y-1.5">
                                <Label className={cn('text-xs font-semibold', errors.tenant_uuid && 'text-destructive')}>
                                    Perusahaan Buyer {tenant_options.length > 0 && <span className="text-destructive">*</span>}
                                </Label>
                                <Combobox
                                    options={tenant_options}
                                    value={data.tenant_uuid}
                                    onChange={(val) => {
                                        setData('tenant_uuid', val || '');
                                        if (errors.tenant_uuid) clearErrors('tenant_uuid');
                                    }}
                                    placeholder="Pilih perusahaan buyer..."
                                    searchPlaceholder="Cari perusahaan buyer..."
                                    emptyMessage="Perusahaan buyer belum tersedia."
                                    error={errors.tenant_uuid}
                                    disabled={processing}
                                    className="h-9"
                                />
                                {errors.tenant_uuid && (
                                    <p className="text-xs font-medium text-destructive">
                                        {errors.tenant_uuid}
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Superadmin Only: Pilih Perusahaan Vendor */}
                        {needsVendorCompany && (
                            <div className="space-y-1.5">
                                <Label className={cn('text-xs font-semibold', errors.vendor_uuid && 'text-destructive')}>
                                    Perusahaan Vendor {vendor_options.length > 0 && <span className="text-destructive">*</span>}
                                </Label>
                                <Combobox
                                    options={vendor_options}
                                    value={data.vendor_uuid}
                                    onChange={(val) => {
                                        setData('vendor_uuid', val || '');
                                        if (errors.vendor_uuid) clearErrors('vendor_uuid');
                                    }}
                                    placeholder="Pilih perusahaan vendor..."
                                    searchPlaceholder="Cari perusahaan vendor..."
                                    emptyMessage="Perusahaan vendor belum tersedia."
                                    error={errors.vendor_uuid}
                                    disabled={processing}
                                    className="h-9"
                                />
                                {errors.vendor_uuid && (
                                    <p className="text-xs font-medium text-destructive">
                                        {errors.vendor_uuid}
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Edit Only: Password (Optional) */}
                        {isEdit && (
                            <div className="space-y-1.5 pt-1">
                                <Label htmlFor="password" className={cn('text-xs font-semibold', errors.password && 'text-destructive')}>
                                    Kata Sandi Baru (Opsional)
                                </Label>
                                <div className="relative">
                                    <KeyRound className="absolute left-2.5 top-2.5 size-4 text-muted-foreground pointer-events-none" />
                                    <Input
                                        id="password"
                                        type="password"
                                        placeholder="Kosongkan jika tidak ingin mengubah kata sandi"
                                        value={data.password}
                                        onChange={(e) => {
                                            setData('password', e.target.value);
                                            if (errors.password) clearErrors('password');
                                        }}
                                        disabled={processing}
                                        aria-invalid={Boolean(errors.password)}
                                        className={cn('pl-9 h-9 text-sm', errors.password && 'border-destructive focus-visible:ring-destructive')}
                                    />
                                </div>
                                {errors.password ? (
                                    <p className="text-xs font-medium text-destructive">
                                        {errors.password}
                                    </p>
                                ) : (
                                    <p className="text-[11px] text-muted-foreground">
                                        Isi hanya jika pengguna meminta reset kata sandi akun secara manual.
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Edit Only: Status Aktif */}
                        {isEdit && (
                            <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30 mt-2">
                                <div className="space-y-0.5 pr-2">
                                    <Label htmlFor="is_active" className="text-xs font-semibold cursor-pointer">
                                        Status Keaktifan Akun
                                    </Label>
                                    <p className="text-[11px] text-muted-foreground leading-tight">
                                        Jika dinonaktifkan, pengguna tidak dapat login ke sistem PAGORA.
                                    </p>
                                </div>
                                <Switch
                                    id="is_active"
                                    checked={data.is_active}
                                    onCheckedChange={(checked) => setData('is_active', checked)}
                                    disabled={processing || (isEditingSelf && !is_superadmin)}
                                />
                            </div>
                        )}
                    </div>

                    <DialogFooter className="mx-0 mb-0 px-6 py-4 border-t bg-muted/20 flex flex-row items-center justify-end gap-2.5">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleClose}
                            disabled={processing}
                            className="h-9 cursor-pointer"
                        >
                            Batal
                        </Button>
                        <LoadingButton
                            type="submit"
                            loading={processing}
                            loadingText={isEdit ? 'Menyimpan Perubahan...' : 'Mendaftarkan Pengguna...'}
                            className="h-9 cursor-pointer shadow-sm"
                        >
                            {isEdit ? 'Simpan Perubahan' : 'Simpan Pengguna'}
                        </LoadingButton>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
