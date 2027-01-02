import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  X,
  Sparkles,
  Gift,
  Ruler,
  Truck,
  Store,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  CheckCircle2,
  Clock,
  ZoomIn,
  Send,
  ArrowLeft,
  ArrowRight,
  Info,
  Plus,
  Minus,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useApp } from '../context/AppContext';
import { TipType, SizeType, PromoDesign } from '../types';
import { sortByCardOrder } from '../utils/cardOrderUtils';
import { GabeeBeeMark } from './GabeeBeeMark';
import { BeeCoinIcon } from './BeeCoinIcon';
import { BeeCoinsFooterBadge } from './BeeCoinsFooterBadge';
import { BirthdayDiscountButton } from './BirthdayDiscountButton';
import { calculateBirthdayDiscount } from '../utils/birthdayDiscountUtils';
import { OperationCodeInput } from './OperationCodeInput';
import { validateOperationCode } from '../utils/validationUtils';
import { resolveImageUrl, handleImageError, IMAGE_FALLBACK_DATA_URI, getAssignedAistudioImage } from '../utils/imageUtils';
import {
  renderWhatsAppTemplate,
  getWhatsAppTemplate,
  isTwoForOneWhatsAppFlow,
  TWO_FOR_ONE_WHATSAPP_VARIABLES,
  PRESS_ON_DUO_WHATSAPP_VARIABLES,
} from '../utils/whatsappTemplateUtils';

type StepType = 1 | 2 | 3;

type DuoSetSelection = {
  designId: string;
  size: SizeType | '';
};

type DuoKitInfo = {
  label: string;
  duoLabel: string;
  value: number;
  desc: string;
};

// Four Size Tables Data (matching size chart modal standards)
const ALL_SIZE_CHARTS: {
  key: TipType;
  title: string;
  description: string;
  rows: { finger: string; xs: string; s: string; m: string; l: string }[];
}[] = [
  {
    key: 'almendra',
    title: 'Tabla I: Punta Almendra',
    description: 'Guía de referencia para saber escoger tu talla:',
    rows: [
      { finger: 'Pulgar', xs: '1.5 cm (3)', s: '1.6 cm (2)', m: '1.7 cm (1)', l: '1.8 cm (0)' },
      { finger: 'Índice', xs: '1.1 cm (6)', s: '1.2 cm (5)', m: '1.3 cm (4)', l: '1.4 cm (3)' },
      { finger: 'Medio', xs: '1.2 cm (5)', s: '1.3 cm (4)', m: '1.4 cm (3)', l: '1.5 cm (2)' },
      { finger: 'Anular', xs: '1.1 cm (6)', s: '1.2 cm (5)', m: '1.3 cm (4)', l: '1.4 cm (3)' },
      { finger: 'Meñique', xs: '0.8 cm (11)', s: '0.9 cm (10)', m: '1.0 cm (9)', l: '1.1 cm (8)' },
    ],
  },
  {
    key: 'stiletto',
    title: 'Tabla II: Punta Stiletto',
    description: 'Guía de referencia para saber escoger tu talla:',
    rows: [
      { finger: 'Pulgar', xs: '1.5 cm (3)', s: '1.6 cm (2)', m: '1.7 cm (1)', l: '1.8 cm (0)' },
      { finger: 'Índice', xs: '1.1 cm (6)', s: '1.2 cm (5)', m: '1.3 cm (4)', l: '1.4 cm (3)' },
      { finger: 'Medio', xs: '1.2 cm (5)', s: '1.3 cm (4)', m: '1.4 cm (3)', l: '1.5 cm (2)' },
      { finger: 'Anular', xs: '1.1 cm (6)', s: '1.2 cm (5)', m: '1.3 cm (4)', l: '1.4 cm (3)' },
      { finger: 'Meñique', xs: '0.9 cm (9)', s: '1.0 cm (8)', m: '1.1 cm (7)', l: '1.2 cm (6)' },
    ],
  },
  {
    key: 'coffin',
    title: 'Tabla III: Punta Coffin | Ballerina',
    description: 'Guía de referencia para saber escoger tu talla:',
    rows: [
      { finger: 'Pulgar', xs: '1.5 cm (3)', s: '1.6 cm (2)', m: '1.7 cm (1)', l: '1.8 cm (0)' },
      { finger: 'Índice', xs: '1.1 cm (7)', s: '1.2 cm (6)', m: '1.3 cm (5)', l: '1.4 cm (4)' },
      { finger: 'Medio', xs: '1.2 cm (6)', s: '1.3 cm (5)', m: '1.4 cm (4)', l: '1.5 cm (3)' },
      { finger: 'Anular', xs: '1.1 cm (7)', s: '1.2 cm (6)', m: '1.3 cm (5)', l: '1.4 cm (4)' },
      { finger: 'Meñique', xs: '0.8 cm (11)', s: '0.9 cm (10)', m: '1.0 cm (10)', l: '1.1 cm (9)' },
    ],
  },
  {
    key: 'square',
    title: 'Tabla IV: Punta Cuadrada | Square',
    description: 'Guía de referencia para saber escoger tu talla:',
    rows: [
      { finger: 'Pulgar', xs: '1.5 cm (3)', s: '1.6 cm (2)', m: '1.7 cm (1)', l: '1.8 cm (0)' },
      { finger: 'Índice', xs: '1.1 cm (8)', s: '1.2 cm (7)', m: '1.3 cm (6)', l: '1.4 cm (4)' },
      { finger: 'Medio', xs: '1.2 cm (7)', s: '1.3 cm (6)', m: '1.4 cm (5)', l: '1.5 cm (3)' },
      { finger: 'Anular', xs: '1.1 cm (8)', s: '1.2 cm (7)', m: '1.3 cm (6)', l: '1.4 cm (4)' },
      { finger: 'Meñique', xs: '0.8 cm (11)', s: '0.9 cm (11)', m: '1.0 cm (10)', l: '1.1 cm (9)' },
    ],
  },
];

