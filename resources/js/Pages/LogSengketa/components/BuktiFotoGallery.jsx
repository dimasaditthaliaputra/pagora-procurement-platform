import { useCallback, useEffect, useState } from 'react';
import {
    Camera,
    ChevronLeft,
    ChevronRight,
    Download,
    ExternalLink,
    ImageOff,
    Paperclip,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/Components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';

function PhotoThumbnail({ photo, position, label, onOpen }) {
    const [status, setStatus] = useState('loading');

    useEffect(() => {
        setStatus('loading');
    }, [photo.url]);

    if (status === 'error') {
        return (
            <button
                type="button"
                onClick={onOpen}
                aria-label={`${label} tidak ditemukan, klik untuk detail`}
                className="group relative aspect-square overflow-hidden rounded-lg border border-dashed border-border bg-muted/30 p-3 flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
                <span className="absolute left-2 top-2 inline-flex items-center rounded-md bg-background/90 px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground border border-border/60 tabular-nums">
                    #{position}
                </span>
                <div className="flex size-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <ImageOff className="size-4" />
                </div>
                <span className="text-xs font-medium text-foreground/80 leading-tight">
                    Gambar tidak tersedia
                </span>
                <span className="text-[11px] text-muted-foreground leading-tight line-clamp-2">
                    Berkas bukti tidak ditemukan
                </span>
            </button>
        );
    }

    return (
        <button
            type="button"
            onClick={onOpen}
            aria-label={`Perbesar ${label}`}
            className="group relative aspect-square overflow-hidden rounded-lg border border-border/70 bg-muted cursor-pointer focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
            {status === 'loading' && (
                <div className="absolute inset-0 animate-pulse bg-muted" aria-hidden="true" />
            )}

            <img
                src={photo.url}
                alt={label}
                loading="lazy"
                onLoad={() => setStatus('loaded')}
                onError={() => setStatus('error')}
                className={cn(
                    'size-full object-cover transition-all duration-200 group-hover:scale-105',
                    status === 'loading' ? 'opacity-0' : 'opacity-100'
                )}
            />

            <span className="absolute left-2 top-2 inline-flex items-center rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs tabular-nums">
                #{position}
            </span>

            {status === 'loaded' && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors duration-200 group-hover:bg-black/35 group-focus-visible:bg-black/35">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-background/95 px-2.5 py-1 text-xs font-medium text-foreground shadow-sm opacity-0 scale-95 transition-all duration-200 group-hover:opacity-100 group-hover:scale-100 group-focus-visible:opacity-100 group-focus-visible:scale-100">
                        <ZoomIn className="size-3.5 text-primary" />
                        Perbesar
                    </span>
                </div>
            )}
        </button>
    );
}

/**
 * Lightbox dialog supporting multi-photo navigation, zoom toggle, download/open action,
 * and a clean fallback state if an image file is missing on storage.
 */
