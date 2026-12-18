import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  Edit3,
  Flag,
  Heart,
  ImagePlus,
  MapPin,
  MessageCircle,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  Avatar,
  DemoNoticeBanner,
  ModalSheet,
  SmartImage,
  TopBar,
} from '../../components/shared/AppUI';
import {
  GeoPoint,
  JivlayMapMarker,
  JivlayOsmMapView,
  findNearestCityFromGps,
  findRegionByCity,
  haversineDistanceKm,
  resolveSellerApproxLocation,
} from '../../components/shared/JivlayMapEngine';
import {
  ASSET_IMAGES,
  formatRupiah,
  MARKET_CATEGORIES,
  MARKET_LOCATIONS,
} from '../../data/demoData';
import { pickText } from '../../i18n/translations';
import { useApp } from '../../state/AppContext';
import { MarketCondition, MarketProduct } from '../../types/jivlay';

interface EnrichedProduct extends MarketProduct {
  resolvedLat: number;
  resolvedLng: number;
  resolvedProvince: string;
  resolvedAreaLabel: string;
  computedDistanceKm: number;
  hasMapCoords: boolean;
}

function enrichProductWithApproxGeo(
  product: MarketProduct,
  sellerLocation: string | undefined,
  buyerOrigin: GeoPoint | null
): EnrichedProduct {
  const approx = resolveSellerApproxLocation(
    product.location || sellerLocation || 'Jakarta Selatan',
    product.sellerId,
    product.approxLat != null && product.approxLng != null
      ? { lat: product.approxLat, lng: product.approxLng }
      : undefined
  );
  const resolvedLat = approx.coords.lat;
  const resolvedLng = approx.coords.lng;
  const computedDistanceKm = buyerOrigin
    ? haversineDistanceKm(buyerOrigin, approx.coords)
    : product.distanceKm;

  return {
    ...product,
    resolvedLat,
    resolvedLng,
    resolvedProvince: product.province ?? approx.province,
    resolvedAreaLabel: product.approxAreaLabel ?? approx.areaLabel,
    computedDistanceKm,
    hasMapCoords: Number.isFinite(resolvedLat) && Number.isFinite(resolvedLng),
  };
}

/**
 * Large 4:5 vertical swipe photo gallery (1-5 photos), zero thumbnails, minimal 1/5 indicator.
 */