export const PromoPressOnModal: React.FC = () => {
  const {
    isPromoPressOnModalOpen,
    closePromoPressOnModal,
    selectedPromoPressOnDesign,
    promoDesigns,
    settings,
    createAppointment,
    additionalsList,
    cardOrders,
    currentUser,
    recordOperationCode,
  } = useApp();

  const pressOnAdditionals = useMemo(() => {
    return sortByCardOrder(additionalsList, 'additionals', cardOrders).filter(
      (item) => item.active !== false && (!item.targetSection || item.targetSection === 'press_on' || item.targetSection === 'both')
    );
  }, [additionalsList, cardOrders]);

  // Kit incluido configurado desde admin (dinámico por promoción)
  const includedKitKey = (selectedPromoPressOnDesign?.includedKit || 'elemental') as 'elemental' | 'standard' | 'premium';
  const includedKitInfo = useMemo<DuoKitInfo>(() => {
    const map: Record<'elemental' | 'standard' | 'premium', DuoKitInfo> = {
      elemental: {
        label: 'Kit Elemental',
        duoLabel: '2 Kits Elementales',
        value: 10,
        desc: 'Lima, pegatinas, pegamento líquido, repujador, alcohol pad + stickers y regalito sorpresa. ♥',
      },
      standard: {
        label: 'Kit Standard',
        duoLabel: '2 Kits Standard',
        value: 20,
        desc: 'Lima, Buffer, Repujador, Palito removedor, 2 Alcohol Pad, 2 Pegatinas, 2 pegamentos líquidos, Stickers y Regalito sorpresa ♥',
      },
      premium: {
        label: 'Kit Premium',
        duoLabel: '2 Kits Premium',
        value: 25,
        desc: 'Lima Large, Buffer, Repujador, Palito removedor, 2 Alcohol Pad, 4 Pegatinas, 1 Pegamento líquido grande, Aceite de cutícula nutritivo, Cepillo de uñas, Stickers y Regalito sorpresa ♥',
      },
    };
    return map[includedKitKey] || map.elemental;
  }, [includedKitKey]);

  const isDuoPressOn = selectedPromoPressOnDesign?.pressOnStructure === 'duo';
  // Flujo nuevo unificado (cantidad/pares) para Promo Press On no-duo legacy
  const isQuantityPromoFlow = !isDuoPressOn;

  const duoDesignOptions = useMemo(() => {
    if (!selectedPromoPressOnDesign || !isDuoPressOn) return [];
    const allowedIds = selectedPromoPressOnDesign.duoDesignIds || [];
    return promoDesigns.filter((design) => {
      const isPressOn =
        design.category === 'press_on' || (design.collection || '').toLowerCase().includes('press on');
      const participates =
        allowedIds.length > 0 ? allowedIds.includes(design.id) : true;
      return (
        design.id !== selectedPromoPressOnDesign.id &&
        design.active !== false &&
        isPressOn &&
        participates
      );
    });
  }, [promoDesigns, selectedPromoPressOnDesign, isDuoPressOn]);

  // Diseños participantes para la Promo Press On (cantidad/pares).
  // "Promo Press On" es solo el contenedor: nunca debe aparecer como diseño elegible.
  const participatingPressOnDesigns = useMemo(() => {
    const all = (promoDesigns || []).filter((design) => {
      const isPressOn = design.category === 'press_on' || (design.collection || '').toLowerCase().includes('press on');
      const title = (design.title || '').trim().toLowerCase();
      const isContainer = title === 'promo press on' || design.id === selectedPromoPressOnDesign?.id;
      return isPressOn && design.active !== false && !isContainer;
    });
    return all;
  }, [promoDesigns, selectedPromoPressOnDesign]);

  const [step, setStep] = useState<StepType>(1);

  // Form selections (Strictly size and additionals; tip and length selectors removed as requested)
  const [selectedSize, setSelectedSize] = useState<SizeType | ''>('');
  const [duoSelections, setDuoSelections] = useState<DuoSetSelection[]>([
    { designId: '', size: '' },
    { designId: '', size: '' },
  ]);
  // Nueva promo Press On (cantidad + pares): 1,2,3,4,5... sets
  type PressOnSetSelection = { uid: string; designId: string; size: SizeType | '' };
  const makeSetUid = () => `set_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const [quantity, setQuantity] = useState<number>(1);
  const [setSelections, setSetSelections] = useState<PressOnSetSelection[]>([]);

  const clampQuantity = (n: number) => Math.max(1, Math.min(20, Math.floor(Number(n) || 1)));
  const updateQuantity = (next: number) => {
    const q = clampQuantity(next);
    setQuantity(q);
    setSetSelections((prev) => {
      const nextArr = [...prev];
      if (nextArr.length < q) {
        for (let i = nextArr.length; i < q; i++) {
          nextArr.push({ uid: makeSetUid(), designId: '', size: '' });
        }
      } else if (nextArr.length > q) {
        nextArr.length = q;
      }
      return nextArr;
    });
  };
  const addSetSelection = (designId: string) => {
    setSetSelections((prev) => {
      if (prev.length >= 20) return prev;
      const nextArr = [...prev, { uid: makeSetUid(), designId, size: '' as SizeType | '' }];
      setQuantity(nextArr.length);
      return nextArr;
    });
  };
  const removeOneSetSelection = (designId: string) => {
    setSetSelections((prev) => {
      const idx = [...prev].reverse().findIndex((s) => s.designId === designId);
      if (idx === -1) return prev;
      const realIdx = prev.length - 1 - idx;
      const nextArr = prev.filter((_, i) => i !== realIdx);
      setQuantity(Math.max(0, nextArr.length));
      return nextArr;
    });
  };
  const removeSetSelectionByUid = (uid: string) => {
    setSetSelections((prev) => {
      const nextArr = prev.filter((s) => s.uid !== uid);
      setQuantity(nextArr.length);
      return nextArr;
    });
  };
  const updateSetDesign = (_index: number, _designId: string) => {
    // No-op: el diseño se define desde la cuadrícula visual.
  };
  const updateSetSize = (index: number, size: SizeType) => {
    setSetSelections((prev) => prev.map((s, i) => (i === index ? { ...s, size } : s)));
  };

  const updateDuoSelection = (index: 0 | 1, patch: Partial<DuoSetSelection>) => {
    setDuoSelections((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)) as DuoSetSelection[]);
  };

  const [selectedAdditionals, setSelectedAdditionals] = useState<string[]>([]);
  const [isAccordionOpen, setIsAccordionOpen] = useState(false);
  const [showSizeChart, setShowSizeChart] = useState(false);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [zoomImageSrc, setZoomImageSrc] = useState('');
  const [zoomImageTitle, setZoomImageTitle] = useState('');

  // Customer / delivery
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [instagram, setInstagram] = useState('');
  const [deliveryType, setDeliveryType] = useState<'studio' | 'delivery'>('studio');
  const [address, setAddress] = useState('');
  const [district, setDistrict] = useState('');
  const [departmentProvince, setDepartmentProvince] = useState('');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');

  // Payment
  const [paymentMethod, setPaymentMethod] = useState<'yape' | 'plin' | 'bcp'>('yape');
  const [paymentOperationNumber, setPaymentOperationNumber] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderConfirmed, setOrderConfirmed] = useState(false);
  const [confirmedOrderCode, setConfirmedOrderCode] = useState('');
  const [applyBirthdayDiscount, setApplyBirthdayDiscount] = useState(false);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');

  // Validation toast
  const [validationToast, setValidationToast] = useState<string | null>(null);
  const validationToastTimer = useRef<number | null>(null);
  const showValidationToast = (message: string, durationMs = 3000) => {
    if (validationToastTimer.current) window.clearTimeout(validationToastTimer.current);
    setValidationToast(message);
    validationToastTimer.current = window.setTimeout(() => {
      setValidationToast(null);
      validationToastTimer.current = null;
    }, durationMs);
  };

  // Timer (20 min)
  const [timerSeconds, setTimerSeconds] = useState<number>(1200);
  useEffect(() => {
    if (!isPromoPressOnModalOpen || orderConfirmed) return;
    if (timerSeconds <= 0) return;
    const t = window.setTimeout(() => setTimerSeconds((prev) => prev - 1), 1000);
    return () => window.clearTimeout(t);
  }, [isPromoPressOnModalOpen, timerSeconds, orderConfirmed]);

  const formatTimer = (totalSeconds: number) => {
    const m = Math.floor(Math.max(0, totalSeconds) / 60);
    const s = Math.max(0, totalSeconds) % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const getSetDesign = (selection: { designId: string }) =>
    participatingPressOnDesigns.find((d) => d.id === selection.designId) ||
    promoDesigns.find((d) => d.id === selection.designId);

  const isSizeAvailableForDesign = (design: PromoDesign | undefined, size: SizeType) => {
    if (!design) return true;
    if (design.sizeStock) return design.sizeStock[size] ?? true;
    return settings.sizeStock?.[size] ?? true;
  };

  const duoSetDesigns = useMemo(() => {
    return duoSelections.map((sel) =>
      sel.designId ? promoDesigns.find((d) => d.id === sel.designId) : undefined
    );
  }, [duoSelections, promoDesigns]);

  const duoSelectionsComplete = useMemo(() => {
    if (!isDuoPressOn) return true;
    return duoSelections.every((sel, idx) => {
      if (!sel.designId || !sel.size) return false;
      const d = promoDesigns.find((p) => p.id === sel.designId);
      return isSizeAvailableForDesign(d, sel.size as SizeType);
    });
  }, [isDuoPressOn, duoSelections, promoDesigns, settings.sizeStock]);

  const quantitySelectionsComplete = useMemo(() => {
    if (!isQuantityPromoFlow) return true;
    if (setSelections.length === 0) return false;
    return setSelections.every((sel) => {
      if (!sel.designId || !sel.size) return false;
      const d = getSetDesign(sel);
      return isSizeAvailableForDesign(d, sel.size as SizeType);
    });
  }, [isQuantityPromoFlow, setSelections, participatingPressOnDesigns, promoDesigns, settings.sizeStock]);

  const resetForm = () => {
    setStep(1);
    setSelectedSize('');
    setDuoSelections([{ designId: '', size: '' }, { designId: '', size: '' }]);
    setQuantity(1);
    setSetSelections([]);
    setSelectedAdditionals([]);
    setIsAccordionOpen(false);
    setShowSizeChart(false);
    setIsZoomOpen(false);
    setZoomImageSrc('');
    setZoomImageTitle('');
    setFirstName('');
    setLastName('');
    setPhone('');
    setInstagram('');
    setDeliveryType('studio');
    setAddress('');
    setDistrict('');
    setDepartmentProvince('');
    setReference('');
    setNotes('');
    setPaymentMethod('yape');
    setPaymentOperationNumber('');
    setCopiedField(null);
    setIsSubmitting(false);
    setOrderConfirmed(false);
    setConfirmedOrderCode('');
    setApplyBirthdayDiscount(false);
    setQrCodeDataUrl('');
    setValidationToast(null);
    setTimerSeconds(1200);
    if (validationToastTimer.current) {
      window.clearTimeout(validationToastTimer.current);
      validationToastTimer.current = null;
    }
  };

  const handleCloseAndReset = () => {
    resetForm();
    closePromoPressOnModal();
  };

  // Reset when modal opens / design changes
  useEffect(() => {
    if (isPromoPressOnModalOpen && selectedPromoPressOnDesign) {
      setStep(1);
      setSelectedSize('');
      setDuoSelections([{ designId: '', size: '' }, { designId: '', size: '' }]);
      setQuantity(1);
      setSetSelections([]);
      setSelectedAdditionals([]);
      setIsAccordionOpen(false);
      setShowSizeChart(false);
      setIsZoomOpen(false);
      setZoomImageSrc('');
      setZoomImageTitle('');
      setPaymentOperationNumber('');
      setOrderConfirmed(false);
      setConfirmedOrderCode('');
      setApplyBirthdayDiscount(false);
      setValidationToast(null);
      setTimerSeconds(1200);
      // Pre-fill from logged user
      if (currentUser) {
        const parts = (currentUser.name || '').trim().split(/\s+/).filter(Boolean);
        setFirstName((prev) => prev || parts[0] || '');
        setLastName((prev) => prev || parts.slice(1).join(' '));
        setPhone((prev) => prev || currentUser.phone || '');
        setInstagram((prev) => prev || currentUser.instagram || '');
      }
    }
  }, [isPromoPressOnModalOpen, selectedPromoPressOnDesign?.id]);

  // Additionals total
  const additionalsTotal = useMemo(() => {
    return selectedAdditionals.reduce((sum, id) => {
      const item = pressOnAdditionals.find((a: any) => a.id === id);
      return sum + (item ? item.price : 0);
    }, 0);
  }, [selectedAdditionals, pressOnAdditionals]);

  // Precios Promo Press On (configurables en admin)
  const unitPrice = Math.max(0, Number(selectedPromoPressOnDesign?.price ?? 45) || 45);
  const pairPrice = Math.max(0, Number((selectedPromoPressOnDesign as any)?.pairPrice ?? 80) || 80);
  const pairsCount = Math.floor(quantity / 2);
  const singlesCount = quantity % 2;
  const promoSetsTotal = (pairsCount * pairPrice) + (singlesCount * unitPrice);

  // Base promo price (legacy name usado en UI): en flujo cantidad usa fórmula de pares.
  const basePromoPrice = isQuantityPromoFlow ? promoSetsTotal : (selectedPromoPressOnDesign?.price || 0);

  // Calculated subtotal before discount
  const calculatedTotal = useMemo(() => {
    if (isQuantityPromoFlow) {
      return promoSetsTotal + additionalsTotal;
    }
    // Duo legacy: paquete cerrado + adicionales
    return (selectedPromoPressOnDesign?.price || 0) + additionalsTotal;
  }, [isQuantityPromoFlow, promoSetsTotal, additionalsTotal, selectedPromoPressOnDesign?.price]);

  // Birthday discount calculation (no aplicar en duo legacy)
  const birthdayDiscount = useMemo(() => {
    if (isDuoPressOn || !applyBirthdayDiscount || !currentUser?.roulettePrize) {
      return { discountAmount: 0, label: '', isGratis: false, percentage: 0 };
    }
    return calculateBirthdayDiscount(currentUser.roulettePrize, calculatedTotal);
  }, [isDuoPressOn, applyBirthdayDiscount, currentUser?.roulettePrize, calculatedTotal]);

  // Descuento porcentual permanente asignado a la clienta en su ficha admin.
  // Solo se aplica si hay sesión iniciada; se calcula sobre el subtotal bruto.
  // Regla de negocio: NUNCA aplicar descuento de clienta en promociones.
  const isClientDiscountEligible = false;
  const clientDiscountPercent = isClientDiscountEligible
    ? Math.min(100, Math.max(0, Number(currentUser?.discountPercent) || 0))
    : 0;
  const clientDiscountAmount = clientDiscountPercent > 0
    ? Math.round(calculatedTotal * clientDiscountPercent) / 100
    : 0;

  // Final total estimated after applying roulette and client discounts
  const finalTotal = Math.max(
    0,
    calculatedTotal - birthdayDiscount.discountAmount - clientDiscountAmount
  );

  // Dynamic QR Code generation for payment
  useEffect(() => {
    if (!settings) return;
    let paymentString = '';
    const amountStr = finalTotal.toFixed(2);

    if (paymentMethod === 'yape') {
      paymentString = `00020101021126450011pe.yape.app0112${settings.yapeNumber}520400005303604540${amountStr.length}${amountStr}5802PE5915GABEE NAIL ART6004LIMA6304`;
    } else if (paymentMethod === 'plin') {
      paymentString = `00020101021126450011pe.plin.app0112${settings.yapeNumber}520400005303604540${amountStr.length}${amountStr}5802PE5915GABEE NAIL ART6004LIMA6304`;
    } else {
      paymentString = `BCP:${settings.bcpAccount}|CCI:${settings.bcpCci}|TOTAL:${amountStr}`;
    }

    QRCode.toDataURL(paymentString, { width: 180, margin: 1, color: { dark: '#5D3704', light: '#FFFFFF' } })
      .then((url: string) => setQrCodeDataUrl(url))
      .catch(() => setQrCodeDataUrl(''));
  }, [paymentMethod, finalTotal, settings]);

  if (!isPromoPressOnModalOpen || !selectedPromoPressOnDesign) return null;

  const quantitySetsSummaryLines = setSelections.map((sel, idx) => {
    const d = getSetDesign(sel);
    return `Set ${idx + 1}: ${d?.title || 'Diseño'} (Talla ${sel.size || 'N/A'})`;
  });
  const quantitySetsSummaryText = quantitySetsSummaryLines.join(' | ');

  const orderSetName = isDuoPressOn
    ? `Press on Duo · Set 1: ${duoSetDesigns[0]?.title || 'N/A'} (Talla ${duoSelections[0].size || 'N/A'}) + Set 2: ${duoSetDesigns[1]?.title || 'N/A'} (Talla ${duoSelections[1].size || 'N/A'}) · Incluye ${includedKitInfo.duoLabel}`
    : (isQuantityPromoFlow
      ? `Promo Press On (${quantity} set${quantity === 1 ? '' : 's'}) · ${quantitySetsSummaryText}`
      : selectedPromoPressOnDesign.title);
  const orderSizeText = isDuoPressOn
    ? `Set 1: ${duoSelections[0].size || 'N/A'} · Set 2: ${duoSelections[1].size || 'N/A'}`
    : (isQuantityPromoFlow ? quantitySetsSummaryText : (selectedSize || 'N/A'));
  const orderKitText = isDuoPressOn
    ? includedKitInfo.duoLabel
    : (isQuantityPromoFlow ? `${quantity}x ${includedKitInfo.label}` : includedKitInfo.label);

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2500);
  };

  const toggleAdditionalItem = (id: string) => {
    setSelectedAdditionals((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleNextStep = () => {
    if (step === 1) {
      if (isDuoPressOn) {
        if (duoDesignOptions.length === 0) {
          showValidationToast('No hay diseños disponibles para armar el Duo. Comunícate con el estudio.', 3500);
          return;
        }
        if (!duoSelectionsComplete) {
          showValidationToast('Selecciona el diseño y una talla disponible para el Set 1 y para el Set 2.', 3500);
          return;
        }
      } else if (isQuantityPromoFlow) {
        if (participatingPressOnDesigns.length === 0) {
          showValidationToast('No hay diseños Press On disponibles. Comunícate con el estudio.', 3500);
          return;
        }
        if (!quantitySelectionsComplete) {
          showValidationToast('Selecciona diseño y talla disponible para cada set (puedes repetir el mismo diseño).', 3500);
          return;
        }
      } else if (!selectedSize) {
        showValidationToast('Para continuar, por favor selecciona tu talla.', 3500);
        return;
      }
    }
    if (step === 2) {
      if (!firstName.trim()) {
        alert('Por favor ingresa tus Nombres.');
        return;
      }
      if (!lastName.trim()) {
        alert('Por favor ingresa tus Apellidos.');
        return;
      }
      if (!phone.trim()) {
        alert('Por favor ingresa tu WhatsApp de Contacto.');
        return;
      }
      if (deliveryType === 'delivery' && !address.trim()) {
        alert('Por favor ingresa la Dirección Exacta de Entrega.');
        return;
      }
    }
    setStep((prev) => (prev < 3 ? ((prev + 1) as StepType) : prev));
  };

  const handlePrevStep = () => {
    setStep((prev) => (prev > 1 ? ((prev - 1) as StepType) : prev));
  };

  const handleConfirmAndWhatsApp = async () => {
    const opNumber = paymentOperationNumber.trim();
    const valResult = validateOperationCode(opNumber);
    if (!valResult.isValid) {
      alert(valResult.errorMessage);
      return;
    }

    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      const createdApt = await await createAppointment({
        clientName: `${firstName.trim()} ${lastName.trim()}`.trim(),
        clientPhone: phone.trim(),
        clientInstagram: instagram.trim() || undefined,
        serviceType: 'promotion',
        promoDesignId: selectedPromoPressOnDesign.id,
        promoDesignTitle: orderSetName,
        date: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()),
        timeSlot: 'Por coordinar',
        locationType: deliveryType === 'studio' ? 'studio' : 'home',
        homeAddress: deliveryType === 'delivery'
          ? `${address.trim()}${district.trim() || departmentProvince.trim() ? ` (${[departmentProvince.trim(), district.trim()].filter(Boolean).join(' - ')})` : ''}`
          : undefined,
        status: 'pending_deposit',
        totalPrice: finalTotal,
        depositRequired: finalTotal,
        depositPaid: false,
        paymentMethod: paymentMethod,
        paymentOperationNumber: opNumber,
        pressOnDetails: {
          mode: 'catalog',
          setName: orderSetName,
          size: orderSizeText,
          kit: orderKitText,
          deliveryType: deliveryType,
          address: address,
          district: district,
          department: departmentProvince,
          reference: reference,
        },
        additionals: selectedAdditionals,
        notes: notes.trim() || undefined,
      });

      const orderCode = createdApt.code;

      const itemsList: string[] = [];
      if (isDuoPressOn) {
        itemsList.push(`• Promo Duo: *${orderSetName}* (S/. ${basePromoPrice.toFixed(2)})`);
        itemsList.push(`• Tallas: *${orderSizeText}*`);
        itemsList.push(`• Kits Incluidos: *${orderKitText} (¡Incluidos Gratis con Promo!)*`);
      } else if (isQuantityPromoFlow) {
        itemsList.push(`• Promo: *Promo Press On*`);
        itemsList.push(`• Cantidad: *${quantity} set${quantity === 1 ? '' : 's'}*`);
        setSelections.forEach((sel, idx) => {
          const d = getSetDesign(sel);
          itemsList.push(`• Set ${idx + 1}: *${d?.title || 'Diseño'}* (Talla *${sel.size || 'N/A'}*)`);
        });
        itemsList.push(`• Desglose: *${pairsCount} par(es) en promo (S/. ${pairPrice} c/u) + ${singlesCount} suelto(s) (S/. ${unitPrice} c/u)*`);
        itemsList.push(`• Kits Incluidos: *${orderKitText} (¡Incluidos Gratis con Promo!)*`);
      } else {
        itemsList.push(`• Set Promo: *${orderSetName}* (S/. ${basePromoPrice.toFixed(2)})`);
        itemsList.push(`• Talla: *${orderSizeText}*`);
        itemsList.push(`• Kit Incluido: *${orderKitText} (¡Incluidos Gratis con Promo!)*`);
      }
      itemsList.push(`• Modalidad de Entrega: *${deliveryType === 'studio' ? 'Recojo en Studio Jesús María' : `Envío a Domicilio (${district})`}*`);

      if (applyBirthdayDiscount && birthdayDiscount.discountAmount > 0) {
        itemsList.push(`• Descuento Ruleta: *-S/. ${birthdayDiscount.discountAmount.toFixed(2)}* (${birthdayDiscount.label})`);
      }

      if (clientDiscountAmount > 0) {
        itemsList.push(`• Descuento clienta ${clientDiscountPercent}%: *-S/. ${clientDiscountAmount.toFixed(2)}*`);
      }

      if (selectedAdditionals.length > 0) {
        const addsNames = selectedAdditionals
          .map((id) => pressOnAdditionals.find((a: any) => a.id === id)?.name)
          .filter(Boolean)
          .join(', ');
        itemsList.push(`• Adicionales: *${addsNames}* (+S/. ${additionalsTotal.toFixed(2)})`);
      }

      const clientBirthday = currentUser?.birthDate || 'N/A';
      const modalityLabel = deliveryType === 'studio' ? 'Recojo en Studio Jesús María' : 'Envío a Domicilio';
      const isPickup = deliveryType === 'studio' || /studio|recojo/i.test(modalityLabel);
      const addressStr = isPickup
        ? 'Av. Arnaldo Márquez 1165 N° 168'
        : `${address.trim()}${district.trim() || departmentProvince.trim() ? ` (${[departmentProvince.trim(), district.trim()].filter(Boolean).join(' - ')})` : ''}`.trim() || 'N/A';
      const referenceStr = isPickup ? 'Plaza Márquez' : (reference.trim() || 'N/A');
      const instagramStr = instagram.trim() ? `@${instagram.trim().replace('@', '')}` : 'N/A';
      const additionalsListNames = selectedAdditionals.length > 0
        ? selectedAdditionals.map((id) => pressOnAdditionals.find((a: any) => a.id === id)?.name).filter(Boolean).join(', ')
        : '';
      const notesStr = notes.trim() ? `Nota: ${notes.trim()}` : '';
      const additionalsStr = [additionalsListNames, notesStr].filter(Boolean).join(' | ') || 'N/A';

      // En el Duo se separan los datos de cada set para las etiquetas {servicio}/{talla} y {servicio_2}/{talla_2}.
      const primarySetName = isDuoPressOn ? (duoSetDesigns[0]?.title || '') : orderSetName;
      const primarySetSize = isDuoPressOn ? (duoSelections[0].size || '') : orderSizeText;
      const secondSetName = isDuoPressOn ? (duoSetDesigns[1]?.title || '') : '';
      const secondSetSize = isDuoPressOn ? (duoSelections[1].size || '') : '';

      // Intentar usar plantilla personalizada del admin
      let waMsg = `*✦ CONFIRMACIÓN DE PEDIDO PROMOCIONAL | GABEE STUDIO ✦*\n` +
        `*✧ Reserva:* ${orderCode}\n` +
        `──────────────────────────\n` +
        `*✧ Cliente:* ${firstName.trim() || 'N/A'} ${lastName.trim() || 'N/A'}\n` +
        `*✧ WhatsApp:* ${phone.trim() || 'N/A'}\n` +
        `*✧ Nombre del set:* ${orderSetName}\n` +
        `*✧ Talla:* ${orderSizeText}\n` +
        `*✧ Entrega:* ${modalityLabel}\n` +
        `*✧ Dirección:* ${addressStr}\n` +
        `*✧ Referencia:* ${referenceStr}\n` +
        `*✧ Cumpleaños:* ${clientBirthday}\n` +
        `*✧ Instagram:* ${instagramStr}\n` +
        `*✧ Adicionales:* ${additionalsStr}\n` +
        `──────────────────────────\n` +
        `*✧ Monto Total:* S/. ${finalTotal.toFixed(2)}\n` +
        (clientDiscountAmount > 0
          ? `*✧ Descuento clienta ${clientDiscountPercent}%:* -S/. ${clientDiscountAmount.toFixed(2)}\n` +
            `*✧ Total antes de descuento:* S/. ${calculatedTotal.toFixed(2)}\n`
          : '') +
        `*✧ Método de pago:* ${paymentMethod.toUpperCase()}\n` +
        `*✧ N° de Operación:* ${opNumber}\n` +
        `──────────────────────────\n` +
        `*¡Hola Gaby! Te adjunto mi comprobante de pago para confirmar mi pedido. ¡Muchas gracias! ♡*`;

      try {
        // El promo Duo (2x1) usa su propia plantilla; el set promocional individual conserva la original.
        const flow = isDuoPressOn ? 'promo_presson_2x1' : 'promo_presson';
        const tmpl = getWhatsAppTemplate(settings, flow);
        const vars: Record<string, string> = {
          codigo: orderCode,
          cliente: `${firstName.trim() || 'N/A'} ${lastName.trim() || 'N/A'}`,
          cliente_2: '',
          whatsapp: phone.trim() || 'N/A',
          whatsapp_2: '',
          servicio: primarySetName || 'N/A',
          servicio_2: secondSetName,
          talla: primarySetSize || 'N/A',
          talla_2: secondSetSize,
          kit: orderKitText,
          nivel: '',
          nivel_2: '',
          modalidad: modalityLabel,
          direccion: addressStr,
          referencia: referenceStr,
          cumpleanos: clientBirthday || 'N/A',
          instagram: instagramStr || 'N/A',
          adicionales: additionalsStr || 'N/A',
          total: finalTotal.toFixed(2),
          metodo_pago: paymentMethod.toUpperCase(),
          operacion: opNumber || 'Sin número de operación',
          numero_operacion: opNumber || 'Sin número de operación',
        };
        const rendered = renderWhatsAppTemplate(
          tmpl,
          vars,
          isTwoForOneWhatsAppFlow(flow)
            ? [...TWO_FOR_ONE_WHATSAPP_VARIABLES, ...PRESS_ON_DUO_WHATSAPP_VARIABLES]
            : []
        );
        if (rendered) waMsg = rendered;
      } catch (e) {
        // fallback
      }

      const waPhone = '51' + (settings.whatsappNumber || '934403311').replace(/[^0-9]/g, '').replace(/^51/, '');
      const waUrl = `https://api.whatsapp.com/send?phone=${waPhone}&text=${encodeURIComponent(waMsg)}`;

      setConfirmedOrderCode(orderCode);
      setOrderConfirmed(true);

      window.open(waUrl, '_blank');
    } catch (err) {
      console.error('Error al confirmar pedido press-on promo:', err);
      alert('Hubo un inconveniente al procesar tu pedido. Por favor intenta nuevamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-xs animate-fadeIn"
    >
      <div
        className="relative border border-[#D4AF37]/50 rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
        style={{
          backgroundColor: '#FAF7F2',
          backgroundImage: "url('/assets/aistudio/Inicio_5d3704_dd6e8988.png')",
          backgroundSize: '240px auto',
          backgroundRepeat: 'repeat',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Soft Translucent Veil */}
        <div className="absolute inset-0 bg-[#FAF7F2]/95 backdrop-blur-md pointer-events-none" />

        {/* Aviso emergente temporal de validación */}
        {validationToast && (
          <div className="absolute inset-x-0 top-16 z-40 flex justify-center px-4 pointer-events-none animate-fadeIn">
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-auto flex items-start gap-2.5 w-full max-w-lg px-4 py-3 rounded-2xl bg-[#FDFBF7]/95 backdrop-blur-md border border-[#D4AF37]/70 shadow-[0_10px_35px_rgba(92,55,4,0.18)]"
            >
              <Info className="w-4 h-4 text-[#C89D3C] shrink-0 mt-0.5" />
              <p className="text-[11px] sm:text-xs font-['Marcellus'] text-[#5D3704] leading-snug">
                {validationToast}
              </p>
              <button
                type="button"
                aria-label="Cerrar aviso"
                onClick={() => setValidationToast(null)}
                className="ml-auto shrink-0 p-0.5 text-[#5D3704]/60 hover:text-[#5D3704] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Modal Header */}
        <div
          className="relative z-10 px-4 py-3 sm:px-6 sm:py-3.5 border-b border-[#5D3704]/20 flex items-center justify-between gap-3 shrink-0"
          style={{
            backgroundColor: '#FAF7F2',
            backgroundImage: "url('/assets/aistudio/Inicio_5d3704_dd6e8988.png')",
            backgroundSize: '200px auto',
            backgroundPosition: 'center',
            backgroundRepeat: 'repeat',
          }}
        >
          <div className="flex items-center gap-3 bg-[#FAF7F2]/95 backdrop-blur-xs px-3.5 py-1.5 rounded-2xl border border-[#5D3704]/20 shadow-2xs">
            <GabeeBeeMark size="sm" />
            <div>
              <span className="text-[8.5px] min-[390px]:text-[9px] sm:text-[10px] font-['Cinzel'] font-bold uppercase tracking-[0.12em] sm:tracking-widest text-[#5D3704]/90 block leading-tight whitespace-nowrap">
                {isDuoPressOn ? 'PROMO DUO PRESS ON · 2 SETS · GABEE STUDIO' : 'PROMO PRESS ON · GABEE STUDIO'}
              </span>
              <h2 className="text-xs sm:text-sm md:text-base font-['Cinzel'] font-bold text-[#5D3704] tracking-tight uppercase leading-snug">
                {step === 2
                  ? 'MODALIDAD DE ENTREGA Y TUS DATOS'
                  : step === 3
                  ? 'PAGO Y CONFIRMACIÓN'
                  : selectedPromoPressOnDesign?.title || 'PERSONALIZA TU SET'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloseAndReset}
            className="p-2 text-[#5D3704] bg-[#F5EBE1] hover:bg-[#ebdccf] rounded-full shadow-2xs transition-colors cursor-pointer"
            title="Cerrar modal"
            aria-label="Cerrar modal"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5 text-[#5D3704]" />
          </button>
        </div>

        {/* 20-minute countdown banner right at the top */}
        {!orderConfirmed && (
          <div className="relative z-10 w-full bg-[#F5EBE1]/95 border-b border-[#D5C6B1] px-4 py-1.5 flex items-center justify-center gap-2 text-xs font-['Cinzel'] font-bold text-[#5D3704] shadow-2xs">
            <Clock className="w-3.5 h-3.5 text-[#5D3704] animate-pulse" />
            <span>
              TU CUPO ESTÁ RESERVADO POR: {formatTimer(timerSeconds)} MIN
            </span>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="relative z-10 flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar space-y-6">
          {orderConfirmed ? (
            <div className="max-w-xl mx-auto py-10 text-center space-y-4 animate-fadeIn">
              <div className="w-16 h-16 bg-[#FBF7EE] rounded-full flex items-center justify-center mx-auto text-[#D4AF37] border border-[#D4AF37]/60">
                <Check className="w-8 h-8 text-[#C89D3C]" />
              </div>
              <h3 className="text-xl font-['Cinzel'] font-bold text-[#5D3704] uppercase">PEDIDO REGISTRADO</h3>
              <p className="text-xs font-['Cinzel'] font-bold text-[#9C7954]">C?DIGO: {confirmedOrderCode}</p>
              <p className="text-sm font-['Marcellus'] text-[#5D3704]/90">Tu pedido fue registrado. Contin?a por WhatsApp para validar tu comprobante.</p>
            </div>
          ) : step === 1 ? (
            <div className="max-w-2xl mx-auto space-y-5">
              {isQuantityPromoFlow ? (
                <>
                  {/* Cuadrícula visual de diseños participantes */}
                  <div className="p-2.5 rounded-xl bg-amber-50/90 border border-amber-300/80 text-amber-950 text-[11px] font-['Marcellus'] flex items-center gap-2 shadow-2xs">
                    <BeeCoinIcon className="w-4 h-4 shrink-0" />
                    <span>Las tarifas de promoción no acumulan BeeCoins ni beneficios VIP.</span>
                  </div>
                  <div className="p-4 rounded-2xl bg-white border border-[#DFD1BD] shadow-2xs space-y-3">
                    <div className="flex items-start justify-between gap-3 border-b border-[#E8DEC9] pb-2.5">
                      <div>
                        <label className="text-xs font-['Cinzel'] font-bold uppercase tracking-wider text-[#5D3704] block">
                          Elige tus diseños Press On
                        </label>
                        <p className="text-[11px] font-['Marcellus'] text-[#7A6655] mt-0.5">
                          Toca un diseño para agregarlo. Puedes elegir 1, 2, 3 o más sets y repetir el mismo diseño (por ejemplo, para tallas distintas).
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="text-[10px] font-['Cinzel'] font-bold uppercase tracking-wider text-[#9C7954] block">Seleccionados</span>
                        <span className="text-sm font-['Cinzel'] font-bold text-[#C89D3C]">{setSelections.length} set{setSelections.length === 1 ? '' : 's'}</span>
                      </div>
                    </div>

                    {participatingPressOnDesigns.length === 0 ? (
                      <div className="p-4 rounded-xl bg-[#FFF9EC] border border-[#D4AF37]/60 text-xs font-['Marcellus'] text-[#5D3704] flex items-start gap-2">
                        <Info className="w-4 h-4 text-[#C89D3C] shrink-0 mt-0.5" />
                        <span>Aún no hay diseños Press On activos para esta promo. Actívalos desde /admin y aparecerán aquí automáticamente.</span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                        {participatingPressOnDesigns.map((design) => {
                          const count = setSelections.filter((s) => s.designId === design.id).length;
                          const isSelected = count > 0;
                          const previewImg = resolveImageUrl(design.image) || getAssignedAistudioImage({ id: design.id, name: design.title, kind: 'promo' }) || IMAGE_FALLBACK_DATA_URI;
                          return (
                            <div
                              key={design.id}
                              className={`rounded-2xl border overflow-hidden bg-[#FAF7F2] transition-all shadow-2xs ${
                                isSelected ? 'border-[#5D3704] ring-1 ring-[#5D3704]/30' : 'border-[#DFD1BD] hover:border-[#D4AF37]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => { setZoomImageSrc(previewImg); setZoomImageTitle(design.title); setIsZoomOpen(true); }}
                                className="relative w-full aspect-[4/5] bg-[#EFE8DD] block cursor-pointer group"
                                title={`Ver ${design.title}`}
                              >
                                <img
                                  src={previewImg}
                                  alt={design.title}
                                  referrerPolicy="no-referrer"
                                  data-aistudio-fallback={getAssignedAistudioImage({ id: design.id, name: design.title, kind: 'promo' }) || ''}
                                  onError={(e) => handleImageError(e, getAssignedAistudioImage({ id: design.id, name: design.title, kind: 'promo' }) || IMAGE_FALLBACK_DATA_URI)}
                                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                                />
                                <div className="absolute top-2 right-2 w-7 h-7 rounded-full bg-[#FAF7F2]/95 border border-[#5D3704]/20 text-[#5D3704] flex items-center justify-center shadow-xs">
                                  <ZoomIn className="w-3.5 h-3.5" />
                                </div>
                                {isSelected && (
                                  <div className="absolute top-2 left-2 min-w-[24px] h-6 px-1.5 rounded-full bg-[#5D3704] text-white text-[10px] font-['Cinzel'] font-bold flex items-center justify-center shadow-sm border border-[#D4AF37]/60">
                                    {count}
                                  </div>
                                )}
                              </button>

                              <div className="p-2.5 space-y-2">
                                <p className="text-[10px] sm:text-[11px] font-['Cinzel'] font-bold text-[#5D3704] uppercase leading-snug text-center min-h-[2.2em] flex items-center justify-center">
                                  {design.title}
                                </p>

                                <div className="flex items-center justify-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => removeOneSetSelection(design.id)}
                                    disabled={!isSelected}
                                    className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-colors ${
                                      isSelected
                                        ? 'bg-[#F5EBE1] border-[#5D3704]/40 text-[#5D3704] hover:bg-[#ebdccf] cursor-pointer'
                                        : 'bg-gray-50 border-[#E5DDD0] text-[#B8AA98] cursor-not-allowed'
                                    }`}
                                    aria-label={`Quitar un set de ${design.title}`}
                                    title="Quitar"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <span className="min-w-[18px] text-center text-xs font-['Cinzel'] font-bold text-[#5D3704]">{count}</span>
                                  <button
                                    type="button"
                                    onClick={() => addSetSelection(design.id)}
                                    className="w-7 h-7 rounded-lg border border-[#5D3704]/40 bg-[#F5EBE1] text-[#5D3704] hover:bg-[#ebdccf] flex items-center justify-center cursor-pointer transition-colors"
                                    aria-label={`Agregar un set de ${design.title}`}
                                    title="Agregar"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="rounded-xl bg-[#FAF7F2] border border-[#E8DEC9] p-3 text-[11px] font-['Marcellus'] text-[#5D3704] flex flex-wrap gap-x-4 gap-y-1">
                      <span><strong>Promo:</strong> 1 set S/. {unitPrice.toFixed(2)} · 2 sets S/. {pairPrice.toFixed(2)} (cada par)</span>
                      <span><strong>Tu selección:</strong> {pairsCount} par(es) + {singlesCount} suelto(s)</span>
                      <span className="font-['Cinzel'] font-bold text-[#C89D3C]">Total: S/. {promoSetsTotal.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Recuadro de talla independiente por cada set elegido */}
                  {setSelections.length > 0 && (
                    <div className="p-4 rounded-2xl bg-white border border-[#DFD1BD] shadow-2xs space-y-3">
                      <div className="flex items-start justify-between gap-3 border-b border-[#E8DEC9] pb-2.5">
                        <div>
                          <label className="text-xs font-['Cinzel'] font-bold uppercase tracking-wider text-[#5D3704] block">
                            Talla y detalle por cada set
                          </label>
                          <p className="text-[11px] font-['Marcellus'] text-[#7A6655] mt-0.5">
                            Elige la talla de cada set de forma independiente. Si repetiste un diseño, puedes escoger tallas distintas.
                          </p>
                        </div>
                      </div>

                      <div className="space-y-3">
                        {setSelections.map((selection, index) => {
                          const selectedDesign = getSetDesign(selection);
                          const isReady = !!selectedDesign && !!selection.size && isSizeAvailableForDesign(selectedDesign, selection.size as SizeType);
                          const previewImg = resolveImageUrl(selectedDesign?.image) || getAssignedAistudioImage({ id: selectedDesign?.id, name: selectedDesign?.title, kind: 'promo' }) || IMAGE_FALLBACK_DATA_URI;
                          return (
                            <div key={selection.uid} className="p-3 sm:p-3.5 rounded-2xl border border-[#E8DEC9] bg-[#FAF7F2]/70 space-y-3">
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-3 min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => { setZoomImageSrc(previewImg); setZoomImageTitle(selectedDesign?.title || `Set ${index + 1}`); setIsZoomOpen(true); }}
                                    className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden border border-[#DFD1BD] bg-[#EFE8DD] shrink-0 cursor-pointer group"
                                    title="Ver foto"
                                  >
                                    <img src={previewImg} alt={selectedDesign?.title || 'Diseño'} referrerPolicy="no-referrer" data-aistudio-fallback={getAssignedAistudioImage({ id: selectedDesign?.id, name: selectedDesign?.title, kind: 'promo' }) || ''} onError={(e) => handleImageError(e, getAssignedAistudioImage({ id: selectedDesign?.id, name: selectedDesign?.title, kind: 'promo' }) || IMAGE_FALLBACK_DATA_URI)} className="w-full h-full object-cover" />
                                    <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                      <ZoomIn className="w-4 h-4 text-white" />
                                    </div>
                                  </button>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="text-[10px] font-['Cinzel'] font-bold uppercase tracking-wider text-[#9C7954]">Set {index + 1}</span>
                                      <span className={`text-[9px] font-['Cinzel'] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${isReady ? 'bg-[#F1F7EE] border-emerald-600/40 text-emerald-800' : 'bg-[#FFF9EC] border-[#D4AF37]/50 text-[#9C7954]'}`}>
                                        {isReady ? 'Listo' : 'Falta talla'}
                                      </span>
                                    </div>
                                    <p className="text-xs sm:text-sm font-['Cinzel'] font-bold text-[#5D3704] uppercase leading-snug break-words">
                                      {selectedDesign?.title || 'Diseño'}
                                    </p>
                                    <p className="text-[10px] sm:text-[11px] font-['Marcellus'] text-[#7A6655] leading-snug mt-0.5 line-clamp-2">
                                      {selectedDesign?.description || selectedDesign?.fullDesc || 'Set Press On artesanal reutilizable.'}
                                    </p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => removeSetSelectionByUid(selection.uid)}
                                  className="p-1.5 rounded-lg text-[#8C7664] hover:text-[#5D3704] hover:bg-[#F5EBE1] cursor-pointer shrink-0"
                                  title="Quitar este set"
                                  aria-label={`Quitar set ${index + 1}`}
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>

                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <label className="text-[11px] font-['Cinzel'] font-bold uppercase tracking-wider text-[#5D3704] block">
                                    Talla del set {index + 1}:
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => setShowSizeChart(true)}
                                    className="text-[10px] font-['Cinzel'] font-bold text-[#5D3704] underline underline-offset-2 cursor-pointer hover:text-[#C89D3C] flex items-center gap-1"
                                  >
                                    <Ruler className="w-3 h-3" />
                                    <span>VER TABLA DE TALLAS</span>
                                  </button>
                                </div>
                                <div className="grid grid-cols-4 gap-1.5">
                                  {(['XS', 'S', 'M', 'L'] as SizeType[]).map((size) => {
                                    const available = selectedDesign ? isSizeAvailableForDesign(selectedDesign, size) : true;
                                    const isSelected = selection.size === size;
                                    return (
                                      <button
                                        key={size}
                                        type="button"
                                        disabled={!available}
                                        onClick={() => available && updateSetSize(index, size)}
                                        className={`py-2 px-1 rounded-lg border text-[11px] font-['Cinzel'] font-bold transition-all flex flex-col items-center justify-center ${
                                          !available
                                            ? 'bg-gray-100/70 text-gray-400 border-gray-300 line-through opacity-60 cursor-not-allowed'
                                            : isSelected
                                            ? 'bg-[#F5EBE1] text-[#5D3704] border-[#5D3704] cursor-pointer'
                                            : 'bg-[#FAF7F2] text-[#5D3704]/80 border-[#DFD1BD] hover:border-[#5D3704]/50 cursor-pointer'
                                        }`}
                                      >
                                        <span>{size}</span>
                                        {!available && <span className="text-[8px] font-['Cinzel'] font-bold text-rose-700 block mt-0.5 no-underline uppercase tracking-wider">Agotado</span>}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#D4AF37]/60 flex items-start gap-2.5 shadow-2xs">
                    <Gift className="w-4 h-4 text-[#C89D3C] shrink-0 mt-0.5" />
                    <p className="text-xs font-['Marcellus'] text-[#5D3704]/90 leading-relaxed">
                      <strong>Cada set incluye su {includedKitInfo.label} de regalo</strong> sin costo adicional.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  {/* SELECCIONA TU TALLA */}
                  <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-['Cinzel'] font-bold uppercase tracking-wider text-[#5D3704] block">
                    SELECCIONA TU TALLA:
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowSizeChart(true)}
                    className="text-[11px] font-['Cinzel'] font-bold text-[#5D3704] hover:text-[#C89D3C] flex items-center gap-1 underline underline-offset-2 cursor-pointer transition-colors"
                  >
                    <span>Ver tabla de tallas</span>
                          <Ruler className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-2.5 sm:gap-4">
                  {(['XS', 'S', 'M', 'L'] as SizeType[]).map((size) => {
                    const isAvailable = selectedPromoPressOnDesign.sizeStock
                      ? (selectedPromoPressOnDesign.sizeStock[size] ?? true)
                      : (settings.sizeStock?.[size] ?? true);
                    const isSelected = selectedSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        disabled={!isAvailable}
                        onClick={() => isAvailable && setSelectedSize(size)}
                        className={`py-3 rounded-xl border text-xs sm:text-sm font-['Cinzel'] font-bold transition-all relative flex flex-col items-center justify-center ${
                          !isAvailable
                            ? 'bg-gray-100/70 text-gray-400 border-gray-300 line-through opacity-60 cursor-not-allowed'
                            : isSelected
                            ? 'bg-[#F5EBE1] text-[#5D3704] border-[#5D3704] ring-1 ring-[#5D3704] shadow-xs cursor-pointer'
                            : 'bg-[#FAF7F2] text-[#5D3704]/80 border-[#DFD1BD] hover:border-[#5D3704]/50 cursor-pointer'
                        }`}
                      >
                        <span>{size}</span>
                        {!isAvailable && (
                          <span className="text-[8px] font-['Cinzel'] font-bold text-rose-700 block mt-0.5 no-underline uppercase tracking-wider">
                            Agotado
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* KIT DE APLICACIÓN INCLUIDO (dinámico, estética catálogo general) */}
              <div className="space-y-2.5 sm:space-y-3 pt-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] sm:text-xs font-['Cinzel'] font-bold uppercase tracking-wider text-[#5D3704] block leading-tight">
                    KIT DE APLICACIÓN INCLUIDO:
                  </label>
                </div>

                {/* Banner de beneficio */}
                <div className="p-3 sm:p-3.5 bg-[#FAF7F2] rounded-2xl border border-[#D4AF37]/50 text-xs font-['Marcellus'] text-[#5D3704] flex items-center gap-2.5 shadow-2xs">
                  <Gift className="w-4 h-4 shrink-0 text-[#C89D3C]" />
                  <span>
                    <strong>¡Beneficio aplicado!</strong> Tu set incluye el{' '}
                    <strong>{includedKitInfo.label} (Valorizado en S/. {includedKitInfo.value.toFixed(2)}) ¡GRATIS!</strong> y un regalito sorpresa ♥
                  </span>
                </div>

                {/* Tarjeta del kit incluido */}
                <div className="p-3 sm:p-4 rounded-2xl border border-[#C89D3C] bg-[#FAF7F2] flex items-start justify-between gap-2.5 sm:gap-3 shadow-2xs">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                      <span className="text-[11px] sm:text-sm font-['Cinzel'] font-bold text-[#5D3704] tracking-wide uppercase leading-tight">
                        {includedKitInfo.label}
                      </span>
                      <span className="text-[9px] font-['Cinzel'] font-bold uppercase tracking-wider text-[#D4AF37] border border-[#D4AF37] bg-[#FAF7F2] px-2 py-0.5 rounded-full shadow-2xs whitespace-nowrap shrink-0">
                        ¡INCLUIDO GRATIS!
                      </span>
                    </div>
                    <p className="text-[10px] sm:text-xs font-['Marcellus'] text-[#5D3704]/80 mt-1 sm:mt-1.5 leading-snug">
                      {includedKitInfo.desc}
                    </p>
                  </div>
                  <div className="text-right shrink-0 whitespace-nowrap self-center sm:self-start">
                    <span className="line-through text-[#5D3704]/40 mr-1 sm:mr-1.5 text-[10px] sm:text-[11px] font-['Cinzel'] font-bold">
                      S/. {includedKitInfo.value.toFixed(2)}
                    </span>
                    <span className="text-[#C89D3C] font-bold text-xs sm:text-sm font-['Cinzel'] whitespace-nowrap">S/. 0.00</span>
                  </div>
                </div>
              </div>
                </>
              )}

              {/* SERVICIOS ADICIONALES: desplegable visible en Pack Duo e individual */}
              <div className="border border-[#DFD1BD] rounded-2xl overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={() => setIsAccordionOpen(!isAccordionOpen)}
                  className="w-full p-4 bg-[#F5EBE1]/70 hover:bg-[#F5EBE1] flex items-center justify-between text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#C89D3C]" />
                    <span className="text-xs font-['Cinzel'] font-bold uppercase text-[#5D3704]">
                      SERVICIOS ADICIONALES:
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[#5D3704]">
                    {selectedAdditionals.length > 0 && (
                      <span className="text-[10px] font-['Cinzel'] font-bold bg-[#5D3704] text-white px-2 py-0.5 rounded-full">
                        {selectedAdditionals.length} seleccionados
                      </span>
                    )}
                    {isAccordionOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                </button>

                {isAccordionOpen && (
                  <div className="p-4 space-y-3 bg-[#FAF7F2] border-t border-[#E8DEC9] max-h-60 overflow-y-auto">
                    {pressOnAdditionals.length === 0 ? (
                      <p className="text-xs font-['Marcellus'] text-[#5D3704]/70">
                        No hay adicionales registrados para esta sección.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {pressOnAdditionals.map((add: any) => {
                          const isChecked = selectedAdditionals.includes(add.id);
                          return (
                            <div
                              key={add.id}
                              role="button"
                              tabIndex={0}
                              onClick={() => toggleAdditionalItem(add.id)}
                              onKeyDown={(e) => {
                                if (e.key === ' ' || e.key === 'Enter') {
                                  e.preventDefault();
                                  toggleAdditionalItem(add.id);
                                }
                              }}
                              className={`p-3 rounded-xl border flex items-start justify-between cursor-pointer transition-all select-none ${
                                isChecked
                                  ? 'bg-white border-[#5D3704] ring-1 ring-[#5D3704] shadow-xs'
                                  : 'bg-white/80 border-[#DFD1BD] hover:border-[#5D3704]/40 hover:bg-white'
                              }`}
                            >
                              <div className="flex items-start gap-2.5 pointer-events-none">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  readOnly
                                  tabIndex={-1}
                                  className="mt-0.5 text-[#5D3704] accent-[#5D3704]"
                                />
                                <div>
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs font-['Cinzel'] font-bold text-[#5D3704]">
                                      {add.name}
                                    </span>
                                    {add.badge?.trim() && (
                                      <span className="text-[9px] font-['Cinzel'] font-bold uppercase tracking-wider bg-[#F5EBE1] text-[#8C6B1C] border border-[#D4AF37]/50 px-1.5 py-0.5 rounded-md shrink-0">
                                        {add.badge.trim()}
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[10px] font-['Marcellus'] text-[#5D3704]/70 line-clamp-1">
                                    {add.description}
                                  </span>
                                </div>
                              </div>
                              <span className="text-xs font-['Cinzel'] font-bold text-[#C89D3C] shrink-0 ml-2 pointer-events-none">
                                + S/. {add.price}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : step === 2 ? (
            /* STEP 2: DATOS Y ENTREGA */
            <div className="max-w-2xl mx-auto space-y-6">
              {/* Modalidad de entrega */}
              <div className="space-y-3">
                <label className="text-xs font-['Cinzel'] font-bold uppercase tracking-wider text-[#5D3704] block">
                  ELIGE TU MODALIDAD DE ENTREGA:
                </label>

                <div className="space-y-3">
                  {/* Fila 1: Tarjetas Principales de Selección en Grid 2 columnas (Alineación perfecta y misma altura) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-stretch">
                    {/* Opción 1: Studio */}
                    <div
                      onClick={() => setDeliveryType('studio')}
                      className={`p-4.5 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between h-full ${
                        deliveryType === 'studio'
                          ? 'bg-[#F5EBE1] border-[#5D3704] shadow-xs ring-1 ring-[#5D3704]'
                          : 'bg-white border-[#DFD1BD] hover:border-[#5D3704]/40'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-2 text-xs font-['Cinzel'] font-bold text-[#5D3704]">
                            <Store className="w-4 h-4 text-[#5D3704]" />
                            <span>STUDIO • JESÚS MARÍA</span>
                          </div>
                          <span className="text-[10px] font-['Cinzel'] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                            GRATIS
                          </span>
                        </div>
                        <p className="text-[11px] font-['Marcellus'] text-[#5D3704]/80 leading-relaxed">
                          ¡Te esperamos con mucho gusto! Puedes pasar a recoger tu set apenas recibas nuestro mensaje de confirmación ❤️.
                        </p>
                      </div>
                    </div>

                    {/* Opción 2: Envío a Domicilio */}
                    <div
                      onClick={() => setDeliveryType('delivery')}
                      className={`p-4.5 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between h-full ${
                        deliveryType === 'delivery'
                          ? 'bg-[#F5EBE1] border-[#5D3704] shadow-xs ring-1 ring-[#5D3704]'
                          : 'bg-white border-[#DFD1BD] hover:border-[#5D3704]/40'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-2 text-xs font-['Cinzel'] font-bold text-[#5D3704]">
                            <Truck className="w-4 h-4 text-[#5D3704]" />
                            <span>ENVÍO A DOMICILIO</span>
                          </div>
                        </div>
                        <p className="text-[11px] font-['Marcellus'] text-[#5D3704]/80 leading-relaxed">
                          El tiempo y costo de entrega puede variar según tu ubicación. Hacemos envíos a todo el Perú ✈️.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Formulario de datos personales en dos columnas */}
              <div className="bg-white p-5 sm:p-6 rounded-3xl border border-[#DFD1BD] space-y-4 shadow-xs">
                <div className="border-b border-[#EFE5D7] pb-2">
                  <h3 className="text-xs sm:text-sm font-['Cinzel'] font-bold uppercase tracking-wider text-[#5D3704]">
                    TUS DATOS PERSONALES:
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Fila 1: Nombres (izq) y Apellidos (der) */}
                  <div>
                    <label className="text-xs font-['Cinzel'] font-bold uppercase tracking-wider text-[#5D3704] block mb-1.5">
                      NOMBRES *
                    </label>
                    <input
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Ej: Valeria"
                      className="w-full p-3 text-xs sm:text-sm bg-[#FAF7F2] border border-[#5D3704]/25 rounded-2xl font-['Marcellus'] text-[#5D3704] placeholder-[#5D3704]/40 focus:border-[#5D3704] focus:outline-none focus:ring-1 focus:ring-[#5D3704] transition-all"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-['Cinzel'] font-bold uppercase tracking-wider text-[#5D3704] block mb-1.5">
                      APELLIDOS *
                    </label>
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Ej: Mendoza"
                      className="w-full p-3 text-xs sm:text-sm bg-[#FAF7F2] border border-[#5D3704]/25 rounded-2xl font-['Marcellus'] text-[#5D3704] placeholder-[#5D3704]/40 focus:border-[#5D3704] focus:outline-none focus:ring-1 focus:ring-[#5D3704] transition-all"
                    />
                  </div>

                  {/* Fila 2: WhatsApp (izq) e Instagram (der) */}
                  <div>
                    <label className="text-xs font-['Cinzel'] font-bold uppercase tracking-wider text-[#5D3704] block mb-1.5">
                      WHATSAPP DE CONTACTO *
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Ej: 987 654 321"
                      className="w-full p-3 text-xs sm:text-sm bg-[#FAF7F2] border border-[#5D3704]/25 rounded-2xl font-['Marcellus'] text-[#5D3704] placeholder-[#5D3704]/40 focus:border-[#5D3704] focus:outline-none focus:ring-1 focus:ring-[#5D3704] transition-all"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-['Cinzel'] font-bold uppercase tracking-wider text-[#5D3704] block mb-1.5">
                      INSTAGRAM <span className="text-[10px] font-normal opacity-65">(OPCIONAL)</span>
                    </label>
                    <input
                      type="text"
                      value={instagram}
                      onChange={(e) => setInstagram(e.target.value)}
                      placeholder="Ej: @tuusuario"
                      className="w-full p-3 text-xs sm:text-sm bg-[#FAF7F2] border border-[#5D3704]/25 rounded-2xl font-['Marcellus'] text-[#5D3704] placeholder-[#5D3704]/40 focus:border-[#5D3704] focus:outline-none focus:ring-1 focus:ring-[#5D3704] transition-all"
                    />
                  </div>

                  {/* Fila 3, 4 y 5: Datos de envío detallados si es domicilio */}
                  {deliveryType === 'delivery' && (
                    <div className="col-span-1 sm:col-span-2 space-y-3.5 pt-3 border-t border-[#EFE5D7]">
                      {/* Fila 3: DEPTO / PROVINCIA * (izquierda) | DISTRITO * (derecha) */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="text-xs font-['Cinzel'] font-bold uppercase tracking-wider text-[#5D3704] block mb-1.5">
                            DEPTO / PROVINCIA *
                          </label>
                          <input
                            type="text"
                            value={departmentProvince}
                            onChange={(e) => setDepartmentProvince(e.target.value)}
                            placeholder="Ej: Lima / Lima"
                            className="w-full p-3 text-xs sm:text-sm bg-[#FAF7F2] border border-[#5D3704]/25 rounded-2xl font-['Marcellus'] text-[#5D3704] placeholder-[#5D3704]/40 focus:border-[#5D3704] focus:outline-none focus:ring-1 focus:ring-[#5D3704] transition-all"
                          />
                        </div>

                        <div>
                          <label className="text-xs font-['Cinzel'] font-bold uppercase tracking-wider text-[#5D3704] block mb-1.5">
                            DISTRITO *
                          </label>
                          <input
                            type="text"
                            value={district}
                            onChange={(e) => setDistrict(e.target.value)}
                            placeholder="Ej: Jesús María"
                            className="w-full p-3 text-xs sm:text-sm bg-[#FAF7F2] border border-[#5D3704]/25 rounded-2xl font-['Marcellus'] text-[#5D3704] placeholder-[#5D3704]/40 focus:border-[#5D3704] focus:outline-none focus:ring-1 focus:ring-[#5D3704] transition-all"
                          />
                        </div>
                      </div>

                      {/* Fila 4 y 5: DIRECCIÓN EXACTA (izquierda) | REFERENCIA DE ENTREGA (derecha) */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="text-xs font-['Cinzel'] font-bold uppercase tracking-wider text-[#5D3704] block mb-1.5">
                            DIRECCIÓN EXACTA <span className="text-[10px] font-normal opacity-65">(CALLE, NÚMERO, DPTO)</span> *
                          </label>
                          <input
                            type="text"
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            placeholder="Ej: Av. San Felipe 520 Dpto 402"
                            className="w-full p-3 text-xs sm:text-sm bg-[#FAF7F2] border border-[#5D3704]/25 rounded-2xl font-['Marcellus'] text-[#5D3704] placeholder-[#5D3704]/40 focus:border-[#5D3704] focus:outline-none focus:ring-1 focus:ring-[#5D3704] transition-all"
                          />
                        </div>

                        <div>
                          <label className="text-xs font-['Cinzel'] font-bold uppercase tracking-wider text-[#5D3704] block mb-1.5">
                            REFERENCIA DE ENTREGA <span className="text-[10px] font-normal opacity-65">(FRENTE A, ALTURA, ETC.)</span>
                          </label>
                          <input
                            type="text"
                            value={reference}
                            onChange={(e) => setReference(e.target.value)}
                            placeholder="Ej: Frente al parque, edificio de ladrillos vista"
                            className="w-full p-3 text-xs sm:text-sm bg-[#FAF7F2] border border-[#5D3704]/25 rounded-2xl font-['Marcellus'] text-[#5D3704] placeholder-[#5D3704]/40 focus:border-[#5D3704] focus:outline-none focus:ring-1 focus:ring-[#5D3704] transition-all"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* STEP 3: PAGO Y CONFIRMACIÓN */
            <div className="max-w-2xl mx-auto space-y-5">
              <div className="p-4 sm:p-5 rounded-2xl bg-[#F5EBE1] border border-[#5D3704]/20 backdrop-blur-xs shadow-xs">
                <div className="text-xs font-['Marcellus'] text-[#5D3704] leading-relaxed">
                  <strong className="font-['Cinzel'] font-bold block mb-0.5 text-sm">✦ Último paso para confirmar tu pedido ✦</strong>
                  Para reservar tu pedido, coordinamos el pago total a través de Yape, Plin o BCP. Una vez enviado tu número de operación, te enviará a nuestro WhatsApp automáticamente para coordinar los últimos detalles. ¡Estás a un solo paso!
                </div>
              </div>

              {/* Desglose de tu orden */}
              <div className="bg-white/95 p-5 rounded-2xl border border-[#5D3704]/20 space-y-3 shadow-xs">
                <div className="flex items-center justify-between border-b border-[#EFE5D7] pb-2">
                  <span className="text-xs font-['Cinzel'] font-bold uppercase text-[#5D3704]">
                    DESGLOSE DE TU ORDEN PRESS-ON PROMO
                  </span>
                  <span className="text-[11px] font-['Cinzel'] font-bold text-[#5D3704]/70">
                    Cliente: {firstName} {lastName}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs font-['Marcellus'] text-[#5D3704]">
                  {isDuoPressOn ? (
                    <>
                      <div className="flex justify-between">
                        <span>• Set 1: {duoSetDesigns[0]?.title || 'N/A'} (Talla {duoSelections[0].size || 'N/A'})</span>
                        <span className="font-bold font-mono">Incluido</span>
                      </div>
                      <div className="flex justify-between">
                        <span>• Set 2: {duoSetDesigns[1]?.title || 'N/A'} (Talla {duoSelections[1].size || 'N/A'})</span>
                        <span className="font-bold font-mono">Incluido</span>
                      </div>
                    </>
                  ) : isQuantityPromoFlow ? (
                    <>
                      <div className="flex justify-between">
                        <span>• Cantidad: <strong>{quantity} set{quantity===1?'':'s'}</strong></span>
                        <span className="font-bold font-mono">S/. {promoSetsTotal.toFixed(2)}</span>
                      </div>
                      {setSelections.map((sel, idx) => {
                        const d = getSetDesign(sel);
                        return (
                          <div key={idx} className="flex justify-between gap-2">
                            <span className="min-w-0">• Set {idx+1}: <strong className="break-words">{d?.title || 'Diseño'}</strong> (Talla {sel.size || 'N/A'})</span>
                            <span className="font-bold font-mono shrink-0">Incluido</span>
                          </div>
                        );
                      })}
                      <div className="flex justify-between text-[11px] text-[#8C6B1C]">
                        <span>• Desglose: {pairsCount} par(es) x S/. {pairPrice.toFixed(2)} + {singlesCount} suelto(s) x S/. {unitPrice.toFixed(2)}</span>
                        <span className="font-bold font-mono">S/. {promoSetsTotal.toFixed(2)}</span>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between">
                      <span>• {selectedPromoPressOnDesign.title} (Talla {selectedSize})</span>
                      <span className="font-bold font-mono">S/. {basePromoPrice.toFixed(2)}</span>
                    </div>
                  )}

                  <div className="flex justify-between">
                    <span>• {isDuoPressOn ? 'Kits de Aplicación' : 'Kit de Aplicación'} ({orderKitText})</span>
                    <span className="font-bold font-mono">
                      S/. 0.00 (Incluido en Promo)
                    </span>
                  </div>

                  {applyBirthdayDiscount && birthdayDiscount.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-800">
                      <span>• Beneficio de Ruleta ({birthdayDiscount.label})</span>
                      <span className="font-bold font-mono">- S/. {birthdayDiscount.discountAmount.toFixed(2)}</span>
                    </div>
                  )}

                  {clientDiscountAmount > 0 && (
                    <div className="flex justify-between text-[#8C6B1C]">
                      <span>• Descuento clienta ({clientDiscountPercent}%)</span>
                      <span className="font-bold font-mono">- S/. {clientDiscountAmount.toFixed(2)}</span>
                    </div>
                  )}

                  {selectedAdditionals.length > 0 && (
                    <div className="flex justify-between">
                      <span>• Servicios Adicionales ({selectedAdditionals.length})</span>
                      <span className="font-bold font-mono">+ S/. {additionalsTotal.toFixed(2)}</span>
                    </div>
                  )}

                  <div className="flex justify-between pt-2 border-t border-[#DFD1BD] font-bold text-sm text-[#5D3704] font-['Cinzel']">
                    <span>TOTAL ESTIMADO:</span>
                    <span className="text-[#C89D3C] text-base font-mono">S/. {finalTotal.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Selector de métodos de pago */}
              <div className="space-y-3">
                <label className="text-xs font-['Cinzel'] font-bold uppercase tracking-wider text-[#5D3704] block">
                  ELIGE TU MÉTODO DE PAGO:
                </label>

                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('yape')}
                    className={`p-3 rounded-2xl border text-center transition-all cursor-pointer flex items-center justify-center ${
                      paymentMethod === 'yape'
                        ? 'bg-[#742384]/20 border-[#742384] ring-2 ring-[#742384]/40 text-[#5D3704] font-bold shadow-xs'
                        : 'bg-[#742384]/10 border-[#742384]/30 hover:bg-[#742384]/15 text-[#5D3704]'
                    }`}
                  >
                    <img src="/assets/logos/yape.svg" alt="Yape" className="h-10 w-auto object-contain mx-auto" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('plin')}
                    className={`p-3 rounded-2xl border text-center transition-all cursor-pointer flex items-center justify-center overflow-hidden ${
                      paymentMethod === 'plin'
                        ? 'bg-[#009FE3]/20 border-[#009FE3] ring-2 ring-[#009FE3]/40 text-[#5D3704] font-bold shadow-xs'
                        : 'bg-[#009FE3]/10 border-[#009FE3]/30 hover:bg-[#009FE3]/15 text-[#5D3704]'
                    }`}
                  >
                    <img src="/assets/logos/plin.svg" alt="Plin" className="h-10 w-auto object-contain mx-auto" style={{ transform: 'scale(2) translateY(12%)', clipPath: 'inset(0 0 25% 0)' }} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('bcp')}
                    className={`p-3 rounded-2xl border text-center transition-all cursor-pointer flex items-center justify-center ${
                      paymentMethod === 'bcp'
                        ? 'bg-[#002A68]/20 border-[#002A68] ring-2 ring-[#002A68]/40 text-[#5D3704] font-bold shadow-xs'
                        : 'bg-[#002A68]/10 border-[#002A68]/30 hover:bg-[#002A68]/15 text-[#5D3704]'
                    }`}
                  >
                    <img src="/assets/logos/bcp.svg" alt="BCP" className="h-6 w-auto object-contain mx-auto" />
                  </button>
                </div>

                {/* Payment Box details with Golden QR code beside (idéntico a Press On Nails) */}
                <div className="p-4 rounded-2xl bg-white/90 border border-[#5D3704]/20 backdrop-blur-xs flex flex-col md:flex-row items-center justify-between gap-5">
                  {/* Details */}
                  <div className="flex-1 space-y-2 text-left w-full">
                    {paymentMethod === 'bcp' ? (
                      <div className="space-y-2">
                        <span className="text-[10px] font-['Cinzel'] font-bold uppercase tracking-wider text-[#5D3704]/80 block">
                          Transferencia Bancaria BCP
                        </span>
                        <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#5D3704]/20 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-['Cinzel'] font-bold">Cuenta BCP:</span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold">{settings.bcpAccount}</span>
                              <button
                                type="button"
                                onClick={() => copyToClipboard(settings.bcpAccount, 'bcp_acc')}
                                className="p-1 rounded bg-[#F5EBE1] hover:bg-[#ebdccf] cursor-pointer"
                              >
                                {copiedField === 'bcp_acc' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="font-['Cinzel'] font-bold">Código CCI:</span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-[11px]">{settings.bcpCci}</span>
                              <button
                                type="button"
                                onClick={() => copyToClipboard(settings.bcpCci, 'bcp_cci')}
                                className="p-1 rounded bg-[#F5EBE1] hover:bg-[#ebdccf] cursor-pointer"
                              >
                                {copiedField === 'bcp_cci' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-1 border-t border-[#5D3704]/10">
                            <span className="font-['Cinzel'] font-bold">Titular:</span>
                            <span className="font-['Marcellus'] font-bold">{settings.bcpName || 'Gabee Estudio'}</span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <span className="text-[10px] font-['Cinzel'] font-bold uppercase tracking-wider text-[#5D3704]/80 block">
                          Número Oficial de {paymentMethod.toUpperCase()}
                        </span>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xl font-bold font-mono tracking-wider text-[#5D3704]">
                            {paymentMethod === 'yape' ? settings.yapeNumber || '+51 934 403 311' : settings.plinNumber || '+51 934 403 311'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              copyToClipboard(
                                paymentMethod === 'yape' ? settings.yapeNumber || '+51 934 403 311' : settings.plinNumber || '+51 934 403 311',
                                'phone'
                              )
                            }
                            className="p-1.5 rounded-lg bg-[#F5EBE1] text-[#5D3704] hover:bg-[#ebdccf] transition-all cursor-pointer"
                            title="Copiar número"
                          >
                            {copiedField === 'phone' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                          </button>
                        </div>
                        <p className="text-xs font-['Marcellus'] text-[#5D3704]/80 mt-1">
                          Titular: <strong>{paymentMethod === 'yape' ? settings.yapeName || 'Gabriela K. - Gabee Estudio' : settings.plinName || 'Gabriela K. - Gabee Estudio'}</strong>
                        </p>
                      </div>
                    )}

                    <div className="pt-2 border-t border-[#5D3704]/10 space-y-1 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="font-['Marcellus'] font-bold">Total a cancelar:</span>
                        <div className="text-right">
                          {clientDiscountAmount > 0 && (
                            <div className="text-[10px] text-[#A3485E] line-through font-sans">
                              S/. {calculatedTotal.toFixed(2)}
                            </div>
                          )}
                          <span className="font-mono font-bold text-[#5D3704]">S/. {finalTotal.toFixed(2)}</span>
                        </div>
                      </div>
                      {clientDiscountAmount > 0 && (
                        <div className="flex justify-between items-center text-[11px] text-[#8C6B1C] font-bold">
                          <span>Descuento clienta {clientDiscountPercent}% aplicado:</span>
                          <span>-S/. {clientDiscountAmount.toFixed(2)}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Golden QR Code beside (Exclusivo para Yape y Plin, sin QR para BCP) */}
                  {(paymentMethod === 'yape' || paymentMethod === 'plin') && (
                    <div className="p-2.5 bg-white rounded-2xl border border-[#D4AF37]/60 shadow-[0_2px_10px_rgba(212,175,55,0.15)] shrink-0 flex flex-col items-center justify-center">
                      <img
                        src={settings.yapeQrImage || '/assets/aistudio/yape.jpg'}
                        alt="QR Oficial Yape / Plin"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = '/assets/aistudio/yape.jpg';
                        }}
                        className="w-28 h-28 sm:w-32 sm:h-32 object-contain rounded-xl transition-all duration-300"
                      />
                      <span className="text-[10px] font-['Cinzel'] font-bold text-[#5D3704] mt-2 uppercase tracking-wider text-center block">
                        ESCANEAR PARA PAGAR
                      </span>
                    </div>
                  )}
                </div>

                {/* CAMPO OBLIGATORIO DE NÚMERO DE OPERACIÓN DE PAGO ESTANDARIZADO */}
                <OperationCodeInput
                  value={paymentOperationNumber}
                  onChange={setPaymentOperationNumber}
                  label={`Ingresa aquí el número de operación de tu ${paymentMethod.toUpperCase()} o Transferencia *`}
                  subtitle="Nos ayuda a verificar tu abono al instante y asegurar tu pedido Press On Promo ✨"
                  placeholder="Ej: 849201 (6 a 9 dígitos numéricos)"
                />
              </div>
            </div>
          )}
        </div>

        {/* ============================================================== */}
        {/* COMPOSICIÓN COMPLETA Y FIJA DEL PIE DE PÁGINA (ESTILO ges.png) */}
        {/* ============================================================== */}
        {!orderConfirmed && (
          <div
            className="relative z-10 px-3 sm:px-6 py-3 sm:py-3.5 border-t border-[#E8DEC9] shrink-0"
            style={{
              backgroundColor: '#FAF7F2',
              backgroundImage: "url('/assets/aistudio/Inicio_5d3704_dd6e8988.png')",
              backgroundSize: '200px auto',
              backgroundPosition: 'center',
              backgroundRepeat: 'repeat',
            }}
          >
            {/* Móvil/tablet: TOTAL ESTIMADO en fila propia; botones debajo. Escritorio intacto. */}
            <div className="flex flex-col gap-2.5 md:hidden">
              {step === 1 && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F5EBE1]/90 border border-[#D4AF37]/60 px-3 py-2 shadow-2xs">
                  <div className="flex items-center gap-2 min-w-0">
                    {!isDuoPressOn && currentUser?.roulettePrize && (
                      <BirthdayDiscountButton
                        isApplied={applyBirthdayDiscount}
                        onToggle={() => setApplyBirthdayDiscount(!applyBirthdayDiscount)}
                        discountAmount={birthdayDiscount.discountAmount}
                      />
                    )}
                    <span className="text-[10px] font-['Cinzel'] font-bold text-[#5D3704]/80 uppercase tracking-wider whitespace-nowrap">
                      TOTAL ESTIMADO:
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    {(applyBirthdayDiscount && birthdayDiscount.discountAmount > 0) || clientDiscountAmount > 0 ? (
                      <span className="text-[10px] text-[#A3485E] line-through font-sans block whitespace-nowrap">S/. {calculatedTotal.toFixed(2)}</span>
                    ) : null}
                    <span className="text-sm font-['Cinzel'] font-bold text-[#5D3704] whitespace-nowrap">S/. {finalTotal.toFixed(2)}</span>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={step === 1 ? handleCloseAndReset : handlePrevStep}
                  className="py-2.5 px-3 rounded-xl border border-[#5D3704]/40 bg-[#F5EBE1] hover:bg-[#ebdccf] text-[#5D3704] text-xs font-['Cinzel'] font-bold uppercase tracking-wider cursor-pointer flex items-center gap-1.5 transition-colors shadow-2xs shrink-0 whitespace-nowrap"
                >
                  {step === 1 ? (
                    <span>CANCELAR</span>
                  ) : (
                    <>
                      <ArrowLeft className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                      <span>ATRÁS</span>
                    </>
                  )}
                </button>

                <div className="flex items-center gap-2 min-w-0">
                  {step === 1 && <BeeCoinsFooterBadge totalEstimated={finalTotal} isPromo={true} />}
                  {step < 3 ? (
                    <button
                      type="button"
                      onClick={handleNextStep}
                      className="py-2.5 px-4 rounded-xl bg-[#F5EBE1] border border-[#5D3704]/40 hover:bg-[#ebdccf] text-[#5D3704] text-xs font-['Cinzel'] font-bold uppercase tracking-wider shadow-xs transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <span>CONTINUAR</span>
                      <ArrowRight className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleConfirmAndWhatsApp}
                      className="py-2.5 px-3 rounded-xl bg-[#FDFBF7] border border-[#C5A059] hover:bg-[#F2E5D5] text-[#5D3704] text-[10px] sm:text-xs font-['Cinzel'] font-bold uppercase tracking-wide shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 min-w-0 leading-tight text-center"
                    >
                      <span className="whitespace-normal break-normal">{isSubmitting ? 'PROCESANDO...' : 'CONFIRMAR PEDIDO Y VALIDAR OPERACIÓN'}</span>
                      <Send className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Escritorio: diseño original intacto */}
            <div className="hidden md:flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={step === 1 ? handleCloseAndReset : handlePrevStep}
                className="py-2.5 px-4 sm:px-5 rounded-xl border border-[#5D3704]/40 bg-[#F5EBE1] hover:bg-[#ebdccf] text-[#5D3704] text-xs font-['Cinzel'] font-bold uppercase tracking-wider cursor-pointer flex items-center gap-1.5 transition-colors shadow-2xs shrink-0 whitespace-nowrap"
              >
                {step === 1 ? (
                  <span>CANCELAR</span>
                ) : (
                  <>
                    <ArrowLeft className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>ATRÁS</span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-2 sm:gap-3">
                {step === 1 && (
                  <>
                    {!isDuoPressOn && currentUser?.roulettePrize && (
                      <BirthdayDiscountButton
                        isApplied={applyBirthdayDiscount}
                        onToggle={() => setApplyBirthdayDiscount(!applyBirthdayDiscount)}
                        discountAmount={birthdayDiscount.discountAmount}
                      />
                    )}
                    <BeeCoinsFooterBadge totalEstimated={finalTotal} isPromo={true} />
                    <div className="px-3.5 py-1.5 rounded-xl bg-[#F5EBE1]/90 border border-[#D4AF37]/60 shadow-2xs text-right">
                      <span className="text-[9px] uppercase font-['Cinzel'] font-bold text-[#5D3704]/80 block whitespace-nowrap">
                        TOTAL ESTIMADO:
                      </span>
                      <div className="text-xs sm:text-sm font-['Cinzel'] font-bold text-[#5D3704] whitespace-nowrap">
                        {(applyBirthdayDiscount && birthdayDiscount.discountAmount > 0) || clientDiscountAmount > 0 ? (
                          <div className="flex items-center justify-end gap-1">
                            {clientDiscountAmount > 0 && (
                              <span className="text-[9px] font-['Marcellus'] text-[#8C6B1C] whitespace-nowrap">
                                {clientDiscountPercent}% descuento:
                              </span>
                            )}
                            <span className="text-[10px] text-[#A3485E] line-through font-sans whitespace-nowrap">
                              S/. {calculatedTotal.toFixed(2)}
                            </span>
                          </div>
                        ) : null}
                        <span className="whitespace-nowrap">S/. {finalTotal.toFixed(2)}</span>
                      </div>
                    </div>
                  </>
                )}

                {step < 3 ? (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="py-2.5 px-4 sm:px-5 rounded-xl bg-[#F5EBE1] border border-[#5D3704]/40 hover:bg-[#ebdccf] text-[#5D3704] text-xs font-['Cinzel'] font-bold uppercase tracking-wider shadow-xs transition-all flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <span>CONTINUAR</span>
                    <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleConfirmAndWhatsApp}
                    className="py-3 px-5 sm:px-6 rounded-xl bg-[#FDFBF7] border border-[#C5A059] hover:bg-[#F2E5D5] text-[#5D3704] text-xs font-['Cinzel'] font-bold uppercase tracking-wider shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shrink-0 whitespace-nowrap"
                  >
                    <span>{isSubmitting ? 'PROCESANDO...' : 'CONFIRMAR PEDIDO Y VALIDAR OPERACIÓN'}</span>
                    <Send className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* SUB-MODAL : TABLA DE MEDIDAS EN CENTÍMETROS (TABLAS PARA MEDIR TU TALLA) */}
      {showSizeChart && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs animate-fadeIn">
          <div className="bg-[#FAF7F2] border border-[#D4AF37]/50 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div
              className="px-5 py-3.5 border-b border-[#E8DEC9] flex items-center justify-between shrink-0"
              style={{
                backgroundImage: "url('/assets/aistudio/Inicio_5d3704_dd6e8988.png')",
                backgroundSize: '200px auto',
                backgroundPosition: 'center',
                backgroundRepeat: 'repeat',
              }}
            >
              <div className="px-3.5 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#D4AF37]/50 shadow-xs">
                <h4 className="font-['Cinzel'] font-bold text-xs sm:text-sm text-[#5D3704] tracking-wider uppercase">
                  TABLAS PARA MEDIR TU TALLA:
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowSizeChart(false)}
                className="p-1.5 bg-white/90 hover:bg-white rounded-full text-[#5D3704] hover:text-[#C89D3C] cursor-pointer shadow-xs transition-colors"
                title="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1 bg-[#FAF7F2]/90">
              {ALL_SIZE_CHARTS.map((chart) => (
                <div
                  key={chart.key}
                  className="bg-white/95 rounded-2xl p-4 sm:p-5 border border-[#D4AF37]/40 shadow-xs space-y-3"
                >
                  <div className="border-b border-[#D4AF37]/25 pb-2.5">
                    <h5 className="font-['Cinzel'] font-bold text-sm sm:text-base text-[#5D3704]">
                      {chart.title}
                    </h5>
                    <p className="text-xs font-['Marcellus'] text-[#5D3704]/80 italic mt-0.5">
                      {chart.description}
                    </p>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-center text-xs border-collapse border border-[#DFD1BD]">
                      <thead>
                        <tr className="bg-[#5D3704]/10 text-[#5D3704] font-['Cinzel'] font-bold">
                          <th className="border border-[#DFD1BD] p-2 text-left sm:text-center">Dedo</th>
                          <th className="border border-[#DFD1BD] p-2">XS</th>
                          <th className="border border-[#DFD1BD] p-2">S</th>
                          <th className="border border-[#DFD1BD] p-2">M</th>
                          <th className="border border-[#DFD1BD] p-2">L</th>
                        </tr>
                      </thead>
                      <tbody className="font-['Marcellus'] text-[#5D3704]">
                        {chart.rows.map((row) => (
                          <tr key={row.finger} className="hover:bg-[#FAF7F2] transition-colors">
                            <td className="border border-[#DFD1BD] p-2 font-bold font-['Cinzel'] text-left sm:text-center text-[#5D3704]">
                              {row.finger}
                            </td>
                            <td className="border border-[#DFD1BD] p-2">{row.xs}</td>
                            <td className="border border-[#DFD1BD] p-2">{row.s}</td>
                            <td className="border border-[#DFD1BD] p-2">{row.m}</td>
                            <td className="border border-[#DFD1BD] p-2">{row.l}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}

              <div className="p-3.5 rounded-xl bg-[#F5EBE1]/80 border border-[#D4AF37]/40 text-[#5D3704]">
                <p className="text-xs font-['Marcellus'] leading-relaxed">
                  * Si tus medidas están entre dos tallas, te recomendamos seleccionar la mayor, ya que así podrás limarla por los bordes hasta llegar a un calce perfecto.
                </p>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[#E8DEC9] bg-[#FAF7F2] flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setShowSizeChart(false)}
                className="py-2 px-6 rounded-xl bg-[#5D3704]/10 hover:bg-[#5D3704]/20 border border-[#5D3704]/40 text-[#5D3704] text-xs font-['Cinzel'] font-bold tracking-wider cursor-pointer shadow-xs transition-colors"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LIGHTBOX: VISOR DE IMAGEN EN PANTALLA COMPLETA (solo foto + X) */}
      {isZoomOpen && selectedPromoPressOnDesign && (
        <div
          className="fixed inset-0 w-screen h-screen z-[99999] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8 animate-fadeIn"
          onClick={() => { setIsZoomOpen(false); setZoomImageSrc(''); setZoomImageTitle(''); }}
        >
          <div
            className="relative max-w-3xl max-h-[85vh] rounded-3xl overflow-hidden shadow-2xl flex items-center justify-center bg-transparent"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => { setIsZoomOpen(false); setZoomImageSrc(''); setZoomImageTitle(''); }}
              className="absolute top-3 right-3 p-2 rounded-full bg-black/70 hover:bg-black text-white transition-all cursor-pointer shadow-xl border border-white/40 z-30 group"
              title="Cerrar visor"
              aria-label="Cerrar visor"
            >
              <X className="w-5 h-5 text-white group-hover:scale-110 transition-transform" />
            </button>

            <img
              src={zoomImageSrc || resolveImageUrl(selectedPromoPressOnDesign.image) || getAssignedAistudioImage({ id: selectedPromoPressOnDesign.id, name: selectedPromoPressOnDesign.title, kind: 'promo' }) || IMAGE_FALLBACK_DATA_URI}
              alt={zoomImageTitle || selectedPromoPressOnDesign.title}
              referrerPolicy="no-referrer"
              data-aistudio-fallback={getAssignedAistudioImage({ id: selectedPromoPressOnDesign.id, name: selectedPromoPressOnDesign.title, kind: 'promo' }) || ''}
              onError={(e) => handleImageError(e, getAssignedAistudioImage({ id: selectedPromoPressOnDesign.id, name: selectedPromoPressOnDesign.title, kind: 'promo' }) || IMAGE_FALLBACK_DATA_URI)}
              className="w-auto h-auto max-w-full max-h-[82vh] object-contain rounded-3xl border border-white/20 shadow-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
};
