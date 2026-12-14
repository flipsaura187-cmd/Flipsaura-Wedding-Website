'use client'
import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from '@/compat/Link';
import Image from '@/compat/Image';

const AUTOPLAY_INTERVAL = 5000;

const slidesData = [
    {
        id: 1,
        alt: "Beplanr is now Live in Bihar — Find and Book Trusted Wedding & Event Services across all Bihar Districts",
        link: "/categories/venues",
        image: "/images/hero/Beplanr%20Goes%20Live%20in%20Bihar.png",
    },
    {
        id: 2,
        alt: "Shaadi Hai? Search Karo. Book Karo. — 20+ Wedding & Events Services Category on Beplanr",
        link: "/#categories",
        image: "/images/hero/BEPLANR_billboard_6x4ft_phone_purple.jpg.jpeg",
    },
    {
        id: 3,
        alt: "Plan Your Dream Wedding in Bihar — Wedding Venues, Photography, Catering, Decor & More on Beplanr",
        link: "/categories/planning-decor",
        image: "/images/hero/Beplanr%20Bihar%20Wedding%20Celebration.png",
    },
];

const HeroSlideshow = () => {
    const [currentIndex, setCurrentIndex] = useState(0);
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
                        return (
                            <Link
                                key={slide.id}
                                href={slide.link}
                                aria-label={slide.alt}
                                aria-hidden={!isActive}
                                tabIndex={isActive ? 0 : -1}
                                className={`block absolute inset-0 w-full h-full transition-opacity duration-500 ease-in-out ${isActive
                                        ? "z-10 opacity-100"
                                        : "z-0 opacity-0 pointer-events-none"
                                    }`}
                            >
                                {/* Full-width image filling the entire banner edge-to-edge without cutting text */}
                                <Image
                                    src={slide.image}
                                    alt={slide.alt}
                                    width={1920}
                                    height={700}
                                    loading={slide.id === 1 ? "eager" : "lazy"}
                                    decoding={slide.id === 1 ? "sync" : "async"}
                                    fetchPriority={slide.id === 1 ? "high" : "low"}
                                    className="w-full h-full object-fill block"
                                />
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
                    aria-label="Previous slide"
                >
                    &#x2039;
                </button>
                <button
                    type="button"
                    className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 z-30 w-10 h-10 lg:w-11 lg:h-11 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur-md border border-white/25 text-white text-2xl items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
                    onClick={goToNext}
                    aria-label="Next slide"
                >
                    &#x203A;
                </button>

                {/* Dots indicator */}
                <div className="absolute bottom-2 sm:bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 sm:gap-2 bg-black/30 backdrop-blur-xs px-2.5 py-1 rounded-full">
                    {slidesData.map((_, idx) => (
                        <button
                            type="button"
                            key={idx}
                            className={`h-1.5 sm:h-2.5 rounded-full transition-all duration-300 cursor-pointer ${idx === currentIndex ? 'w-6 sm:w-8 bg-gold' : 'w-1.5 sm:w-2.5 bg-white/50 hover:bg-white/80'
                                }`}
                            onClick={() => goToSlide(idx)}
                            aria-label={`Go to slide ${idx + 1}`}
                        />
                    ))}
                </div>
            </section>
        </div>
    );
};

export default HeroSlideshow;