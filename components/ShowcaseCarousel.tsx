import React, { useRef, useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { sortByCardOrder, CardOrders, CardOrderSection } from '../utils/cardOrderUtils';
import { ServiceItem, PressOnItem, InventoryItem, PromoDesign } from '../types';
import { Sparkles, ChevronLeft, ChevronRight, ArrowUpRight } from 'lucide-react';
import { handleImageError, resolveImageUrl, IMAGE_FALLBACK_DATA_URI, getAssignedAistudioImage } from '../utils/imageUtils';

export type ShowcaseItemType = 'service' | 'press_on' | 'inventory' | 'promo';

export interface ShowcaseCardData {
  id: string;
  type: ShowcaseItemType;
  title: string;
  categoryLabel: string;
  image: string;
  originalItem: ServiceItem | PressOnItem | InventoryItem | PromoDesign;
}

const CARD_ORDER_SECTION: Record<ShowcaseItemType, CardOrderSection> = {
  service: 'services',
  press_on: 'pressOn',
  inventory: 'inventory',
  promo: 'promos',
};

/** Mezcla Fisher-Yates. Se ejecuta únicamente en el cliente. */
function shuffleArray<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Mezcla el orden de las categorías y de sus ítems, y los intercala tipo round-robin.
 *  Si el Admin guardó un orden para esa sección, se respeta dentro de la categoría. */
function buildInterleavedItems(cards: ShowcaseCardData[], cardOrders: CardOrders): ShowcaseCardData[] {
  const categoryOrder: ShowcaseItemType[] = ['service', 'inventory', 'promo', 'press_on'];
  const grouped: Record<ShowcaseItemType, ShowcaseCardData[]> = {
    service: [],
    inventory: [],
    promo: [],
    press_on: [],
  };

  cards.forEach((card) => {
    if (grouped[card.type]) grouped[card.type].push(card);
  });

  const shuffledGroups = shuffleArray(categoryOrder).map((type) =>
    cardOrders?.[CARD_ORDER_SECTION[type]]?.length > 0 ? grouped[type] : shuffleArray(grouped[type])
  );
  const result: ShowcaseCardData[] = [];

  for (let index = 0; result.length < cards.length; index++) {
    let added = false;
    for (const group of shuffledGroups) {
      if (index < group.length) {
        result.push(group[index]);
        added = true;
      }
    }
    if (!added) break;
  }

  return result;
}

export const ShowcaseCarousel: React.FC = () => {
  const {
    servicesCatalog,
    pressOnCatalog,
    inventoryList,
    promoDesigns,
    openBooking,
    openPressOnModal,
    setSelectedPromoForDetails,
    openPromoPressOnModal,
    setIsStoreModalOpen,
    cardOrders,
  } = useApp();

  const containerRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const isDraggingRef = useRef(false);
  const isInertiaRef = useRef(false);
  const isHoveredRef = useRef(false);
  const smoothScrollUntilRef = useRef(0);

  const dragStateRef = useRef({
    startX: 0,
    startY: 0,
    startScrollLeft: 0,
    lastX: 0,
    lastTime: 0,
    velocity: 0,
    totalDistance: 0,
    axisLock: '' as '' | 'x' | 'y',
    pointerId: -1,
  });
  const dragDistanceRef = useRef(0);
  const inertiaFrameRef = useRef<number | null>(null);

  const stopInertia = () => {
    if (inertiaFrameRef.current !== null) {
      cancelAnimationFrame(inertiaFrameRef.current);
      inertiaFrameRef.current = null;
    }
    isInertiaRef.current = false;
  };

  useEffect(() => {
    isHoveredRef.current = isHovered;
  }, [isHovered]);

  useEffect(() => {
    return () => {
      if (inertiaFrameRef.current !== null) cancelAnimationFrame(inertiaFrameRef.current);
    };
  }, []);

  // Collect all items configured to be featured in the carousel (orden determinista inicial)
  const buildFeaturedCards = (): ShowcaseCardData[] => {
    const cards: ShowcaseCardData[] = [];

    // 0. Featured Promo Designs (CARRUSEL ON in Admin Panel)
    sortByCardOrder(promoDesigns.filter((d) => d.active !== false && d.featured === true), 'promos', cardOrders)
      .forEach((d) => {
        const isPressOn = d.category === 'press_on' || d.collection?.toLowerCase().includes('press on');
        cards.push({
          id: `promo-${d.id}`,
          type: 'promo',
          title: d.title,
          categoryLabel: isPressOn ? 'PRESS ON PROMO' : (d.collection ? d.collection.toUpperCase() : 'SISTEMA PROMO'),
          image: d.image,
          originalItem: d,
        });
      });

    // 1. Featured Services
    sortByCardOrder(servicesCatalog.filter((s) => s.active !== false && s.featuredInCarousel !== false), 'services', cardOrders)
      .forEach((s) => {
        cards.push({
          id: `srv-${s.id}`,
          type: 'service',
          title: s.title,
          categoryLabel: s.tag ? s.tag.toUpperCase() : 'SERVICIO SALÓN',
          image: s.image,
          originalItem: s,
        });
      });

    // 2. Featured Press On Sets
    sortByCardOrder(pressOnCatalog.filter((p) => p.featuredInCarousel !== false), 'pressOn', cardOrders)
      .forEach((p) => {
        cards.push({
          id: `po-${p.id}`,
          type: 'press_on',
          title: p.name,
          categoryLabel: `PRESS ON · ${p.defaultTip.toUpperCase()}`,
          image: p.image,
          originalItem: p,
        });
      });

    // 3. Featured Inventory Items (Tienda / Cuidado & Bienestar)
    sortByCardOrder(inventoryList.filter((i) => i.active !== false && (i.stock ?? 0) > 0 && i.featuredInCarousel !== false), 'inventory', cardOrders)
      .forEach((i) => {
        cards.push({
          id: `inv-${i.id}`,
          type: 'inventory',
          title: i.name,
          categoryLabel: 'CUIDADO & SPA',
          image: i.image,
          originalItem: i,
        });
      });

    return cards;
  };

  const baseCards = buildFeaturedCards();
  const baseSignature = baseCards.map((card) => card.id).join('|');

  // El orden aleatorio se genera solo en el cliente tras el montaje, evitando
  // cualquier hydration mismatch entre el render del servidor y del navegador.
  const [carouselState, setCarouselState] = useState<{
    signature: string;
    items: ShowcaseCardData[];
  } | null>(null);

  useEffect(() => {
    const cards = buildFeaturedCards();
    setCarouselState({
      signature: cards.map((card) => card.id).join('|'),
      items: buildInterleavedItems(cards, cardOrders),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseSignature]);

  const activeItems = carouselState?.signature === baseSignature ? carouselState.items : baseCards;

  // Triple items for continuous infinite scroll loop
  const displayItems = activeItems.length > 0 ? [...activeItems, ...activeItems, ...activeItems] : [];

  // iOS/Safari: evita que el scroll vertical de la página compita con el arrastre horizontal.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onTouchMove = (e: TouchEvent) => {
      if (isDraggingRef.current && dragStateRef.current.axisLock === 'x') {
        e.preventDefault();
      }
    };
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => el.removeEventListener('touchmove', onTouchMove);
  }, [displayItems.length]);

  // Handle card click according to item type
  const handleCardClick = (card: ShowcaseCardData) => {
    const moved = dragDistanceRef.current;
    dragDistanceRef.current = 0;
    if (moved >= 6) {
      return;
    }

    if (card.type === 'promo') {
      const promo = card.originalItem as PromoDesign;
      const isPressOn = promo.category === 'press_on' || promo.collection?.toLowerCase().includes('press on');
      if (isPressOn) {
        openPromoPressOnModal(promo);
      } else {
        setSelectedPromoForDetails(promo);
      }
    } else if (card.type === 'service') {
      const srv = card.originalItem as ServiceItem;
      if (srv.id === 'retiro_sistema') {
        openBooking('removal');
      } else if (srv.id === 'acrilicas') {
        openBooking('custom', undefined, 'acrilicas');
      } else {
        openBooking('custom', undefined, srv.id);
      }
    } else if (card.type === 'press_on') {
      const po = card.originalItem as PressOnItem;
      const idx = pressOnCatalog.findIndex((p) => p.id === po.id);
      openPressOnModal('catalog', idx >= 0 ? idx : 0, 1);
    } else if (card.type === 'inventory') {
      // Abrir directamente el catálogo/tienda web (sin WhatsApp)
      setIsStoreModalOpen(true);
    }
  };

  const normalizeLoop = (container: HTMLDivElement) => {
    const oneThird = container.scrollWidth / 3;
    if (oneThird <= 0) return;
    if (container.scrollLeft >= oneThird * 2) {
      container.scrollLeft -= oneThird;
    } else if (container.scrollLeft <= oneThird * 0.5) {
      container.scrollLeft += oneThird;
    }
  };

  const startInertia = (initialVelocity: number) => {
    const container = containerRef.current;
    if (!container) return;
    stopInertia();

    let velocity = initialVelocity;
    if (Math.abs(velocity) < 0.015) return;

    isInertiaRef.current = true;
    const minVelocity = 0.015;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const el = containerRef.current;
      if (!el) {
        isInertiaRef.current = false;
        inertiaFrameRef.current = null;
        return;
      }
      const dt = Math.min(ts - lastTs, 48);
      lastTs = ts;
      el.scrollLeft -= velocity * dt;
      normalizeLoop(el);
      velocity *= Math.pow(0.94, dt / 16);
      if (Math.abs(velocity) < minVelocity) {
        isInertiaRef.current = false;
        inertiaFrameRef.current = null;
        return;
      }
      inertiaFrameRef.current = requestAnimationFrame(step);
    };

    inertiaFrameRef.current = requestAnimationFrame(step);
  };

  // Continuous auto-scroll animation frame (paused on hover/drag/inertia/smooth-scroll)
  useEffect(() => {
    const container = containerRef.current;
    if (!container || displayItems.length === 0) return;

    let animationFrameId: number;
    let lastTs = performance.now();
    const pixelsPerSecond = 32;

    const animate = (ts: number) => {
      const el = containerRef.current;
      const dt = Math.min(ts - lastTs, 48);
      lastTs = ts;
      if (
        el &&
        !isDraggingRef.current &&
        !isInertiaRef.current &&
        ts >= smoothScrollUntilRef.current
      ) {
        el.scrollLeft += (pixelsPerSecond * dt) / 1000;
        normalizeLoop(el);
      }
      animationFrameId = requestAnimationFrame(animate);
    };

    animationFrameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrameId);
  }, [displayItems.length]);

  // Initial scroll position to the middle third for smooth bidirectional wrapping
  useEffect(() => {
    const container = containerRef.current;
    if (container && container.scrollWidth > 0) {
      const oneThird = container.scrollWidth / 3;
      if (oneThird > 0 && container.scrollLeft < oneThird * 0.5) {
        container.scrollLeft = oneThird;
      }
    }
  }, [displayItems.length]);

  const beginDrag = (clientX: number, clientY: number, pointerId = -1) => {
    const container = containerRef.current;
    if (!container) return;
    stopInertia();
    smoothScrollUntilRef.current = 0;
    isDraggingRef.current = true;
    setIsDragging(true);
    dragDistanceRef.current = 0;
    dragStateRef.current = {
      startX: clientX,
      startY: clientY,
      startScrollLeft: container.scrollLeft,
      lastX: clientX,
      lastTime: performance.now(),
      velocity: 0,
      totalDistance: 0,
      axisLock: '',
      pointerId,
    };
  };

  const moveDrag = (clientX: number, clientY: number) => {
    const container = containerRef.current;
    if (!container || !isDraggingRef.current) return;
    const now = performance.now();
    const state = dragStateRef.current;
    const deltaX = clientX - state.startX;
    const deltaY = clientY - state.startY;

    if (!state.axisLock) {
      const absX = Math.abs(deltaX);
      const absY = Math.abs(deltaY);
      if (absX < 3 && absY < 3) return;
      if (absY > absX * 1.15) {
        state.axisLock = 'y';
        isDraggingRef.current = false;
        setIsDragging(false);
        dragDistanceRef.current = 0;
        return;
      }
      state.axisLock = 'x';
    }

    if (state.axisLock === 'y') return;

    const walk = deltaX;
    container.scrollLeft = state.startScrollLeft - walk;

    const dt = Math.max(now - state.lastTime, 1);
    const instantVelocity = (clientX - state.lastX) / dt;
    state.velocity = state.velocity * 0.8 + instantVelocity * 0.2;
    state.lastX = clientX;
    state.lastTime = now;
    state.totalDistance = Math.abs(deltaX);
    dragDistanceRef.current = state.totalDistance;

    normalizeLoop(container);
    const oneThird = container.scrollWidth / 3;
    if (oneThird > 0) {
      const expected = state.startScrollLeft - walk;
      const diff = container.scrollLeft - expected;
      if (Math.abs(diff) > 1) {
        state.startScrollLeft += diff;
      }
    }
  };

  const endDrag = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsDragging(false);
    const velocity = dragStateRef.current.velocity;
    if (dragStateRef.current.axisLock === 'x') {
      startInertia(velocity);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!containerRef.current) return;
    if (isDraggingRef.current) return;
    beginDrag(e.clientX, e.clientY, e.pointerId);
    try {
      containerRef.current.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if capture is not supported
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    if (dragStateRef.current.pointerId !== -1 && e.pointerId !== dragStateRef.current.pointerId) return;
    moveDrag(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current.pointerId !== -1 && e.pointerId !== dragStateRef.current.pointerId) return;
    if (containerRef.current?.hasPointerCapture(e.pointerId)) {
      try { containerRef.current.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    }
    endDrag();
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current.pointerId !== -1 && e.pointerId !== dragStateRef.current.pointerId) return;
    if (containerRef.current?.hasPointerCapture(e.pointerId)) {
      try { containerRef.current.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    }
    endDrag();
  };

  const handleLostPointerCapture = () => {
    if (isDraggingRef.current) endDrag();
  };

  const handleMouseEnter = () => {
    if (typeof window !== 'undefined' && window.matchMedia && !window.matchMedia('(hover: hover)').matches) return;
    isHoveredRef.current = true;
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    if (isDraggingRef.current) endDrag();
    isHoveredRef.current = false;
    setIsHovered(false);
  };

  // Manual smooth arrow scrolling buttons
  const scrollStep = (direction: 'left' | 'right') => {
    if (!containerRef.current) return;
    stopInertia();
    smoothScrollUntilRef.current = performance.now() + 450;
    const offset = direction === 'left' ? -320 : 320;
    containerRef.current.scrollBy({ left: offset, behavior: 'smooth' });
  };

  if (activeItems.length === 0) {
    return null;
  }

  return (
    <div className="mb-14 sm:mb-16">
      {/* Header clean and despejado */}
      <div className="mb-6 px-4 sm:px-2 max-w-3xl">
        <div className="flex items-center gap-1.5 sm:gap-2.5 mb-2 flex-nowrap">
          <span className="text-[11px] sm:text-sm text-[#D4AF37] drop-shadow-[0_0_6px_rgba(212,175,55,0.6)] leading-none select-none shrink-0">✦</span>
          <h2 className="text-[1.2rem] min-[390px]:text-[1.45rem] sm:text-[1.75rem] md:text-3xl font-['Cinzel'] font-bold text-[#5D3704] tracking-tight whitespace-nowrap leading-none">
            TENDENCIAS &amp; NAIL ART
          </h2>
          <span className="text-[11px] sm:text-sm text-[#D4AF37] drop-shadow-[0_0_6px_rgba(212,175,55,0.6)] leading-none select-none shrink-0">✦</span>
        </div>
        <p className="text-xs sm:text-sm font-['Marcellus'] text-[#7A6655] leading-relaxed">
          Explora nuestras últimas tendencias, sets exclusivos y el cuidado de tu belleza a un solo paso.<br />
          Selecciona tu estilo y permítenos engreírte.
        </p>
      </div>

      {/* Infinite Horizontal Carousel Track */}
      <div
        className="relative group/carousel overflow-hidden py-3"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        {/* Soft edge fade gradients */}
        <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-10 sm:w-16 bg-gradient-to-r from-[#FAF7F2] to-transparent z-20" />
        <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-10 sm:w-16 bg-gradient-to-l from-[#FAF7F2] to-transparent z-20" />

        <div
          ref={containerRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onLostPointerCapture={handleLostPointerCapture}
          className="flex gap-4 sm:gap-5 overflow-x-auto scrollbar-none select-none cursor-grab active:cursor-grabbing px-4 sm:px-6 py-2 [&::-webkit-scrollbar]:hidden"
          style={{
            overflowX: 'auto',
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
            WebkitOverflowScrolling: 'auto',
            touchAction: 'pan-y',
            overscrollBehaviorX: 'contain',
            scrollBehavior: 'auto',
            willChange: 'scroll-position',
          }}
        >
          {displayItems.map((card, index) => (
            <div
              key={`${card.id}-${index}`}
              onClick={() => handleCardClick(card)}
              className="relative w-[230px] sm:w-[260px] h-[330px] sm:h-[370px] shrink-0 rounded-3xl overflow-visible border-none bg-[#2A1810] shadow-[0_6px_18px_rgba(93,55,4,0.10)] hover:shadow-[0_0_18px_rgba(255,236,170,0.55),0_0_36px_rgba(212,175,55,0.45),0_12px_30px_rgba(212,175,55,0.20)] transition-shadow duration-500 ease-out cursor-pointer group flex flex-col justify-end"
            >
              {/* High-Resolution Photography (recorte propio para esquinas redondeadas) */}
              <div className="absolute inset-0 overflow-hidden rounded-3xl bg-[#2D1F16]">
                <img
                  src={resolveImageUrl(card.image) || getAssignedAistudioImage({ id: card.id, name: card.title, kind: card.kind === 'promo' ? 'promo' : (card.kind === 'presson' ? 'presson' : 'service') }) || IMAGE_FALLBACK_DATA_URI}
                  alt={card.title}
                  draggable={false}
                  data-aistudio-fallback={getAssignedAistudioImage({ id: card.id, name: card.title, kind: card.kind === 'promo' ? 'promo' : (card.kind === 'presson' ? 'presson' : 'service') }) || ''}
                  onError={(e) => handleImageError(e, getAssignedAistudioImage({ id: card.id, name: card.title, kind: card.kind === 'promo' ? 'promo' : (card.kind === 'presson' ? 'presson' : 'service') }) || IMAGE_FALLBACK_DATA_URI)}
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-110 filter brightness-[0.96] group-hover:brightness-100"
                  loading="lazy"
                />
                {/* Subtle top-to-bottom vignette for text legibility */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent group-hover:from-black/55 transition-colors duration-500" />
              </div>

              {/* Nombre directo sobre la imagen (sin recuadro, sin recorte) */}
              <div className="relative z-10 px-5 pb-7 pt-14 overflow-visible">
                <h3
                  className="font-['Great_Vibes'] text-white/95 text-[26px] sm:text-[30px] leading-[1.35] tracking-wide drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)] [text-shadow:0_0_10px_rgba(255,255,255,0.35),0_2px_8px_rgba(0,0,0,0.55)] overflow-visible"
                  title={card.title}
                >
                  {card.title}
                </h3>
              </div>
            </div>
          ))}
        </div>
      </div>


    </div>
  );
};