const VerticalProductSwipeGallery: React.FC<{
  images: string[];
  title: string;
  badgeSlot?: React.ReactNode;
}> = ({ images, title, badgeSlot }) => {
  const photos = useMemo(() => images.slice(0, 5), [images]);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const dragStateRef = useRef<{ active: boolean; startX: number; scrollStart: number }>({
    active: false,
    startX: 0,
    scrollStart: 0,
  });

  useEffect(() => {
    setActiveIdx(0);
    if (scrollerRef.current) {
      scrollerRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [photos.length, title]);

  const handleScroll = useCallback(() => {
    const el = scrollerRef.current;
    if (!el || el.clientWidth <= 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    const clamped = Math.max(0, Math.min(photos.length - 1, idx));
    if (clamped !== activeIdx) {
      setActiveIdx(clamped);
    }
  }, [activeIdx, photos.length]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || photos.length <= 1) return;
    const el = scrollerRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      scrollStart: el.scrollLeft,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return;
    const el = scrollerRef.current;
    if (!el) return;
    const delta = dragStateRef.current.startX - e.clientX;
    el.scrollLeft = dragStateRef.current.scrollStart + delta;
  };

  const handlePointerUp = () => {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    const el = scrollerRef.current;
    if (!el || el.clientWidth <= 0) return;
    const targetIdx = Math.max(
      0,
      Math.min(photos.length - 1, Math.round(el.scrollLeft / el.clientWidth))
    );
    el.scrollTo({ left: targetIdx * el.clientWidth, behavior: 'smooth' });
    setActiveIdx(targetIdx);
  };

  return (
    <div className="relative w-full aspect-[4/5] rounded-3xl overflow-hidden crystal-glass aurora-border-glow select-none">
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="w-full h-full flex overflow-x-auto snap-x snap-mandatory no-scrollbar touch-pan-x cursor-grab active:cursor-grabbing"
      >
        {photos.map((src, idx) => (
          <div
            key={`${src}-${idx}`}
            className="w-full h-full shrink-0 snap-center snap-always relative bg-[#0b0e24]"
          >
            <SmartImage
              src={src}
              alt={`${title} · Foto ${idx + 1}`}
              className="w-full h-full object-cover object-center pointer-events-none"
            />
          </div>
        ))}
      </div>

      {/* Minimal Photo Position Indicator e.g. 1/5 */}
      <div className="pointer-events-none absolute top-3.5 right-3.5 z-10 px-2.5 py-1 rounded-xl bg-black/60 backdrop-blur-md border border-white/15 font-mono-num text-xs font-semibold text-white">
        {activeIdx + 1}/{photos.length}
      </div>

      {badgeSlot}
    </div>
  );
};

const ProductGridCard: React.FC<{
  product: EnrichedProduct | MarketProduct;
  onOpen: () => void;
  onToggleFav: () => void;
}> = ({ product, onOpen, onToggleFav }) => {
  const dist =
    'computedDistanceKm' in product ? product.computedDistanceKm : product.distanceKm;
  return (
    <div className="rounded-2xl crystal-glass overflow-hidden flex flex-col group">
      <div className="relative aspect-[4/5] overflow-hidden">
        <button type="button" onClick={onOpen} className="w-full h-full block">
          <SmartImage
            src={product.images[0]}
            alt={product.title}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        </button>
        {product.images.length > 1 && (
          <span className="pointer-events-none absolute bottom-2 left-2 px-2 py-0.5 rounded-lg bg-black/55 backdrop-blur-md font-mono-num text-[10px] font-semibold text-white">
            1/{Math.min(5, product.images.length)}
          </span>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFav();
          }}
          aria-label="Simpan favorit"
          className="absolute top-2 right-2 w-9 h-9 rounded-xl bg-black/55 backdrop-blur-md flex items-center justify-center text-white"
        >
          <Heart className={`w-4 h-4 ${product.isFavorite ? 'fill-pink-500 text-pink-500' : ''}`} />
        </button>
      </div>
      <button type="button" onClick={onOpen} className="p-3 text-left flex-1 flex flex-col justify-between gap-1.5">
        <div className="space-y-1">
          <p className="text-xs sm:text-sm font-semibold text-white line-clamp-2 leading-snug">
            {product.title}
          </p>
          <p className="font-mono-num text-sm font-bold text-violet-300">
            {formatRupiah(product.price)}
          </p>
        </div>
        <p className="text-[11px] text-slate-400 truncate">
          {product.location} · ±{dist} km · {product.condition}
        </p>
      </button>
    </div>
  );
};

export const MarketDetailScreen: React.FC<{ productId: string }> = ({ productId }) => {
  const {
    products,
    users,
    currentUser,
    settings,
    latestDeviceGps,
    toggleFavoriteProduct,
    openChatWithUser,
    placeDemoMarketOrder,
    deleteProduct,
    openConfirmDialog,
    closeConfirmDialog,
    navigate,
    goBack,
    showDemoUiToCurrentUser,
  } = useApp();
  const lang = settings.language;

  const rawProduct = products.find((p) => p.id === productId);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [shippingAddress, setShippingAddress] = useState('Jl. Senopati No. 48, Jakarta Selatan');

  if (!rawProduct) {
    return (
      <div className="relative w-full h-full overflow-hidden">
        <TopBar title={pickText(lang, 'Detail Produk', 'Product Details')} />
        <div className="w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-6 text-center text-sm text-slate-400">
          {pickText(lang, 'Produk tidak ditemukan atau sudah dihapus.', 'Product not found or removed.')}
        </div>
      </div>
    );
  }

  const seller = users[rawProduct.sellerId] ?? currentUser;
  const isOwner = seller.id === currentUser.id;
  const buyerPoint: GeoPoint | null = latestDeviceGps
    ? { lat: latestDeviceGps.lat, lng: latestDeviceGps.lng }
    : null;
  const product = enrichProductWithApproxGeo(rawProduct, seller.location, buyerPoint);

  const detailMarker: JivlayMapMarker[] = product.hasMapCoords
    ? [
        {
          id: product.id,
          lat: product.resolvedLat,
          lng: product.resolvedLng,
          title: product.title,
          priceLabel: product.location,
          locationLabel: `${product.location}, ${product.resolvedProvince}`,
        },
      ]
    : [];

  const handleConfirmDelete = () => {
    openConfirmDialog({
      title: 'Hapus Iklan Produk',
      message: `Yakin ingin menghapus "${product.title}" dari daftar lokal Anda?`,
      confirmLabel: 'Hapus Iklan',
      onConfirm: () => {
        closeConfirmDialog();
        deleteProduct(product.id);
        goBack();
      },
    });
  };

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const order = placeDemoMarketOrder(product.id, shippingAddress);
    setOrderModalOpen(false);
    if (order) {
      navigate({ screen: 'market-orders' });
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={pickText(lang, 'Detail Produk', 'Product Details')}
        subtitle={product.category}
        rightSlot={
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                navigate({
                  screen: 'settings-report',
                  params: {
                    targetType: 'product',
                    targetId: product.id,
                    targetTitle: product.title,
                  },
                })
              }
              aria-label={pickText(lang, 'Laporkan produk', 'Report product')}
              className="min-w-[40px] min-h-[44px] flex items-center justify-center bg-transparent text-rose-200 hover:text-rose-100"
            >
              <Flag className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => toggleFavoriteProduct(product.id)}
              aria-label={pickText(lang, 'Tambah ke favorit', 'Save favorite')}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-transparent hover:opacity-80 active:scale-95 transition-all"
            >
              <Heart className={`w-5 h-5 ${product.isFavorite ? 'fill-pink-500 text-pink-500' : 'text-white'}`} />
            </button>
          </div>
        }
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] pb-24 pl-safe pr-safe">
        <div className="w-full p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Large 4:5 Vertical Swipe Gallery Column (NO thumbnails below) */}
          <div className="lg:col-span-6 w-full">
            <VerticalProductSwipeGallery images={product.images} title={product.title} />
          </div>

          {/* Details & Approximate Seller Location Map Column */}
          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-2xl crystal-glass p-4 sm:p-5 space-y-3">
              <p className="text-xs text-slate-400">
                {product.category} · {product.condition} · {product.createdAt}
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white leading-snug">
                {product.title}
              </h2>
              <p className="font-mono-num text-2xl font-bold aurora-text">
                {formatRupiah(product.price)}
              </p>
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <MapPin className="w-4 h-4 text-cyan-300 shrink-0" />
                <span>
                  {product.location}, {product.resolvedProvince} (±{product.computedDistanceKm} km)
                </span>
              </div>
            </div>

            <div className="rounded-2xl crystal-glass p-4 space-y-2">
              <h3 className="font-display text-sm font-semibold text-white">Deskripsi Produk</h3>
              <p className="text-sm text-slate-300 leading-relaxed">{product.description}</p>
            </div>

            {/* Seller Info */}
            <div className="rounded-2xl crystal-glass p-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() =>
                  isOwner
                    ? navigate({ screen: 'profile' })
                    : navigate({ screen: 'profile-other', params: { userId: seller.id } })
                }
                className="flex items-center gap-3 text-left min-w-0"
              >
                <Avatar user={seller} size="md" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{seller.name}</p>
                  <p className="text-xs text-slate-400 truncate">
                    @{seller.username} · {product.location}
                  </p>
                </div>
              </button>
              {!isOwner && (
                <button
                  type="button"
                  onClick={() =>
                    openChatWithUser(seller.id, `JIVLAY Market · ${product.title}`, product.id)
                  }
                  className="min-h-[42px] px-3.5 rounded-xl crystal-glass text-xs font-semibold text-violet-200 hover:bg-white/[0.08] flex items-center gap-1.5 shrink-0"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Chat Penjual</span>
                </button>
              )}
            </div>

            {/* Approximate Seller Location Map (Privacy Protected) */}
            {detailMarker.length > 0 && (
              <div className="rounded-2xl crystal-glass p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-semibold text-white">
                      Lokasi Perkiraan Penjual
                    </h3>
                    <p className="text-[11px] text-slate-400 truncate">
                      {product.resolvedAreaLabel} · {product.resolvedProvince}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/30 text-[10px] font-semibold text-cyan-200 shrink-0">
                    <ShieldCheck className="w-3 h-3" />
                    <span>Privasi Terjaga</span>
                  </span>
                </div>

                <div className="w-full h-52 sm:h-60 rounded-2xl overflow-hidden border border-white/10">
                  <JivlayOsmMapView
                    markers={detailMarker}
                    selectedMarkerId={product.id}
                    userPoint={buyerPoint}
                    userLabel="Lokasi GPS Anda"
                    privacyCircleForSelected
                  />
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Titik peta menunjukkan area perkiraan kecamatan/kota penjual. Alamat rumah pribadi tidak ditampilkan demi keamanan.
                </p>
              </div>
            )}

            {showDemoUiToCurrentUser && (
              <DemoNoticeBanner
                compact
                text="Marketplace Demo Lokal: Belum terhubung ke database transaksi atau sistem pembayaran nyata."
              />
            )}

            {isOwner ? (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => navigate({ screen: 'market-edit', params: { productId: product.id } })}
                  className="min-h-[48px] rounded-xl crystal-glass text-sm font-semibold text-white flex items-center justify-center gap-2"
                >
                  <Edit3 className="w-4 h-4 text-violet-300" />
                  <span>Edit Iklan</span>
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="min-h-[48px] rounded-xl bg-rose-500/20 border border-rose-400/35 text-sm font-semibold text-rose-200 flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Hapus Iklan</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() =>
                    openChatWithUser(seller.id, `JIVLAY Market · ${product.title}`, product.id)
                  }
                  className="min-h-[48px] rounded-xl crystal-glass text-sm font-semibold text-white flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4 text-violet-300" />
                  <span>Chat Penjual</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOrderModalOpen(true)}
                  className="min-h-[48px] rounded-xl aurora-cta text-sm font-semibold text-white"
                >
                  {showDemoUiToCurrentUser ? 'Pesan (Demo)' : 'Pesan Sekarang'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <ModalSheet
        open={orderModalOpen}
        title={showDemoUiToCurrentUser ? 'Konfirmasi Pesanan Demo' : 'Konfirmasi Pesanan'}
        onClose={() => setOrderModalOpen(false)}
      >
        <form onSubmit={handlePlaceOrder} className="space-y-4">
          {showDemoUiToCurrentUser && (
            <DemoNoticeBanner
              compact
              text="Simulasi Pemesanan Market: Tidak ada penagihan uang atau pengiriman kurir sungguhan."
            />
          )}
          <div className="p-3 rounded-xl bg-white/[0.04] flex items-center gap-3">
            <SmartImage src={product.images[0]} alt={product.title} className="w-14 h-14 rounded-lg object-cover shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{product.title}</p>
              <p className="font-mono-num text-sm font-bold text-violet-300">{formatRupiah(product.price)}</p>
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">Alamat Pengiriman</label>
            <textarea
              rows={2}
              value={shippingAddress}
              onChange={(e) => setShippingAddress(e.target.value)}
              className="w-full p-3 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400 resize-none"
            />
          </div>
          <button type="submit" className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold">
            {showDemoUiToCurrentUser ? 'Buat Pesanan Demo' : 'Buat Pesanan'}
          </button>
        </form>
      </ModalSheet>
    </div>
  );
};

