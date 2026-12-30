'use client'
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import Link from '@/compat/Link';
import Image from '@/compat/Image';

const AUTOPLAY_INTERVAL = 5000;

const slidesMeta = [
    {
        id: 1,
        altKey: "hero.slide1Alt",
        link: "/categories/venues",
        webp: "/images/hero/beplanr-goes-live-bihar.webp",
        image: "/images/hero/beplanr-goes-live-bihar.jpg",
    },
    {
        id: 2,
        altKey: "hero.slide2Alt",
        link: "/#categories",
        webp: "/images/hero/Beplanr_Shaadi_Hai_2x1.webp",
        image: "/images/hero/Beplanr_Shaadi_Hai_2x1.jpg",
    },
    {
        id: 3,
        altKey: "hero.slide3Alt",
        link: "/categories/planning-decor",
        webp: "/images/hero/beplanr-bihar-wedding-celebration.webp",
        image: "/images/hero/beplanr-bihar-wedding-celebration.jpg",
    },
];

const HeroSlideshow = () => {
    const { t } = useTranslation("home");
    const slidesData = slidesMeta;
    const [currentIndex, setCurrentIndex] = useState(0);
    const [loadedSlides, setLoadedSlides] = useState(() => new Set([0]));
    const autoplayRef = useRef(null);
    const touchStartX = useRef(null);
    const touchEndX = useRef(null);

    const totalSlides = slidesData.length;

    const resetTimer = useCallback(() => {
        if (autoplayRef.current) {
            clearInterval(autoplayRef.current);
        }
        autoplayRef.current = setInterval(() => {
            setCurrentIndex((prev) => (prev + 1) % totalSlides);
        }, AUTOPLAY_INTERVAL);
    }, [totalSlides]);

    const goToNext = useCallback(() => {
        setCurrentIndex((prev) => (prev + 1) % totalSlides);
        resetTimer();
    }, [totalSlides, resetTimer]);

    const goToPrev = useCallback(() => {
        setCurrentIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
        resetTimer();
    }, [totalSlides, resetTimer]);

    const goToSlide = (index) => {
        setCurrentIndex(index);
        resetTimer();
    };

    // Defer downloading off-screen hero slides until active or shortly before transition
    useEffect(() => {
        setLoadedSlides((prev) => {
            if (prev.has(currentIndex)) return prev;
            const next = new Set(prev);
            next.add(currentIndex);
            return next;
        });
    }, [currentIndex]);

    // Autoplay logic
    useEffect(() => {
        resetTimer();
        return () => {
            if (autoplayRef.current) clearInterval(autoplayRef.current);
        };
    }, [resetTimer]);

    // Touch handlers for mobile swipe
    const handleTouchStart = (e) => {
        touchStartX.current = e.touches[0].clientX;
    };

    const handleTouchMove = (e) => {
        touchEndX.current = e.touches[0].clientX;
    };

    const handleTouchEnd = () => {
        if (touchStartX.current !== null && touchEndX.current !== null) {
            const diff = touchStartX.current - touchEndX.current;
            if (Math.abs(diff) > 50) {
                if (diff > 0) {
                    goToNext();
                } else {
                    goToPrev();
                }
            }
        }
        touchStartX.current = null;
        touchEndX.current = null;
    };

    // Keyboard navigation
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'ArrowLeft') {
                goToPrev();
            } else if (e.key === 'ArrowRight') {
                goToNext();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [goToNext, goToPrev]);

    return (
        <div className="w-full">
            <section
                className="relative w-full overflow-hidden bg-[#270545] select-none"
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
            >
                {/* Full-width responsive banner: full-width proportional on mobile, full width + 80vh on desktop */}
                <div className="relative w-full aspect-[2/1] sm:aspect-[1920/700] md:aspect-auto md:h-[80vh]">
                    {slidesData.map((slide, idx) => {
                        const isActive = idx === currentIndex;
                        const slideAlt = t(slide.altKey);
                        return (
                            <Link
                                key={slide.id}
                                href={slide.link}
                                aria-label={slideAlt}
                                aria-hidden={!isActive}
                                tabIndex={isActive ? 0 : -1}
                                className={`block absolute inset-0 w-full h-full transition-opacity duration-500 ease-in-out ${isActive
                                        ? "z-10 opacity-100"
                                        : "z-0 opacity-0 pointer-events-none"
                                    }`}
                            >
                                {/* Full-width 2:1 image filling the entire banner edge-to-edge */}
                                {(isActive || loadedSlides.has(idx)) ? (
                                    <picture className="block w-full h-full">
                                        {slide.webp && <source srcSet={slide.webp} type="image/webp" />}
                                        <Image
                                            src={slide.image}
                                            alt={slideAlt}
                                            width={1920}
                                            height={700}
                                            loading={slide.id === 1 ? "eager" : "lazy"}
                                            decoding={slide.id === 1 ? "sync" : "async"}
                                            fetchPriority={slide.id === 1 ? "high" : "low"}
                                            className="w-full h-full object-fill block"
                                        />
                                    </picture>
                                ) : null}
                                {/* Subtle gradient overlay */}
                                <div className="absolute inset-0 z-10 bg-gradient-to-t from-black/25 via-transparent to-black/10 pointer-events-none" />
                            </Link>
                        );
                    })}
                </div>

                {/* Navigation arrows (hidden on small mobile so words never get covered; swipe & dots work) */}
                <button
                    type="button"
                    className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 z-30 w-10 h-10 lg:w-11 lg:h-11 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur-md border border-white/25 text-white text-2xl items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
                    onClick={goToPrev}
                    aria-label={t("hero.previousSlide")}
                >
                    &#x2039;
                </button>
                <button
                    type="button"
                    className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 z-30 w-10 h-10 lg:w-11 lg:h-11 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur-md border border-white/25 text-white text-2xl items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
                    onClick={goToNext}
                    aria-label={t("hero.nextSlide")}
                >
                    &#x203A;
                </button>

                {/* Dots indicator: sits cleanly below banner on mobile so slide-2 contact strip is never covered; overlaid on sm+ */}
                <div className="flex justify-center py-2 bg-[#270545] sm:bg-transparent sm:py-0 sm:block">
                    <div className="sm:absolute sm:bottom-4 sm:left-1/2 sm:-translate-x-1/2 z-30 inline-flex items-center gap-1.5 sm:gap-2 bg-black/30 backdrop-blur-xs px-2.5 py-1 rounded-full">
                        {slidesData.map((_, idx) => (
                            <button
                                type="button"
                                key={idx}
                                className={`h-1.5 sm:h-2.5 rounded-full transition-all duration-300 cursor-pointer ${idx === currentIndex ? 'w-6 sm:w-8 bg-gold' : 'w-1.5 sm:w-2.5 bg-white/50 hover:bg-white/80'
                                    }`}
                                onClick={() => goToSlide(idx)}
                                aria-label={t("hero.goToSlide", { index: idx + 1 })}
                            />
                        ))}
                    </div>
                </div>
            </section>
        </div>
    );
};

export default HeroSlideshow;