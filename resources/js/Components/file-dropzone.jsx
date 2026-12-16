import { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import {
    AlertCircle,
    CheckCircle2,
    FileText,
    Loader2,
    Replace,
    Trash2,
    UploadCloud,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { describeRejection, formatBytes, getFileExtension, isImageSource } from '@/lib/file';
import { useObjectUrl } from '@/hooks/use-object-url';
import { Button } from '@/Components/ui/button';
import { Progress } from '@/Components/ui/progress';
import { playSound } from '@/lib/sound';

const DEFAULT_ACCEPT = {
    'application/pdf': ['.pdf'],
    'image/jpeg': ['.jpg', '.jpeg'],
    'image/png': ['.png'],
};

/**
 * Komponen Reusable FileDropzone berbasis react-dropzone (RULES.md Bagian 8.7).
 *
 * `value` bisa `File` (pilihan baru), `string` (URL file yang sudah tersimpan), atau `null`.
 * Feedback upload datang dari luar; untuk form Inertia pakai `useUploadFeedback(form, field)`:
 *
 * @param {boolean}  uploading  File sedang dikirim; tampilkan loading dan kunci aksi ganti/hapus.
 * @param {?number}  progress   Persentase 0-100; tanpa nilai tampil indeterminate.
 * @param {'idle'|'uploading'|'success'|'error'} status  Status upload terakhir.
 */
export function FileDropzone({
    value,
    onChange,
    onError,
    error,
    accept = DEFAULT_ACCEPT,
    maxSize = 2 * 1024 * 1024, // 2MB
    disabled = false,
    uploading = false,
    progress = null,
    status = 'idle',
    label = 'Unggah Dokumen',
    description = 'Format PDF, JPG, JPEG, atau PNG (Maksimal 2 MB)',
    className,
}) {
    const [localError, setLocalError] = useState(null);
    const objectUrl = useObjectUrl(value instanceof File ? value : null);
    const previewUrl = value instanceof File ? objectUrl : value;
    const isImage = isImageSource(value);
    const isNewFile = value instanceof File;
    const locked = disabled || uploading;
    const displayError = error || localError;
    const hasError = Boolean(displayError) || status === 'error';

    const onDropAccepted = useCallback(
        (acceptedFiles) => {
            if (acceptedFiles.length > 0) {
                setLocalError(null);
                onChange?.(acceptedFiles[0]);
            }
        },
        [onChange]
    );

    const onDropRejected = useCallback(
        (fileRejections) => {
            if (fileRejections.length > 0) {
                const rejectionMessage = describeRejection(fileRejections[0], { accept, maxSize });
                playSound('failure');
                setLocalError(rejectionMessage);
                onError?.(rejectionMessage);
            }
        },
        [accept, maxSize, onError]
    );

    const { getRootProps, getInputProps, isDragActive, isDragReject, open } = useDropzone({
        accept,
        maxSize,
        maxFiles: 1,
        multiple: false,
        disabled: locked,
        noClick: Boolean(value),
        noDrag: Boolean(value),
        noKeyboard: Boolean(value),
        onDropAccepted,
        onDropRejected,
    });

    const handleRemove = (e) => {
        e.stopPropagation();
        setLocalError(null);
        onChange?.(null);
    };

    const fileName = isNewFile ? value.name : 'Dokumen Terunggah';
    const extension = isNewFile ? getFileExtension(value.name) : getFileExtension(String(value ?? ''));
    const fileMeta = [extension, isNewFile ? formatBytes(value.size) : 'File tersimpan'].filter(Boolean).join(' • ');

    return (
        <div className={cn('w-full min-w-0 space-y-2', className)}>
            <input {...getInputProps()} />

            {value ? (
                <div
                    className={cn(
                        'rounded-xl border bg-card/70 overflow-hidden transition-colors',
                        hasError ? 'border-destructive bg-destructive/5' : 'border-border'
                    )}
                >
                    {isImage && previewUrl && (
                        <div className="relative flex items-center justify-center bg-muted/40 p-2">
                            <img
                                src={previewUrl}
                                alt={`Pratinjau ${fileName}`}
                                className={cn(
                                    'max-h-64 w-full rounded-lg object-contain transition-opacity',
                                    uploading && 'opacity-60'
                                )}
                            />
                            {uploading && (
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <Loader2 className="size-7 animate-spin text-primary" />
                                </div>
                            )}
                        </div>
                    )}

                    <div className="flex items-center justify-between gap-3 p-3.5">
                        <div className="flex flex-1 items-center gap-3 min-w-0">
                            {!isImage && (
                                <div className="size-11 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 flex items-center justify-center shrink-0">
                                    {uploading ? <Loader2 className="size-5 animate-spin" /> : <FileText className="size-5" />}
                                </div>
                            )}
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-foreground truncate" title={fileName}>
                                    {fileName}
                                </p>
                                <p className="text-xs text-muted-foreground">{fileMeta}</p>
                            </div>
                        </div>

                        {!locked && (
                            <div className="flex items-center gap-1 shrink-0">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={open}
                                    className="text-muted-foreground hover:text-foreground"
                                    title="Ganti file"
                                >
                                    <Replace className="size-4" />
                                    <span className="sr-only">Ganti file</span>
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={handleRemove}
                                    className="text-muted-foreground hover:text-destructive"
                                    title="Hapus file"
                                >
                                    <Trash2 className="size-4" />
                                    <span className="sr-only">Hapus file</span>
                                </Button>
                            </div>
                        )}
                    </div>

                    {(uploading || status === 'success') && (
                        <div className="px-3.5 pb-3.5 space-y-1.5" role="status" aria-live="polite">
                            {uploading ? (
                                <>
                                    <Progress value={typeof progress === 'number' ? progress : undefined} />
                                    <p className="text-xs text-muted-foreground flex items-center justify-between gap-2">
                                        <span>Sedang mengunggah file...</span>
                                        {typeof progress === 'number' && (
                                            <span className="font-medium tabular-nums">{progress}%</span>
                                        )}
                                    </p>
                                </>
                            ) : (
                                <p className="text-xs font-medium text-emerald-600 flex items-center gap-1.5">
                                    <CheckCircle2 className="size-3.5" />
                                    File berhasil diunggah.
                                </p>
                            )}
                        </div>
                    )}
                </div>
            ) : (
                <div
                    {...getRootProps()}
                    aria-invalid={hasError}
                    className={cn(
                        'flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-xl cursor-pointer text-center transition-all duration-150',
                        isDragActive && !isDragReject && 'border-primary bg-primary/5 scale-[0.99]',
                        isDragReject && 'border-destructive bg-destructive/5',
                        hasError && 'border-destructive focus-visible:ring-destructive bg-destructive/5',
                        !hasError && !isDragActive && 'border-border hover:border-primary/60 hover:bg-muted/30',
                        locked && 'opacity-60 cursor-not-allowed pointer-events-none'
                    )}
                >
                    <div className="p-3 rounded-full bg-primary/10 text-primary mb-3">
                        <UploadCloud className="size-6" />
                    </div>
                    <p className="text-sm font-medium text-foreground">
                        {isDragActive ? 'Lepaskan file di sini...' : label}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                        Klik untuk memilih atau seret & lepas file di sini
                    </p>
                    <p className="text-xs text-muted-foreground mt-1 max-w-xs">{description}</p>
                </div>
            )}

            {displayError && (
                <p className="text-xs text-destructive flex items-center gap-1.5 mt-1" role="alert">
                    <AlertCircle className="size-3.5 shrink-0" />
                    <span>{displayError}</span>
                </p>
            )}
        </div>
    );
}

/**
 * Thumbnail pratinjau individual untuk MultiFileDropzone dengan pembersihan object URL otomatis.
 */
function MultiFilePreviewTile({ file, index, uploading, locked, error, onRemove }) {
    const isNewFile = file instanceof File;
    const objectUrl = useObjectUrl(isNewFile ? file : null);
    const previewUrl = isNewFile ? objectUrl : file;
    const isImage = isImageSource(file);
    const fileName = isNewFile ? file.name : `Foto ${index + 1}`;
    const extension = isNewFile ? getFileExtension(file.name) : getFileExtension(String(file ?? ''));
    const fileMeta = [extension, isNewFile ? formatBytes(file.size) : 'File tersimpan']
        .filter(Boolean)
        .join(' • ');

    return (
        <div
            className={cn(
                'group relative rounded-lg border bg-card overflow-hidden transition-colors',
                error ? 'border-destructive bg-destructive/5' : 'border-border'
            )}
        >
            <div className="relative aspect-square bg-muted/40 flex items-center justify-center overflow-hidden">
                {isImage && previewUrl ? (
                    <img
                        src={previewUrl}
                        alt={`Pratinjau ${fileName}`}
                        className={cn(
                            'size-full object-cover transition-opacity',
                            uploading && 'opacity-60'
                        )}
                    />
                ) : (
                    <FileText className="size-7 text-muted-foreground" />
                )}

                {uploading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-background/40">
                        <Loader2 className="size-5 animate-spin text-primary" />
                    </div>
                )}

                {!locked && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onRemove(index);
                        }}
                        className="absolute top-1.5 right-1.5 inline-flex size-7 items-center justify-center rounded-md border border-border/80 bg-background/90 text-muted-foreground shadow-xs transition-colors hover:border-destructive hover:bg-destructive hover:text-white cursor-pointer"
                        title={`Hapus ${fileName}`}
                        aria-label={`Hapus ${fileName}`}
                    >
                        <Trash2 className="size-3.5" />
                    </button>
                )}
            </div>

            <div className="p-2 border-t bg-card space-y-0.5">
                <p className="text-xs font-medium text-foreground truncate" title={fileName}>
                    {fileName}
                </p>
                <p className="text-[11px] text-muted-foreground truncate">{fileMeta}</p>
                {error && <p className="text-[11px] text-destructive leading-tight pt-0.5">{error}</p>}
            </div>
        </div>
    );
}