export function BuktiFotoLightbox({
    open,
    onOpenChange,
    items = [],
    activeIndex = 0,
    onActiveIndexChange,
    title = 'Foto Bukti Pemeriksaan QC',
    subtitle = '',
}) {
    const [zoomed, setZoomed] = useState(false);
    const [imageState, setImageState] = useState('loading');

    const total = items.length;
    const safeIndex = total > 0 ? Math.min(Math.max(activeIndex, 0), total - 1) : 0;
    const current = items[safeIndex] ?? null;

    useEffect(() => {
        setZoomed(false);
        setImageState('loading');
    }, [open, safeIndex, current?.url]);

    const goPrev = useCallback(() => {
        if (total <= 1 || !onActiveIndexChange) return;
        onActiveIndexChange((safeIndex - 1 + total) % total);
    }, [total, safeIndex, onActiveIndexChange]);

    const goNext = useCallback(() => {
        if (total <= 1 || !onActiveIndexChange) return;
        onActiveIndexChange((safeIndex + 1) % total);
    }, [total, safeIndex, onActiveIndexChange]);

    useEffect(() => {
        if (!open || total <= 1) return undefined;

        const handleKeyDown = (event) => {
            if (event.key === 'ArrowLeft') {
                event.preventDefault();
                goPrev();
            } else if (event.key === 'ArrowRight') {
                event.preventDefault();
                goNext();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [open, total, goPrev, goNext]);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-4xl p-0 overflow-hidden gap-0">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b px-5 py-4 pr-12">
                    <DialogHeader className="text-left space-y-0.5">
                        <DialogTitle className="text-base font-semibold flex flex-wrap items-center gap-2">
                            <span>{current?.title ?? title}</span>
                            {total > 1 && (
                                <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                                    {safeIndex + 1} dari {total}
                                </span>
                            )}
                        </DialogTitle>
                        {(current?.subtitle ?? subtitle) && (
                            <DialogDescription className="text-xs">
                                {current?.subtitle ?? subtitle}
                            </DialogDescription>
                        )}
                    </DialogHeader>

                    {current && imageState === 'loaded' && (
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setZoomed((prev) => !prev)}
                                className="h-8 gap-1.5 text-xs cursor-pointer"
                            >
                                {zoomed ? (
                                    <>
                                        <ZoomOut className="size-3.5" />
                                        Perkecil
                                    </>
                                ) : (
                                    <>
                                        <ZoomIn className="size-3.5" />
                                        Perbesar
                                    </>
                                )}
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                asChild
                                className="h-8 gap-1.5 text-xs"
                            >
                                <a href={current.url} target="_blank" rel="noopener noreferrer">
                                    <ExternalLink className="size-3.5" />
                                    Tab Baru
                                </a>
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                asChild
                                className="h-8 gap-1.5 text-xs"
                            >
                                <a href={current.url} download={current.filename || undefined}>
                                    <Download className="size-3.5" />
                                    Unduh
                                </a>
                            </Button>
                        </div>
                    )}
                </div>

                <div className="relative flex min-h-[320px] max-h-[74vh] items-center justify-center overflow-auto bg-muted/40 p-4">
                    {current ? (
                        imageState === 'error' ? (
                            <div className="flex max-w-sm flex-col items-center justify-center rounded-xl border border-dashed bg-background/80 px-6 py-10 text-center">
                                <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                                    <ImageOff className="size-6" />
                                </div>
                                <p className="text-sm font-semibold text-foreground">
                                    Berkas Gambar Tidak Ditemukan
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                                    File bukti dokumentasi ini tidak tersedia atau belum tersimpan pada
                                    penyimpanan server.
                                </p>
                                {current.filename && (
                                    <p className="mt-2.5 rounded bg-muted px-2 py-1 font-mono text-[11px] text-muted-foreground break-all">
                                        {current.filename}
                                    </p>
                                )}
                            </div>
                        ) : (
                            <>
                                {imageState === 'loading' && (
                                    <div className="h-64 w-full max-w-md animate-pulse rounded-lg bg-muted" />
                                )}
                                <img
                                    src={current.url}
                                    alt={current.alt || current.title || title}
                                    onLoad={() => setImageState('loaded')}
                                    onError={() => setImageState('error')}
                                    onClick={() => imageState === 'loaded' && setZoomed((prev) => !prev)}
                                    className={cn(
                                        'rounded-lg transition-transform duration-200 select-none',
                                        imageState === 'loading' && 'hidden',
                                        zoomed
                                            ? 'max-h-none w-auto max-w-none scale-125 cursor-zoom-out my-8'
                                            : 'max-h-[66vh] w-auto max-w-full object-contain cursor-zoom-in shadow-sm'
                                    )}
                                />
                            </>
                        )
                    ) : null}

                    {total > 1 && (
                        <>
                            <Button
                                type="button"
                                variant="secondary"
                                size="icon"
                                onClick={goPrev}
                                aria-label="Foto sebelumnya"
                                className="absolute left-3 top-1/2 -translate-y-1/2 size-9 rounded-full bg-background/90 shadow-md hover:bg-background cursor-pointer"
                            >
                                <ChevronLeft className="size-4" />
                            </Button>
                            <Button
                                type="button"
                                variant="secondary"
                                size="icon"
                                onClick={goNext}
                                aria-label="Foto berikutnya"
                                className="absolute right-3 top-1/2 -translate-y-1/2 size-9 rounded-full bg-background/90 shadow-md hover:bg-background cursor-pointer"
                            >
                                <ChevronRight className="size-4" />
                            </Button>
                        </>
                    )}
                </div>

                {total > 1 && (
                    <div className="flex items-center justify-center gap-2 border-t bg-background px-4 py-2.5 overflow-x-auto">
                        {items.map((item, idx) => (
                            <button
                                key={item.index ?? idx}
                                type="button"
                                onClick={() => onActiveIndexChange?.(idx)}
                                className={cn(
                                    'inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer tabular-nums',
                                    idx === safeIndex
                                        ? 'border-primary bg-primary/10 text-primary'
                                        : 'border-border bg-muted/40 text-muted-foreground hover:text-foreground hover:bg-muted'
                                )}
                            >
                                Foto #{idx + 1}
                            </button>
                        ))}
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}

/**
 * Grid gallery for QC rejection evidence photos with graceful missing-file fallback and click-to-enlarge lightbox.
 */
export function BuktiFotoGallery({ photos = [], commodityName = '', poNumber = '' }) {
    const [activeIndex, setActiveIndex] = useState(null);

    const normalizedPhotos = photos.map((photo, idx) => ({
        ...photo,
        title: `Foto Bukti Pemeriksaan QC #${idx + 1}`,
        subtitle: [commodityName, poNumber].filter(Boolean).join(' · '),
        alt: `Foto bukti QC ${idx + 1}`,
    }));

    return (
        <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                <Camera className="size-3.5" />
                Foto Bukti QC · {normalizedPhotos.length} foto
            </p>

            {normalizedPhotos.length > 0 ? (
                <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {normalizedPhotos.map((photo, idx) => (
                            <PhotoThumbnail
                                key={photo.index ?? idx}
                                photo={photo}
                                position={idx + 1}
                                label={photo.alt}
                                onOpen={() => setActiveIndex(idx)}
                            />
                        ))}
                    </div>

                    <BuktiFotoLightbox
                        open={activeIndex !== null}
                        onOpenChange={(open) => {
                            if (!open) setActiveIndex(null);
                        }}
                        items={normalizedPhotos}
                        activeIndex={activeIndex ?? 0}
                        onActiveIndexChange={setActiveIndex}
                        title="Foto Bukti Pemeriksaan QC"
                        subtitle={[commodityName, poNumber].filter(Boolean).join(' · ')}
                    />
                </>
            ) : (
                <p className="text-xs text-muted-foreground">Tidak ada foto bukti.</p>
            )}
        </div>
    );
}

export function DisputeLogAttachments({
    log,
    titlePrefix = 'Lampiran Foto Bukti Log Sengketa',
    subtitle = '',
}) {
    const [activeIndex, setActiveIndex] = useState(null);

    const rawAttachments =
        Array.isArray(log?.attachments) && log.attachments.length > 0
            ? log.attachments
            : log?.has_attachment && log?.attachment_url
              ? [
                    {
                        uuid: log.uuid,
                        filename: log.attachment_name || 'Lampiran Bukti',
                        is_image: log.attachment_is_image ?? true,
                        url: log.attachment_url,
                    },
                ]
              : [];

    const imageAttachments = rawAttachments
        .filter((att) => att?.url && att.is_image !== false)
        .map((att, idx) => ({
            ...att,
            index: idx,
            title: `${titlePrefix} #${idx + 1}`,
            subtitle,
            alt: att.filename || `${titlePrefix} #${idx + 1}`,
        }));

    const fileAttachments = rawAttachments.filter((att) => att?.url && att.is_image === false);

    if (imageAttachments.length === 0 && fileAttachments.length === 0) {
        return null;
    }

    return (
        <div className="space-y-2 pt-1">
            {imageAttachments.length > 0 && (
                <>
                    <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2.5">
                        {imageAttachments.map((photo, idx) => (
                            <PhotoThumbnail
                                key={photo.uuid ?? photo.url ?? idx}
                                photo={photo}
                                position={idx + 1}
                                label={photo.alt}
                                onOpen={() => setActiveIndex(idx)}
                            />
                        ))}
                    </div>

                    <BuktiFotoLightbox
                        open={activeIndex !== null}
                        onOpenChange={(open) => {
                            if (!open) setActiveIndex(null);
                        }}
                        items={imageAttachments}
                        activeIndex={activeIndex ?? 0}
                        onActiveIndexChange={setActiveIndex}
                        title={titlePrefix}
                        subtitle={subtitle}
                    />
                </>
            )}

            {fileAttachments.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                    {fileAttachments.map((file, idx) => (
                        <a
                            key={file.uuid ?? file.url ?? idx}
                            href={file.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-md border bg-muted/30 px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                        >
                            <Paperclip className="size-3.5" />
                            <span>{file.filename || 'Buka Lampiran'}</span>
                        </a>
                    ))}
                </div>
            )}
        </div>
    );
}

export default BuktiFotoGallery;
