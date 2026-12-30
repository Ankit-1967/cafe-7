import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { FreeMode, Mousewheel } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/free-mode';
import { useCafe } from '../../context/CafeContext';
import { resolveAssetUrl } from '../../utils/geoUtils';
import * as THREE from 'three';
import {
  Sparkles,
  Flame,
  Clock,
  Plus,
  Minus,
  Check,
  Eye,
  Utensils
} from 'lucide-react';

const CATEGORY_3D_META = {
  pizza: {
    label: 'Artisan Stone Pizza',
    fallbackImg: './images/3d_pizza_real.jpg',
    prepTime: '15-18 mins',
    calories: '620 kcal',
    highlight: 'Hand-Stretched Stone Crust',
  },
  burgers: {
    label: 'Gourmet Burgers',
    fallbackImg: './images/3d_burger_real.jpg',
    prepTime: '12-14 mins',
    calories: '520 kcal',
    highlight: 'Toasted Brioche & Signature Sauce',
  },
  coffee: {
    label: 'Artisan Specialty Coffee',
    fallbackImg: './images/3d_coffee_real.jpg',
    prepTime: '5-7 mins',
    calories: '185 kcal',
    highlight: 'Fresh Roasted Espresso Brew',
  },
  shakes: {
    label: 'Signature Coolers & Shakes',
    fallbackImg: './images/3d_shake_real.jpg',
    prepTime: '6-8 mins',
    calories: '420 kcal',
    highlight: 'Thick Creamy Blended Serve',
  },
  beverages: {
    label: 'Coolers & Beverages',
    fallbackImg: './images/3d_shake_real.jpg',
    prepTime: '5-7 mins',
    calories: '160 kcal',
    highlight: 'Chilled Fresh Craft',
  },
  combos: {
    label: 'Cafe 7 Feast Combos',
    fallbackImg: './images/banner_offer_feast_hd.jpg',
    prepTime: '14-18 mins',
    calories: '750 kcal',
    highlight: 'Curated Value Combo',
  },
  default: {
    label: 'Cafe Seven Special',
    fallbackImg: './images/3d_burger_real.jpg',
    prepTime: '10-15 mins',
    calories: '420 kcal',
    highlight: 'Freshly Prepared on Order',
  },
};

const REAL_3D_ITEMS = [
  {
    id: 'BUR-01',
    name: 'Cafe 7 Monster Tower Burger',
    category: 'Gourmet Burgers',
    price: 169,
    image: './images/3d_burger_real.jpg',
    tag: 'Double Crispy Patty • Melted Cheddar',
    desc: 'Crafted with double crispy smash patties, house-smoked crimson chili relish, molten cheddar flow, and caramelized sweet onions on a toasted golden brioche bun.',
    badge: 'Real 3D Signature Smash',
    prepTime: '12-14 mins',
    highlight: 'House Secret Red Glaze',
    calories: '540 kcal'
  },
  {
    id: 'PIZ-01',
    name: 'Smoky Barbecue Farmhouse Pizza',
    category: 'Artisan Stone Pizza',
    price: 249,
    image: './images/3d_pizza_real.jpg',
    tag: 'Long Stretchy Mozzarella Pull',
    desc: 'Charred thin crust baked at 400°C stone heat. Loaded with smoky BBQ paneer, crisp bell peppers, sweet golden corn, and authentic slow-melted mozzarella cheese pull.',
    badge: 'Real 3D Stone-Baked',
    prepTime: '15-18 mins',
    highlight: 'Hand-Stretched 8-Inch Crust',
    calories: '680 kcal'
  },
  {
    id: 'COF-01',
    name: 'Signature Red Cloud Mocha',
    category: 'Artisan Specialty Coffee',
    price: 129,
    image: './images/3d_coffee_real.jpg',
    tag: 'Artisan Leaf Rosetta • Steaming Espresso',
    desc: 'Dark roast Arabica double shot extracted fresh, velvety steamed whole milk, dark cocoa infusion, and handcrafted leaf Rosetta latte art in our matte-black ceramic cup.',
    badge: 'Real 3D Artisan Brew',
    prepTime: '5-7 mins',
    highlight: '100% Arabica Roast',
    calories: '185 kcal'
  },
  {
    id: 'SHK-01',
    name: 'Nutella Brownie Overload Shake',
    category: 'Signature Coolers & Shakes',
    price: 159,
    image: './images/3d_shake_real.jpg',
    tag: 'Whipped Belgian Chocolate & Fudge',
    desc: 'Thick blended Belgian dark chocolate, melted Nutella swirl, fresh dairy cream top, chewy dark chocolate fudge brownie chunk, and crunchy chocolate rolled wafer.',
    badge: 'Real 3D Dessert Shake',
    prepTime: '8-10 mins',
    highlight: 'Fresh Fudge Brownie',
    calories: '490 kcal'
  }
];