export const MarketCreateEditScreen: React.FC<{ productId?: string }> = ({ productId }) => {
  const {
    products,
    createProduct,
    updateProduct,
    navigate,
    goBack,
    setDirtyGuard,
    showToast,
    probeDeviceGps,
    showDemoUiToCurrentUser,
  } = useApp();
  const existing = productId ? products.find((p) => p.id === productId) : undefined;

  const [title, setTitle] = useState(existing?.title ?? '');
  const [category, setCategory] = useState(existing?.category ?? MARKET_CATEGORIES[1]);
  const [price, setPrice] = useState(existing ? String(existing.price) : '');
  const [condition, setCondition] = useState<MarketCondition>(existing?.condition ?? 'Baru');
  const [location, setLocation] = useState(existing?.location ?? 'Jakarta Selatan');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [images, setImages] = useState<string[]>(existing?.images ?? [ASSET_IMAGES.headphones]);
  const [previewMode, setPreviewMode] = useState(false);
  const [gpsDetecting, setGpsDetecting] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const regionInfo = useMemo(() => findRegionByCity(location), [location]);

  useEffect(() => {
    const dirty = existing
      ? title !== existing.title ||
        String(existing.price) !== price ||
        description !== existing.description
      : Boolean(title.trim() || price.trim() || description.trim());
    setDirtyGuard(dirty);
    return () => setDirtyGuard(false);
  }, [description, existing, price, setDirtyGuard, title]);

  const handleAddPhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    const remaining = 5 - images.length;
    if (remaining <= 0) {
      showToast('Maksimal 5 foto produk');
      return;
    }
    const urls = files.slice(0, remaining).map((f) => URL.createObjectURL(f));
    setImages((prev) => [...prev, ...urls].slice(0, 5));
  };

  const handleDetectCityFromGps = async () => {
    setGpsDetecting(true);
    const fix = await probeDeviceGps();
    if (fix) {
      const nearest = findNearestCityFromGps({ lat: fix.lat, lng: fix.lng });
      setLocation(nearest.city);
      showToast(`Lokasi disinkronkan ke area perkiraan ${nearest.city}, ${nearest.province}`);
    }
    setGpsDetecting(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(price.replace(/\D/g, ''));
    if (!title.trim() || !numericPrice || !description.trim()) {
      showToast('Lengkapi nama produk, harga valid, dan deskripsi');
      return;
    }
    setDirtyGuard(false);
    const approx = resolveSellerApproxLocation(location, existing?.sellerId ?? 'user-me');
    if (existing) {
      updateProduct(existing.id, {
        title: title.trim(),
        category,
        price: numericPrice,
        condition,
        location: approx.city,
        province: approx.province,
        approxLat: approx.coords.lat,
        approxLng: approx.coords.lng,
        approxAreaLabel: approx.areaLabel,
        description: description.trim(),
        images,
      });
      goBack();
    } else {
      const id = createProduct({
        title: title.trim(),
        category,
        price: numericPrice,
        condition,
        location: approx.city,
        province: approx.province,
        approxLat: approx.coords.lat,
        approxLng: approx.coords.lng,
        approxAreaLabel: approx.areaLabel,
        distanceKm: 3,
        description: description.trim(),
        images,
        isRecommended: true,
      });
      navigate({ screen: 'market-detail', params: { productId: id } });
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title={existing ? 'Edit Iklan Produk' : 'Buat Iklan Produk'}
        subtitle="Formulir JIVLAY Market (Maks 5 foto)"
        rightSlot={
          <button
            type="button"
            onClick={() => setPreviewMode((p) => !p)}
            className="min-h-[38px] px-2 bg-transparent text-xs font-semibold text-violet-200 hover:text-white"
          >
            {previewMode ? 'Edit' : 'Pratinjau'}
          </button>
        }
      />

      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pb-safe pl-safe pr-safe space-y-4">
        {previewMode ? (
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-6 w-full">
              <VerticalProductSwipeGallery
                images={images}
                title={title || 'Pratinjau Produk'}
              />
            </div>
            <div className="lg:col-span-6 w-full space-y-4">
              <div className="rounded-2xl crystal-glass p-4 space-y-2">
                <p className="text-xs text-slate-400">
                  {category} · {condition} · {location}, {regionInfo.province}
                </p>
                <h2 className="font-display text-lg font-bold text-white">
                  {title || 'Nama Produk Anda'}
                </h2>
                <p className="font-mono-num text-xl font-bold text-violet-300">
                  {formatRupiah(Number(price.replace(/\D/g, '')) || 0)}
                </p>
                <p className="text-sm text-slate-300">
                  {description || 'Deskripsi produk akan tampil di sini.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSubmit}
                className="w-full min-h-[48px] rounded-xl aurora-cta text-white text-sm font-semibold"
              >
                {existing
                  ? 'Simpan Perubahan Iklan'
                  : showDemoUiToCurrentUser
                    ? 'Terbitkan Iklan Demo'
                    : 'Terbitkan Iklan'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pb-8">
            {/* Photos up to 5 (Protected Upload Logic) */}
            <div className="rounded-2xl crystal-glass p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Foto Produk</span>
                <span className="font-mono-num text-xs text-slate-400">{images.length} / 5</span>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleAddPhotos}
                className="hidden"
              />
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {images.map((img, idx) => (
                  <div key={`${img}-${idx}`} className="relative aspect-square rounded-xl overflow-hidden border border-white/10">
                    <SmartImage src={img} alt={`Foto ${idx + 1}`} className="w-full h-full object-cover" />
                    {images.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Hapus foto"
                        className="absolute top-1 right-1 w-6 h-6 rounded-lg bg-black/75 text-white flex items-center justify-center"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                {images.length < 5 && (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="aspect-square rounded-xl border border-dashed border-violet-400/40 bg-violet-500/[0.06] flex flex-col items-center justify-center gap-1 text-xs text-violet-200"
                  >
                    <ImagePlus className="w-5 h-5" />
                    <span>Unggah</span>
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: 'Contoh Headphone', url: ASSET_IMAGES.headphones },
                  { label: 'Contoh Kamera', url: ASSET_IMAGES.camera },
                  { label: 'Contoh Sneakers', url: ASSET_IMAGES.sneakers },
                ].map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() =>
                      images.length < 5
                        ? setImages((prev) => [...prev, sample.url].slice(0, 5))
                        : showToast('Sudah mencapai 5 foto')
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] text-[11px] text-slate-300 hover:text-white"
                  >
                    + {sample.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl crystal-glass p-4 space-y-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">Nama Produk</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Lensa Fix 35mm f/1.8"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-300">Kategori</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#13172C] border border-white/10 text-sm text-white"
                  >
                    {MARKET_CATEGORIES.filter((c) => c !== 'Semua').map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-300">Harga (IDR)</label>
                  <input
                    type="number"
                    min={1000}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="Contoh: 1500000"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 font-mono-num text-sm text-white focus:outline-none focus:border-violet-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-300">Kondisi Barang</label>
                  <select
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as MarketCondition)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#13172C] border border-white/10 text-sm text-white"
                  >
                    <option value="Baru">Baru</option>
                    <option value="Bekas Seperti Baru">Bekas Seperti Baru</option>
                    <option value="Bekas Layak">Bekas Layak</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-medium text-slate-300">Kabupaten / Kota</label>
                    <button
                      type="button"
                      onClick={handleDetectCityFromGps}
                      disabled={gpsDetecting}
                      className="text-[11px] font-semibold text-cyan-300 hover:text-cyan-200 flex items-center gap-1"
                    >
                      <Crosshair className="w-3 h-3" />
                      <span>{gpsDetecting ? 'Mendeteksi...' : 'Deteksi GPS'}</span>
                    </button>
                  </div>
                  <select
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#13172C] border border-white/10 text-sm text-white"
                  >
                    {MARKET_LOCATIONS.filter((l) => l !== 'Semua Lokasi').map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-xl bg-cyan-500/[0.08] border border-cyan-400/25 px-3 py-2 text-[11px] text-cyan-100 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-cyan-300 shrink-0" />
                <span>
                  Provinsi: <strong>{regionInfo.province}</strong> · Ditampilkan di peta sebagai{' '}
                  <strong>{regionInfo.areaLabel}</strong> (privasi alamat rumah terjaga).
                </span>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-300">Deskripsi</label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Jelaskan kondisi, kelengkapan, dan detail produk..."
                  className="w-full p-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400 resize-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPreviewMode(true)}
                className="min-h-[48px] rounded-xl crystal-glass text-sm font-medium text-white"
              >
                Pratinjau Iklan
              </button>
              <button
                type="submit"
                className="min-h-[48px] rounded-xl aurora-cta text-sm font-semibold text-white"
              >
                {existing ? 'Simpan Perubahan' : 'Pasang Iklan'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export const MarketMyListingsScreen: React.FC = () => {
  const { products, currentUser, navigate, deleteProduct, openConfirmDialog, closeConfirmDialog } = useApp();
  const mine = useMemo(() => products.filter((p) => p.sellerId === currentUser.id), [currentUser.id, products]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title="Produk Milik Saya"
        subtitle={`${mine.length} iklan aktif`}
        rightSlot={
          <button
            type="button"
            onClick={() => navigate({ screen: 'market-create' })}
            className="min-h-[38px] px-2 bg-transparent text-xs font-semibold text-white hover:opacity-80 flex items-center gap-1"
          >
            <Plus className="w-4 h-4 text-sky-300" />
            <span>Tambah</span>
          </button>
        }
      />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pb-safe pl-safe pr-safe space-y-3">
        {mine.length === 0 ? (
          <div className="rounded-2xl crystal-glass p-8 text-center space-y-3">
            <p className="text-sm text-slate-300">Anda belum memasang iklan produk.</p>
            <button
              type="button"
              onClick={() => navigate({ screen: 'market-create' })}
              className="min-h-[44px] px-5 rounded-xl aurora-cta text-xs font-semibold text-white"
            >
              Buat Iklan Pertama
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {mine.map((item) => (
              <div key={item.id} className="rounded-2xl crystal-glass p-3.5 flex items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => navigate({ screen: 'market-detail', params: { productId: item.id } })}
                  className="shrink-0"
                >
                  <SmartImage src={item.images[0]} alt={item.title} className="w-20 h-20 rounded-xl object-cover" />
                </button>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-sm font-semibold text-white truncate">{item.title}</p>
                  <p className="font-mono-num text-sm font-bold text-violet-300">{formatRupiah(item.price)}</p>
                  <p className="text-xs text-slate-400">{item.condition} · {item.location}</p>
                </div>
                <div className="flex flex-col gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigate({ screen: 'market-edit', params: { productId: item.id } })}
                    className="min-h-[36px] px-3 rounded-lg bg-white/10 text-xs font-medium text-white"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openConfirmDialog({
                        title: 'Hapus Iklan',
                        message: `Hapus "${item.title}" dari etalase Anda?`,
                        confirmLabel: 'Hapus',
                        onConfirm: () => {
                          closeConfirmDialog();
                          deleteProduct(item.id);
                        },
                      })
                    }
                    className="min-h-[36px] px-3 rounded-lg bg-rose-500/20 text-xs font-medium text-rose-200"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const MarketFavoritesScreen: React.FC = () => {
  const { products, navigate, toggleFavoriteProduct } = useApp();
  const favs = useMemo(() => products.filter((p) => p.isFavorite), [products]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar title="Produk Favorit" subtitle={`${favs.length} barang tersimpan`} />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pb-safe pl-safe pr-safe">
        {favs.length === 0 ? (
          <div className="rounded-2xl crystal-glass p-8 text-center text-sm text-slate-400">
            Belum ada produk favorit di daftar lokal Anda.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {favs.map((product) => (
              <ProductGridCard
                key={product.id}
                product={product}
                onOpen={() => navigate({ screen: 'market-detail', params: { productId: product.id } })}
                onToggleFav={() => toggleFavoriteProduct(product.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const MarketOrdersScreen: React.FC = () => {
  const { orders, navigate, showDemoUiToCurrentUser } = useApp();

  return (
    <div className="relative w-full h-full overflow-hidden">
      <TopBar
        title="Pesanan & Riwayat Transaksi"
        subtitle={showDemoUiToCurrentUser ? 'Simulasi transaksi JIVLAY Market' : 'Riwayat transaksi JIVLAY Market'}
      />
      <div className="scroll-area w-full h-full pt-[calc(var(--safe-top,0px)+3.75rem)] p-4 sm:p-6 pb-safe pl-safe pr-safe space-y-3">
        {showDemoUiToCurrentUser && (
          <DemoNoticeBanner
            compact
            text="Riwayat transaksi di bawah ini adalah data simulasi lokal tanpa pemrosesan pembayaran sungguhan."
          />
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {orders.map((ord) => (
            <button
              key={ord.id}
              type="button"
              onClick={() => navigate({ screen: 'market-detail', params: { productId: ord.productId } })}
              className="w-full rounded-2xl crystal-glass p-4 flex items-center gap-3.5 text-left hover:bg-white/[0.07]"
            >
              <SmartImage src={ord.productImage} alt={ord.productTitle} className="w-16 h-16 rounded-xl object-cover shrink-0" />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs text-violet-300 font-medium">{ord.status}</p>
                <p className="text-sm font-semibold text-white truncate">{ord.productTitle}</p>
                <p className="font-mono-num text-sm font-bold text-slate-200">{formatRupiah(ord.price)}</p>
                <p className="text-xs text-slate-400 truncate">
                  Penjual: {ord.sellerName} · {ord.createdAt}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
