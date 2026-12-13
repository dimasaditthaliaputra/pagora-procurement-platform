import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { workflowSteps } from '@/data/landingContent';
import { useInView } from '@/hooks/use-in-view';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import LandingImage from './LandingImage';

const AUTOPLAY_MS = 5000;
const SWIPE_THRESHOLD_PX = 40;
const TRANSITION_SETTLE_MS = 720;
const STEP_COUNT = workflowSteps.length;
const BASE_INDEX = STEP_COUNT;
const SAFETY_BUFFER = Math.min(5, BASE_INDEX - 1);
const SAFETY_MAX_INDEX = STEP_COUNT * 3 - 1 - SAFETY_BUFFER;

const CAROUSEL_SLIDES = [0, 1, 2].flatMap((copyIndex) =>
    workflowSteps.map((step, stepIndex) => ({
        step,
        stepIndex,
        copyIndex,
        virtualIndex: copyIndex * STEP_COUNT + stepIndex,
    })),
);

/**
 * Expandable infinite-loop carousel of procurement steps (DESIGN.md §6.5): the active slide
 * widens, autoplays every 5 seconds with a progress dot, and pauses while hovered.
 */
export default function WorkflowCarousel() {
    const [trackIndex, setTrackIndex] = useState(BASE_INDEX);
    const [isInstant, setIsInstant] = useState(false);
    const [isPaused, setIsPaused] = useState(false);
    const [interactionTick, setInteractionTick] = useState(0);
    const rootRef = useRef(null);
    const trackRef = useRef(null);
    const progressRef = useRef(null);
    const elapsedRef = useRef(0);
    const swipeStartX = useRef(null);
    const trackIndexRef = useRef(trackIndex);
    const isInstantRef = useRef(isInstant);
    const isInView = useInView(rootRef, { threshold: 0.3 });
    const prefersReducedMotion = useReducedMotion();

    trackIndexRef.current = trackIndex;
    isInstantRef.current = isInstant;

    const activeIndex = ((trackIndex % STEP_COUNT) + STEP_COUNT) % STEP_COUNT;
    const activeCopyIndex = Math.floor(trackIndex / STEP_COUNT);

    const stepBy = (delta) => {
        elapsedRef.current = 0;
        if (progressRef.current) {
            progressRef.current.style.width = '0%';
        }

        if (delta === 0) {
            setInteractionTick((tick) => tick + 1);
            return;
        }

        const current = trackIndexRef.current;
        let next = current + delta;

        if (next < SAFETY_BUFFER || next > SAFETY_MAX_INDEX) {
            const normalizedCurrent = BASE_INDEX + (((current % STEP_COUNT) + STEP_COUNT) % STEP_COUNT);
            flushSync(() => {
                setIsInstant(true);
                setTrackIndex(normalizedCurrent);
                trackIndexRef.current = normalizedCurrent;
                isInstantRef.current = true;
            });
            void trackRef.current?.offsetWidth;
            next = normalizedCurrent + delta;
            setIsInstant(false);
            isInstantRef.current = false;
            setTrackIndex(next);
            trackIndexRef.current = next;
            return;
        }

        if (isInstantRef.current) {
            void trackRef.current?.offsetWidth;
            setIsInstant(false);
            isInstantRef.current = false;
        }

        setTrackIndex(next);
        trackIndexRef.current = next;
    };

    const goToStep = (targetStepIndex) => {
        const normalizedTarget = ((targetStepIndex % STEP_COUNT) + STEP_COUNT) % STEP_COUNT;
        let diff = normalizedTarget - activeIndex;

        if (diff > STEP_COUNT / 2) {
            diff -= STEP_COUNT;
        } else if (diff < -STEP_COUNT / 2) {
            diff += STEP_COUNT;
        }

        stepBy(diff);
    };

    useEffect(() => {
        if (trackIndex >= BASE_INDEX && trackIndex < BASE_INDEX + STEP_COUNT) {
            return undefined;
        }

        const normalizedIndex = BASE_INDEX + (((trackIndex % STEP_COUNT) + STEP_COUNT) % STEP_COUNT);
        const timer = window.setTimeout(() => {
            setIsInstant(true);
            setTrackIndex(normalizedIndex);
        }, prefersReducedMotion ? 20 : TRANSITION_SETTLE_MS);

        return () => window.clearTimeout(timer);
    }, [trackIndex, prefersReducedMotion]);

    useEffect(() => {
        if (!isInstant) {
            return undefined;
        }

        let frame1;
        let frame2;
        frame1 = requestAnimationFrame(() => {
            frame2 = requestAnimationFrame(() => {
                setIsInstant(false);
            });
        });

        return () => {
            cancelAnimationFrame(frame1);
            cancelAnimationFrame(frame2);
        };
    }, [isInstant]);

    useEffect(() => {
        if (prefersReducedMotion || !isInView || isPaused) {
            return undefined;
        }

        let frame;
        const startedAt = performance.now() - elapsedRef.current;
        const tick = (now) => {
            elapsedRef.current = now - startedAt;
            if (progressRef.current) {
                progressRef.current.style.width = `${Math.min(elapsedRef.current / AUTOPLAY_MS, 1) * 100}%`;
            }
            if (elapsedRef.current >= AUTOPLAY_MS) {
                elapsedRef.current = 0;
                stepBy(1);
                return;
            }
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);

        return () => cancelAnimationFrame(frame);
    }, [activeIndex, interactionTick, isPaused, isInView, prefersReducedMotion]);

    const onPointerUp = (event) => {
        if (swipeStartX.current === null) {
            return;
        }
        const distance = event.clientX - swipeStartX.current;
        swipeStartX.current = null;
        if (Math.abs(distance) >= SWIPE_THRESHOLD_PX) {
            stepBy(distance < 0 ? 1 : -1);
        }
    };

    return (
        <div ref={rootRef} role="region" aria-roledescription="carousel" aria-label="Alur pengadaan" className="mt-10 desk:mt-14">
            <div
                onPointerDown={(event) => {
                    swipeStartX.current = event.clientX;
                }}
                onPointerUp={onPointerUp}
                className="-my-6 touch-pan-y overflow-hidden py-6"
            >
                <ol
                    ref={trackRef}
                    style={{ '--index': trackIndex }}
                    className={cn(
                        'flex gap-[var(--gap)]',
                        isInstant ? 'transition-none' : 'transition-transform duration-500 ease-out-quick',
                        '[--active-w:min(340px,82vw)] [--gap:16px] [--slide-w:220px]',
                        'desk:[--active-w:560px] desk:[--gap:20px] desk:[--slide-w:260px]',
                        'ml-[calc(50%-var(--active-w)/2)] desk:ml-12 wide:ml-[calc((100%-1300px)/2)]',
                        'translate-x-[calc(var(--index)*-1*(var(--slide-w)+var(--gap)))]',
                    )}
                >
                    {CAROUSEL_SLIDES.map(({ step, stepIndex, copyIndex, virtualIndex }) => {
                        const isActive = virtualIndex === trackIndex;
                        const isCanonicalCopy = copyIndex === activeCopyIndex;

                        return (
                            <li
                                key={`${copyIndex}-${step.title}`}
                                aria-roledescription="slide"
                                aria-label={`Langkah ${stepIndex + 1} dari ${STEP_COUNT}`}
                                aria-current={isActive ? 'step' : undefined}
                                aria-hidden={!isCanonicalCopy || undefined}
                                onMouseEnter={() => isActive && setIsPaused(true)}
                                onMouseLeave={() => isActive && setIsPaused(false)}
                                className={cn(
                                    'relative flex h-[440px] shrink-0 flex-col overflow-hidden rounded-small border-2 p-5 desk:h-[480px] desk:rounded-medium desk:p-6',
                                    isInstant ? 'transition-none' : 'transition-[width,border-color] duration-500 ease-out-quick',
                                    isActive ? 'conic-border w-[var(--active-w)] shadow-soft-md' : 'w-[var(--slide-w)] border-warm-80 bg-white shadow-soft-xs',
                                )}
                            >
                                <div className="flex items-center justify-between gap-3">
                                    <span className="type-body-xs font-medium tabular-nums text-warm-60">
                                        {String(stepIndex + 1).padStart(2, '0')}
                                    </span>
                                    <span
                                        className={cn(
                                            'truncate rounded-full px-3 py-1 text-[12px] font-medium text-warm-50',
                                            isActive ? 'bg-white' : 'bg-brand-offwhite',
                                        )}
                                    >
                                        {step.role}
                                    </span>
                                </div>
                                <h3 className="mt-4 type-heading-xs">{step.title}</h3>
                                <p
                                    className={cn(
                                        'mt-3 w-[calc(var(--active-w)-48px)] type-body-s text-warm-60',
                                        isInstant ? 'transition-none delay-0' : 'transition-opacity',
                                        isActive
                                            ? cn('opacity-100', !isInstant && 'delay-200 duration-500')
                                            : cn('opacity-0', !isInstant && 'duration-150'),
                                    )}
                                >
                                    {step.description}
                                </p>
                                <div
                                    className={cn(
                                        'relative mt-auto grid h-[180px] place-items-center overflow-hidden rounded-small desk:h-[220px]',
                                        step.color,
                                    )}
                                >
                                    <step.icon className="size-10 text-brand-offblack/40" aria-hidden="true" />
                                    <LandingImage
                                        name={step.image}
                                        loading={isInView ? 'eager' : 'lazy'}
                                        className={cn(
                                            isInstant ? 'transition-none' : 'transition-[transform,filter] duration-700 ease-out-quick',
                                            isActive ? 'scale-100 saturate-100' : 'scale-105 saturate-[.55]',
                                        )}
                                    />
                                    <span
                                        aria-hidden="true"
                                        className="absolute bottom-3 left-3 grid size-11 place-items-center rounded-full bg-white/90 text-brand-offblack shadow-soft-sm backdrop-blur-[6px]"
                                    >
                                        <step.icon className="size-5" />
                                    </span>
                                </div>
                                {!isActive && (
                                    <button
                                        type="button"
                                        tabIndex={isCanonicalCopy ? undefined : -1}
                                        onClick={() => stepBy(virtualIndex - trackIndex)}
                                        className="absolute inset-0 rounded-[inherit]"
                                        aria-label={`Lihat langkah ${stepIndex + 1}: ${step.title}`}
                                    />
                                )}
                            </li>
                        );
                    })}
                </ol>
            </div>

            <div className="landing-container mt-6 flex items-center justify-between gap-6">
                <div className="flex items-center gap-2">
                    {workflowSteps.map((step, index) => {
                        const isActive = index === activeIndex;

                        return (
                            <button
                                key={step.title}
                                type="button"
                                onClick={() => goToStep(index)}
                                aria-label={`Ke langkah ${index + 1}`}
                                aria-current={isActive || undefined}
                                className={cn(
                                    'relative h-2 overflow-hidden rounded-full transition-all duration-300',
                                    isActive ? 'w-10 bg-warm-80' : 'w-2',
                                    !isActive && (index < activeIndex ? 'bg-brand-offblack' : 'bg-warm-80'),
                                )}
                            >
                                {isActive && (
                                    <span
                                        ref={progressRef}
                                        className={cn('absolute inset-y-0 left-0 w-0 rounded-full bg-brand-offblack', prefersReducedMotion && 'w-full')}
                                    />
                                )}
                            </button>
                        );
                    })}
                </div>
                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={() => stepBy(-1)}
                        aria-label="Langkah sebelumnya"
                        className="grid size-11 place-items-center rounded-full border border-brand-offblack transition-colors duration-200 hover:border-transparent hover:bg-brand-lime"
                    >
                        <ArrowLeft className="size-5" />
                    </button>
                    <button
                        type="button"
                        onClick={() => stepBy(1)}
                        aria-label="Langkah berikutnya"
                        className="grid size-11 place-items-center rounded-full border border-brand-offblack transition-colors duration-200 hover:border-transparent hover:bg-brand-lime"
                    >
                        <ArrowRight className="size-5" />
                    </button>
                </div>
            </div>
        </div>
    );
}