function formatKcalText(rawPart) {
  const cleaned = String(rawPart || '').trim();
  if (!cleaned) return '';
  return /^\d+$/.test(cleaned) ? `${cleaned} kcal` : cleaned;
}

/**
 * Resolves per-variant Energy (kcal) from Sheet `240/420` or scales single/default kcal cleanly.
 */
function resolveVariantEnergy(caloriesValue, variants, selectedIdx) {
  const raw = String(caloriesValue || '').trim();
  const hasVariants = Array.isArray(variants) && variants.length > 0;

  if (raw.includes('/')) {
    const parts = raw
      .split('/')
      .map(formatKcalText)
      .filter(Boolean);
    if (parts.length > 0) {
      if (!hasVariants) return parts[0];
      return parts[Math.min(selectedIdx, parts.length - 1)] || parts[0];
    }
  }

  const singleText = formatKcalText(raw);
  if (!hasVariants) return singleText;

  const baseMatch = singleText.match(/\d+/);
  if (!baseMatch) return singleText;
  const baseNum = Number(baseMatch[0]);
  if (!Number.isFinite(baseNum) || baseNum <= 0) return singleText;

  const round10 = (n) => Math.max(50, Math.round(n / 10) * 10);
  if (variants.length === 2) {
    return selectedIdx === 0 ? `${round10(baseNum * 0.6)} kcal` : `${baseNum} kcal`;
  }
  if (variants.length >= 3) {
    if (selectedIdx === 0) return `${round10(baseNum * 0.7)} kcal`;
    if (selectedIdx === 1) return `${baseNum} kcal`;
    return `${round10(baseNum * 1.35)} kcal`;
  }
  return singleText;
}