/**
 * Komponen Multi-Upload Dropzone untuk unggahan beberapa foto sekaligus hingga batas `maxFiles`.
 */
export function MultiFileDropzone({
    value = [],
    onChange,
    onError,
    error,
    itemErrors = {},
    accept = {
        'image/jpeg': ['.jpg', '.jpeg'],
        'image/png': ['.png'],
        'image/webp': ['.webp'],
    },
    maxSize = 5 * 1024 * 1024,
    maxFiles = 5,
    disabled = false,
    uploading = false,
    progress = null,
    status = 'idle',
    label = 'Unggah Foto Bukti',
    description = 'Format JPG, JPEG, PNG, atau WEBP (Maksimal 5 MB per foto)',
    className,
}) {
    const [localError, setLocalError] = useState(null);
    const files = Array.isArray(value) ? value : [];
    const remainingSlots = Math.max(0, maxFiles - files.length);
    const locked = disabled || uploading;
    const isFull = remainingSlots === 0;
    const displayError = error || localError;
    const hasError = Boolean(displayError) || status === 'error';

    const onDrop = useCallback(
        (acceptedFiles, fileRejections) => {
            if (isFull) {
                const fullMsg = `Maksimal ${maxFiles} foto yang dapat diunggah.`;
                playSound('failure');
                setLocalError(fullMsg);
                onError?.(fullMsg);
                return;
            }

            if (acceptedFiles.length > remainingSlots) {
                const limitMsg =
                    files.length === 0
                        ? `Maksimal ${maxFiles} foto yang dapat diunggah sekaligus (terpilih ${acceptedFiles.length} file).`
                        : `Maksimal ${maxFiles} foto. Tersisa ${remainingSlots} slot foto lagi.`;
                playSound('failure');
                setLocalError(limitMsg);
                onError?.(limitMsg);
                return;
            }

            let rejectionMessage = null;
            if (fileRejections.length > 0) {
                rejectionMessage = describeRejection(fileRejections[0], { accept, maxSize });
                playSound('failure');
                setLocalError(rejectionMessage);
                onError?.(rejectionMessage);
            }

            if (acceptedFiles.length > 0) {
                if (!rejectionMessage) {
                    setLocalError(null);
                }
                onChange?.([...files, ...acceptedFiles].slice(0, maxFiles));
            }
        },
        [accept, files, isFull, maxFiles, maxSize, onChange, onError, remainingSlots]
    );

    const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
        accept,
        maxSize,
        multiple: true,
        disabled: locked || isFull,
        onDrop,
    });

    const handleRemove = (indexToRemove) => {
        setLocalError(null);
        const nextFiles = files.filter((_, idx) => idx !== indexToRemove);
        onChange?.(nextFiles);
    };

    return (
        <div className={cn('w-full min-w-0 space-y-3', className)}>
            <input {...getInputProps()} />

            {!isFull ? (
                <div
                    {...getRootProps()}
                    aria-invalid={hasError}
                    className={cn(
                        'flex flex-col items-center justify-center p-5 border-2 border-dashed rounded-xl cursor-pointer text-center transition-all duration-150',
                        isDragActive && !isDragReject && 'border-primary bg-primary/5 scale-[0.99]',
                        isDragReject && 'border-destructive bg-destructive/5',
                        hasError && 'border-destructive focus-visible:ring-destructive bg-destructive/5',
                        !hasError &&
                            !isDragActive &&
                            'border-border hover:border-primary/60 hover:bg-muted/30',
                        locked && 'opacity-60 cursor-not-allowed pointer-events-none'
                    )}
                >
                    <div className="p-2.5 rounded-full bg-primary/10 text-primary mb-2.5">
                        <UploadCloud className="size-5" />
                    </div>
                    <p className="text-sm font-medium text-foreground">
                        {isDragActive ? 'Lepaskan foto di sini...' : label}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                        Pilih beberapa foto sekaligus atau seret &amp; lepas file di sini (maksimal{' '}
                        {maxFiles} foto)
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                        {description}
                        {files.length > 0 && ` - Tersisa ${remainingSlots} slot lagi`}
                    </p>
                </div>
            ) : (
                <div className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground flex items-center justify-between gap-2">
                    <span>
                        Batas maksimal {maxFiles} foto telah tercapai. Hapus salah satu foto di
                        bawah jika ingin mengganti.
                    </span>
                </div>
            )}

            {files.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                    {files.map((photoFile, photoIdx) => (
                        <MultiFilePreviewTile
                            key={
                                photoFile instanceof File
                                    ? `${photoFile.name}-${photoFile.size}-${photoFile.lastModified}-${photoIdx}`
                                    : `${photoFile}-${photoIdx}`
                            }
                            file={photoFile}
                            index={photoIdx}
                            uploading={uploading}
                            locked={locked}
                            error={itemErrors?.[photoIdx]}
                            onRemove={handleRemove}
                        />
                    ))}
                </div>
            )}

            {files.length > 0 && (uploading || status === 'success') && (
                <div className="space-y-1.5" role="status" aria-live="polite">
                    {uploading ? (
                        <>
                            <Progress value={typeof progress === 'number' ? progress : undefined} />
                            <p className="text-xs text-muted-foreground flex items-center justify-between gap-2">
                                <span>Sedang mengunggah foto bukti...</span>
                                {typeof progress === 'number' && (
                                    <span className="font-medium tabular-nums">{progress}%</span>
                                )}
                            </p>
                        </>
                    ) : (
                        <p className="text-xs font-medium text-emerald-600 flex items-center gap-1.5">
                            <CheckCircle2 className="size-3.5" />
                            Foto bukti berhasil diunggah.
                        </p>
                    )}
                </div>
            )}

            {displayError && (
                <p className="text-xs text-destructive flex items-center gap-1.5" role="alert">
                    <AlertCircle className="size-3.5 shrink-0" />
                    <span>{displayError}</span>
                </p>
            )}
        </div>
    );
}

export default FileDropzone;
