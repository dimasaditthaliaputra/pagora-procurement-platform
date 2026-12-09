import { useMemo, useState } from 'react';
import { Head, useForm } from '@inertiajs/react';
import { Lock, Save, ShieldCheck, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { notify } from '@/lib/notify';
import DashboardLayout from '@/Layouts/DashboardLayout';
import { Badge } from '@/Components/ui/badge';
import { Checkbox } from '@/Components/ui/checkbox';
import { Label } from '@/Components/ui/label';
import { LoadingButton } from '@/Components/loading-button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/Components/ui/card';

const breadcrumbs = [
    { label: 'Role & Hak Akses', href: '#' },
];

function RoleAccessForm({ role, permissionGroups }) {
    const isSuperadminRole = role.name === 'superadmin';
    const canUpdate = !isSuperadminRole && (role.can?.update ?? false);

    const { data, setData, put, processing, errors, isDirty, setDefaults } = useForm({
        permissions: role.permissions ?? [],
    });

    const granted = useMemo(() => new Set(data.permissions), [data.permissions]);

    const togglePermission = (name, checked) => {
        setData(
            'permissions',
            checked ? [...data.permissions, name] : data.permissions.filter((item) => item !== name)
        );
    };

    const toggleGroup = (permissions, checked) => {
        const names = permissions.map((permission) => permission.name);
        const rest = data.permissions.filter((item) => !names.includes(item));
        setData('permissions', checked ? [...rest, ...names] : rest);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        put(`/manajemen/role-akses/${role.name}`, {
            preserveScroll: true,
            onSuccess: () => setDefaults(),
            onError: () => notify.validationFailed(),
        });
    };

    return (
        <form noValidate onSubmit={handleSubmit} className="w-full min-w-0">
            <Card className="w-full shadow-sm flex flex-col">
                <CardHeader className="py-3.5 px-5 border-b flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 space-y-0">
                    <div className="space-y-1 min-w-0">
                        <CardTitle className="text-base font-semibold flex items-center gap-2 flex-wrap">
                            {role.label}
                            <Badge variant="secondary" className="gap-1 font-normal">
                                <Users className="size-3" />
                                {role.users_count} pengguna
                            </Badge>
                        </CardTitle>
                        {role.description && (
                            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                                {role.description}
                            </p>
                        )}
                        <CardDescription className="text-xs text-slate-500 dark:text-slate-400">
                            Perubahan hak akses langsung berlaku untuk seluruh pengguna dengan role ini.
                        </CardDescription>
                    </div>

                    {canUpdate && (
                        <LoadingButton
                            type="submit"
                            loading={processing}
                            disabled={!isDirty}
                            loadingText="Menyimpan Perubahan..."
                            className="gap-2 cursor-pointer shadow-sm h-9 shrink-0"
                        >
                            <Save className="size-4" />
                            Simpan Hak Akses
                        </LoadingButton>
                    )}
                </CardHeader>

                <CardContent className="p-5 space-y-4">
                    {isSuperadminRole && (
                        <div className="flex items-start gap-2.5 rounded-lg border border-sky-500/20 bg-sky-500/10 px-3.5 py-2.5 text-xs text-sky-900 dark:text-sky-200">
                            <Lock className="size-4 shrink-0 mt-0.5 text-sky-600 dark:text-sky-400" />
                            <p className="leading-relaxed">
                                Hak akses pengelola platform bersifat permanen dan tidak dapat diubah untuk
                                mencegah hilangnya akses sistem.
                            </p>
                        </div>
                    )}

                    {errors.permissions && (
                        <p className="text-xs font-medium text-destructive">{errors.permissions}</p>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                        {permissionGroups.map((group) => {
                            const assignable = group.permissions.filter(
                                (permission) =>
                                    permission.assignable_roles.includes(role.name) &&
                                    !permission.locked_roles.includes(role.name)
                            );
                            const allChecked =
                                assignable.length > 0 && assignable.every((permission) => granted.has(permission.name));

                            return (
                                <div key={group.module} className="rounded-lg border p-4 space-y-2.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <h3 className="text-sm font-semibold">{group.label}</h3>
                                        {canUpdate && assignable.length >= 2 && (
                                            <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer shrink-0">
                                                <Checkbox
                                                    checked={allChecked}
                                                    onCheckedChange={(checked) => toggleGroup(assignable, checked === true)}
                                                />
                                                Pilih semua
                                            </label>
                                        )}
                                    </div>

                                    <div className="space-y-2">
                                        {group.permissions.map((permission) => {
                                            const isAssignable = permission.assignable_roles.includes(role.name);
                                            const isLocked = permission.locked_roles.includes(role.name);
                                            const isUnavailable = !isAssignable || isLocked;
                                            const isDisabled = !canUpdate || isUnavailable;
                                            const id = `${role.name}-${permission.name}`;

                                            return (
                                                <div
                                                    key={permission.name}
                                                    title={
                                                        isUnavailable
                                                            ? 'Hak akses ini tidak tersedia untuk role ini'
                                                            : isSuperadminRole
                                                                ? 'Hak akses pengelola platform bersifat permanen dan tidak dapat diubah'
                                                                : undefined
                                                    }
                                                    className={cn(
                                                        'flex items-center gap-2',
                                                        isDisabled && 'cursor-not-allowed'
                                                    )}
                                                >
                                                    <Checkbox
                                                        id={id}
                                                        checked={granted.has(permission.name)}
                                                        disabled={isDisabled}
                                                        onCheckedChange={(checked) =>
                                                            togglePermission(permission.name, checked === true)
                                                        }
                                                    />
                                                    <Label
                                                        htmlFor={id}
                                                        className={cn(
                                                            'text-sm font-normal flex items-center gap-1.5 leading-snug',
                                                            isUnavailable &&
                                                            'opacity-50 cursor-not-allowed text-muted-foreground',
                                                            !isUnavailable &&
                                                            isSuperadminRole &&
                                                            'cursor-not-allowed text-muted-foreground'
                                                        )}
                                                    >
                                                        <span>{permission.label}</span>
                                                        {(isUnavailable || isSuperadminRole) && (
                                                            <Lock className="size-3 shrink-0 text-muted-foreground" />
                                                        )}
                                                    </Label>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </CardContent>
            </Card>
        </form>
    );
}

export default function RoleAksesIndex({ roles, permission_groups: permissionGroups = [] }) {
    const roleList = roles?.data ?? roles ?? [];
    const [selectedName, setSelectedName] = useState(roleList[0]?.name ?? null);
    const selectedRole = roleList.find((role) => role.name === selectedName) ?? roleList[0];

    return (
        <DashboardLayout breadcrumbs={breadcrumbs}>
            <Head title="Role & Hak Akses" />

            <div className="flex flex-col gap-4 w-full max-w-6xl min-w-0">
                <div>
                    <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
                        <ShieldCheck className="size-5 text-primary" />
                        Role & Hak Akses
                    </h1>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        Atur hak akses setiap role per modul. Daftar role bersifat tetap; batas kepemilikan data
                        Tenant/Vendor tetap berlaku.
                    </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-4 items-start">
                    <nav className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-visible lg:sticky lg:top-4">
                        {roleList.map((role) => (
                            <button
                                key={role.name}
                                type="button"
                                onClick={() => setSelectedName(role.name)}
                                className={cn(
                                    'text-left rounded-lg border px-3 py-2.5 transition-colors min-w-48 lg:min-w-0 cursor-pointer',
                                    selectedRole?.name === role.name
                                        ? 'border-primary bg-primary/5'
                                        : 'hover:bg-muted/50'
                                )}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-sm font-semibold">{role.label}</span>
                                    <span className="text-[11px] text-muted-foreground">{role.users_count} pengguna</span>
                                </div>
                                <p className="text-[11px] text-muted-foreground mt-0.5">
                                    {role.permissions?.length ?? 0} hak akses
                                </p>
                            </button>
                        ))}
                    </nav>

                    {selectedRole && (
                        <RoleAccessForm key={selectedRole.name} role={selectedRole} permissionGroups={permissionGroups} />
                    )}
                </div>
            </div>
        </DashboardLayout>
    );
}