function ShowcaseSlideContent({ item, index, total, cart, addToCart, updateQuantity, isStoreOpen }) {
  const [tilt, setTilt] = useState({ x: 0, y: 0, glareX: 50, glareY: 50 });
  const [isHovered, setIsHovered] = useState(false);
  const hasVariants = Array.isArray(item.variants) && item.variants.length > 0;
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);

  const selectedVariant = hasVariants ? (item.variants[selectedVariantIdx] || item.variants[0]) : null;
  const activePrice = selectedVariant ? selectedVariant.price : item.price;
  const activeCalories = resolveVariantEnergy(item.calories, item.variants, selectedVariantIdx);
  const activeCartId = selectedVariant ? `${item.id}__${selectedVariant.label}` : item.id;
  const activeCartName = selectedVariant ? `${item.name} (${selectedVariant.label})` : item.name;

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    setTilt({
      x: ((y - centerY) / centerY) * -12,
      y: ((x - centerX) / centerX) * 12,
      glareX: (x / rect.width) * 100,
      glareY: (y / rect.height) * 100,
    });
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setTilt({ x: 0, y: 0, glareX: 50, glareY: 50 });
  };

  const cartItem = cart.find((i) => i.id === activeCartId);
  const quantity = cartItem ? cartItem.quantity : 0;
  const fallbackImg = item.fallbackImg || './images/3d_burger_real.jpg';

  const handleAdd = () => {
    addToCart({
      ...item,
      id: activeCartId,
      name: activeCartName,
      price: activePrice,
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center py-1">
      {/* Left: 3D Perspective Interactive Visual (7 cols) */}
      <div className="lg:col-span-7 flex justify-center perspective-[1200px]">
        <div
          onMouseMove={handleMouseMove}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={handleMouseLeave}
          style={{
            transform: isHovered
              ? `perspective(1200px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) scale3d(1.02, 1.02, 1.02)`
              : 'perspective(1200px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)',
            transition: isHovered ? 'transform 0.1s ease-out' : 'transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1)',
            transformStyle: 'preserve-3d'
          }}
          className="relative w-full max-w-xl rounded-3xl overflow-hidden bg-gradient-to-br from-[#1c1815] via-[#14110f] to-[#0d0b0a] border border-amber-900/20 p-3.5 sm:p-6 shadow-2xl group select-none"
        >
          {/* Dynamic Specular Glare Overlay */}
          <div
            className="absolute inset-0 pointer-events-none rounded-3xl transition-opacity duration-300"
            style={{
              background: `radial-gradient(circle 350px at ${tilt.glareX}% ${tilt.glareY}%, rgba(251, 191, 36, 0.12), transparent 80%)`,
              opacity: isHovered ? 1 : 0
            }}
          />

          {/* Glowing Accent Ring behind the item */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 rounded-full bg-gradient-to-tr from-amber-500/20 to-rose-600/15 blur-3xl pointer-events-none" />

          {/* Floating 3D Badge */}
          <div
            style={{ transform: 'translateZ(30px)' }}
            className="absolute top-5 left-5 sm:top-6 sm:left-6 z-20 flex items-center gap-2 px-3 py-1 rounded-full bg-black/80 backdrop-blur-md border border-amber-500/30 text-[11px] sm:text-xs font-bold text-amber-300 shadow-lg"
          >
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span>{item.badge}</span>
          </div>

          {/* Photorealistic 3D Image with Depth */}
          <div
            style={{ transform: 'translateZ(20px)' }}
            className="relative aspect-square w-full rounded-2xl overflow-hidden bg-black/60 border border-white/5 shadow-inner"
          >
            <img
              src={resolveAssetUrl(item.image || fallbackImg)}
              alt={item.name}
              width={600}
              height={600}
              loading={index === 0 ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
              onError={(e) => {
                const resolvedFallback = new URL(fallbackImg, window.location.href).href;
                if (e.currentTarget.src !== resolvedFallback) {
                  e.currentTarget.src = fallbackImg;
                }
              }}
              className="w-full h-full object-cover object-center filter brightness-100 contrast-105 group-hover:scale-105 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />

            {/* Bottom Tag */}
            <div className="absolute bottom-3 sm:bottom-4 left-3 right-3 text-center">
              <span className="inline-block text-[11px] sm:text-xs font-bold text-stone-200 bg-black/75 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10">
                {item.tag}
              </span>
            </div>
          </div>

          {/* 3D Interaction Hint */}
          <div
            style={{ transform: 'translateZ(25px)' }}
            className="mt-3 flex items-center justify-between text-[11px] text-stone-400 px-1"
          >
            <span className="flex items-center gap-1">
              <Eye className="w-3.5 h-3.5 text-amber-400" />
              Swipe or drag to browse • Hover for 3D
            </span>
            <span className="text-stone-500 font-mono">
              {index + 1} / {total}
            </span>
          </div>
        </div>
      </div>

      {/* Right: Dish Specs, Story & Direct Cart Action (5 cols) */}
      <div className="lg:col-span-5 space-y-5 sm:space-y-6">
        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
            {item.category}
          </span>
          <h3 className="font-display font-black text-2xl sm:text-3xl text-white tracking-tight">
            {item.name}
          </h3>
          <p className="text-xs sm:text-sm text-stone-300 leading-relaxed pt-1">
            {item.desc}
          </p>
        </div>

        {/* Quick Metrics */}
        <div className="grid grid-cols-3 gap-2 sm:gap-2.5 pt-1">
          <div className="p-2.5 sm:p-3 rounded-2xl bg-white/[0.03] border border-white/5">
            <span className="text-[10px] text-stone-400 block">Prep Time</span>
            <span className="text-[11px] sm:text-xs font-bold text-white flex items-center gap-1 mt-0.5">
              <Clock className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
              <span className="truncate">{item.prepTime}</span>
            </span>
          </div>

          <div className="p-2.5 sm:p-3 rounded-2xl bg-white/[0.03] border border-white/5">
            <span className="text-[10px] text-stone-400 block">Energy</span>
            <span className="text-[11px] sm:text-xs font-bold text-white flex items-center gap-1 mt-0.5">
              <Flame className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
              <span className="truncate">{activeCalories}</span>
            </span>
          </div>

          <div className="p-2.5 sm:p-3 rounded-2xl bg-white/[0.03] border border-white/5">
            <span className="text-[10px] text-stone-400 block">Quality</span>
            <span className="text-[11px] sm:text-xs font-bold text-emerald-400 flex items-center gap-1 mt-0.5">
              <Check className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="truncate">{item.quality || 'Artisan Fresh'}</span>
            </span>
          </div>
        </div>

        {/* Special Chef Note */}
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3">
          <Utensils className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <div className="text-xs">
            <span className="font-bold text-white">Chef's Signature Touch: </span>
            <span className="text-stone-300">{item.highlight}</span>
          </div>
        </div>

        {/* Variants Selector (when item has Half/Full or S/M/L in Sheet) */}
        {hasVariants && (
          <div className="flex flex-wrap gap-2">
            {item.variants.map((v, idx) => (
              <button
                key={v.label}
                type="button"
                onClick={() => setSelectedVariantIdx(idx)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${selectedVariantIdx === idx
                  ? 'bg-amber-500 text-black border-amber-400 shadow-warm-amber'
                  : 'bg-white/5 text-stone-300 border-white/10 hover:border-amber-500/40'
                  }`}
              >
                {v.label} - ₹{v.price}
              </button>
            ))}
          </div>
        )}

        {/* Cart Controls for Active 3D Item */}
        <div className="pt-1 flex items-center gap-4">
          {quantity > 0 ? (
            <div className="flex items-center gap-3 bg-amber-500/20 border border-amber-500/50 rounded-2xl p-1.5 text-white font-bold">
              <button
                onClick={() => updateQuantity(activeCartId, -1)}
                className="w-9 h-9 rounded-xl bg-amber-500 hover:bg-amber-600 text-black flex items-center justify-center transition-colors active:scale-90"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-2 text-base font-black w-6 text-center text-amber-300">
                {quantity}
              </span>
              <button
                onClick={() => updateQuantity(activeCartId, 1)}
                className="w-9 h-9 rounded-xl bg-amber-500 hover:bg-amber-600 text-black flex items-center justify-center transition-colors active:scale-90"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={handleAdd}
              disabled={!isStoreOpen}
              className={`w-full sm:w-auto justify-center px-5 sm:px-7 py-3.5 sm:py-4 rounded-2xl font-black text-sm flex items-center gap-2.5 transition-all active:scale-95 shadow-warm-amber ${isStoreOpen
                ? 'bg-gradient-to-r from-amber-500 via-amber-600 to-rose-600 hover:opacity-95 text-white'
                : 'bg-white/5 text-stone-500 cursor-not-allowed'
                }`}
            >
              <Plus className="w-4 h-4" />
              <span>
                Add {selectedVariant ? `${selectedVariant.label} ` : ''}to Order (₹{activePrice})
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Real3DShowcase() {
  const { menuItems, cart, addToCart, updateQuantity, isStoreOpen } = useCafe();
  const [activeIdx, setActiveIdx] = useState(0);
  const showcaseSwiperRef = useRef(null);
  const canvasRef = useRef(null);

  // Sync 3D Signature Creations from Google Sheet Menu tab:
  // - If any available items have `is_3d = TRUE`, show those exact curated items
  // - Otherwise automatically show all available `is_bestseller = TRUE` items
  // - Falls back to built-in REAL_3D_ITEMS when Sheet has neither
  const showcaseItems = useMemo(() => {
    const available = (Array.isArray(menuItems) ? menuItems : []).filter(
      (item) => item && item.isAvailable !== false
    );
    const flagged3D = available.filter((item) => item.is3D === true);
    const selected =
      flagged3D.length > 0
        ? flagged3D
        : available.filter((item) => item.isBestseller === true);

    if (selected.length === 0) {
      return REAL_3D_ITEMS;
    }

    const legacyById = new Map(REAL_3D_ITEMS.map((it) => [it.id, it]));

    return selected.map((item) => {
      const catKey = String(item.category || '').toLowerCase();
      const meta = CATEGORY_3D_META[catKey] || CATEGORY_3D_META.default;
      const legacy = legacyById.get(item.id);
      const hasVariants = Array.isArray(item.variants) && item.variants.length > 0;

      return {
        ...item,
        category: legacy?.category || meta.label || item.category.toUpperCase(),
        desc: item.description || legacy?.desc || 'Freshly handcrafted at Cafe Seven, Amb.',
        image: item.image || legacy?.image || meta.fallbackImg,
        fallbackImg: legacy?.image || meta.fallbackImg,
        badge: item.is3D ? 'Real 3D Signature' : 'Bestseller • 3D View',
        tag:
          legacy?.tag ||
          (hasVariants
            ? item.variants.map((v) => `${v.label} - ₹${v.price}`).join(' | ')
            : 'Chef Special • Freshly Prepared'),
        prepTime: item.prepTime || legacy?.prepTime || meta.prepTime,
        calories: item.calories || legacy?.calories || meta.calories,
        quality: item.quality || legacy?.quality || 'Artisan Fresh',
        highlight: item.highlight || legacy?.highlight || meta.highlight,
      };
    });
  }, [menuItems]);

  const slidesKey = showcaseItems.map((i) => i.id).join('|');
  const canLoop = showcaseItems.length > 1;

  useEffect(() => {
    if (activeIdx >= showcaseItems.length) {
      setActiveIdx(0);
    }
  }, [activeIdx, showcaseItems.length]);

  // Background Three.js Particle Canvas
  useEffect(() => {
    const container = canvasRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, container.clientWidth / container.clientHeight, 0.1, 100);
    camera.position.z = 5;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const particleCount = 65;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const speeds = [];

    const color1 = new THREE.Color(0xf59e0b);
    const color2 = new THREE.Color(0xe11d48);

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 10;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 5;

      const mixed = color1.clone().lerp(color2, Math.random());
      colors[i * 3] = mixed.r;
      colors[i * 3 + 1] = mixed.g;
      colors[i * 3 + 2] = mixed.b;

      speeds.push({
        y: 0.003 + Math.random() * 0.006,
        x: (Math.random() - 0.5) * 0.003,
      });
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 0.07,
      vertexColors: true,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
    });

    const particles = new THREE.Points(geometry, material);
    scene.add(particles);

    let animationId;
    const animate = () => {
      animationId = requestAnimationFrame(animate);
      const pos = geometry.attributes.position;
      for (let i = 0; i < particleCount; i++) {
        let y = pos.getY(i) + speeds[i].y;
        let x = pos.getX(i) + speeds[i].x;
        if (y > 4) y = -4;
        if (x > 5) x = -5;
        if (x < -5) x = 5;
        pos.setY(i, y);
        pos.setX(i, x);
      }
      pos.needsUpdate = true;
      particles.rotation.y += 0.001;
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationId);
      if (renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <section className="relative py-10 sm:py-14 px-4 sm:px-6 max-w-7xl mx-auto overflow-hidden">
      {/* Background Subtle Three.js Atmosphere */}
      <div ref={canvasRef} className="absolute inset-0 pointer-events-none -z-10" />

      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-10">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-xs font-bold text-amber-400 uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Interactive 3D Experience</span>
          </div>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-white tracking-tight">
            Real 3D Signature Creations
          </h2>
          <p className="text-xs sm:text-sm text-stone-400 mt-1 max-w-xl">
            Swipe or drag through our bestselling dishes in realistic 3D perspective.
          </p>
        </div>

        {/* 3D Item Selectors (Swiper FreeMode Tabs) */}
        <div className="w-full md:w-auto max-w-full">
          <Swiper
            modules={[FreeMode, Mousewheel]}
            slidesPerView="auto"
            spaceBetween={8}
            freeMode={true}
            grabCursor={true}
            simulateTouch={true}
            mousewheel={{ enabled: true, forceToAxis: true, releaseOnEdges: true }}
            className="py-1"
          >
            {showcaseItems.map((item, idx) => (
              <SwiperSlide key={item.id} className="!w-auto">
                <button
                  type="button"
                  onClick={() =>
                    canLoop
                      ? showcaseSwiperRef.current?.slideToLoop(idx)
                      : showcaseSwiperRef.current?.slideTo(idx)
                  }
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all whitespace-nowrap ${activeIdx === idx
                    ? 'bg-gradient-to-r from-amber-500 to-rose-600 text-white shadow-warm-amber'
                    : 'bg-white/5 hover:bg-white/10 text-stone-400 hover:text-white border border-white/5'
                    }`}
                >
                  <span>{item.name}</span>
                </button>
              </SwiperSlide>
            ))}
          </Swiper>
        </div>
      </div>

      {/* Main 3D Showcase Swiper (Loop Drag-Wrap + Laptop Touchpad Swipe Enabled) */}
      <Swiper
        key={slidesKey}
        modules={[Mousewheel]}
        loop={canLoop}
        grabCursor={true}
        simulateTouch={true}
        touchStartPreventDefault={false}
        mousewheel={{ enabled: true, forceToAxis: true, releaseOnEdges: true, thresholdDelta: 15, thresholdTime: 250 }}
        spaceBetween={24}
        speed={550}
        onSwiper={(swiper) => {
          showcaseSwiperRef.current = swiper;
        }}
        onSlideChange={(swiper) => setActiveIdx(swiper.realIndex)}
      >
        {showcaseItems.map((item, idx) => (
          <SwiperSlide key={item.id}>
            <ShowcaseSlideContent
              item={item}
              index={idx}
              total={showcaseItems.length}
              cart={cart}
              addToCart={addToCart}
              updateQuantity={updateQuantity}
              isStoreOpen={isStoreOpen}
            />
          </SwiperSlide>
        ))}
      </Swiper>
    </section>
  );
}
