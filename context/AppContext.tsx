import React, { createContext, useContext, useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  PromoDesign,
  CustomServiceConfig,
  Appointment,
  StudioSettings,
  ServiceType,
  PressOnItem,
  ServiceItem,
  UserProfile,
  BeeCoinRechargeRequest,
  RechargeStatus,
  InventoryItem,
  StoreOrder,
  CourseItem,
  ReviewItem,
  LibroReclamacion,
  CatbeeKnowledgeItem,
  CatbeeConfig,
} from '../types';

import {
  INITIAL_SETTINGS,
  PROMO_CATALOG_DESIGNS,
  getSystemPrices,
  getServicePrices,
  NAIL_SHAPES,
  NAIL_LENGTHS,
  INITIAL_PRESS_ON_ITEMS,
  INITIAL_SERVICES_CATALOG,
  INITIAL_INVENTORY_DATA,
  INVENTORY_FALLBACK_IMAGE,
  normalizeInventoryImage,
  normalizeInventoryList,
  INITIAL_COURSES_DATA,
  DEFAULT_CATBEE_CONFIG,
  INITIAL_CATBEE_KNOWLEDGE,
  REMOVAL_SERVICE_OPTIONS,
  PEDICURE_SPA_PACKAGES,
} from '../data/catalogData';

import { ADDITIONALS_DATA, AdditionalItem } from '../data/additionalsData';
import { safeSetLocalStorage, safeGetLocalStorage } from '../utils/storageUtils';
import {
  CardOrders,
  CardOrderSection,
  createEmptyCardOrders,
  normalizeCardOrders,
  hasAnyCardOrder,
} from '../utils/cardOrderUtils';
import {
  SEED_REVIEW_IDS,
  markReviewsAsDeleted,
  unmarkReviewsAsDeleted,
  sanitizeReviews,
} from '../utils/reviewUtils';
import {
  DEFAULT_ADMIN_PASSWORD,
  persistAdminPassword,
} from '../utils/adminPasswordUtils';
import { resolveImageUrl, stripDataImageUrls, compressDataImageUrl, isDataImageUrl, getAssignedAistudioImage } from '../utils/imageUtils';
import {
  googleSignIn,
  googleLogout,
  initAuth,
  getAccessToken,
} from '../services/googleAuth';
import {
  createGabeeSpreadsheet,
  appendAppointmentToSheet,
  syncAppointmentsSheet,
  syncSettingsSheet,
  syncCatalogPhotosSheet,
  syncAllDataToSpreadsheet,
  getStoredSpreadsheetId,
  storeSpreadsheetId,
} from '../services/googleSheetsService';
import {
  isSupabaseStateConfigured,
  loadSiteStateFromSupabase,
  loadSiteStateResult,
  saveSiteStateToSupabase,
  uploadImageToSupabaseStorage,
} from '../services/supabaseStateService';
import {
  resetPasswordOnServer,
  verifyAccountOnServer,
} from '../services/accountActionsService';
import {
  testFirestoreConnection,
  subscribeToAppointments,
  saveAppointmentToFirestore,
  deleteAppointmentFromFirestore,
  subscribeToPromoDesigns,
  savePromoDesignToFirestore,
  deletePromoDesignFromFirestore,
  batchSaveInitialDesigns,
  subscribeToSettings,
  saveSettingsToFirestore,
  subscribeToInventoryItems,
  saveInventoryItemToFirestore,
  deleteInventoryItemFromFirestore,
  batchSaveInitialInventory,
  subscribeToServicesCatalog,
  saveServiceItemToFirestore,
  deleteServiceItemFromFirestore,
  batchSaveInitialServices,
  subscribeToPressOnCatalog,
  savePressOnItemToFirestore,
  deletePressOnItemFromFirestore,
  batchSaveInitialPressOn,
  subscribeToAdditionals,
  saveAdditionalItemToFirestore,
  deleteAdditionalItemFromFirestore,
  batchSaveInitialAdditionals,
  subscribeToStoreOrders,
  saveStoreOrderToFirestore,
  deleteStoreOrderFromFirestore,
  subscribeToUsers,
  saveUserToFirestore,
  deleteUserFromFirestore,
  subscribeToRecharges,
  saveRechargeToFirestore,
  deleteRechargeFromFirestore,
  subscribeToCourses,
  saveCourseItemToFirestore,
  deleteCourseItemFromFirestore,
  batchSaveInitialCourses,
  subscribeToReviews,
  saveReviewItemToFirestore,
  deleteReviewItemFromFirestore,
  clearAllReviewsFromFirestore,
  deleteSeedReviewsFromFirestore,
} from '../services/firebase';
import {
  renderWhatsAppTemplate,
  getWhatsAppTemplate,
  getDuoOmitVariables,
} from '../utils/whatsappTemplateUtils';
import {
  mergeRechargeLists,
  mergeRecordsById,
  mergeTimedRecordsById,
  mergeUserLists,
  normalizeEmail,
  touchUser,
} from '../utils/userSyncUtils';
import {
  fetchTelegramActions,
  notifyTelegramAppointment,
  notifyTelegramRecharge,
  notifyTelegramStoreOrder,
  type TelegramAction,
  type TelegramDecision,
  type TelegramTargetType,
} from '../services/telegramService';
import { sendPasswordResetEmail } from '../services/passwordResetEmailService';

type PasswordResetTokenEntry = { email: string; expires: number };
type SupabaseSiteStateSnapshot = Record<string, any> & {
  allUsers?: UserProfile[];
  rechargeRequests?: BeeCoinRechargeRequest[];
  appointments?: Appointment[];
  storeOrders?: StoreOrder[];
  passwordResetTokens?: Record<string, PasswordResetTokenEntry>;
  consumedVerificationTokens?: Record<string, number>;
  telegramActions?: TelegramAction[];
  telegramAppliedActionIds?: string[];
  libroReclamaciones?: LibroReclamacion[];
  deletedUserIds?: string[];
  deletedAppointmentIds?: string[];
  deletedStoreOrderIds?: string[];
};

interface AppContextType {
  currentView: 'home' | 'promotions' | 'custom' | 'admin';
  setCurrentView: (view: 'home' | 'promotions' | 'custom' | 'admin') => void;
  isAdmin: boolean;
  setIsAdmin: (isAdmin: boolean) => void;
  showTermsModal: boolean;
  setShowTermsModal: (show: boolean) => void;
  flipbookType: 'terms' | 'benefits' | null;
  openFlipbook: (type: 'terms' | 'benefits') => void;
  closeFlipbook: () => void;
  showGuideModal: boolean;
  setShowGuideModal: (show: boolean) => void;
  isCoursesModalOpen: boolean;
  setIsCoursesModalOpen: (open: boolean) => void;
  isPressOnModalOpen: boolean;
  setIsPressOnModalOpen: (open: boolean) => void;
  pressOnInitialTab: 'catalog' | 'custom';
  pressOnInitialSetIdx: number;
  pressOnInitialStep: number;
  selectedPressOnPromoItem: PressOnItem | PromoDesign | null;
  setSelectedPressOnPromoItem: (item: PressOnItem | PromoDesign | null) => void;
  openPressOnModal: (tab?: 'catalog' | 'custom', initialSetIdx?: number, initialStep?: number, promoItem?: PressOnItem | PromoDesign | null) => void;

  isPromoPressOnModalOpen: boolean;
  setIsPromoPressOnModalOpen: (open: boolean) => void;
  selectedPromoPressOnDesign: PromoDesign | null;
  setSelectedPromoPressOnDesign: (design: PromoDesign | null) => void;
  openPromoPressOnModal: (design: PromoDesign) => void;
  closePromoPressOnModal: () => void;

  pressOnCatalog: PressOnItem[];
  addPressOnItem: (item: Omit<PressOnItem, 'id'>) => void;
  updatePressOnItem: (id: string, updates: Partial<PressOnItem>) => void;
  deletePressOnItem: (id: string) => void;
  resetPressOnCatalog: () => void;

  servicesCatalog: ServiceItem[];
  addServiceItem: (item: Omit<ServiceItem, 'id'>) => void;
  updateServiceItem: (id: string, updates: Partial<ServiceItem>) => void;
  deleteServiceItem: (id: string) => void;
  resetServicesCatalog: () => void;

  showAdditionalsModal: boolean;
  setShowAdditionalsModal: (show: boolean) => void;
  selectedAdditionals: string[];
  toggleAdditional: (id: string) => void;
  clearAdditionals: () => void;
  additionalsTotal: number;
  additionalsList: AdditionalItem[];
  addAdditionalItem: (item: Omit<AdditionalItem, 'id'>) => void;
  updateAdditionalItem: (id: string, updates: Partial<AdditionalItem>) => void;
  deleteAdditionalItem: (id: string) => void;
  resetAdditionalsList: () => void;

  inventoryList: InventoryItem[];
  saveAndSetInventory: (updatedList: InventoryItem[]) => void;
  addInventoryItem: (item: Omit<InventoryItem, 'id'>) => InventoryItem;
  updateInventoryItem: (id: string, updates: Partial<InventoryItem>) => void;
  deleteInventoryItem: (id: string) => void;
  resetInventoryList: () => void;

  coursesList: CourseItem[];
  addCourseItem: (item: Omit<CourseItem, 'id'>) => CourseItem;
  updateCourseItem: (id: string, updates: Partial<CourseItem>) => void;
  deleteCourseItem: (id: string) => void;
  resetCoursesList: () => void;
  selectedCourseItem: CourseItem | null;
  setSelectedCourseItem: (item: CourseItem | null) => void;
  isCourseModalOpen: boolean;
  setIsCourseModalOpen: (open: boolean) => void;
  openCourseModal: (item: CourseItem) => void;
  closeCourseModal: () => void;

  reviewsList: ReviewItem[];
  addReviewItem: (item: Omit<ReviewItem, 'id' | 'createdAt'>) => ReviewItem;
  updateReviewItem: (id: string, updates: Partial<ReviewItem>) => void;
  deleteReviewItem: (id: string) => void;
  resetReviewsList: () => void;
  reviewedTargetIds: string[];
  markTargetAsReviewed: (targetId: string) => void;

  libroReclamaciones: LibroReclamacion[];
  addLibroReclamacion: (
    item: Omit<LibroReclamacion, 'id' | 'createdAt'> & {
      id?: string;
      createdAt?: string;
    }
  ) => LibroReclamacion;

  isBookingOpen: boolean;
  openBooking: (serviceType: ServiceType, promoId?: string, preloadedSystem?: string) => void;
  closeBooking: () => void;
  bookingServiceType: ServiceType;
  selectedPromoForBooking: PromoDesign | null;

  promoDesigns: PromoDesign[];
  selectedPromoForDetails: PromoDesign | null;
  setSelectedPromoForDetails: (promo: PromoDesign | null) => void;
  addPromoDesign: (design: Omit<PromoDesign, 'id'>) => void;
  updatePromoDesign: (id: string, updates: Partial<PromoDesign>) => void;
  deletePromoDesign: (id: string) => void;

  /** Orden de tarjetas del Admin, independiente por sección y persistente. */
  cardOrders: CardOrders;
  reorderCards: (section: CardOrderSection, orderedIds: string[]) => void;

  customConfig: CustomServiceConfig;
  setCustomConfig: React.Dispatch<React.SetStateAction<CustomServiceConfig>>;
  resetCustomConfig: () => void;

  appointments: Appointment[];
  createAppointment: (
    appointmentData: Omit<Appointment, 'id' | 'code' | 'createdAt'>,
    options?: { notifyTelegram?: boolean }
  ) => Promise<Appointment>;
  updateAppointment: (id: string, updates: Partial<Appointment>) => void;
  updateAppointmentStatus: (id: string, status: Appointment['status'], depositPaid?: boolean) => void;
  deleteAppointment: (id: string) => void;
  clearCancelledAppointments: () => void;

  settings: StudioSettings;
  updateSettings: (newSettings: Partial<StudioSettings>) => void;
  resetSettings: () => void;

  generateWhatsAppLink: (appointment: Appointment) => string;

  googleUser: any | null;
  googleAccessToken: string | null;
  spreadsheetId: string | null;
  spreadsheetUrl: string | null;
  isSyncingSheets: boolean;
  connectGoogleSheets: () => Promise<void>;
  disconnectGoogleSheets: () => Promise<void>;
  syncAllToGoogleSheets: () => Promise<void>;

  isFirestoreConnected: boolean;
  supabaseSaveState: {status:'idle'|'saving'|'saved'|'error'; message:string; at?:string};
  flushSupabaseNow: () => Promise<boolean>;

  allUsers: UserProfile[];
  refreshAccountsFromSupabase: () => Promise<void>;
  currentUser: UserProfile | null;
  setCurrentUser: React.Dispatch<React.SetStateAction<UserProfile | null>>;
  isAccountModalOpen: boolean;
  setIsAccountModalOpen: (open: boolean) => void;
  accountModalTab: 'profile' | 'history' | 'wallet';
  setAccountModalTab: (tab: 'profile' | 'history' | 'wallet') => void;
  accountModalMode: 'login' | 'register';
  setAccountModalMode: (mode: 'login' | 'register') => void;
  openAccountModal: (tab?: 'profile' | 'history' | 'wallet', initialMode?: 'login' | 'register') => void;
  isRouletteModalOpen: boolean;
  setIsRouletteModalOpen: (open: boolean) => void;
  registerUser: (data: Omit<UserProfile, 'id' | 'beeCoins' | 'isVip' | 'visitsCount' | 'stampsCount' | 'consecutivePromoMonths' | 'promoPauseHistory' | 'rouletteSpun' | 'createdAt'>) => UserProfile;
  loginUser: (phoneOrEmail: string, pass?: string) => UserProfile | null;
  logoutUser: () => void;
  updateUserProfile: (updatedUser: UserProfile) => { ok: boolean; error?: string; user: UserProfile };
  verifyEmailWithToken: (token: string) => Promise<{ ok: boolean; message: string }>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  resetPasswordWithToken: (token: string, newPassword: string) => Promise<{ ok: boolean; message: string }>;
  deleteUserAccount: (userId: string) => void;
  updateUserCoinsAndVisits: (userId: string, newCoins: number, newVisits: number) => void;
  purchaseBeeCoins: (coinsAmount: number, priceSoles: number) => void;
  spinRoulette: (prizeName: string) => { prize: string; token: string };

  rechargeRequests: BeeCoinRechargeRequest[];
  requestBeeCoinRecharge: (data: Omit<BeeCoinRechargeRequest, 'id' | 'status' | 'createdAt'>) => BeeCoinRechargeRequest;
  approveBeeCoinRecharge: (rechargeId: string) => void;
  rejectBeeCoinRecharge: (rechargeId: string) => void;
  recordOperationCode: (code: string, source?: 'recharge' | 'store_order' | 'appointment', userId?: string) => void;

  isStoreModalOpen: boolean;
  setIsStoreModalOpen: (open: boolean) => void;
  storeOrders: StoreOrder[];
  createStoreOrder: (data: Omit<StoreOrder, 'id' | 'code' | 'createdAt' | 'status'>) => Promise<StoreOrder>;
  updateStoreOrderStatus: (orderId: string, status: 'pending' | 'confirmed' | 'cancelled' | 'delivered' | 'completed' | 'packing' | 'shipped') => void;
  updateStoreOrder: (orderId: string, updates: Partial<StoreOrder>) => void;
  deleteStoreOrder: (orderId: string) => void;

  catbeeConfig: CatbeeConfig;
  updateCatbeeConfig: (newConfig: Partial<CatbeeConfig>) => void;
  resetCatbeeConfig: () => void;
  catbeeKnowledge: CatbeeKnowledgeItem[];
  addCatbeeKnowledge: (item: Omit<CatbeeKnowledgeItem, 'id' | 'updatedAt'>) => CatbeeKnowledgeItem;
  updateCatbeeKnowledge: (id: string, updates: Partial<CatbeeKnowledgeItem>) => void;
  deleteCatbeeKnowledge: (id: string) => void;
  resetCatbeeKnowledge: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const SETTINGS_STORAGE_KEY = 'gabee_nail_studio_settings_v1';
const PROMOS_STORAGE_KEY = 'gabee_nail_studio_promos_v1';
const APPOINTMENTS_STORAGE_KEY = 'gabee_nail_studio_appointments_v1';
const ADDITIONALS_STORAGE_KEY = 'gabee_nail_studio_additionals_v1';
const SPREADSHEET_URL_STORAGE_KEY = 'gabee_google_spreadsheet_url_v1';
const PRESS_ON_STORAGE_KEY = 'gabee_press_on_catalog_v2';
const SERVICES_CATALOG_STORAGE_KEY = 'gabee_services_catalog_v3';
const USER_ACCOUNT_STORAGE_KEY = 'gabee_nail_studio_current_user_v1';
const ALL_USERS_STORAGE_KEY = 'gabee_nail_studio_all_users_v1';
const DELETED_USER_IDS_STORAGE_KEY = 'gabee_deleted_user_ids_v1';
const GABEE_STUDIO_INVENTORY_KEY = 'gabee_studio_inventory';
const COURSES_STORAGE_KEY = 'gabee_studio_courses_v1';
const CARD_ORDERS_STORAGE_KEY = 'gabee_admin_card_orders_v1';
const CARD_ORDERS_LAST_LOCAL_CHANGE_KEY = 'gabee_admin_card_orders_last_local_change_v1';
const ADDITIONALS_LAST_LOCAL_CHANGE_KEY = 'gabee_nail_studio_additionals_last_local_change_v1';
const REVIEWS_STORAGE_KEY = 'gabee_reviews_catalog_v1';
const REVIEWED_TARGETS_STORAGE_KEY = 'gabee_reviewed_target_ids_v1';
const LIBRO_RECLAMACIONES_STORAGE_KEY = 'gabee_libro_reclamaciones_v1';
const CATBEE_CONFIG_STORAGE_KEY = 'gabee_catbee_config_v1';
const CATBEE_KNOWLEDGE_STORAGE_KEY = 'gabee_catbee_knowledge_v1';
const STORE_ORDERS_STORAGE_KEY = 'gabee_nail_studio_store_orders_v1';
const SUPABASE_SITE_STATE_ID = 'gabee_main';
const TELEGRAM_APPLIED_ACTIONS_KEY = 'gabee_telegram_applied_actions_v1';
const TELEGRAM_ACTIONS_STORAGE_KEY = 'gabee_telegram_actions_v1';
const PASSWORD_RESET_TOKENS_STORAGE_KEY = 'gabee_reset_tokens_v1';
const CONSUMED_VERIFICATION_TOKENS_STORAGE_KEY = 'gabee_consumed_verification_tokens_v1';
const DELETED_APPOINTMENT_IDS_STORAGE_KEY = 'gabee_deleted_appointment_ids_v1';
const DELETED_STORE_ORDER_IDS_STORAGE_KEY = 'gabee_deleted_store_order_ids_v1';
const DELETED_SERVICE_IDS_STORAGE_KEY = 'gabee_deleted_service_ids_v1';
const DELETED_PRESS_ON_IDS_STORAGE_KEY = 'gabee_deleted_press_on_ids_v1';
const DELETED_INVENTORY_IDS_STORAGE_KEY = 'gabee_deleted_inventory_ids_v1';
const DELETED_COURSE_IDS_STORAGE_KEY = 'gabee_deleted_course_ids_v1';
const DELETED_ADDITIONAL_IDS_STORAGE_KEY = 'gabee_deleted_additional_ids_v1';
const DELETED_PROMO_DESIGN_IDS_STORAGE_KEY = 'gabee_deleted_promo_design_ids_v1';

/** IDs/códigos de las antiguas citas y pedidos de ejemplo. Nunca deben reaparecer. */
/**
 * Fusiona settings guardados con los valores iniciales SOLO para llaves ausentes.
 * Una cadena vacía guardada se respeta: nunca se reemplaza por el valor por defecto.
 */
const mergeSettingsWithDefaults = (saved?: Partial<StudioSettings> | null): StudioSettings => {
  const base: StudioSettings = { ...INITIAL_SETTINGS };
  if (!saved || typeof saved !== 'object') return base;
  const clean = Object.fromEntries(
    Object.entries(saved).filter(([, value]) => value !== undefined)
  ) as Partial<StudioSettings>;
  const merged = { ...base, ...clean, adminPassword: clean.adminPassword || DEFAULT_ADMIN_PASSWORD };
  // Fallback fijo para "Más de mí": si viene vacío/null, usar la foto por defecto.
  if (!merged.aboutPhoto || !String(merged.aboutPhoto).trim()) {
    merged.aboutPhoto = base.aboutPhoto || '/assets/aistudio/MASDEMI.jpg';
  }
  return merged;
};

const settingsTimestamp = (value?: Partial<StudioSettings> | null): number =>
  typeof value?.settingsUpdatedAt === 'number' && Number.isFinite(value.settingsUpdatedAt)
    ? value.settingsUpdatedAt
    : 0;

const LEGACY_SAMPLE_SALES_IDS = ['apt-101', 'apt-102', 'ord-sample-5245'];
const LEGACY_SAMPLE_SALES_CODES = ['GNB-2026-881', 'GNB-2026-882', 'TG26_5245'];

type SalesRecord = { id: string; code?: string };

const isLegacySampleSalesRecord = (record?: SalesRecord | null): boolean =>
  !!record &&
  (LEGACY_SAMPLE_SALES_IDS.includes(record.id) ||
    (!!record.code && LEGACY_SAMPLE_SALES_CODES.includes(record.code)));

/** Quita registros borrados y semillas antes de fusionar local con remoto. */
const filterActiveSalesRecords = <T extends SalesRecord>(
  records: T[] | null | undefined,
  deletedIds: string[]
): T[] =>
  (records || []).filter(
    (record) => !!record?.id && !deletedIds.includes(record.id) && !isLegacySampleSalesRecord(record)
  );

const sanitizeImageUrl = (url: unknown, fallbackName: string = ''): string | undefined => {
  const resolved = resolveImageUrl(url);
  return resolved || undefined;
};

const sanitizeImageList = (urls: unknown): string[] | undefined => {
  if (!Array.isArray(urls)) return undefined;
  const cleaned = urls.map((u) => sanitizeImageUrl(u)).filter((u): u is string => !!u);
  return cleaned.length > 0 ? cleaned : undefined;
};

const isValidPublicImageUrl = (value: unknown): boolean => {
  if (typeof value !== 'string') return false;
  const v = value.trim();
  if (!v) return false;
  if (/^(blob:|file:)/i.test(v)) return false;
  if (/^[a-z]:[\\/]/i.test(v) || /^\\\\/.test(v)) return false;
  if (/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?\//i.test(v)) return false;
  if (/^https?:\/\//i.test(v)) return true;
  if (v.startsWith('/assets/aistudio/')) return true;
  if (v.startsWith('data:image/')) return true;
  return false;
};

const forceCanonicalAistudioImage = (kind: 'promo' | 'service' | 'presson' | 'inventory', id: unknown, name: unknown, current: unknown): string | null => {
  const idNorm = String(id || '').trim().toLowerCase();
  const nameNorm = String(name || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
  const isName = (...parts: string[]) => parts.every((part) => nameNorm.includes(part));

  // Reglas definitivas pedidas (usar extensi?n real exacta en public/assets/aistudio)
  if (kind === 'promo') {
    if (idNorm.includes('2x1') && idNorm.includes('rubber')) return '/assets/aistudio/2X1RU.jpeg';
    if (idNorm.includes('2x1') && idNorm.includes('gel')) return '/assets/aistudio/2x1.jpeg';
    if (isName('2x1', 'rubber')) return '/assets/aistudio/2X1RU.jpeg';
    if (isName('2x1', 'gel')) return '/assets/aistudio/2x1.jpeg';
    // Nombres comunes en estado remoto
    if (nameNorm === '2x1 rubber' || nameNorm.includes('2x1 rubber')) return '/assets/aistudio/2X1RU.jpeg';
    if (nameNorm === '2x1 gel' || nameNorm.includes('2x1 gel')) return '/assets/aistudio/2x1.jpeg';
  }

  if (kind === 'service') {
    if (idNorm === 'rubber' || nameNorm === 'rubber' || isName('rubber')) return '/assets/aistudio/RUBBER.jpg';
    if (idNorm === 'acrilicas' || nameNorm === 'acrilicas' || nameNorm === 'acrilicas ' || isName('acrilicas')) return '/assets/aistudio/ACRILICAS.jpeg';
  }

  // Si ya es una URL p?blica v?lida (https) o data:image, respetar salvo que sea obviamente inv?lida.
  const currentStr = typeof current === 'string' ? current.trim() : '';
  if (currentStr && /^https?:\/\//i.test(currentStr) && isValidPublicImageUrl(currentStr)) {
    // Para los 4 casos cr?ticos, forzar asset local si la URL no es del propio sitio/asset esperado.
    // (evita que Supabase pise con URL vieja/vac?a/rota; si es una URL p?blica v?lida pero vieja, la corregimos igual para estos 4)
    if (kind === 'promo' && (isName('2x1', 'rubber') || isName('2x1', 'gel') || (idNorm.includes('2x1') && (idNorm.includes('rubber') || idNorm.includes('gel'))))) {
      return null; // se decidir? abajo
    }
    if (kind === 'service' && (idNorm === 'rubber' || idNorm === 'acrilicas' || nameNorm === 'rubber' || nameNorm === 'acrilicas')) {
      return null;
    }
  }
  return null;
};

const isInvalidOrLocalImage = (value: unknown): boolean => {
  const v = typeof value === 'string' ? value.trim() : '';
  if (!v) return true;
  if (/^(blob:|file:)/i.test(v)) return true;
  if (/^[a-z]:[\\/]/i.test(v) || /^\\\\/.test(v)) return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?\//i.test(v)) return true;
  return false;
};

const normalizeCriticalCatalogImage = (kind: 'promo' | 'service' | 'presson' | 'inventory', id: unknown, name: unknown, current: unknown): string => {
  const idNorm = String(id || '').trim().toLowerCase();
  const nameNorm = String(name || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');

  let forced = '';
  if (kind === 'promo') {
    // Regla definitiva: 2x1 GEL y 2x1 RUBBER usan SIEMPRE la misma imagen real 2x1.jpeg
    if ((idNorm.includes('2x1') && idNorm.includes('rubber')) || (nameNorm.includes('2x1') && nameNorm.includes('rubber'))) forced = '/assets/aistudio/2x1.jpeg';
    else if ((idNorm.includes('2x1') && idNorm.includes('gel')) || (nameNorm.includes('2x1') && nameNorm.includes('gel'))) forced = '/assets/aistudio/2x1.jpeg';
  } else if (kind === 'service') {
    if (idNorm === 'rubber' || nameNorm === 'rubber') forced = '/assets/aistudio/RUBBER.jpg';
    else if (idNorm === 'acrilicas' || nameNorm === 'acrilicas' || nameNorm.includes('unas acrilicas')) forced = '/assets/aistudio/ACRILICAS.jpeg';
    else if (idNorm === 'pedicure_gel' || (nameNorm.includes('pedicure') && nameNorm.includes('gel'))) forced = '/assets/aistudio/pedicureengel.jpeg';
  }

  const currentStr = typeof current === 'string' ? current.trim() : '';
  const safeCurrent = sanitizeImageUrl(currentStr) || '';
  const canonical = getAssignedAistudioImage({ id: String(id || ''), name: String(name || ''), kind }) || '';
  const resolvedCurrent = safeCurrent ? (resolveImageUrl(safeCurrent) || safeCurrent) : '';
  const resolvedCanonical = canonical ? (resolveImageUrl(canonical) || canonical) : '';

  // Mapeo estricto: si existe imagen oficial para el item, forzarla cuando la actual
  // esta vacia/rota/local/blob/localhost o no coincide con el asset oficial.
  if (forced) return forced;
  if (canonical) {
    if (isInvalidOrLocalImage(currentStr) || !resolvedCurrent) return resolvedCanonical || canonical;
    // Si ya apunta al mismo asset canonico (mismo archivo), normalizar a la ruta canonica.
    if (resolvedCanonical && resolvedCurrent === resolvedCanonical) return resolvedCanonical;
    // Para servicios/promos (catalogos estables) forzar canonical para garantizar misma imagen en todos los dispositivos.
    if (kind === 'service' || kind === 'promo') return resolvedCanonical || canonical;
    // Para press-on/inventario: conservar imagen valida personalizada; si parece asset aistudio pero no coincide, usar canonical.
    const isAistudio = /\/assets\/aistudio\//i.test(resolvedCurrent);
    if (isAistudio) return resolvedCanonical || canonical;
    return safeCurrent;
  }

  if (isInvalidOrLocalImage(currentStr) || !resolvedCurrent) return '';
  return resolvedCurrent;
};

const sanitizePromoDesign = (p: PromoDesign): PromoDesign => {
  const titleRaw = String((p as any).title || (p as any).name || '').trim();
  const titleNorm = titleRaw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const isPressOn = p.category === 'press_on' || String((p as any).collection || '').toLowerCase().includes('press on');
  const isMainPressOnPromo =
    isPressOn &&
    (
      String(p.id || '') === 'promo-po-01' ||
      titleNorm === 'promo press on' ||
      (titleNorm.includes('ink') && titleNorm.includes('star') && titleNorm.includes('jk')) ||
      titleNorm.includes('bts in the star')
    );

  const normalizedTitle = isMainPressOnPromo ? 'Promo Press On' : titleRaw || p.title;
  const price = Number((p as any).price);
  const pairPriceNum = Number((p as any).pairPrice);

  return {
    ...p,
    title: normalizedTitle,
    price: isPressOn ? (Number.isFinite(price) && price > 0 ? price : 45) : p.price,
    pairPrice: isPressOn ? (Number.isFinite(pairPriceNum) && pairPriceNum > 0 ? pairPriceNum : 80) : (p as any).pairPrice,
    image: normalizeCriticalCatalogImage('promo', p.id, normalizedTitle || (p as any).name, p.image),
    gallery: sanitizeImageList((p as any).gallery) || (Array.isArray((p as any).gallery) ? (p as any).gallery.filter((u: any) => typeof u === 'string' && sanitizeImageUrl(u)) : undefined),
  };
};

const isPedicureGelService = (item: Partial<ServiceItem> | null | undefined): boolean => {
  const id = String(item?.id || '').trim().toLowerCase();
  const title = String(item?.title || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const tag = String((item as any)?.tag || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return (
    id === 'pedicure_gel' ||
    (title.includes('pedicure') && title.includes('gel')) ||
    tag.includes('pedicure spa')
  );
};

const dedupeServicesCatalog = (items: ServiceItem[]): ServiceItem[] => {
  const out: ServiceItem[] = [];
  let pedicureIndex = -1;
  for (const raw of items || []) {
    if (!raw) continue;
    const item = sanitizeServiceItem(raw);
    if (isPedicureGelService(item)) {
      const canonical = sanitizeServiceItem({
        ...item,
        id: 'pedicure_gel',
        title: 'Pedicure en Gel',
        tag: 'SISTEMA PROFESIONAL',
        image: '/assets/aistudio/pedicureengel.jpeg',
      });
      if (pedicureIndex === -1) {
        pedicureIndex = out.length;
        out.push(canonical);
      } else {
        const prev = out[pedicureIndex];
        out[pedicureIndex] = sanitizeServiceItem({
          ...prev,
          ...canonical,
          id: 'pedicure_gel',
          title: 'Pedicure en Gel',
          tag: 'SISTEMA PROFESIONAL',
          image: '/assets/aistudio/pedicureengel.jpeg',
          active: prev.active ?? canonical.active,
          featuredInCarousel: prev.featuredInCarousel ?? canonical.featuredInCarousel,
          updatedAt: (Date.parse(String(canonical.updatedAt || '')) || 0) >= (Date.parse(String(prev.updatedAt || '')) || 0)
            ? canonical.updatedAt
            : prev.updatedAt,
        });
      }
      continue;
    }
    const existingIdx = out.findIndex((x) => x.id === item.id);
    if (existingIdx >= 0) out[existingIdx] = item;
    else out.push(item);
  }
  return out;
};

const sanitizeServiceItem = (s: ServiceItem): ServiceItem => {
  const base: ServiceItem = {
    ...s,
    image: normalizeCriticalCatalogImage('service', s.id, s.title, s.image),
  };
  // Fuente unica: el servicio de retiro debe llevar siempre removalOptions editables (snapshot/Supabase).
  const isRemovalService = base.id === 'retiro_sistema' || (base.title || '').toLowerCase().includes('retiro');
  if (isRemovalService && (!Array.isArray(base.removalOptions) || base.removalOptions.length === 0)) {
    return { ...base, removalOptions: REMOVAL_SERVICE_OPTIONS.map((o) => ({ ...o })) };
  }

  // Pedicure en Gel: identidad canonica (una sola tarjeta) + foto real oficial.
  const isPedicureGel = isPedicureGelService(base);
  if (isPedicureGel) {
    const defaultImage = '/assets/aistudio/pedicureengel.jpeg';
    const normalizedPackages = (Array.isArray(base.pedicureSpaPackages) && base.pedicureSpaPackages.length > 0)
      ? base.pedicureSpaPackages.map((p, idx) => {
          const fallback = PEDICURE_SPA_PACKAGES[idx] || PEDICURE_SPA_PACKAGES[0];
          return {
            id: String(p?.id || fallback?.id || `pedicure_pkg_${idx + 1}`),
            title: String(p?.title || fallback?.title || '').trim() || (fallback?.title || `Paquete ${idx + 1}`),
            extraPrice: Number.isFinite(Number(p?.extraPrice)) ? Number(p?.extraPrice) : Number(fallback?.extraPrice || 0),
            desc: String(p?.desc ?? fallback?.desc ?? ''),
          };
        })
      : PEDICURE_SPA_PACKAGES.map((p) => ({ ...p }));
    return {
      ...base,
      id: 'pedicure_gel',
      title: 'Pedicure en Gel',
      tag: 'SISTEMA PROFESIONAL',
      priceLabel: base.priceLabel || 'Desde S/. 60',
      image: defaultImage,
      pedicureSpaPackages: normalizedPackages,
    };
  }

  return base;
};

const mergeServicesCatalogById = (
  local: ServiceItem[] | undefined,
  remote: ServiceItem[] | undefined
): ServiceItem[] => {
  const byId = new Map<string, ServiceItem>();
  for (const item of local || []) {
    if (item?.id) byId.set(item.id, sanitizeServiceItem(item));
  }
  for (const item of remote || []) {
    if (!item?.id) continue;
    const current = byId.get(item.id);
    if (!current) {
      byId.set(item.id, sanitizeServiceItem(item));
      continue;
    }
    const localTime = Date.parse(current.updatedAt || '') || 0;
    const remoteTime = Date.parse(item.updatedAt || '') || 0;
    let winner: ServiceItem;
    if (remoteTime !== localTime) {
      winner = remoteTime > localTime ? item : current;
    } else {
      const localHasRemoval = Array.isArray(current.removalOptions) && current.removalOptions.length > 0;
      const remoteHasRemoval = Array.isArray(item.removalOptions) && item.removalOptions.length > 0;
      const localIsDefaultRemoval = localHasRemoval && JSON.stringify(current.removalOptions) === JSON.stringify(REMOVAL_SERVICE_OPTIONS);
      const remoteIsDefaultRemoval = remoteHasRemoval && JSON.stringify(item.removalOptions) === JSON.stringify(REMOVAL_SERVICE_OPTIONS);
      if (remoteHasRemoval && !localHasRemoval) winner = item;
      else if (localHasRemoval && !remoteHasRemoval) winner = current;
      else if (localIsDefaultRemoval && remoteHasRemoval && !remoteIsDefaultRemoval) winner = item;
      else if (remoteIsDefaultRemoval && localHasRemoval && !localIsDefaultRemoval) winner = current;
      else winner = current; // mismo timestamp: conservar local (cambios no sincronizados)
    }
    const fallback = winner === item ? current : item;
    byId.set(item.id, sanitizeServiceItem({ ...fallback, ...winner, id: item.id }));
  }
  return dedupeServicesCatalog(Array.from(byId.values()));
};

const sanitizePressOnItem = (p: PressOnItem): PressOnItem => ({
  ...p,
  image: normalizeCriticalCatalogImage('presson', p.id, p.name, p.image),
  gallery: sanitizeImageList((p as any).gallery),
});

const sanitizeCourseItem = (c: CourseItem): CourseItem => ({
  ...c,
  image: sanitizeImageUrl(c.image, c.title || c.id) || c.image,
});

/**
 * Une promociones por ID sin borrar ni sobrescribir configuraciones ya guardadas.
 * Los campos que solo existen en una de las dos listas se conservan siempre;
 * cuando ambas tienen el mismo ID gana la edición más reciente (o la local si
 * ninguna tiene `updatedAt`, para no perder cambios del panel).
 */
const mergeCatalogById = <T extends { id: string; updatedAt?: string }>(
  local: T[] | undefined,
  remote: T[] | undefined,
  sanitize?: (item: T) => T
): T[] => {
  const clean = (item: T) => (sanitize ? sanitize(item) : item);
  const byId = new Map<string, T>();
  for (const item of local || []) {
    if (item?.id) byId.set(item.id, clean(item));
  }
  for (const item of remote || []) {
    if (!item?.id) continue;
    const current = byId.get(item.id);
    if (!current) {
      byId.set(item.id, clean(item));
      continue;
    }
    const localTime = Date.parse(current.updatedAt || '') || 0;
    const remoteTime = Date.parse(item.updatedAt || '') || 0;
    // Empate/sin timestamp: gana local para no pisar ediciones de admin no sincronizadas.
    const winner = remoteTime > localTime ? item : current;
    const fallback = winner === item ? current : item;
    byId.set(item.id, clean({ ...fallback, ...winner, id: item.id } as T));
  }
  return Array.from(byId.values());
};

const mergePromoDesignsById = (
  local: PromoDesign[] | undefined,
  remote: PromoDesign[] | undefined
): PromoDesign[] => mergeCatalogById(local, remote, sanitizePromoDesign);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentView, setCurrentView] = useState<'home' | 'promotions' | 'custom' | 'admin'>('home');
  const [isAdmin, setIsAdmin] = useState(false);

  const [allUsers, setAllUsers] = useState<UserProfile[]>(() => {
    const raw = safeGetLocalStorage<UserProfile[]>(ALL_USERS_STORAGE_KEY, []);
    const deletedIds = safeGetLocalStorage<string[]>(DELETED_USER_IDS_STORAGE_KEY, []);
    return raw.filter((u) => !deletedIds.includes(u.id));
  });
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    const active = safeGetLocalStorage<UserProfile | null>(USER_ACCOUNT_STORAGE_KEY, null);
    if (!active) return null;
    const deletedIds = safeGetLocalStorage<string[]>(DELETED_USER_IDS_STORAGE_KEY, []);
    if (deletedIds.includes(active.id)) {
      localStorage.removeItem(USER_ACCOUNT_STORAGE_KEY);
      sessionStorage.removeItem(USER_ACCOUNT_STORAGE_KEY);
      return null;
    }
    return active;
  });
  const [consumedVerificationTokens, setConsumedVerificationTokens] = useState<Record<string, number>>(
    () => safeGetLocalStorage<Record<string, number>>(CONSUMED_VERIFICATION_TOKENS_STORAGE_KEY, {})
  );
  const [passwordResetTokens, setPasswordResetTokens] = useState<Record<string, PasswordResetTokenEntry>>(
    () =>
      safeGetLocalStorage<Record<string, PasswordResetTokenEntry>>(
        PASSWORD_RESET_TOKENS_STORAGE_KEY,
        {}
      )
  );
  const [telegramActions, setTelegramActions] = useState<TelegramAction[]>(() =>
    safeGetLocalStorage<TelegramAction[]>(TELEGRAM_ACTIONS_STORAGE_KEY, [])
  );
  const [telegramAppliedActionIds, setTelegramAppliedActionIds] = useState<string[]>(() =>
    safeGetLocalStorage<string[]>(TELEGRAM_APPLIED_ACTIONS_KEY, [])
  );
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [accountModalTab, setAccountModalTab] = useState<'profile' | 'history' | 'wallet'>('profile');
  const [accountModalMode, setAccountModalMode] = useState<'login' | 'register'>('login');
  const [isRouletteModalOpen, setIsRouletteModalOpen] = useState(false);

  const openAccountModal = (tab: 'profile' | 'history' | 'wallet' = 'profile', initialMode?: 'login' | 'register') => {
    setAccountModalTab(tab);
    if (initialMode) {
      setAccountModalMode(initialMode);
    }
    setIsAccountModalOpen(true);
  };

  const registerUser = (data: Omit<UserProfile, 'id' | 'beeCoins' | 'isVip' | 'visitsCount' | 'stampsCount' | 'consecutivePromoMonths' | 'promoPauseHistory' | 'rouletteSpun' | 'createdAt'>): UserProfile => {
    const normalizedEmail = normalizeEmail(data.email);
    const cleanPhone = (data.phone || '').trim();
    const deletedIds = safeGetLocalStorage<string[]>(DELETED_USER_IDS_STORAGE_KEY, []);
    const existing = allUsers.find((u) => {
      if (deletedIds.includes(u.id)) return false;
      const sameEmail = normalizedEmail && normalizeEmail(u.email) === normalizedEmail;
      const samePhone = cleanPhone && (u.phone || '').trim() === cleanPhone;
      return sameEmail || samePhone;
    });

    // Blindaje raíz: nunca crear una cuenta duplicada por correo/teléfono.
    if (existing) {
      return existing;
    }

    const newUser = touchUser<UserProfile>({
      ...data,
      email: normalizedEmail || data.email,
      phone: cleanPhone || data.phone,
      id: `usr-${Date.now()}`,
      beeCoins: 0,
      isVip: false,
      visitsCount: 0,
      stampsCount: 0,
      consecutivePromoMonths: 0,
      promoPauseHistory: [],
      rouletteSpun: false,
      createdAt: new Date().toISOString(),
    });

    setAllUsers((prev) => {
      const normalizedNewEmail = normalizeEmail(newUser.email);
      const withoutDuplicate = prev.filter((u) => {
        if (u.id === newUser.id) return false;
        const sameEmail = normalizedNewEmail && normalizeEmail(u.email) === normalizedNewEmail;
        return !sameEmail;
      });
      const updated = [...withoutDuplicate, newUser];
      safeSetLocalStorage(ALL_USERS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });

    setCurrentUser(newUser);
    safeSetLocalStorage(USER_ACCOUNT_STORAGE_KEY, JSON.stringify(newUser));
    saveUserToFirestore(newUser);
    return newUser;
  };

  const loginUser = (phoneOrEmail: string, pass?: string): UserProfile | null => {
    const clean = phoneOrEmail.trim().toLowerCase();
    const deletedIds = safeGetLocalStorage<string[]>(DELETED_USER_IDS_STORAGE_KEY, []);
    const activeUsers = allUsers.filter((u) => !deletedIds.includes(u.id));

    const found = activeUsers.find(
      (u) =>
        (u.phone && u.phone.trim().toLowerCase() === clean) ||
        (u.email && u.email.trim().toLowerCase() === clean)
    );

    if (found) {
      if (pass && found.password && found.password !== pass.trim()) {
        return null;
      }
      setCurrentUser(found);
      safeSetLocalStorage(USER_ACCOUNT_STORAGE_KEY, JSON.stringify(found));
      return found;
    }
    return null;
  };

  const logoutUser = () => {
    setCurrentUser(null);
    localStorage.removeItem(USER_ACCOUNT_STORAGE_KEY);
    sessionStorage.removeItem(USER_ACCOUNT_STORAGE_KEY);
  };

  const updateUserProfile = (updatedUser: UserProfile): { ok: boolean; error?: string; user: UserProfile } => {
    const deletedIds = safeGetLocalStorage<string[]>(DELETED_USER_IDS_STORAGE_KEY, []);
    const normalizedEmail = normalizeEmail(updatedUser.email);
    const normalizedPhone = (updatedUser.phone || '').trim();

    // Blindaje: nunca permitir que una cuenta tome el correo de otra cuenta existente.
    const emailOwner = allUsers.find(
      (u) =>
        !deletedIds.includes(u.id) &&
        u.id !== updatedUser.id &&
        normalizedEmail &&
        normalizeEmail(u.email) === normalizedEmail
    );
    if (emailOwner) {
      return {
        ok: false,
        error: 'Este correo ya pertenece a otra cuenta. No se guardaron cambios para evitar duplicados.',
        user: updatedUser,
      };
    }

    const existing = allUsers.find((u) => u.id === updatedUser.id);
    // Si por cualquier motivo llega un registro inexistente, no crear duplicados por correo.
    if (!existing) {
      const duplicateByEmail = allUsers.find(
        (u) => !deletedIds.includes(u.id) && normalizedEmail && normalizeEmail(u.email) === normalizedEmail
      );
      if (duplicateByEmail) {
        return {
          ok: false,
          error: 'Ya existe una cuenta con este correo. No se creó una cuenta duplicada.',
          user: duplicateByEmail,
        };
      }
    }

    const visits = updatedUser.visitsCount ?? 0;
    const synchronizedUser = touchUser<UserProfile>({
      ...(existing || {}),
      ...updatedUser,
      id: existing?.id || updatedUser.id, // ID inmutable: siempre se actualiza el registro existente
      email: normalizedEmail || (updatedUser.email || '').trim(),
      phone: normalizedPhone || updatedUser.phone,
      isVip: visits >= 4,
    });

    // Solo actualiza la sesión activa si el perfil editado es el de la sesión actual.
    // Esto evita que el admin, al editar una clienta, herede su sesión en el navegador.
    const activeSession = safeGetLocalStorage<UserProfile | null>(USER_ACCOUNT_STORAGE_KEY, null);
    const isActiveSessionUser = !!activeSession && activeSession.id === synchronizedUser.id;
    if (isActiveSessionUser) {
      // Preservar aislamiento: solo refrescar la sesión del mismo id.
      const sessionSafeUser = { ...synchronizedUser, id: activeSession.id };
      setCurrentUser(sessionSafeUser);
      safeSetLocalStorage(USER_ACCOUNT_STORAGE_KEY, JSON.stringify(sessionSafeUser));
    }

    // Always update allUsers list & localStorage (solo por id, sin duplicar por correo).
    setAllUsers((prev) => {
      const exists = prev.some((u) => u.id === synchronizedUser.id);
      const base = exists
        ? prev.map((u) => (u.id === synchronizedUser.id ? { ...u, ...synchronizedUser } : u))
        : [...prev, synchronizedUser];
      // Cinturón de seguridad: colapsar cualquier duplicado residual por correo normalizado.
      const seenEmails = new Set<string>();
      const deduped: UserProfile[] = [];
      for (const u of base) {
        const e = normalizeEmail(u.email);
        if (e) {
          if (seenEmails.has(e)) {
            // Mantener el que coincide con el id actualizado; nunca fusionar saldos.
            if (u.id === synchronizedUser.id) {
              const idx = deduped.findIndex((x) => normalizeEmail(x.email) === e);
              if (idx >= 0) deduped[idx] = { ...deduped[idx], ...synchronizedUser, id: synchronizedUser.id };
            }
            continue;
          }
          seenEmails.add(e);
        }
        deduped.push(u);
      }
      safeSetLocalStorage(ALL_USERS_STORAGE_KEY, JSON.stringify(deduped));
      return deduped;
    });

    // Save to Firestore; Supabase se sincroniza con el snapshot del provider.
    saveUserToFirestore(synchronizedUser);
    return { ok: true, user: synchronizedUser };
  };

  /**
   * Verifica un enlace de correo de forma centralizada. El token debe coincidir
   * con un usuario persistido (local o Supabase), no estar expirado y no haberse
   * usado antes. Solo entonces se acreditan los 10 BeeCoins de regalo.
   */
  const verifyEmailWithTokenLocally = async (
    token: string
  ): Promise<{ ok: boolean; message: string }> => {
    const cleanToken = token.trim();
    if (!cleanToken) return { ok: false, message: 'Enlace de verificación inválido.' };

    // Un token ya consumido no puede volver a acreditar BeeCoins, aunque el
    // enlace se abra dos veces o en dos dispositivos distintos.
    if (consumedVerificationTokens[cleanToken]) {
      return { ok: false, message: 'Este enlace de verificación ya fue utilizado.' };
    }

    const markConsumed = () => {
      setConsumedVerificationTokens((prev) => {
        const next = { ...prev, [cleanToken]: Date.now() };
        safeSetLocalStorage(CONSUMED_VERIFICATION_TOKENS_STORAGE_KEY, JSON.stringify(next));
        return next;
      });
    };

    let remote: SupabaseSiteStateSnapshot | null = null;
    if (isSupabaseStateConfigured()) {
      remote = await loadSiteStateFromSupabase<SupabaseSiteStateSnapshot>(SUPABASE_SITE_STATE_ID);
    }
    if (remote?.consumedVerificationTokens?.[cleanToken]) {
      markConsumed();
      return { ok: false, message: 'Este enlace de verificación ya fue utilizado.' };
    }

    const deletedIds = safeGetLocalStorage<string[]>(DELETED_USER_IDS_STORAGE_KEY, []);
    const activeUsers = allUsers.filter((u) => !deletedIds.includes(u.id));
    const pending = safeGetLocalStorage<{
      token: string;
      userId?: string;
      email?: string;
      expires?: number;
    } | null>('gabee_pending_verification', null);

    let target = activeUsers.find((u) => u.verificationToken === cleanToken);
    if (!target && pending?.token === cleanToken) {
      target = activeUsers.find(
        (u) =>
          u.id === pending.userId ||
          (pending.email && u.email?.toLowerCase() === pending.email.toLowerCase())
      );
    }

    // Si el enlace se abre en otro dispositivo, el usuario puede no estar en
    // localStorage: lo buscamos en el snapshot central de Supabase.
    if ((!target || target.verificationToken !== cleanToken) && remote) {
      const remoteUsers: UserProfile[] = Array.isArray(remote.allUsers) ? remote.allUsers : [];
      const remoteDeletedIds: string[] = Array.isArray(remote.deletedUserIds)
        ? remote.deletedUserIds
        : [];
      const candidates = remoteUsers.filter((u) => !remoteDeletedIds.includes(u.id));

      const remoteTarget =
        candidates.find((u) => u.verificationToken === cleanToken) ||
        (pending
          ? candidates.find(
              (u) =>
                u.id === pending.userId ||
                (pending.email && u.email?.toLowerCase() === pending.email.toLowerCase())
            )
          : undefined);

      if (remoteTarget) {
        target = remoteTarget;
        setAllUsers((prev) => mergeUserLists(prev, [remoteTarget]));
      }
    }

    if (!target || target.verificationToken !== cleanToken) {
      return { ok: false, message: 'Este enlace de verificación no es válido.' };
    }

    const expiresAt =
      target.verificationTokenExpiresAt ?? (pending?.token === cleanToken ? pending.expires : undefined);
    if (typeof expiresAt === 'number' && Date.now() > expiresAt) {
      return {
        ok: false,
        message: 'El enlace de verificación ha expirado. Solicita uno nuevo desde tu perfil.',
      };
    }

    if (target.isEmailVerified) {
      markConsumed();
      return { ok: false, message: 'Tu cuenta ya se encuentra verificada previamente ✔' };
    }

    const verifiedUser = touchUser<UserProfile>({
      ...target,
      isEmailVerified: true,
      beeCoins: (target.beeCoins || 0) + 10,
      verificationToken: undefined,
      verificationTokenExpiresAt: undefined,
    });

    markConsumed();
    updateUserProfile(verifiedUser);
    localStorage.removeItem('gabee_pending_verification');

    return { ok: true, message: '¡Cuenta verificada con éxito! Has ganado 10 BeeCoins' };
  };

  /**
   * Canjea el enlace en el servidor: los 10 BeeCoins se acreditan allí de forma
   * idempotente y se guardan en Supabase. El fallback local solo se usa cuando
   * el servidor indica explícitamente que Supabase no está configurado (dev).
   */
  const verifyEmailWithToken = async (
    token: string
  ): Promise<{ ok: boolean; message: string }> => {
    const cleanToken = token.trim();
    if (!cleanToken) return { ok: false, message: 'Enlace de verificación inválido.' };

    try {
      const result = await verifyAccountOnServer(cleanToken);
      if (result.success && result.user) {
        setConsumedVerificationTokens((prev) => {
          const next = { ...prev, [cleanToken]: Date.now() };
          safeSetLocalStorage(CONSUMED_VERIFICATION_TOKENS_STORAGE_KEY, JSON.stringify(next));
          return next;
        });
        updateUserProfile(result.user as UserProfile);
        localStorage.removeItem('gabee_pending_verification');
        return {
          ok: true,
          message: result.message || '¡Cuenta verificada con éxito! Has ganado 10 BeeCoins',
        };
      }
      if (result.localFallback) {
        return verifyEmailWithTokenLocally(cleanToken);
      }
      return {
        ok: false,
        message: result.error || 'No se pudo verificar la cuenta con el servidor.',
      };
    } catch (err: any) {
      console.error('[AppContext] Error verificando cuenta en el servidor:', err);
      return {
        ok: false,
        message: err?.message || 'No se pudo conectar con el servidor de verificación.',
      };
    }
  };

  /**
   * Genera el token de recuperación en el estado central (Supabase site_state),
   * envía el correo real y deja el token solo si el despacho fue exitoso.
   */
  const requestPasswordReset = async (email: string): Promise<{ ok: boolean; message: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return { ok: false, message: 'Por favor ingresa tu correo electrónico registrado.' };

    const deletedIds = safeGetLocalStorage<string[]>(DELETED_USER_IDS_STORAGE_KEY, []);
    let target = allUsers.find(
      (u) => !deletedIds.includes(u.id) && u.email?.trim().toLowerCase() === cleanEmail
    );

    let remote: SupabaseSiteStateSnapshot | null = null;
    if (!target && isSupabaseStateConfigured()) {
      remote = await loadSiteStateFromSupabase<SupabaseSiteStateSnapshot>(SUPABASE_SITE_STATE_ID);
      const remoteDeleted = Array.isArray(remote?.deletedUserIds) ? remote!.deletedUserIds! : [];
      target = (remote?.allUsers || []).find(
        (u) => !remoteDeleted.includes(u.id) && u.email?.trim().toLowerCase() === cleanEmail
      );
      if (target) setAllUsers((prev) => mergeUserLists(prev, [target as UserProfile]));
    }

    if (!target) {
      return { ok: false, message: 'No encontramos una cuenta activa con ese correo. Verifica la dirección o crea una cuenta.' };
    }

    const token =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : Math.random().toString(36).substring(2) + Date.now().toString(36);
    const expires = Date.now() + 15 * 60 * 1000;

    setPasswordResetTokens((prev) => {
      const next = { ...prev, [token]: { email: cleanEmail, expires } };
      safeSetLocalStorage(PASSWORD_RESET_TOKENS_STORAGE_KEY, JSON.stringify(next));
      return next;
    });

    const result = await sendPasswordResetEmail(
      target.email || cleanEmail,
      target.firstName || 'Clienta',
      token
    );

    if (!result.success) {
      // Nunca se muestra éxito si el correo no salió; además se retira el token.
      setPasswordResetTokens((prev) => {
        const next = { ...prev };
        delete next[token];
        safeSetLocalStorage(PASSWORD_RESET_TOKENS_STORAGE_KEY, JSON.stringify(next));
        return next;
      });
      return {
        ok: false,
        message: result.error || 'No se pudo enviar el correo de recuperación. Intenta nuevamente.',
      };
    }

    return { ok: true, message: 'Te enviamos un correo con el enlace para crear tu nueva contraseña.' };
  };

  /** Valida el token central y cambia la contraseña de forma persistente. */
  const resetPasswordWithTokenLocally = async (
    token: string,
    newPassword: string
  ): Promise<{ ok: boolean; message: string }> => {
    const cleanToken = token.trim();
    if (!cleanToken) return { ok: false, message: 'Ingresa el token de recuperación.' };
    if (!newPassword || newPassword.length < 8) {
      return { ok: false, message: 'La contraseña debe tener al menos 8 caracteres.' };
    }

    let entry: PasswordResetTokenEntry | undefined = passwordResetTokens[cleanToken];
    let remote: SupabaseSiteStateSnapshot | null = null;
    if (!entry && isSupabaseStateConfigured()) {
      remote = await loadSiteStateFromSupabase<SupabaseSiteStateSnapshot>(SUPABASE_SITE_STATE_ID);
      entry = remote?.passwordResetTokens?.[cleanToken];
    }
    if (!entry || entry.expires <= Date.now()) {
      return { ok: false, message: 'El enlace de recuperación no es válido o ya expiró. Solicita uno nuevo.' };
    }

    const email = entry.email.trim().toLowerCase();
    const deletedIds = safeGetLocalStorage<string[]>(DELETED_USER_IDS_STORAGE_KEY, []);
    let target = allUsers.find(
      (u) => !deletedIds.includes(u.id) && u.email?.trim().toLowerCase() === email
    );
    if (!target && remote) {
      const remoteDeleted = Array.isArray(remote.deletedUserIds) ? remote.deletedUserIds! : [];
      target = (remote.allUsers || []).find(
        (u) => !remoteDeleted.includes(u.id) && u.email?.trim().toLowerCase() === email
      );
      if (target) setAllUsers((prev) => mergeUserLists(prev, [target as UserProfile]));
    }
    if (!target) return { ok: false, message: 'No encontramos la cuenta asociada a este enlace.' };

    // Tombstone: expires = 0 evita que un merge con el remoto reviva el token.
    setPasswordResetTokens((prev) => {
      const next = { ...prev, [cleanToken]: { email, expires: 0 } };
      safeSetLocalStorage(PASSWORD_RESET_TOKENS_STORAGE_KEY, JSON.stringify(next));
      return next;
    });

    updateUserProfile(touchUser<UserProfile>({ ...target, password: newPassword }));
    return { ok: true, message: 'Tu contraseña fue actualizada correctamente.' };
  };

  /** Cambia la contraseña en Supabase a través del endpoint del servidor. */
  const resetPasswordWithToken = async (
    token: string,
    newPassword: string
  ): Promise<{ ok: boolean; message: string }> => {
    const cleanToken = token.trim();
    if (!cleanToken) return { ok: false, message: 'Ingresa el token de recuperación.' };
    if (!newPassword || newPassword.length < 8) {
      return { ok: false, message: 'La contraseña debe tener al menos 8 caracteres.' };
    }

    try {
      const result = await resetPasswordOnServer(cleanToken, newPassword);
      if (result.success && result.user) {
        // Tombstone local para que un merge no reviva el token ya usado.
        setPasswordResetTokens((prev) => {
          const next = { ...prev, [cleanToken]: { email: '', expires: 0 } };
          safeSetLocalStorage(PASSWORD_RESET_TOKENS_STORAGE_KEY, JSON.stringify(next));
          return next;
        });
        updateUserProfile(result.user as UserProfile);
        return {
          ok: true,
          message: result.message || 'Tu contraseña fue actualizada correctamente.',
        };
      }
      if (result.localFallback) {
        return resetPasswordWithTokenLocally(cleanToken, newPassword);
      }
      return {
        ok: false,
        message: result.error || 'No se pudo actualizar la contraseña en el servidor.',
      };
    } catch (err: any) {
      console.error('[AppContext] Error actualizando contraseña en el servidor:', err);
      return {
        ok: false,
        message: err?.message || 'No se pudo conectar con el servidor de recuperación.',
      };
    }
  };

  const deleteUserAccount = (userId: string) => {
    // 1. Limpieza de Sesión activa del navegador si corresponde
    if (!userId || !currentUser || currentUser.id === userId) {
      setCurrentUser(null);
      localStorage.removeItem(USER_ACCOUNT_STORAGE_KEY);
      sessionStorage.removeItem(USER_ACCOUNT_STORAGE_KEY);
    }

    // 2. Registro persistente de ID eliminado para evitar reaparición desde snapshots
    const deletedIds = safeGetLocalStorage<string[]>(DELETED_USER_IDS_STORAGE_KEY, []);
    if (userId && !deletedIds.includes(userId)) {
      deletedIds.push(userId);
      safeSetLocalStorage(DELETED_USER_IDS_STORAGE_KEY, JSON.stringify(deletedIds));
    }

    // 3. Eliminación real y actualización dinámica del estado global en React y localStorage
    setAllUsers((prev) => {
      const updated = prev.filter((u) => u.id !== userId);
      safeSetLocalStorage(ALL_USERS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });

    // 4. Eliminación física permanente en Firestore
    if (userId) {
      deleteUserFromFirestore(userId).catch(() => {});
    }
  };

  const updateUserCoinsAndVisits = (userId: string, newCoins: number, newVisits: number) => {
    const isVip = newVisits >= 4;
    const stampsCount = newVisits <= 10 ? newVisits : ((newVisits - 1) % 10) + 1;
    let modifiedUser: UserProfile | undefined;

    setAllUsers((prev) => {
      const updated = prev.map((u) => {
        if (u.id === userId) {
          const mod = touchUser<UserProfile>({
            ...u,
            beeCoins: Math.max(0, newCoins),
            visitsCount: Math.max(0, newVisits),
            stampsCount: Math.max(0, stampsCount),
            isVip: isVip,
          });
          modifiedUser = mod;
          if (currentUser && currentUser.id === userId) {
            setCurrentUser(mod);
            safeSetLocalStorage(USER_ACCOUNT_STORAGE_KEY, JSON.stringify(mod));
          }
          return mod;
        }
        return u;
      });
      safeSetLocalStorage(ALL_USERS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    if (modifiedUser) {
      saveUserToFirestore(modifiedUser);
    }
  };

  const purchaseBeeCoins = (coinsAmount: number) => {
    if (!currentUser) return;
    const updatedUser = touchUser<UserProfile>({
      ...currentUser,
      beeCoins: currentUser.beeCoins + coinsAmount,
    });
    setCurrentUser(updatedUser);
    safeSetLocalStorage(USER_ACCOUNT_STORAGE_KEY, JSON.stringify(updatedUser));

    setAllUsers((prev) => {
      const updated = prev.map((u) => (u.id === updatedUser.id ? updatedUser : u));
      safeSetLocalStorage(ALL_USERS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    saveUserToFirestore(updatedUser);
  };

  const spinRoulette = (prizeName: string) => {
    if (!currentUser) return { prize: prizeName, token: '' };
    const token = `RTL-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const updatedUser = touchUser<UserProfile>({
      ...currentUser,
      rouletteSpun: true,
      roulettePrize: prizeName,
      rouletteToken: token,
    });
    setCurrentUser(updatedUser);
    safeSetLocalStorage(USER_ACCOUNT_STORAGE_KEY, JSON.stringify(updatedUser));

    setAllUsers((prev) => {
      const updated = prev.map((u) => (u.id === updatedUser.id ? updatedUser : u));
      safeSetLocalStorage(ALL_USERS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    saveUserToFirestore(updatedUser);

    return { prize: prizeName, token };
  };

  const RECHARGES_STORAGE_KEY = 'gabee_beecoin_recharges_v1';
  const USED_OPERATION_CODES_KEY = 'gabee_used_operation_codes_v1';

  const [rechargeRequests, setRechargeRequests] = useState<BeeCoinRechargeRequest[]>(() => {
    return safeGetLocalStorage<BeeCoinRechargeRequest[]>(RECHARGES_STORAGE_KEY, []);
  });

  const recordOperationCode = (code: string, source: 'recharge' | 'store_order' | 'appointment' = 'recharge', userId?: string) => {
    // No-op: se eliminó la restricción de duplicados por tiempo/caducidad.
    void code; void source; void userId;
  };

  const requestBeeCoinRecharge = (data: Omit<BeeCoinRechargeRequest, 'id' | 'status' | 'createdAt'>): BeeCoinRechargeRequest => {
    const newReq: BeeCoinRechargeRequest = {
      ...data,
      id: `rchg-${Date.now()}`,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    recordOperationCode(data.operationNumber, 'recharge', data.userId);
    setRechargeRequests((prev) => {
      const updated = [newReq, ...prev];
      safeSetLocalStorage(RECHARGES_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    saveRechargeToFirestore(newReq);
    void notifyTelegramRecharge(newReq);
    return newReq;
  };

  const approveBeeCoinRecharge = (rechargeId: string) => {
    setRechargeRequests((prevReqs) => {
      const target = prevReqs.find((r) => r.id === rechargeId);
      if (!target || target.status === 'approved') return prevReqs;

      setAllUsers((prevUsers) => {
        const updatedUsers = prevUsers.map((u) => {
          const isTargetUser = u.id === target.userId || (u.phone && target.userPhone && u.phone === target.userPhone);
          if (isTargetUser) {
            const updatedUser = touchUser<UserProfile>({ ...u, beeCoins: (u.beeCoins || 0) + target.coinsAmount });
            if (currentUser && (currentUser.id === u.id || currentUser.phone === u.phone)) {
              setCurrentUser(updatedUser);
              safeSetLocalStorage(USER_ACCOUNT_STORAGE_KEY, JSON.stringify(updatedUser));
            }
            saveUserToFirestore(updatedUser);
            return updatedUser;
          }
          return u;
        });
        safeSetLocalStorage(ALL_USERS_STORAGE_KEY, JSON.stringify(updatedUsers));
        return updatedUsers;
      });

      const updatedRequests = prevReqs.map((r) => {
        if (r.id === rechargeId) {
          const mod = { ...r, status: 'approved' as RechargeStatus };
          saveRechargeToFirestore(mod);
          return mod;
        }
        return r;
      });
      safeSetLocalStorage(RECHARGES_STORAGE_KEY, JSON.stringify(updatedRequests));
      return updatedRequests;
    });
  };

  const rejectBeeCoinRecharge = (rechargeId: string) => {
    setRechargeRequests((prev) => {
      const updated = prev.map((r) => {
        if (r.id === rechargeId) {
          const mod = { ...r, status: 'rejected' as RechargeStatus };
          saveRechargeToFirestore(mod);
          return mod;
        }
        return r;
      });
      safeSetLocalStorage(RECHARGES_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  // Marcadores de borrado: evitan que Supabase/Firestore devuelvan citas o
  // pedidos que ya se eliminaron desde el panel.
  const [deletedAppointmentIds, setDeletedAppointmentIds] = useState<string[]>(() =>
    safeGetLocalStorage<string[]>(DELETED_APPOINTMENT_IDS_STORAGE_KEY, [])
  );
  const [deletedStoreOrderIds, setDeletedStoreOrderIds] = useState<string[]>(() =>
    safeGetLocalStorage<string[]>(DELETED_STORE_ORDER_IDS_STORAGE_KEY, [])
  );
  const deletedAppointmentIdsRef = useRef(deletedAppointmentIds);
  const deletedStoreOrderIdsRef = useRef(deletedStoreOrderIds);

  useEffect(() => {
    deletedAppointmentIdsRef.current = deletedAppointmentIds;
  }, [deletedAppointmentIds]);
  useEffect(() => {
    deletedStoreOrderIdsRef.current = deletedStoreOrderIds;
  }, [deletedStoreOrderIds]);

  // Tombstones de catálogos: borrado definitivo sin reaparición por sync remoto.
  const [deletedServiceIds, setDeletedServiceIds] = useState<string[]>(() =>
    safeGetLocalStorage<string[]>(DELETED_SERVICE_IDS_STORAGE_KEY, [])
  );
  const [deletedPressOnIds, setDeletedPressOnIds] = useState<string[]>(() =>
    safeGetLocalStorage<string[]>(DELETED_PRESS_ON_IDS_STORAGE_KEY, [])
  );
  const [deletedInventoryIds, setDeletedInventoryIds] = useState<string[]>(() =>
    safeGetLocalStorage<string[]>(DELETED_INVENTORY_IDS_STORAGE_KEY, [])
  );
  const [deletedCourseIds, setDeletedCourseIds] = useState<string[]>(() =>
    safeGetLocalStorage<string[]>(DELETED_COURSE_IDS_STORAGE_KEY, [])
  );
  const [deletedAdditionalIds, setDeletedAdditionalIds] = useState<string[]>(() =>
    safeGetLocalStorage<string[]>(DELETED_ADDITIONAL_IDS_STORAGE_KEY, [])
  );
  const [deletedPromoDesignIds, setDeletedPromoDesignIds] = useState<string[]>(() =>
    safeGetLocalStorage<string[]>(DELETED_PROMO_DESIGN_IDS_STORAGE_KEY, [])
  );
  const deletedServiceIdsRef = useRef(deletedServiceIds);
  const deletedPressOnIdsRef = useRef(deletedPressOnIds);
  const deletedInventoryIdsRef = useRef(deletedInventoryIds);
  const deletedCourseIdsRef = useRef(deletedCourseIds);
  const deletedAdditionalIdsRef = useRef(deletedAdditionalIds);
  const deletedPromoDesignIdsRef = useRef(deletedPromoDesignIds);

  useEffect(() => { deletedServiceIdsRef.current = deletedServiceIds; }, [deletedServiceIds]);
  useEffect(() => { deletedPressOnIdsRef.current = deletedPressOnIds; }, [deletedPressOnIds]);
  useEffect(() => { deletedInventoryIdsRef.current = deletedInventoryIds; }, [deletedInventoryIds]);
  useEffect(() => { deletedCourseIdsRef.current = deletedCourseIds; }, [deletedCourseIds]);
  useEffect(() => { deletedAdditionalIdsRef.current = deletedAdditionalIds; }, [deletedAdditionalIds]);
  useEffect(() => { deletedPromoDesignIdsRef.current = deletedPromoDesignIds; }, [deletedPromoDesignIds]);

  const filterByDeletedIds = <T extends { id: string }>(items: T[], deletedIds: string[]): T[] =>
    items.filter((item) => item?.id && !deletedIds.includes(item.id));

  const clearDeletedCatalogIds = (
    ref: React.MutableRefObject<string[]>,
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    storageKey: string
  ) => {
    ref.current = [];
    safeSetLocalStorage(storageKey, JSON.stringify([]));
    setter([]);
  };

  const appendDeletedIds = (
    ref: React.MutableRefObject<string[]>,
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    storageKey: string,
    ids: string[]
  ) => {
    const merged = Array.from(new Set([...ref.current, ...ids.filter((id) => !!id)]));
    ref.current = merged;
    safeSetLocalStorage(storageKey, JSON.stringify(merged));
    setter(merged);
  };

  const mergeRemoteDeletedIds = (
    ref: React.MutableRefObject<string[]>,
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    storageKey: string,
    remoteIds: unknown
  ) => {
    if (!Array.isArray(remoteIds)) return;
    appendDeletedIds(
      ref,
      setter,
      storageKey,
      remoteIds.filter((id): id is string => typeof id === 'string' && !!id)
    );
  };

  const [isStoreModalOpen, setIsStoreModalOpen] = useState(false);
  const [storeOrders, setStoreOrders] = useState<StoreOrder[]>(() => {
    try {
      const saved = localStorage.getItem(STORE_ORDERS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return filterActiveSalesRecords(parsed as StoreOrder[], deletedStoreOrderIdsRef.current);
        }
      }
      const oldMaster = localStorage.getItem('gabee_master_pedidos');
      if (oldMaster) {
        const parsedOld = JSON.parse(oldMaster);
        if (Array.isArray(parsedOld)) {
          const clean = filterActiveSalesRecords(parsedOld as StoreOrder[], deletedStoreOrderIdsRef.current);
          safeSetLocalStorage(STORE_ORDERS_STORAGE_KEY, JSON.stringify(clean));
          return clean;
        }
      }
    } catch {
      // fallback
    }
    safeSetLocalStorage(STORE_ORDERS_STORAGE_KEY, JSON.stringify([]));
    return [];
  });

  // Clean up legacy bloated storage keys to keep localStorage clean
  useEffect(() => {
    try {
      const legacyKeysToRemove = [
        'gabee_master_pedidos',
        'gabee_admin_pedidos',
        'gabee_studio_persistent_orders',
        'gabee_store_orders',
        'gabee_store_orders_v1',
      ];
      legacyKeysToRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore
    }
  }, []);

  const createStoreOrder = async (data: Omit<StoreOrder, 'id' | 'code' | 'createdAt' | 'status'>): Promise<StoreOrder> => {
    // Dynamic Year Prefix: "TG26_" in 2026, "TG27_" in 2027, etc.
    const yearShort = new Date().getFullYear().toString().slice(-2);
    let randomSuffix = Math.floor(1000 + Math.random() * 9000).toString();
    let generatedCode = `TG${yearShort}_${randomSuffix}`;
    let attempts = 0;
    while (storeOrders.some((o) => o.code === generatedCode) && attempts < 10) {
      randomSuffix = Math.floor(1000 + Math.random() * 9000).toString();
      generatedCode = `TG${yearShort}_${randomSuffix}`;
      attempts++;
    }

    const newOrder: StoreOrder = {
      ...data,
      id: `ord-${Date.now()}`,
      code: generatedCode,
      status: 'pending',
      createdAt: new Date().toISOString(),
      totalAmount: data.totalSoles,
    };

    if (data.operationNumber) {
      recordOperationCode(data.operationNumber, 'store_order', data.userId);
    }

    // Functional accumulation in pure React global memory & safe localStorage persistence
    setStoreOrders((prevOrders) => {
      const filtered = prevOrders.filter((o) => o.id !== newOrder.id);
      const updated = [newOrder, ...filtered];
      safeSetLocalStorage(STORE_ORDERS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });

    try {
      saveStoreOrderToFirestore(newOrder).catch(() => {});
    } catch {
      // Ignored: Handled gracefully in saveStoreOrderToFirestore
    }
    void notifyTelegramStoreOrder(newOrder);

    if (data.beeCoinsUsed > 0 && currentUser) {
      const newCoins = Math.max(0, currentUser.beeCoins - data.beeCoinsUsed);
      const updatedUser = { ...currentUser, beeCoins: newCoins };
      setCurrentUser(updatedUser);
      safeSetLocalStorage(USER_ACCOUNT_STORAGE_KEY, JSON.stringify(updatedUser));
      setAllUsers((prevUsers) => {
        const updated = prevUsers.map((u) => (u.id === updatedUser.id ? updatedUser : u));
        safeSetLocalStorage(ALL_USERS_STORAGE_KEY, JSON.stringify(updated));
        return updated;
      });
      saveUserToFirestore(updatedUser);
    }

    setInventoryList((prev) => {
      const updated = prev.map((item) => {
        const orderedItem = data.items.find((it) => it.productId === item.id);
        if (orderedItem) {
          const mod = {
            ...item,
            stock: Math.max(0, (item.stock || 0) - orderedItem.quantity),
          };
          saveInventoryItemToFirestore(mod);
          return mod;
        }
        return item;
      });
      safeSetLocalStorage(GABEE_STUDIO_INVENTORY_KEY, JSON.stringify(updated));
      return updated;
    });

    const flushed = await flushSupabaseSiteStateNowRef.current();
    if (!flushed) {
      console.warn('[storeOrders] no se pudo confirmar flush inmediato a Supabase; queda en localStorage y se reintentará.');
    }
    return newOrder;
  };

  const updateStoreOrderStatus = (orderId: string, status: 'pending' | 'confirmed' | 'cancelled' | 'delivered' | 'completed' | 'packing' | 'shipped') => {
    let updatedOrder: StoreOrder | undefined;
    setStoreOrders((prev) => {
      const updated = prev.map((ord) => {
        if (ord.id === orderId) {
          updatedOrder = { ...ord, status, updatedAt: new Date().toISOString() };
          return updatedOrder;
        }
        return ord;
      });
      safeSetLocalStorage(STORE_ORDERS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    if (updatedOrder) {
      saveStoreOrderToFirestore(updatedOrder).catch(() => {});
    }
  };

  const updateStoreOrder = (orderId: string, updates: Partial<StoreOrder>) => {
    let updatedOrder: StoreOrder | undefined;
    setStoreOrders((prev) => {
      const updated = prev.map((ord) => {
        if (ord.id === orderId) {
          updatedOrder = { ...ord, ...updates, updatedAt: new Date().toISOString() };
          return updatedOrder;
        }
        return ord;
      });
      safeSetLocalStorage(STORE_ORDERS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    if (updatedOrder) {
      saveStoreOrderToFirestore(updatedOrder).catch(() => {});
    }
  };

  const deleteStoreOrder = (orderId: string) => {
    appendDeletedIds(
      deletedStoreOrderIdsRef,
      setDeletedStoreOrderIds,
      DELETED_STORE_ORDER_IDS_STORAGE_KEY,
      [orderId]
    );
    setStoreOrders((prev) => {
      const updated = prev.filter((ord) => ord.id !== orderId);
      safeSetLocalStorage(STORE_ORDERS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    deleteStoreOrderFromFirestore(orderId).catch(() => {});
  };




  const [showTermsModal, setShowTermsModal] = useState(false);
  const [flipbookType, setFlipbookType] = useState<'terms' | 'benefits' | null>(null);

  const openFlipbook = (type: 'terms' | 'benefits') => {
    setFlipbookType(type);
    setShowTermsModal(true);
  };

  const closeFlipbook = () => {
    setFlipbookType(null);
    setShowTermsModal(false);
  };

  const [showGuideModal, setShowGuideModal] = useState(false);
  const [isCoursesModalOpen, setIsCoursesModalOpen] = useState(false);
  const [isPressOnModalOpen, setIsPressOnModalOpen] = useState(false);
  const [pressOnInitialTab, setPressOnInitialTab] = useState<'catalog' | 'custom'>('catalog');
  const [pressOnInitialSetIdx, setPressOnInitialSetIdx] = useState<number>(0);
  const [pressOnInitialStep, setPressOnInitialStep] = useState<number>(1);
  const [selectedPressOnPromoItem, setSelectedPressOnPromoItem] = useState<PressOnItem | PromoDesign | null>(null);

  const openPressOnModal = (
    tab: 'catalog' | 'custom' = 'catalog',
    initialSetIdx: number = 0,
    initialStep: number = 1,
    promoItem?: PressOnItem | PromoDesign | null
  ) => {
    setPressOnInitialTab(tab);
    setPressOnInitialSetIdx(initialSetIdx);
    setPressOnInitialStep(initialStep);
    setSelectedPressOnPromoItem(promoItem ?? null);
    setIsPressOnModalOpen(true);
  };

  const [isPromoPressOnModalOpen, setIsPromoPressOnModalOpen] = useState(false);
  const [selectedPromoPressOnDesign, setSelectedPromoPressOnDesign] = useState<PromoDesign | null>(null);

  const openPromoPressOnModal = (design: PromoDesign) => {
    setSelectedPromoPressOnDesign(design);
    setIsPromoPressOnModalOpen(true);
  };

  const closePromoPressOnModal = () => {
    setIsPromoPressOnModalOpen(false);
    setSelectedPromoPressOnDesign(null);
  };

  const [showAdditionalsModal, setShowAdditionalsModal] = useState(false);
  const [selectedAdditionals, setSelectedAdditionals] = useState<string[]>([]);

  const [isFirestoreConnected, setIsFirestoreConnected] = useState(false);

  const [googleUser, setGoogleUser] = useState<any | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [spreadsheetId, setSpreadsheetId] = useState<string | null>(() => getStoredSpreadsheetId());
  const [spreadsheetUrl, setSpreadsheetUrl] = useState<string | null>(() =>
    localStorage.getItem(SPREADSHEET_URL_STORAGE_KEY)
  );
  const [isSyncingSheets, setIsSyncingSheets] = useState(false);

  const [settings, setSettings] = useState<StudioSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      return mergeSettingsWithDefaults(saved ? JSON.parse(saved) : null);
    } catch {
      return mergeSettingsWithDefaults(null);
    }
  });

  const [promoDesigns, setPromoDesigns] = useState<PromoDesign[]>(() => {
    const deletedPromoIds = safeGetLocalStorage<string[]>(DELETED_PROMO_DESIGN_IDS_STORAGE_KEY, []);
    try {
      const saved = localStorage.getItem(PROMOS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const filtered = filterByDeletedIds(parsed.map(sanitizePromoDesign), deletedPromoIds);
          if (filtered.length > 0 || parsed.length > 0 || deletedPromoIds.length > 0) return filtered;
        }
      }
    } catch {
    }
    return filterByDeletedIds(PROMO_CATALOG_DESIGNS.map(sanitizePromoDesign), deletedPromoIds);
  });

  const [selectedPromoForDetails, setSelectedPromoForDetails] = useState<PromoDesign | null>(null);

  const [cardOrders, setCardOrders] = useState<CardOrders>(() =>
    normalizeCardOrders(safeGetLocalStorage<unknown>(CARD_ORDERS_STORAGE_KEY, null))
  );
  const cardOrdersRef = useRef<CardOrders>(cardOrders);
  useEffect(() => { cardOrdersRef.current = cardOrders; }, [cardOrders]);

  const reorderCards = useCallback((section: CardOrderSection, orderedIds: string[]) => {
    lastLocalCardOrdersChangeAtRef.current = Date.now();
    safeSetLocalStorage(CARD_ORDERS_LAST_LOCAL_CHANGE_KEY, String(lastLocalCardOrdersChangeAtRef.current));
    setCardOrders((prev) => {
      const next: CardOrders = { ...prev, [section]: [...orderedIds] };
      cardOrdersRef.current = next;
      safeSetLocalStorage(CARD_ORDERS_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
    // Guardado inmediato en Supabase (confirmado en background; no bloquea UI)
    setTimeout(() => { void flushSupabaseSiteStateNowRef.current(); }, 0);
  }, []);

  const [appointments, setAppointments] = useState<Appointment[]>(() => {
    try {
      const saved = localStorage.getItem(APPOINTMENTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return filterActiveSalesRecords(parsed as Appointment[], deletedAppointmentIdsRef.current);
        }
      }
    } catch {
      // fallback
    }
    safeSetLocalStorage(APPOINTMENTS_STORAGE_KEY, JSON.stringify([]));
    return [];
  });

  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [bookingServiceType, setBookingServiceType] = useState<ServiceType>('promotion');
  const [selectedPromoForBooking, setSelectedPromoForBooking] = useState<PromoDesign | null>(null);

  const [customConfig, setCustomConfig] = useState<CustomServiceConfig>({
    level: 'moderado',
    system: 'softgel',
    shape: 'almond',
    lengthId: 'length_xs',
    addons: {
      rhinestones: false,
      previousRemoval: false,
      stilettoShape: false,
      homeService: false,
    },
    calculatedPrice: 70,
  });

  const [additionalsList, setAdditionalsList] = useState<AdditionalItem[]>(() => {
    const deletedIds = safeGetLocalStorage<string[]>(DELETED_ADDITIONAL_IDS_STORAGE_KEY, []);
    try {
      const saved = localStorage.getItem(ADDITIONALS_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : ADDITIONALS_DATA;
      const list = Array.isArray(parsed) ? parsed : ADDITIONALS_DATA;
      return filterByDeletedIds(list, deletedIds);
    } catch {
      return filterByDeletedIds(ADDITIONALS_DATA, deletedIds);
    }
  });
  const additionalsListRef = useRef<AdditionalItem[]>(additionalsList);
  useEffect(() => { additionalsListRef.current = additionalsList; }, [additionalsList]);

  const addAdditionalItem = (itemData: Omit<AdditionalItem, 'id'>) => {
    lastLocalAdditionalsChangeAtRef.current = Date.now();
    safeSetLocalStorage(ADDITIONALS_LAST_LOCAL_CHANGE_KEY, String(lastLocalAdditionalsChangeAtRef.current));
    const newItem: AdditionalItem = {
      ...itemData,
      id: `add_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      active: itemData.active !== undefined ? itemData.active : true,
      updatedAt: new Date().toISOString(),
    };
    setAdditionalsList((prev) => {
      const updated = [...prev, newItem];
      additionalsListRef.current = updated;
      safeSetLocalStorage(ADDITIONALS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    saveAdditionalItemToFirestore(newItem);
    setTimeout(() => { void flushSupabaseSiteStateNowRef.current(); }, 0);
  };

  const updateAdditionalItem = (id: string, updates: Partial<AdditionalItem>) => {
    lastLocalAdditionalsChangeAtRef.current = Date.now();
    safeSetLocalStorage(ADDITIONALS_LAST_LOCAL_CHANGE_KEY, String(lastLocalAdditionalsChangeAtRef.current));
    let updatedItem: AdditionalItem | undefined;
    setAdditionalsList((prev) => {
      const updated = prev.map((item) => {
        if (item.id === id) {
          updatedItem = { ...item, ...updates, updatedAt: new Date().toISOString() };
          return updatedItem;
        }
        return item;
      });
      additionalsListRef.current = updated;
      safeSetLocalStorage(ADDITIONALS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    if (updatedItem) {
      saveAdditionalItemToFirestore(updatedItem);
    }
    setTimeout(() => { void flushSupabaseSiteStateNowRef.current(); }, 0);
  };

  const deleteAdditionalItem = (id: string) => {
    lastLocalAdditionalsChangeAtRef.current = Date.now();
    safeSetLocalStorage(ADDITIONALS_LAST_LOCAL_CHANGE_KEY, String(lastLocalAdditionalsChangeAtRef.current));
    appendDeletedIds(deletedAdditionalIdsRef, setDeletedAdditionalIds, DELETED_ADDITIONAL_IDS_STORAGE_KEY, [id]);
    setAdditionalsList((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      additionalsListRef.current = updated;
      safeSetLocalStorage(ADDITIONALS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    deleteAdditionalItemFromFirestore(id);
    setTimeout(() => { void flushSupabaseSiteStateNowRef.current(); }, 0);
  };

  const resetAdditionalsList = () => {
    lastLocalAdditionalsChangeAtRef.current = Date.now();
    safeSetLocalStorage(ADDITIONALS_LAST_LOCAL_CHANGE_KEY, String(lastLocalAdditionalsChangeAtRef.current));
    clearDeletedCatalogIds(deletedAdditionalIdsRef, setDeletedAdditionalIds, DELETED_ADDITIONAL_IDS_STORAGE_KEY);
    additionalsListRef.current = ADDITIONALS_DATA;
    setAdditionalsList(ADDITIONALS_DATA);
    safeSetLocalStorage(ADDITIONALS_STORAGE_KEY, JSON.stringify(ADDITIONALS_DATA));
    batchSaveInitialAdditionals(ADDITIONALS_DATA);
    setTimeout(() => { void flushSupabaseSiteStateNowRef.current(); }, 0);
  };

  const additionalsTotal = useMemo(() => {
    return selectedAdditionals.reduce((sum, id) => {
      const item = additionalsList.find((a) => a.id === id);
      return sum + (item ? item.price : 0);
    }, 0);
  }, [selectedAdditionals, additionalsList]);

  const toggleAdditional = (id: string) => {
    setSelectedAdditionals((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const clearAdditionals = () => {
    setSelectedAdditionals([]);
  };

  // INVENTARIO AUTÓNOMO: ESTRUCTURA Y PERSISTENCIA PERENNE EN FIRESTORE + LOCALSTORAGE ('gabee_studio_inventory')
  const [inventoryList, setInventoryList] = useState<InventoryItem[]>(() => {
    const deletedIds = safeGetLocalStorage<string[]>(DELETED_INVENTORY_IDS_STORAGE_KEY, []);
    try {
      const saved = localStorage.getItem(GABEE_STUDIO_INVENTORY_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const filtered = filterByDeletedIds(normalizeInventoryList(parsed).map((i) => ({ ...i, image: sanitizeImageUrl(i.image) || getAssignedAistudioImage({ id: i.id, name: i.name, kind: 'inventory' }) || '' })), deletedIds);
          if (filtered.length > 0 || parsed.length > 0 || deletedIds.length > 0) return filtered;
        }
      }
    } catch {
    }
    return filterByDeletedIds(normalizeInventoryList(INITIAL_INVENTORY_DATA).map((i) => ({ ...i, image: sanitizeImageUrl(i.image) || getAssignedAistudioImage({ id: i.id, name: i.name, kind: 'inventory' }) || '' })), deletedIds);
  });

  useEffect(() => {
    testFirestoreConnection().then((connected) => {
      setIsFirestoreConnected(connected);
    });

    const unsubs: (() => void)[] = [];

    const shouldApplyCatalogSnapshot = <T extends { id: string }>(incoming: T[] | undefined, filtered: T[], deletedIds: string[], local: T[]) => {
      if (filtered.length > 0) return true;
      if ((incoming || []).length > 0) return true; // all filtered by tombstones => legit empty
      if (deletedIds.length > 0) return true; // explicit deletions happened
      return local.length === 0; // both empty
    };

    unsubs.push(
      subscribeToInventoryItems((items) => {
        if (isSupabaseStateConfigured()) return;
        const filtered = filterByDeletedIds(items || [], deletedInventoryIdsRef.current);
        const normalized = normalizeInventoryList(filtered);
        setInventoryList((prev) => {
          if (!shouldApplyCatalogSnapshot(items, normalized, deletedInventoryIdsRef.current, prev)) return prev;
          safeSetLocalStorage(GABEE_STUDIO_INVENTORY_KEY, JSON.stringify(normalized));
          return normalized;
        });
      })
    );

    unsubs.push(
      subscribeToServicesCatalog((services) => {
        if (isSupabaseStateConfigured()) return;
        const filtered = dedupeServicesCatalog(filterByDeletedIds((services || []).map(sanitizeServiceItem), deletedServiceIdsRef.current));
        setServicesCatalog((prev) => {
          if (!shouldApplyCatalogSnapshot(services, filtered, deletedServiceIdsRef.current, prev)) return prev;
          safeSetLocalStorage(SERVICES_CATALOG_STORAGE_KEY, JSON.stringify(filtered));
          return filtered;
        });
      })
    );

    unsubs.push(
      subscribeToPressOnCatalog((items) => {
        if (isSupabaseStateConfigured()) return;
        const filtered = filterByDeletedIds((items || []).map(sanitizePressOnItem), deletedPressOnIdsRef.current);
        setPressOnCatalog((prev) => {
          if (!shouldApplyCatalogSnapshot(items, filtered, deletedPressOnIdsRef.current, prev)) return prev;
          safeSetLocalStorage(PRESS_ON_STORAGE_KEY, JSON.stringify(filtered));
          return filtered;
        });
      })
    );

    unsubs.push(
      subscribeToAdditionals((items) => {
        if (isSupabaseStateConfigured()) return;
        const filtered = filterByDeletedIds(items || [], deletedAdditionalIdsRef.current);
        setAdditionalsList((prev) => {
          if (!shouldApplyCatalogSnapshot(items, filtered, deletedAdditionalIdsRef.current, prev)) return prev;
          safeSetLocalStorage(ADDITIONALS_STORAGE_KEY, JSON.stringify(filtered));
          return filtered;
        });
      })
    );

    unsubs.push(
      subscribeToPromoDesigns((designs) => {
        if (isSupabaseStateConfigured()) return;
        const incoming = designs || [];
        const filteredRemote = filterByDeletedIds(incoming.map(sanitizePromoDesign), deletedPromoDesignIdsRef.current);
        setPromoDesigns((prev) => {
          const prevFiltered = filterByDeletedIds(prev.map(sanitizePromoDesign), deletedPromoDesignIdsRef.current);
          const merged = filterByDeletedIds(mergePromoDesignsById(prevFiltered, filteredRemote), deletedPromoDesignIdsRef.current);
          if (merged.length === 0 && prevFiltered.length === 0 && incoming.length === 0 && deletedPromoDesignIdsRef.current.length === 0) {
            return prevFiltered;
          }
          if (merged.length === 0 && incoming.length === 0 && deletedPromoDesignIdsRef.current.length === 0 && prevFiltered.length > 0) {
            return prevFiltered;
          }
          safeSetLocalStorage(PROMOS_STORAGE_KEY, JSON.stringify(merged));
          return merged;
        });
      })
    );

    unsubs.push(
      subscribeToAppointments((apts) => {
        if (isSupabaseStateConfigured()) return;
        if (apts && apts.length > 0) {
          setAppointments((prev) => {
            // Firestore no debe revertir decisiones de Telegram ni traer borrados.
            const merged = filterActiveSalesRecords(
              mergeTimedRecordsById<Appointment>(prev, apts),
              deletedAppointmentIdsRef.current
            );
            safeSetLocalStorage(APPOINTMENTS_STORAGE_KEY, JSON.stringify(merged));
            return merged;
          });
        }
      })
    );

    unsubs.push(
      subscribeToSettings((stg) => {
        if (!stg || typeof stg !== 'object') return;
        if (isSupabaseStateConfigured()) return;
        setSettings((prev) => {
          // Un remoto más viejo (o sin marca de tiempo) NUNCA sobrescribe lo guardado.
          if (settingsTimestamp(stg) <= settingsTimestamp(prev)) return prev;
          const merged = mergeSettingsWithDefaults(stg);
          safeSetLocalStorage(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
          return merged;
        });
      })
    );

    unsubs.push(
      subscribeToStoreOrders((orders) => {
        if (isSupabaseStateConfigured()) return;
        if (orders && orders.length > 0) {
          setStoreOrders((prevLocal) => {
            const merged = filterActiveSalesRecords(
              mergeTimedRecordsById<StoreOrder>(prevLocal, orders),
              deletedStoreOrderIdsRef.current
            );
            merged.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            safeSetLocalStorage(STORE_ORDERS_STORAGE_KEY, JSON.stringify(merged));
            return merged;
          });
        }
      })
    );

    unsubs.push(
      subscribeToUsers((users) => {
        if (isSupabaseStateConfigured()) return;
        if (users && users.length > 0) {
          const deletedIds = safeGetLocalStorage<string[]>(DELETED_USER_IDS_STORAGE_KEY, []);
          const activeUsers = users.filter((u) => !deletedIds.includes(u.id));

          setAllUsers((prevAll) => {
            const activeStored = safeGetLocalStorage<UserProfile | null>(USER_ACCOUNT_STORAGE_KEY, null);
            const activeId = activeStored?.id;

            const fromFirestore = activeUsers.map((remoteUser) => {
              if (activeId && remoteUser.id === activeId) {
                return { ...remoteUser, ...activeStored };
              }
              return remoteUser;
            });

            // Importante: no reemplazar la lista completa, o una cuenta recién
            // cargada desde Supabase podría perderse si Firestore va desfasado.
            const mergedList = mergeUserLists(prevAll, fromFirestore, activeId);
            safeSetLocalStorage(ALL_USERS_STORAGE_KEY, JSON.stringify(mergedList));
            return mergedList;
          });

          const activeStored = safeGetLocalStorage<UserProfile | null>(USER_ACCOUNT_STORAGE_KEY, null);
          if (activeStored?.id) {
            if (deletedIds.includes(activeStored.id)) {
              setCurrentUser(null);
              localStorage.removeItem(USER_ACCOUNT_STORAGE_KEY);
              sessionStorage.removeItem(USER_ACCOUNT_STORAGE_KEY);
            } else {
              const freshInList = activeUsers.find((u) => u.id === activeStored.id);
              if (freshInList) {
                const mergedActive = { ...freshInList, ...activeStored };
                setCurrentUser(mergedActive);
                safeSetLocalStorage(USER_ACCOUNT_STORAGE_KEY, JSON.stringify(mergedActive));
              }
            }
          }
        }
      })
    );

    unsubs.push(
      subscribeToRecharges((reqs) => {
        if (isSupabaseStateConfigured()) return;
        if (reqs && reqs.length > 0) {
          setRechargeRequests((prev) => {
            const merged = mergeRechargeLists(prev, reqs);
            safeSetLocalStorage(RECHARGES_STORAGE_KEY, JSON.stringify(merged));
            return merged;
          });
        }
      })
    );

    unsubs.push(
      subscribeToCourses((items) => {
        if (isSupabaseStateConfigured()) return;
        setCoursesList((prevLocal) => {
          const storedLocal = filterByDeletedIds(
            safeGetLocalStorage<CourseItem[]>(COURSES_STORAGE_KEY, prevLocal).map(sanitizeCourseItem),
            deletedCourseIdsRef.current
          );
          const remote = filterByDeletedIds((items || []).map(sanitizeCourseItem), deletedCourseIdsRef.current);
          if (remote.length === 0) {
            safeSetLocalStorage(COURSES_STORAGE_KEY, JSON.stringify(storedLocal));
            return storedLocal;
          }
          const itemMap = new Map<string, CourseItem>();
          remote.forEach((item) => itemMap.set(item.id, item));
          storedLocal.forEach((item) => {
            const existing = itemMap.get(item.id);
            itemMap.set(item.id, existing ? { ...existing, ...item } : item);
          });
          const merged = filterByDeletedIds(Array.from(itemMap.values()), deletedCourseIdsRef.current);
          safeSetLocalStorage(COURSES_STORAGE_KEY, JSON.stringify(merged));
          return merged;
        });
      })
    );

    // Los documentos semilla del catálogo anterior se purgan una vez por carga.
    // Así, aunque Firestore los conservara de una versión previa, no vuelven a
    // aparecer en la web ni en el panel.
    void deleteSeedReviewsFromFirestore();

    unsubs.push(
      subscribeToReviews((items) => {
        if (isSupabaseStateConfigured()) return;
        setReviewsList((prevLocal) => {
          const storedLocal = safeGetLocalStorage<ReviewItem[]>(REVIEWS_STORAGE_KEY, prevLocal);
          // El snapshot remoto manda: un ID eliminado nunca se reincorpora,
          // aunque otro dispositivo envíe un snapshot desactualizado.
          const remote = sanitizeReviews<ReviewItem>(items || []);
          const local = sanitizeReviews<ReviewItem>(storedLocal);
          const itemMap = new Map<string, ReviewItem>();
          remote.forEach((item) => itemMap.set(item.id, item));
          local.forEach((item) => {
            if (!itemMap.has(item.id)) itemMap.set(item.id, item);
          });
          const merged = Array.from(itemMap.values());
          safeSetLocalStorage(REVIEWS_STORAGE_KEY, JSON.stringify(merged));
          return merged;
        });
      })
    );

    return () => {
      unsubs.forEach((unsub) => unsub());
    };
  }, []);

  const saveAndSetInventory = (updatedList: InventoryItem[]) => {
    const normalized = normalizeInventoryList(updatedList);
    setInventoryList(normalized);
    safeSetLocalStorage(GABEE_STUDIO_INVENTORY_KEY, JSON.stringify(normalized));
    for (const item of normalized) {
      saveInventoryItemToFirestore(item);
    }
  };

  const addInventoryItem = (itemData: Omit<InventoryItem, 'id'>): InventoryItem => {
    const newItem: InventoryItem = {
      ...itemData,
      id: `inv-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      image: normalizeInventoryImage(itemData.image, itemData.name),
      updatedAt: new Date().toISOString(),
    };
    setInventoryList((prev) => {
      const updated = normalizeInventoryList([...prev, newItem]);
      safeSetLocalStorage(GABEE_STUDIO_INVENTORY_KEY, JSON.stringify(updated));
      return updated;
    });
    saveInventoryItemToFirestore(newItem);
    return newItem;
  };

  const updateInventoryItem = (id: string, updates: Partial<InventoryItem>) => {
    let updatedItem: InventoryItem | undefined;
    setInventoryList((prev) => {
      const updated = prev.map((item) => {
        if (item.id === id) {
          const finalImage = updates.image !== undefined
            ? (updates.image.trim() !== '' ? updates.image.trim() : item.image)
            : item.image;
          updatedItem = { ...item, ...updates, image: finalImage, updatedAt: new Date().toISOString() };
          return updatedItem;
        }
        return item;
      });
      const normalized = normalizeInventoryList(updated);
      safeSetLocalStorage(GABEE_STUDIO_INVENTORY_KEY, JSON.stringify(normalized));
      return normalized;
    });
    if (updatedItem) {
      saveInventoryItemToFirestore({ ...updatedItem, image: normalizeInventoryImage(updatedItem.image, updatedItem.name) });
    }
  };

  const deleteInventoryItem = (id: string) => {
    appendDeletedIds(deletedInventoryIdsRef, setDeletedInventoryIds, DELETED_INVENTORY_IDS_STORAGE_KEY, [id]);
    setInventoryList((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      safeSetLocalStorage(GABEE_STUDIO_INVENTORY_KEY, JSON.stringify(updated));
      return updated;
    });
    deleteInventoryItemFromFirestore(id);
  };

  const resetInventoryList = () => {
    clearDeletedCatalogIds(deletedInventoryIdsRef, setDeletedInventoryIds, DELETED_INVENTORY_IDS_STORAGE_KEY);
    setInventoryList(normalizeInventoryList(INITIAL_INVENTORY_DATA));
    safeSetLocalStorage(GABEE_STUDIO_INVENTORY_KEY, JSON.stringify(INITIAL_INVENTORY_DATA));
    batchSaveInitialInventory(INITIAL_INVENTORY_DATA);
  };

  const [coursesList, setCoursesList] = useState<CourseItem[]>(() => {
    const deletedCourseIds = safeGetLocalStorage<string[]>(DELETED_COURSE_IDS_STORAGE_KEY, []);
    try {
      const saved = localStorage.getItem(COURSES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const filtered = filterByDeletedIds(parsed.map(sanitizeCourseItem), deletedCourseIds);
          if (filtered.length > 0 || parsed.length > 0 || deletedCourseIds.length > 0) return filtered;
        }
      }
    } catch {
    }
    return filterByDeletedIds(INITIAL_COURSES_DATA.map(sanitizeCourseItem), deletedCourseIds);
  });

  const [selectedCourseItem, setSelectedCourseItem] = useState<CourseItem | null>(null);
  const [isCourseModalOpen, setIsCourseModalOpen] = useState(false);

  const openCourseModal = (item: CourseItem) => {
    setSelectedCourseItem(item);
    setIsCourseModalOpen(true);
  };

  const closeCourseModal = () => {
    setIsCourseModalOpen(false);
    setSelectedCourseItem(null);
  };

  const addCourseItem = (itemData: Omit<CourseItem, 'id'>): CourseItem => {
    const newItem: CourseItem = {
      ...itemData,
      id: `course-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      image: itemData.image && itemData.image.trim() !== '' ? itemData.image.trim() : '/assets/aistudio/LUXURY NAILS.jpeg',
      whatYouWillLearn: itemData.whatYouWillLearn || [],
      updatedAt: new Date().toISOString(),
    };
    setCoursesList((prev) => {
      const updated = [...prev, newItem];
      safeSetLocalStorage(COURSES_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    saveCourseItemToFirestore(newItem);
    return newItem;
  };

  const updateCourseItem = (id: string, updates: Partial<CourseItem>) => {
    let updatedItem: CourseItem | undefined;
    setCoursesList((prev) => {
      const updated = prev.map((item) => {
        if (item.id === id) {
          const finalImage = updates.image !== undefined
            ? (updates.image.trim() !== '' ? updates.image.trim() : item.image)
            : item.image;
          updatedItem = { ...item, ...updates, image: finalImage, updatedAt: new Date().toISOString() };
          return updatedItem;
        }
        return item;
      });
      safeSetLocalStorage(COURSES_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    if (updatedItem) {
      saveCourseItemToFirestore(updatedItem);
    }
  };

  const deleteCourseItem = (id: string) => {
    appendDeletedIds(deletedCourseIdsRef, setDeletedCourseIds, DELETED_COURSE_IDS_STORAGE_KEY, [id]);
    setCoursesList((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      safeSetLocalStorage(COURSES_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    deleteCourseItemFromFirestore(id);
  };

  const resetCoursesList = () => {
    clearDeletedCatalogIds(deletedCourseIdsRef, setDeletedCourseIds, DELETED_COURSE_IDS_STORAGE_KEY);
    setCoursesList(INITIAL_COURSES_DATA);
    safeSetLocalStorage(COURSES_STORAGE_KEY, JSON.stringify(INITIAL_COURSES_DATA));
    batchSaveInitialCourses(INITIAL_COURSES_DATA);
  };

  const [reviewsList, setReviewsList] = useState<ReviewItem[]>(() => {
    try {
      const saved = localStorage.getItem(REVIEWS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const sanitized = sanitizeReviews<ReviewItem>(parsed as ReviewItem[]);
          // Si quedaban reseñas semilla o eliminadas de una versión anterior,
          // se limpian del almacenamiento local antes de renderizar.
          safeSetLocalStorage(REVIEWS_STORAGE_KEY, JSON.stringify(sanitized));
          return sanitized;
        }
      }
    } catch {
    }
    // No hay reseñas precargadas: la lista nace vacía.
    return [];
  });

  const addReviewItem = (itemData: Omit<ReviewItem, 'id' | 'createdAt'>): ReviewItem => {
    const rawMedia = itemData.mediaUrl?.trim();
    const cleanMedia =
      rawMedia && rawMedia !== '' && rawMedia !== 'none' && rawMedia !== 'no-image' && rawMedia !== 'undefined'
        ? rawMedia
        : undefined;

    const newItem: ReviewItem = {
      ...itemData,
      id: `rev-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString(),
      mediaUrl: cleanMedia,
      rating: itemData.rating || 5,
      active: itemData.active !== false,
    };
    setReviewsList((prev) => {
      const updated = [newItem, ...prev];
      safeSetLocalStorage(REVIEWS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    saveReviewItemToFirestore(newItem);
    return newItem;
  };

  const updateReviewItem = (id: string, updates: Partial<ReviewItem>) => {
    // Si una reseña pendiente se vuelve a aprobar, deja de estar marcada como
    // eliminada para que el snapshot remoto pueda volver a traerla.
    unmarkReviewsAsDeleted([id]);
    let updatedItem: ReviewItem | undefined;
    setReviewsList((prev) => {
      const updated = prev.map((item) => {
        if (item.id === id) {
          updatedItem = { ...item, ...updates };
          return updatedItem;
        }
        return item;
      });
      safeSetLocalStorage(REVIEWS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    if (updatedItem) {
      saveReviewItemToFirestore(updatedItem);
    }
  };

  const deleteReviewItem = (id: string) => {
    // La marca se escribe ANTES de actualizar el estado: si llega un snapshot
    // remoto a mitad de operación, el ID filtrado no puede reaparecer.
    markReviewsAsDeleted([id]);
    setReviewsList((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      safeSetLocalStorage(REVIEWS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    void deleteReviewItemFromFirestore(id);
  };

  const [reviewedTargetIds, setReviewedTargetIds] = useState<string[]>(() => {
    return safeGetLocalStorage<string[]>(REVIEWED_TARGETS_STORAGE_KEY, []);
  });

  const markTargetAsReviewed = (targetId: string) => {
    setReviewedTargetIds((prev) => {
      if (prev.includes(targetId)) return prev;
      const updated = [...prev, targetId];
      safeSetLocalStorage(REVIEWED_TARGETS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  /**
   * Antes "Restablecer" volvía a sembrar reseñas falsas. Ahora vacía
   * permanentemente el catálogo: local, remoto y con tombstones para que
   * ningún snapshot antiguo pueda revivirlas.
   */
  const resetReviewsList = () => {
    const idsToClear = Array.from(
      new Set([...reviewsList.map((item) => item.id), ...SEED_REVIEW_IDS])
    );
    markReviewsAsDeleted(idsToClear);
    setReviewsList([]);
    safeSetLocalStorage(REVIEWS_STORAGE_KEY, JSON.stringify([]));
    void clearAllReviewsFromFirestore(idsToClear);
  };

  // Libro de Reclamaciones: se guarda solo después de que el endpoint confirmó
  // el envío real de la constancia. Los adjuntos viajan al correo, pero en
  // Supabase se conservan únicamente sus metadatos.
  const [libroReclamaciones, setLibroReclamaciones] = useState<LibroReclamacion[]>(() =>
    safeGetLocalStorage<LibroReclamacion[]>(LIBRO_RECLAMACIONES_STORAGE_KEY, []).filter(
      (item) => item && typeof item.id === 'string'
    )
  );

  const addLibroReclamacion = (
    itemData: Omit<LibroReclamacion, 'id' | 'createdAt'> & {
      id?: string;
      createdAt?: string;
    }
  ): LibroReclamacion => {
    const newItem: LibroReclamacion = {
      ...itemData,
      id: itemData.id || `rec-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: itemData.createdAt || new Date().toISOString(),
    };
    setLibroReclamaciones((prev) => {
      const updated = [newItem, ...prev];
      safeSetLocalStorage(LIBRO_RECLAMACIONES_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    return newItem;
  };

  // -------------------------------------------------------------
  // Catbee Brain Knowledge & Configuration State (Q&A Dinámico)
  // -------------------------------------------------------------
  const [catbeeConfig, setCatbeeConfig] = useState<CatbeeConfig>(() => {
    try {
      const saved = localStorage.getItem(CATBEE_CONFIG_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed.systemPrompt === 'string') {
          // Merge with defaults so configurations saved before the WhatsApp
          // handoff template existed keep working without missing fields.
          return { ...DEFAULT_CATBEE_CONFIG, ...parsed };
        }
      }
    } catch {}
    return DEFAULT_CATBEE_CONFIG;
  });

  const updateCatbeeConfig = (newConfig: Partial<CatbeeConfig>) => {
    setCatbeeConfig((prev) => {
      const updated = { ...prev, ...newConfig };
      safeSetLocalStorage(CATBEE_CONFIG_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  const resetCatbeeConfig = () => {
    setCatbeeConfig(DEFAULT_CATBEE_CONFIG);
    safeSetLocalStorage(CATBEE_CONFIG_STORAGE_KEY, JSON.stringify(DEFAULT_CATBEE_CONFIG));
  };

  const [catbeeKnowledge, setCatbeeKnowledge] = useState<CatbeeKnowledgeItem[]>(() => {
    try {
      const saved = localStorage.getItem(CATBEE_KNOWLEDGE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return INITIAL_CATBEE_KNOWLEDGE;
  });

  const addCatbeeKnowledge = (itemData: Omit<CatbeeKnowledgeItem, 'id' | 'updatedAt'>): CatbeeKnowledgeItem => {
    const newItem: CatbeeKnowledgeItem = {
      ...itemData,
      id: `kb-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      updatedAt: new Date().toISOString(),
      active: itemData.active !== false,
      keywords: Array.isArray(itemData.keywords) ? itemData.keywords : [],
    };
    setCatbeeKnowledge((prev) => {
      const updated = [newItem, ...prev];
      safeSetLocalStorage(CATBEE_KNOWLEDGE_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    return newItem;
  };

  const updateCatbeeKnowledge = (id: string, updates: Partial<CatbeeKnowledgeItem>) => {
    setCatbeeKnowledge((prev) => {
      const updated = prev.map((item) => {
        if (item.id === id) {
          return { ...item, ...updates, updatedAt: new Date().toISOString() };
        }
        return item;
      });
      safeSetLocalStorage(CATBEE_KNOWLEDGE_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  const deleteCatbeeKnowledge = (id: string) => {
    setCatbeeKnowledge((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      safeSetLocalStorage(CATBEE_KNOWLEDGE_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  const resetCatbeeKnowledge = () => {
    setCatbeeKnowledge(INITIAL_CATBEE_KNOWLEDGE);
    safeSetLocalStorage(CATBEE_KNOWLEDGE_STORAGE_KEY, JSON.stringify(INITIAL_CATBEE_KNOWLEDGE));
  };

  const [pressOnCatalog, setPressOnCatalog] = useState<PressOnItem[]>(() => {
    const deletedIds = safeGetLocalStorage<string[]>(DELETED_PRESS_ON_IDS_STORAGE_KEY, []);
    try {
      const saved = localStorage.getItem(PRESS_ON_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const filtered = filterByDeletedIds(parsed.map(sanitizePressOnItem), deletedIds);
          if (filtered.length > 0 || parsed.length > 0 || deletedIds.length > 0) return filtered;
        }
      }
    } catch {
    }
    return filterByDeletedIds(INITIAL_PRESS_ON_ITEMS.map(sanitizePressOnItem), deletedIds);
  });

  const addPressOnItem = (itemData: Omit<PressOnItem, 'id'>) => {
    const newItem: PressOnItem = {
      ...itemData,
      id: `po-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      updatedAt: new Date().toISOString(),
    };
    setPressOnCatalog((prev) => {
      const updated = [...prev, newItem];
      safeSetLocalStorage(PRESS_ON_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    savePressOnItemToFirestore(newItem);
  };

  const updatePressOnItem = (id: string, updates: Partial<PressOnItem>) => {
    let updatedItem: PressOnItem | undefined;
    setPressOnCatalog((prev) => {
      const updated = prev.map((item) => {
        if (item.id === id) {
          updatedItem = { ...item, ...updates, updatedAt: new Date().toISOString() };
          return updatedItem;
        }
        return item;
      });
      safeSetLocalStorage(PRESS_ON_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    if (updatedItem) {
      savePressOnItemToFirestore(updatedItem);
    }
  };

  const deletePressOnItem = (id: string) => {
    appendDeletedIds(deletedPressOnIdsRef, setDeletedPressOnIds, DELETED_PRESS_ON_IDS_STORAGE_KEY, [id]);
    setPressOnCatalog((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      safeSetLocalStorage(PRESS_ON_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    deletePressOnItemFromFirestore(id);
  };

  const resetPressOnCatalog = () => {
    clearDeletedCatalogIds(deletedPressOnIdsRef, setDeletedPressOnIds, DELETED_PRESS_ON_IDS_STORAGE_KEY);
    setPressOnCatalog(INITIAL_PRESS_ON_ITEMS);
    safeSetLocalStorage(PRESS_ON_STORAGE_KEY, JSON.stringify(INITIAL_PRESS_ON_ITEMS));
    batchSaveInitialPressOn(INITIAL_PRESS_ON_ITEMS);
  };

  const [servicesCatalog, setServicesCatalog] = useState<ServiceItem[]>(() => {
    const deletedIds = safeGetLocalStorage<string[]>(DELETED_SERVICE_IDS_STORAGE_KEY, []);
    const ensureDefaultServices = (items: ServiceItem[]) => {
      const merged = [...items];
      for (const def of INITIAL_SERVICES_CATALOG) {
        if (deletedIds.includes(def.id)) continue;
        if (!merged.some((s) => s?.id === def.id)) {
          merged.push(sanitizeServiceItem(def));
        }
      }
      return dedupeServicesCatalog(merged);
    };
    try {
      const saved = localStorage.getItem(SERVICES_CATALOG_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const filtered = filterByDeletedIds(parsed.map(sanitizeServiceItem), deletedIds);
          if (filtered.length > 0 || parsed.length > 0 || deletedIds.length > 0) return ensureDefaultServices(filtered);
        }
      }
    } catch {
    }
    return filterByDeletedIds(ensureDefaultServices(INITIAL_SERVICES_CATALOG.map(sanitizeServiceItem)), deletedIds);
  });

  const addServiceItem = (itemData: Omit<ServiceItem, 'id'>) => {
    const newItem: ServiceItem = {
      ...itemData,
      id: `srv-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      updatedAt: itemData.updatedAt || new Date().toISOString(),
    };
    setServicesCatalog((prev) => {
      const updated = [...prev, newItem];
      safeSetLocalStorage(SERVICES_CATALOG_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    saveServiceItemToFirestore(newItem);
  };

  const updateServiceItem = (id: string, updates: Partial<ServiceItem>) => {
    let updatedItem: ServiceItem | undefined;
    setServicesCatalog((prev) => {
      const updated = prev.map((item) => {
        if (item.id === id) {
          updatedItem = { ...item, ...updates, updatedAt: updates.updatedAt || new Date().toISOString() };
          return updatedItem;
        }
        return item;
      });
      safeSetLocalStorage(SERVICES_CATALOG_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    if (updatedItem) {
      saveServiceItemToFirestore(updatedItem);
    }
  };

  const deleteServiceItem = (id: string) => {
    appendDeletedIds(deletedServiceIdsRef, setDeletedServiceIds, DELETED_SERVICE_IDS_STORAGE_KEY, [id]);
    setServicesCatalog((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      safeSetLocalStorage(SERVICES_CATALOG_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    deleteServiceItemFromFirestore(id);
  };

  const resetServicesCatalog = () => {
    clearDeletedCatalogIds(deletedServiceIdsRef, setDeletedServiceIds, DELETED_SERVICE_IDS_STORAGE_KEY);
    setServicesCatalog(INITIAL_SERVICES_CATALOG);
    safeSetLocalStorage(SERVICES_CATALOG_STORAGE_KEY, JSON.stringify(INITIAL_SERVICES_CATALOG));
    batchSaveInitialServices(INITIAL_SERVICES_CATALOG);
  };

  // --- Supabase site_state: carga prioritaria + persistencia perenne ---
  const supabaseHydratedRef = useRef(false);
  /** true solo cuando la última lectura a Supabase respondió correctamente. */
  const supabaseRemoteOkRef = useRef(false);
  const supabaseSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [supabaseHydrationTick, setSupabaseHydrationTick] = useState(0);
  // Protección anti-rebote: evita que polling/hidratación pisen cambios locales recientes.
  const lastLocalCardOrdersChangeAtRef = useRef<number>(
    Number(safeGetLocalStorage<string>(CARD_ORDERS_LAST_LOCAL_CHANGE_KEY, '0')) || 0
  );
  const lastLocalAdditionalsChangeAtRef = useRef<number>(
    Number(safeGetLocalStorage<string>(ADDITIONALS_LAST_LOCAL_CHANGE_KEY, '0')) || 0
  );
  const buildMergedSupabaseSnapshotRef = useRef<((remote: unknown) => any) | null>(null);
  const flushSupabaseSiteStateNowRef = useRef<() => Promise<boolean>>(async () => false);

  const [supabaseSaveState, setSupabaseSaveState] = useState<{status:'idle'|'saving'|'saved'|'error'; message:string; at?:string}>({status:'idle', message:''});

  const buildSupabaseSiteState = () => ({
    settings,
    promoDesigns,
    pressOnCatalog,
    servicesCatalog,
    additionalsList: additionalsListRef.current,
    inventoryList,
    allUsers,
    rechargeRequests,
    appointments,
    storeOrders,
    passwordResetTokens: Object.fromEntries(
      Object.entries(passwordResetTokens).filter(([, entry]) => entry?.expires > Date.now())
    ),
    consumedVerificationTokens,
    telegramActions,
    telegramAppliedActionIds,
    libroReclamaciones,
    deletedUserIds: safeGetLocalStorage<string[]>(DELETED_USER_IDS_STORAGE_KEY, []),
    deletedAppointmentIds: deletedAppointmentIdsRef.current,
    deletedStoreOrderIds: deletedStoreOrderIdsRef.current,
    deletedServiceIds: deletedServiceIdsRef.current,
    deletedPressOnIds: deletedPressOnIdsRef.current,
    deletedInventoryIds: deletedInventoryIdsRef.current,
    deletedCourseIds: deletedCourseIdsRef.current,
    deletedAdditionalIds: deletedAdditionalIdsRef.current,
    deletedPromoDesignIds: deletedPromoDesignIdsRef.current,
    coursesList,
    catbeeConfig,
    catbeeKnowledge,
    cardOrders: cardOrdersRef.current,
    reviewsList,
    reviewedTargetIds,
  });

  /**
   * Construye el snapshot final haciendo merge con lo que hay en Supabase en el
   * momento de escribir. Sin este paso, una computadora con localStorage viejo
   * podía sobrescribir `gabee_main.allUsers` y borrar cuentas creadas en otro dispositivo.
   */
  const buildMergedSupabaseSnapshot = (remote: unknown) => {
    const localSnapshot = buildSupabaseSiteState();
    const remoteRecord =
      remote && typeof remote === 'object' ? (remote as Record<string, unknown>) : {};

    const localDeleted = safeGetLocalStorage<string[]>(DELETED_USER_IDS_STORAGE_KEY, []);
    const remoteDeleted = Array.isArray(remoteRecord.deletedUserIds)
      ? remoteRecord.deletedUserIds.filter((id): id is string => typeof id === 'string')
      : [];
    const deletedIds = Array.from(new Set([...localDeleted, ...remoteDeleted]));

    const mergeDeletedIdList = (local: string[], remoteVal: unknown) =>
      Array.from(new Set([...local, ...(Array.isArray(remoteVal) ? remoteVal.filter((id): id is string => typeof id === 'string' && !!id) : [])]));
    const mergedDeletedAppointmentIds = mergeDeletedIdList(deletedAppointmentIdsRef.current, remoteRecord.deletedAppointmentIds);
    const mergedDeletedStoreOrderIds = mergeDeletedIdList(deletedStoreOrderIdsRef.current, remoteRecord.deletedStoreOrderIds);
    const mergedDeletedServiceIds = mergeDeletedIdList(deletedServiceIdsRef.current, remoteRecord.deletedServiceIds);
    const mergedDeletedPressOnIds = mergeDeletedIdList(deletedPressOnIdsRef.current, remoteRecord.deletedPressOnIds);
    const mergedDeletedInventoryIds = mergeDeletedIdList(deletedInventoryIdsRef.current, remoteRecord.deletedInventoryIds);
    const mergedDeletedCourseIds = mergeDeletedIdList(deletedCourseIdsRef.current, remoteRecord.deletedCourseIds);
    const mergedDeletedAdditionalIds = mergeDeletedIdList(deletedAdditionalIdsRef.current, remoteRecord.deletedAdditionalIds);
    const mergedDeletedPromoDesignIds = mergeDeletedIdList(deletedPromoDesignIdsRef.current, remoteRecord.deletedPromoDesignIds);

    const remoteUsers: UserProfile[] = Array.isArray(remoteRecord.allUsers)
      ? (remoteRecord.allUsers as UserProfile[])
      : [];
    const activeId = safeGetLocalStorage<UserProfile | null>(
      USER_ACCOUNT_STORAGE_KEY,
      null
    )?.id;
    const mergedUsers = mergeUserLists(allUsers, remoteUsers, activeId).filter(
      (u) => !deletedIds.includes(u.id)
    );

    const remoteRecharges: BeeCoinRechargeRequest[] = Array.isArray(
      remoteRecord.rechargeRequests
    )
      ? (remoteRecord.rechargeRequests as BeeCoinRechargeRequest[])
      : [];
    const mergedRecharges = mergeRechargeLists(rechargeRequests, remoteRecharges);

    // Citas/pedidos: gana el estado local (que ya incluye decisiones de Telegram
    // aplicadas y guardadas en este dispositivo) sobre un remoto desactualizado.
    const remoteAppointments: Appointment[] = Array.isArray(remoteRecord.appointments)
      ? (remoteRecord.appointments as Appointment[])
      : [];
    const remoteStoreOrders: StoreOrder[] = Array.isArray(remoteRecord.storeOrders)
      ? (remoteRecord.storeOrders as StoreOrder[])
      : [];
    const mergedAppointments = filterActiveSalesRecords(
      mergeTimedRecordsById<Appointment>(remoteAppointments, appointments),
      deletedAppointmentIdsRef.current
    );
    const mergedStoreOrders = filterActiveSalesRecords(
      mergeTimedRecordsById<StoreOrder>(remoteStoreOrders, storeOrders),
      deletedStoreOrderIdsRef.current
    );

    const remoteResetTokens =
      remoteRecord.passwordResetTokens && typeof remoteRecord.passwordResetTokens === 'object'
        ? (remoteRecord.passwordResetTokens as Record<string, PasswordResetTokenEntry>)
        : {};
    const mergedResetTokens = Object.fromEntries(
      Object.entries({ ...remoteResetTokens, ...passwordResetTokens }).filter(
        ([, entry]) => entry?.expires > Date.now()
      )
    );
    const mergedConsumedVerificationTokens = {
      ...(remoteRecord.consumedVerificationTokens || {}),
      ...consumedVerificationTokens,
    };
    const remoteTelegramActions: TelegramAction[] = Array.isArray(remoteRecord.telegramActions)
      ? (remoteRecord.telegramActions as TelegramAction[])
      : [];
    const mergedTelegramActions = mergeRecordsById<TelegramAction>(
      remoteTelegramActions,
      telegramActions
    );
    const remoteAppliedIds = Array.isArray(remoteRecord.telegramAppliedActionIds)
      ? (remoteRecord.telegramAppliedActionIds as string[])
      : [];
    const mergedAppliedIds = Array.from(
      new Set([...remoteAppliedIds, ...telegramAppliedActionIds])
    );
    const remoteLibro: LibroReclamacion[] = Array.isArray(remoteRecord.libroReclamaciones)
      ? (remoteRecord.libroReclamaciones as LibroReclamacion[])
      : [];
    const mergedLibro = mergeRecordsById<LibroReclamacion>(remoteLibro, libroReclamaciones);

    const remoteReviews: ReviewItem[] = Array.isArray(remoteRecord.reviewsList)
      ? sanitizeReviews<ReviewItem>(remoteRecord.reviewsList as ReviewItem[])
      : [];
    const localReviews = sanitizeReviews<ReviewItem>(reviewsList);
    const mergedReviews = mergeRecordsById<ReviewItem>(remoteReviews, localReviews);

    const remoteReviewedTargetIds = Array.isArray(remoteRecord.reviewedTargetIds)
      ? remoteRecord.reviewedTargetIds.filter((id): id is string => typeof id === 'string')
      : [];
    const mergedReviewedTargetIds = Array.from(new Set([...remoteReviewedTargetIds, ...reviewedTargetIds]));

    // Persistir tombstones fusionados para que no se pierdan entre dispositivos.
    if (mergedDeletedServiceIds.length !== deletedServiceIdsRef.current.length) { deletedServiceIdsRef.current = mergedDeletedServiceIds; safeSetLocalStorage(DELETED_SERVICE_IDS_STORAGE_KEY, JSON.stringify(mergedDeletedServiceIds)); setDeletedServiceIds(mergedDeletedServiceIds); }
    if (mergedDeletedPressOnIds.length !== deletedPressOnIdsRef.current.length) { deletedPressOnIdsRef.current = mergedDeletedPressOnIds; safeSetLocalStorage(DELETED_PRESS_ON_IDS_STORAGE_KEY, JSON.stringify(mergedDeletedPressOnIds)); setDeletedPressOnIds(mergedDeletedPressOnIds); }
    if (mergedDeletedInventoryIds.length !== deletedInventoryIdsRef.current.length) { deletedInventoryIdsRef.current = mergedDeletedInventoryIds; safeSetLocalStorage(DELETED_INVENTORY_IDS_STORAGE_KEY, JSON.stringify(mergedDeletedInventoryIds)); setDeletedInventoryIds(mergedDeletedInventoryIds); }
    if (mergedDeletedCourseIds.length !== deletedCourseIdsRef.current.length) { deletedCourseIdsRef.current = mergedDeletedCourseIds; safeSetLocalStorage(DELETED_COURSE_IDS_STORAGE_KEY, JSON.stringify(mergedDeletedCourseIds)); setDeletedCourseIds(mergedDeletedCourseIds); }
    if (mergedDeletedAdditionalIds.length !== deletedAdditionalIdsRef.current.length) { deletedAdditionalIdsRef.current = mergedDeletedAdditionalIds; safeSetLocalStorage(DELETED_ADDITIONAL_IDS_STORAGE_KEY, JSON.stringify(mergedDeletedAdditionalIds)); setDeletedAdditionalIds(mergedDeletedAdditionalIds); }
    if (mergedDeletedPromoDesignIds.length !== deletedPromoDesignIdsRef.current.length) { deletedPromoDesignIdsRef.current = mergedDeletedPromoDesignIds; safeSetLocalStorage(DELETED_PROMO_DESIGN_IDS_STORAGE_KEY, JSON.stringify(mergedDeletedPromoDesignIds)); setDeletedPromoDesignIds(mergedDeletedPromoDesignIds); }

    const remoteServices: ServiceItem[] = Array.isArray(remoteRecord.servicesCatalog)
      ? (remoteRecord.servicesCatalog as ServiceItem[])
      : [];
    const mergedServices = filterByDeletedIds(
      mergeServicesCatalogById(localSnapshot.servicesCatalog as ServiceItem[], remoteServices),
      mergedDeletedServiceIds
    );

    return {
      ...remoteRecord,
      ...localSnapshot,
      promoDesigns: filterByDeletedIds(localSnapshot.promoDesigns, mergedDeletedPromoDesignIds),
      pressOnCatalog: filterByDeletedIds(localSnapshot.pressOnCatalog, mergedDeletedPressOnIds),
      servicesCatalog: mergedServices,
      additionalsList: filterByDeletedIds(localSnapshot.additionalsList, mergedDeletedAdditionalIds),
      inventoryList: filterByDeletedIds(localSnapshot.inventoryList, mergedDeletedInventoryIds),
      coursesList: filterByDeletedIds(localSnapshot.coursesList, mergedDeletedCourseIds),
      deletedPromoDesignIds: mergedDeletedPromoDesignIds,
      allUsers: mergedUsers,
      rechargeRequests: mergedRecharges,
      appointments: mergedAppointments,
      storeOrders: mergedStoreOrders,
      passwordResetTokens: mergedResetTokens,
      consumedVerificationTokens: mergedConsumedVerificationTokens,
      telegramActions: mergedTelegramActions,
      telegramAppliedActionIds: mergedAppliedIds,
      libroReclamaciones: mergedLibro,
      reviewsList: mergedReviews,
      reviewedTargetIds: mergedReviewedTargetIds,
      deletedUserIds: deletedIds,
      deletedAppointmentIds: mergedDeletedAppointmentIds,
      deletedStoreOrderIds: mergedDeletedStoreOrderIds,
      deletedServiceIds: mergedDeletedServiceIds,
      deletedPressOnIds: mergedDeletedPressOnIds,
      deletedInventoryIds: mergedDeletedInventoryIds,
      deletedCourseIds: mergedDeletedCourseIds,
      deletedAdditionalIds: mergedDeletedAdditionalIds,
    };
  };

  buildMergedSupabaseSnapshotRef.current = buildMergedSupabaseSnapshot;
  flushSupabaseSiteStateNowRef.current = async () => {
    if (!isSupabaseStateConfigured()) {
      setSupabaseSaveState({ status: 'error', message: 'Supabase no está configurado en este entorno.', at: new Date().toISOString() });
      return false;
    }
    if (!supabaseHydratedRef.current) {
      setSupabaseSaveState({ status: 'error', message: 'La sincronización inicial con Supabase aún no terminó. Intenta de nuevo.', at: new Date().toISOString() });
      return false;
    }
    try {
      setSupabaseSaveState({ status: 'saving', message: 'Guardando en Supabase...', at: new Date().toISOString() });
      const latest = await loadSiteStateResult<any>(SUPABASE_SITE_STATE_ID);
      if (!latest.ok) {
        console.warn('[supabaseState] flush omitido: la relectura previa falló.');
        setSupabaseSaveState({ status: 'error', message: 'No se pudo leer Supabase antes de guardar. Revisa conexión/permisos.', at: new Date().toISOString() });
        return false;
      }
      const snapshot = stripDataImageUrls((buildMergedSupabaseSnapshotRef.current || buildMergedSupabaseSnapshot)(latest.data || {}));
      const ok = await saveSiteStateToSupabase(SUPABASE_SITE_STATE_ID, snapshot);
      if (!ok) {
        console.error('[supabaseState] flush save failed');
        setSupabaseSaveState({ status: 'error', message: 'Supabase rechazó o no confirmó el guardado.', at: new Date().toISOString() });
        return false;
      }
      setSupabaseSaveState({ status: 'saved', message: 'Guardado en Supabase correctamente.', at: new Date().toISOString() });
      return true;
    } catch (err) {
      console.error('[supabaseState] flush save error:', err);
      setSupabaseSaveState({ status: 'error', message: 'Error al guardar en Supabase.', at: new Date().toISOString() });
      return false;
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!isSupabaseStateConfigured()) {
        supabaseHydratedRef.current = true;
        return;
      }
      try {
        const result = await loadSiteStateResult<any>(SUPABASE_SITE_STATE_ID);
        if (cancelled) return;
        supabaseRemoteOkRef.current = result.ok;
        const remote = result.data;
        if (remote && typeof remote === 'object') {
          if (remote.settings && typeof remote.settings === 'object') {
            setSettings((prev) => {
              const merged = mergeSettingsWithDefaults(remote.settings);
              // Supabase es la fuente de verdad: solo se respeta un local estrictamente más nuevo.
              if (settingsTimestamp(merged) < settingsTimestamp(prev)) return prev;
              if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
              safeSetLocalStorage(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
              return merged;
            });
          }
          // Merge tombstones de catálogos antes de aplicar listas remotas.
          mergeRemoteDeletedIds(deletedServiceIdsRef, setDeletedServiceIds, DELETED_SERVICE_IDS_STORAGE_KEY, remote.deletedServiceIds);
          mergeRemoteDeletedIds(deletedPressOnIdsRef, setDeletedPressOnIds, DELETED_PRESS_ON_IDS_STORAGE_KEY, remote.deletedPressOnIds);
          mergeRemoteDeletedIds(deletedInventoryIdsRef, setDeletedInventoryIds, DELETED_INVENTORY_IDS_STORAGE_KEY, remote.deletedInventoryIds);
          mergeRemoteDeletedIds(deletedCourseIdsRef, setDeletedCourseIds, DELETED_COURSE_IDS_STORAGE_KEY, remote.deletedCourseIds);
          mergeRemoteDeletedIds(deletedAdditionalIdsRef, setDeletedAdditionalIds, DELETED_ADDITIONAL_IDS_STORAGE_KEY, remote.deletedAdditionalIds);
          mergeRemoteDeletedIds(deletedPromoDesignIdsRef, setDeletedPromoDesignIds, DELETED_PROMO_DESIGN_IDS_STORAGE_KEY, remote.deletedPromoDesignIds);

          if (Array.isArray(remote.promoDesigns)) {
            const localPromos = safeGetLocalStorage<PromoDesign[]>(PROMOS_STORAGE_KEY, []);
            const merged = filterByDeletedIds(
              mergeCatalogById(localPromos, remote.promoDesigns as PromoDesign[], sanitizePromoDesign),
              deletedPromoDesignIdsRef.current
            );
            setPromoDesigns(merged);
            safeSetLocalStorage(PROMOS_STORAGE_KEY, JSON.stringify(merged));
          }
          if (Array.isArray(remote.pressOnCatalog)) {
            const localPressOn = safeGetLocalStorage<PressOnItem[]>(PRESS_ON_STORAGE_KEY, []);
            const merged = filterByDeletedIds(
              mergeCatalogById(localPressOn, remote.pressOnCatalog as PressOnItem[], sanitizePressOnItem),
              deletedPressOnIdsRef.current
            );
            setPressOnCatalog(merged);
            safeSetLocalStorage(PRESS_ON_STORAGE_KEY, JSON.stringify(merged));
          }
          if (Array.isArray(remote.servicesCatalog)) {
            const localServices = safeGetLocalStorage<ServiceItem[]>(SERVICES_CATALOG_STORAGE_KEY, []);
            const merged = filterByDeletedIds(
              mergeServicesCatalogById(localServices, remote.servicesCatalog as ServiceItem[]),
              deletedServiceIdsRef.current
            );
            setServicesCatalog(merged);
            safeSetLocalStorage(SERVICES_CATALOG_STORAGE_KEY, JSON.stringify(merged));
          }
          if (Array.isArray(remote.additionalsList)) {
            const localAdditionalsChangedRecently = Date.now() - lastLocalAdditionalsChangeAtRef.current < 45000;
            const localAdditionals = safeGetLocalStorage<AdditionalItem[]>(ADDITIONALS_STORAGE_KEY, []);
            const merged = filterByDeletedIds(
              mergeCatalogById(localAdditionals, remote.additionalsList as AdditionalItem[]),
              deletedAdditionalIdsRef.current
            );
            if (!localAdditionalsChangedRecently || merged.length >= localAdditionals.length) {
              setAdditionalsList(merged);
              safeSetLocalStorage(ADDITIONALS_STORAGE_KEY, JSON.stringify(merged));
            }
          }
          if (Array.isArray(remote.inventoryList)) {
            const localInventory = safeGetLocalStorage<InventoryItem[]>(GABEE_STUDIO_INVENTORY_KEY, []);
            const merged = normalizeInventoryList(
              filterByDeletedIds(
                mergeCatalogById(localInventory, remote.inventoryList as InventoryItem[], (i) => ({ ...i, image: sanitizeImageUrl(i.image, i.name || i.id) || i.image || getAssignedAistudioImage({ id: i.id, name: i.name, kind: 'inventory' }) || '' })),
                deletedInventoryIdsRef.current
              )
            );
            setInventoryList(merged);
            safeSetLocalStorage(GABEE_STUDIO_INVENTORY_KEY, JSON.stringify(merged));
          }
          if (Array.isArray(remote.deletedUserIds)) {
            const mergedDeleted = Array.from(
              new Set([
                ...safeGetLocalStorage<string[]>(DELETED_USER_IDS_STORAGE_KEY, []),
                ...remote.deletedUserIds.filter((id: unknown): id is string => typeof id === 'string'),
              ])
            );
            safeSetLocalStorage(DELETED_USER_IDS_STORAGE_KEY, JSON.stringify(mergedDeleted));
          }
          mergeRemoteDeletedIds(
            deletedAppointmentIdsRef,
            setDeletedAppointmentIds,
            DELETED_APPOINTMENT_IDS_STORAGE_KEY,
            remote.deletedAppointmentIds
          );
          mergeRemoteDeletedIds(
            deletedStoreOrderIdsRef,
            setDeletedStoreOrderIds,
            DELETED_STORE_ORDER_IDS_STORAGE_KEY,
            remote.deletedStoreOrderIds
          );
          if (Array.isArray(remote.allUsers) && remote.allUsers.length > 0) {
            const deleted = safeGetLocalStorage<string[]>(DELETED_USER_IDS_STORAGE_KEY, []);
            const remoteUsers = remote.allUsers.filter((u: UserProfile) => u?.id && !deleted.includes(u.id));
            const activeStored = safeGetLocalStorage<UserProfile | null>(USER_ACCOUNT_STORAGE_KEY, null);
            const mergedUsers = mergeUserLists(safeGetLocalStorage<UserProfile[]>(ALL_USERS_STORAGE_KEY, []), remoteUsers, activeStored?.id);
            safeSetLocalStorage(ALL_USERS_STORAGE_KEY, JSON.stringify(mergedUsers));
            setAllUsers(mergedUsers);
          }
          if (Array.isArray(remote.rechargeRequests) && remote.rechargeRequests.length > 0) {
            const mergedRecharges = mergeRechargeLists(
              safeGetLocalStorage<BeeCoinRechargeRequest[]>(RECHARGES_STORAGE_KEY, []),
              remote.rechargeRequests
            );
            safeSetLocalStorage(RECHARGES_STORAGE_KEY, JSON.stringify(mergedRecharges));
            setRechargeRequests(mergedRecharges);
          }
          if (Array.isArray(remote.appointments)) {
            const localApts = filterActiveSalesRecords(
              safeGetLocalStorage<Appointment[]>(APPOINTMENTS_STORAGE_KEY, []),
              deletedAppointmentIdsRef.current
            );
            const remoteApts = filterActiveSalesRecords<Appointment>(
              remote.appointments,
              deletedAppointmentIdsRef.current
            );
            const mergedApts = mergeTimedRecordsById<Appointment>(remoteApts, localApts);
            safeSetLocalStorage(APPOINTMENTS_STORAGE_KEY, JSON.stringify(mergedApts));
            setAppointments(mergedApts);
          }
          if (Array.isArray(remote.storeOrders)) {
            const localOrders = filterActiveSalesRecords(
              safeGetLocalStorage<StoreOrder[]>(STORE_ORDERS_STORAGE_KEY, []),
              deletedStoreOrderIdsRef.current
            );
            const remoteOrders = filterActiveSalesRecords<StoreOrder>(
              remote.storeOrders,
              deletedStoreOrderIdsRef.current
            );
            const mergedOrders = mergeTimedRecordsById<StoreOrder>(remoteOrders, localOrders);
            safeSetLocalStorage(STORE_ORDERS_STORAGE_KEY, JSON.stringify(mergedOrders));
            setStoreOrders(mergedOrders);
          }
          if (remote.passwordResetTokens && typeof remote.passwordResetTokens === 'object') {
            const localTokens = safeGetLocalStorage<Record<string, PasswordResetTokenEntry>>(
              PASSWORD_RESET_TOKENS_STORAGE_KEY,
              {}
            );
            const remoteTokens = remote.passwordResetTokens as Record<string, PasswordResetTokenEntry>;
            const mergedTokens = Object.fromEntries(
              Object.entries({ ...remoteTokens, ...localTokens }).filter(
                ([, entry]) => entry?.expires > Date.now()
              )
            ) as Record<string, PasswordResetTokenEntry>;
            safeSetLocalStorage(PASSWORD_RESET_TOKENS_STORAGE_KEY, JSON.stringify(mergedTokens));
            setPasswordResetTokens(mergedTokens);
          }
          if (remote.consumedVerificationTokens && typeof remote.consumedVerificationTokens === 'object') {
            const localConsumed = safeGetLocalStorage<Record<string, number>>(
              CONSUMED_VERIFICATION_TOKENS_STORAGE_KEY,
              {}
            );
            const mergedConsumed = { ...remote.consumedVerificationTokens, ...localConsumed };
            safeSetLocalStorage(CONSUMED_VERIFICATION_TOKENS_STORAGE_KEY, JSON.stringify(mergedConsumed));
            setConsumedVerificationTokens(mergedConsumed);
          }
          if (Array.isArray(remote.telegramActions)) {
            const localActions = safeGetLocalStorage<TelegramAction[]>(TELEGRAM_ACTIONS_STORAGE_KEY, []);
            const mergedActions = mergeRecordsById<TelegramAction>(remote.telegramActions, localActions);
            safeSetLocalStorage(TELEGRAM_ACTIONS_STORAGE_KEY, JSON.stringify(mergedActions));
            setTelegramActions(mergedActions);
          }
          if (Array.isArray(remote.telegramAppliedActionIds)) {
            const localApplied = safeGetLocalStorage<string[]>(TELEGRAM_APPLIED_ACTIONS_KEY, []);
            const mergedApplied = Array.from(
              new Set([...remote.telegramAppliedActionIds, ...localApplied])
            );
            safeSetLocalStorage(TELEGRAM_APPLIED_ACTIONS_KEY, JSON.stringify(mergedApplied));
            setTelegramAppliedActionIds(mergedApplied);
          }
          if (Array.isArray(remote.libroReclamaciones)) {
            const localLibro = safeGetLocalStorage<LibroReclamacion[]>(
              LIBRO_RECLAMACIONES_STORAGE_KEY,
              []
            );
            const mergedLibro = mergeRecordsById<LibroReclamacion>(
              remote.libroReclamaciones,
              localLibro
            );
            safeSetLocalStorage(LIBRO_RECLAMACIONES_STORAGE_KEY, JSON.stringify(mergedLibro));
            setLibroReclamaciones(mergedLibro);
          }
          if (Array.isArray(remote.reviewsList)) {
            const remoteReviews = sanitizeReviews<ReviewItem>(remote.reviewsList as ReviewItem[]);
            setReviewsList(remoteReviews);
            safeSetLocalStorage(REVIEWS_STORAGE_KEY, JSON.stringify(remoteReviews));
          }
          if (Array.isArray(remote.reviewedTargetIds)) {
            const remoteReviewed = remote.reviewedTargetIds.filter((id: unknown): id is string => typeof id === 'string');
            setReviewedTargetIds(remoteReviewed);
            safeSetLocalStorage(REVIEWED_TARGETS_STORAGE_KEY, JSON.stringify(remoteReviewed));
          }
          if (Array.isArray(remote.coursesList)) {
            const filtered = filterByDeletedIds((remote.coursesList as CourseItem[]).map(sanitizeCourseItem), deletedCourseIdsRef.current);
            setCoursesList(filtered);
            safeSetLocalStorage(COURSES_STORAGE_KEY, JSON.stringify(filtered));
          }
          // El orden local siempre gana; el remoto solo siembra una instalación nueva.
          if (remote.cardOrders && typeof remote.cardOrders === 'object') {
            const localOrders = normalizeCardOrders(
              safeGetLocalStorage<unknown>(CARD_ORDERS_STORAGE_KEY, null)
            );
            if (!hasAnyCardOrder(localOrders)) {
              const remoteOrders = normalizeCardOrders(remote.cardOrders);
              setCardOrders(remoteOrders);
              safeSetLocalStorage(CARD_ORDERS_STORAGE_KEY, JSON.stringify(remoteOrders));
            }
          }
          if (remote.catbeeConfig && typeof remote.catbeeConfig === 'object') {
            setCatbeeConfig((prev) => {
              const merged = { ...prev, ...remote.catbeeConfig };
              safeSetLocalStorage(CATBEE_CONFIG_STORAGE_KEY, JSON.stringify(merged));
              return merged;
            });
          }
          if (Array.isArray(remote.catbeeKnowledge)) {
            setCatbeeKnowledge(remote.catbeeKnowledge);
            safeSetLocalStorage(CATBEE_KNOWLEDGE_STORAGE_KEY, JSON.stringify(remote.catbeeKnowledge));
          }
        }
      } catch (err) {
        console.error('[supabaseState] hydrate error:', err);
      } finally {
        if (!cancelled) {
          supabaseHydratedRef.current = true;
          // Fuerza un primer snapshot aunque el remoto estuviera vacío, para que
          // el inventario de Cuidado & Bienestar quede disponible en Supabase.
          setSupabaseHydrationTick((tick) => tick + 1);
        }
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fuente de verdad para cuentas/recargas: Supabase site_state.
  // Expuesta para que Admin la invoque al abrir "Cuentas y recargas", además del
  // refresco automático periódico y al enfocar la ventana.
  const refreshAccountsFromSupabase = useCallback(async () => {
    if (!isSupabaseStateConfigured() || !supabaseHydratedRef.current) return;
    try {
      const result = await loadSiteStateResult<any>(SUPABASE_SITE_STATE_ID);
      supabaseRemoteOkRef.current = result.ok;
      const remote = result.data;
      if (!result.ok || !remote || typeof remote !== 'object') return;

      if (Array.isArray(remote.deletedUserIds)) {
        const mergedDeleted = Array.from(
          new Set([
            ...safeGetLocalStorage<string[]>(DELETED_USER_IDS_STORAGE_KEY, []),
            ...remote.deletedUserIds.filter((id: unknown): id is string => typeof id === 'string'),
          ])
        );
        safeSetLocalStorage(DELETED_USER_IDS_STORAGE_KEY, JSON.stringify(mergedDeleted));
      }

      mergeRemoteDeletedIds(
        deletedAppointmentIdsRef,
        setDeletedAppointmentIds,
        DELETED_APPOINTMENT_IDS_STORAGE_KEY,
        remote.deletedAppointmentIds
      );
      mergeRemoteDeletedIds(
        deletedStoreOrderIdsRef,
        setDeletedStoreOrderIds,
        DELETED_STORE_ORDER_IDS_STORAGE_KEY,
        remote.deletedStoreOrderIds
      );
      mergeRemoteDeletedIds(deletedServiceIdsRef, setDeletedServiceIds, DELETED_SERVICE_IDS_STORAGE_KEY, remote.deletedServiceIds);
      mergeRemoteDeletedIds(deletedPressOnIdsRef, setDeletedPressOnIds, DELETED_PRESS_ON_IDS_STORAGE_KEY, remote.deletedPressOnIds);
      mergeRemoteDeletedIds(deletedInventoryIdsRef, setDeletedInventoryIds, DELETED_INVENTORY_IDS_STORAGE_KEY, remote.deletedInventoryIds);
      mergeRemoteDeletedIds(deletedCourseIdsRef, setDeletedCourseIds, DELETED_COURSE_IDS_STORAGE_KEY, remote.deletedCourseIds);
      mergeRemoteDeletedIds(deletedAdditionalIdsRef, setDeletedAdditionalIds, DELETED_ADDITIONAL_IDS_STORAGE_KEY, remote.deletedAdditionalIds);
      mergeRemoteDeletedIds(deletedPromoDesignIdsRef, setDeletedPromoDesignIds, DELETED_PROMO_DESIGN_IDS_STORAGE_KEY, remote.deletedPromoDesignIds);

      if (remote.settings && typeof remote.settings === 'object') {
        setSettings((prev) => {
          const remoteSettings = mergeSettingsWithDefaults(remote.settings as Partial<StudioSettings>);
          if (settingsTimestamp(remoteSettings) < settingsTimestamp(prev)) return prev;
          if (JSON.stringify(prev) === JSON.stringify(remoteSettings)) return prev;
          safeSetLocalStorage(SETTINGS_STORAGE_KEY, JSON.stringify(remoteSettings));
          return remoteSettings;
        });
      }

      if (Array.isArray(remote.promoDesigns)) {
        setPromoDesigns((prev) => {
          const merged = filterByDeletedIds(
            mergeCatalogById(prev, remote.promoDesigns as PromoDesign[], sanitizePromoDesign),
            deletedPromoDesignIdsRef.current
          );
          if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
          safeSetLocalStorage(PROMOS_STORAGE_KEY, JSON.stringify(merged));
          return merged;
        });
      }
      if (Array.isArray(remote.pressOnCatalog)) {
        setPressOnCatalog((prev) => {
          const merged = filterByDeletedIds(
            mergeCatalogById(prev, remote.pressOnCatalog as PressOnItem[], sanitizePressOnItem),
            deletedPressOnIdsRef.current
          );
          if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
          safeSetLocalStorage(PRESS_ON_STORAGE_KEY, JSON.stringify(merged));
          return merged;
        });
      }
      if (Array.isArray(remote.servicesCatalog)) {
        setServicesCatalog((prev) => {
          const merged = filterByDeletedIds(
            mergeServicesCatalogById(prev, remote.servicesCatalog as ServiceItem[]),
            deletedServiceIdsRef.current
          );
          if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
          safeSetLocalStorage(SERVICES_CATALOG_STORAGE_KEY, JSON.stringify(merged));
          return merged;
        });
      }
      if (Array.isArray(remote.additionalsList)) {
        const localAdditionalsChangedRecently = Date.now() - lastLocalAdditionalsChangeAtRef.current < 45000;
        if (!localAdditionalsChangedRecently) {
          setAdditionalsList((prev) => {
            const merged = filterByDeletedIds(
              mergeCatalogById(prev, remote.additionalsList as AdditionalItem[]),
              deletedAdditionalIdsRef.current
            );
            if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
            safeSetLocalStorage(ADDITIONALS_STORAGE_KEY, JSON.stringify(merged));
            return merged;
          });
        }
      }
      if (Array.isArray(remote.inventoryList)) {
        setInventoryList((prev) => {
          const merged = normalizeInventoryList(
            filterByDeletedIds(
              mergeCatalogById(prev, remote.inventoryList as InventoryItem[], (i) => ({ ...i, image: sanitizeImageUrl(i.image, i.name || i.id) || i.image })),
              deletedInventoryIdsRef.current
            )
          );
          if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
          safeSetLocalStorage(GABEE_STUDIO_INVENTORY_KEY, JSON.stringify(merged));
          return merged;
        });
      }
      if (Array.isArray(remote.coursesList)) {
        setCoursesList((prev) => {
          const merged = filterByDeletedIds(
            mergeCatalogById(prev, remote.coursesList as CourseItem[], sanitizeCourseItem),
            deletedCourseIdsRef.current
          );
          if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
          safeSetLocalStorage(COURSES_STORAGE_KEY, JSON.stringify(merged));
          return merged;
        });
      }
      if (remote.cardOrders && typeof remote.cardOrders === 'object') {
        const localCardOrderChangedRecently = Date.now() - lastLocalCardOrdersChangeAtRef.current < 45000;
        if (!localCardOrderChangedRecently) {
          const remoteOrders = normalizeCardOrders(remote.cardOrders);
          setCardOrders((prev) => {
            if (JSON.stringify(prev) === JSON.stringify(remoteOrders)) return prev;
            safeSetLocalStorage(CARD_ORDERS_STORAGE_KEY, JSON.stringify(remoteOrders));
            return remoteOrders;
          });
        }
      }
      if (remote.catbeeConfig && typeof remote.catbeeConfig === 'object') {
        setCatbeeConfig((prev) => {
          const merged = { ...prev, ...(remote.catbeeConfig as Partial<CatbeeConfig>) };
          if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
          safeSetLocalStorage(CATBEE_CONFIG_STORAGE_KEY, JSON.stringify(merged));
          return merged;
        });
      }
      if (Array.isArray(remote.catbeeKnowledge)) {
        const remoteKnowledge = remote.catbeeKnowledge as CatbeeKnowledgeItem[];
        setCatbeeKnowledge((prev) => {
          if (JSON.stringify(prev) === JSON.stringify(remoteKnowledge)) return prev;
          safeSetLocalStorage(CATBEE_KNOWLEDGE_STORAGE_KEY, JSON.stringify(remoteKnowledge));
          return remoteKnowledge;
        });
      }

      if (Array.isArray(remote.allUsers)) {
        const deleted = safeGetLocalStorage<string[]>(DELETED_USER_IDS_STORAGE_KEY, []);
        const remoteUsers = remote.allUsers.filter((u: UserProfile) => u?.id && !deleted.includes(u.id));
        const activeId = safeGetLocalStorage<UserProfile | null>(USER_ACCOUNT_STORAGE_KEY, null)?.id;
        setAllUsers((prev) => {
          const merged = mergeUserLists(prev, remoteUsers, activeId);
          if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
          safeSetLocalStorage(ALL_USERS_STORAGE_KEY, JSON.stringify(merged));
          return merged;
        });
      }

      if (Array.isArray(remote.rechargeRequests)) {
        setRechargeRequests((prev) => {
          const merged = mergeRechargeLists(prev, remote.rechargeRequests);
          if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
          safeSetLocalStorage(RECHARGES_STORAGE_KEY, JSON.stringify(merged));
          return merged;
        });
      }

      // Citas/pedidos/decisiones de Telegram: reflejan el estado aprobado o
      // rechazado en Admin y en la web sin depender del localStorage local.
      if (Array.isArray(remote.appointments)) {
        const remoteApts = filterActiveSalesRecords<Appointment>(
          remote.appointments,
          deletedAppointmentIdsRef.current
        );
        setAppointments((prev) => {
          const merged = filterActiveSalesRecords(
            mergeTimedRecordsById<Appointment>(remoteApts, prev),
            deletedAppointmentIdsRef.current
          );
          if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
          safeSetLocalStorage(APPOINTMENTS_STORAGE_KEY, JSON.stringify(merged));
          return merged;
        });
      }
      if (Array.isArray(remote.storeOrders)) {
        const remoteOrders = filterActiveSalesRecords<StoreOrder>(
          remote.storeOrders,
          deletedStoreOrderIdsRef.current
        );
        setStoreOrders((prev) => {
          const merged = filterActiveSalesRecords(
            mergeTimedRecordsById<StoreOrder>(remoteOrders, prev),
            deletedStoreOrderIdsRef.current
          );
          if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
          safeSetLocalStorage(STORE_ORDERS_STORAGE_KEY, JSON.stringify(merged));
          return merged;
        });
      }
      if (Array.isArray(remote.telegramActions)) {
        setTelegramActions((prev) => {
          const merged = mergeRecordsById<TelegramAction>(remote.telegramActions, prev);
          if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
          safeSetLocalStorage(TELEGRAM_ACTIONS_STORAGE_KEY, JSON.stringify(merged));
          return merged;
        });
      }
      if (Array.isArray(remote.telegramAppliedActionIds)) {
        setTelegramAppliedActionIds((prev) => {
          const merged = Array.from(new Set([...remote.telegramAppliedActionIds, ...prev]));
          if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
          safeSetLocalStorage(TELEGRAM_APPLIED_ACTIONS_KEY, JSON.stringify(merged));
          return merged;
        });
      }
      if (remote.passwordResetTokens && typeof remote.passwordResetTokens === 'object') {
        const remoteTokens = remote.passwordResetTokens as Record<string, PasswordResetTokenEntry>;
        setPasswordResetTokens((prev) => {
          const merged = Object.fromEntries(
            Object.entries({ ...remoteTokens, ...prev }).filter(
              ([, entry]) => entry?.expires > Date.now()
            )
          ) as Record<string, PasswordResetTokenEntry>;
          if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
          safeSetLocalStorage(PASSWORD_RESET_TOKENS_STORAGE_KEY, JSON.stringify(merged));
          return merged;
        });
      }
      if (remote.consumedVerificationTokens && typeof remote.consumedVerificationTokens === 'object') {
        setConsumedVerificationTokens((prev) => {
          const merged = { ...remote.consumedVerificationTokens, ...prev };
          if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
          safeSetLocalStorage(CONSUMED_VERIFICATION_TOKENS_STORAGE_KEY, JSON.stringify(merged));
          return merged;
        });
      }
      if (Array.isArray(remote.libroReclamaciones)) {
        setLibroReclamaciones((prev) => {
          const merged = mergeRecordsById<LibroReclamacion>(remote.libroReclamaciones, prev);
          if (JSON.stringify(prev) === JSON.stringify(merged)) return prev;
          safeSetLocalStorage(LIBRO_RECLAMACIONES_STORAGE_KEY, JSON.stringify(merged));
          return merged;
        });
      }
      if (Array.isArray(remote.reviewsList)) {
        const remoteReviews = sanitizeReviews<ReviewItem>(remote.reviewsList as ReviewItem[]);
        setReviewsList((prev) => {
          if (JSON.stringify(prev) === JSON.stringify(remoteReviews)) return prev;
          safeSetLocalStorage(REVIEWS_STORAGE_KEY, JSON.stringify(remoteReviews));
          return remoteReviews;
        });
      }
      if (Array.isArray(remote.reviewedTargetIds)) {
        const remoteReviewed = remote.reviewedTargetIds.filter((id: unknown): id is string => typeof id === 'string');
        setReviewedTargetIds((prev) => {
          if (JSON.stringify(prev) === JSON.stringify(remoteReviewed)) return prev;
          safeSetLocalStorage(REVIEWED_TARGETS_STORAGE_KEY, JSON.stringify(remoteReviewed));
          return remoteReviewed;
        });
      }
    } catch (err) {
      console.warn('[supabaseState] account refresh failed:', err);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseStateConfigured()) return;
    const interval = window.setInterval(() => { void refreshAccountsFromSupabase(); }, 10000);
    const onFocus = () => { void refreshAccountsFromSupabase(); };
    const onVisible = () => { if (document.visibilityState === 'visible') void refreshAccountsFromSupabase(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    void refreshAccountsFromSupabase();
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refreshAccountsFromSupabase]);

  useEffect(() => {
    if (!supabaseHydratedRef.current) return;
    if (!isSupabaseStateConfigured()) return;
    if (supabaseSaveTimerRef.current) clearTimeout(supabaseSaveTimerRef.current);
    supabaseSaveTimerRef.current = setTimeout(async () => {
      try {
        setSupabaseSaveState({ status: 'saving', message: 'Sincronizando cambios con Supabase...', at: new Date().toISOString() });
        // Vuelve a leer justo antes de escribir: otro dispositivo pudo crear una
        // cuenta mientras esta pestaña estaba abierta.
        const latest = await loadSiteStateResult<any>(SUPABASE_SITE_STATE_ID);
        if (!latest.ok) {
          console.warn('[supabaseState] save omitido: la relectura previa falló.');
          setSupabaseSaveState({ status: 'error', message: 'No se pudo leer Supabase antes de sincronizar. Los cambios quedan locales hasta reintentar.', at: new Date().toISOString() });
          return;
        }
        const snapshot = stripDataImageUrls(buildMergedSupabaseSnapshot(latest.data || {}));
        const ok = await saveSiteStateToSupabase(SUPABASE_SITE_STATE_ID, snapshot);
        if (!ok) {
          console.error('[supabaseState] snapshot save failed');
          setSupabaseSaveState({ status: 'error', message: 'No se pudo guardar en Supabase. Reintenta desde Admin.', at: new Date().toISOString() });
        } else {
          setSupabaseSaveState({ status: 'saved', message: 'Cambios sincronizados en Supabase.', at: new Date().toISOString() });
        }
      } catch (err) {
        console.error('[supabaseState] snapshot save error:', err);
        setSupabaseSaveState({ status: 'error', message: 'Error de sincronización con Supabase.', at: new Date().toISOString() });
      }
    }, 800);
    return () => {
      if (supabaseSaveTimerRef.current) clearTimeout(supabaseSaveTimerRef.current);
    };
  }, [
    settings,
    promoDesigns,
    pressOnCatalog,
    servicesCatalog,
    additionalsList,
    inventoryList,
    allUsers,
    rechargeRequests,
    appointments,
    storeOrders,
    deletedAppointmentIds,
    deletedStoreOrderIds,
    deletedServiceIds,
    deletedPressOnIds,
    deletedInventoryIds,
    deletedCourseIds,
    deletedAdditionalIds,
    deletedPromoDesignIds,
    passwordResetTokens,
    consumedVerificationTokens,
    telegramActions,
    telegramAppliedActionIds,
    libroReclamaciones,
    reviewsList,
    reviewedTargetIds,
    coursesList,
    catbeeConfig,
    catbeeKnowledge,
    cardOrders,
    supabaseHydrationTick,
  ]);

  const openBooking = (serviceType: ServiceType, promoId?: string, preloadedSystem?: string) => {
    setBookingServiceType(serviceType);
    let targetPromo: PromoDesign | null = null;
    if (promoId) {
      targetPromo = promoDesigns.find((p) => p.id === promoId) || null;
      setSelectedPromoForBooking(targetPromo);
    } else {
      setSelectedPromoForBooking(null);
    }

    const defaultLengthId = NAIL_LENGTHS[0]?.id || 'length_xs';
    const defaultShape = NAIL_SHAPES[0]?.id || 'almond';

    if (serviceType === 'promotion') {
      const allowedObj = targetPromo?.allowedSystems || {
        polygel: true,
        softgel: true,
        builder: true,
        acrilicas: false,
        esmaltado_gel: false,
        rubber: false,
      };
      const firstAllowedSystem = allowedObj.polygel
        ? 'polygel'
        : allowedObj.softgel
        ? 'softgel'
        : allowedObj.builder
        ? 'builder_gel'
        : allowedObj.rubber
        ? 'rubber'
        : allowedObj.esmaltado_gel
        ? 'esmaltado_gel'
        : 'acrilicas';
      setCustomConfig((prev) => ({
        ...prev,
        system: firstAllowedSystem,
        shape: defaultShape,
        lengthId: defaultLengthId,
      }));
    } else if (serviceType === 'custom') {
      setCustomConfig((prev) => ({
        ...prev,
        system: preloadedSystem || prev.system || 'softgel',
        shape: defaultShape,
        lengthId: defaultLengthId,
      }));
    } else if (preloadedSystem) {
      setCustomConfig((prev) => ({ ...prev, system: preloadedSystem }));
    }

    setIsBookingOpen(true);
  };

  const closeBooking = () => {
    setIsBookingOpen(false);
    setSelectedPromoForBooking(null);
  };

  const addPromoDesign = (designData: Omit<PromoDesign, 'id'>) => {
    const newDesign: PromoDesign = {
      ...designData,
      id: `promo-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    setPromoDesigns((prev) => {
      const updated = [...prev, newDesign];
      safeSetLocalStorage(PROMOS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    savePromoDesignToFirestore(newDesign);
  };

  const updatePromoDesign = (id: string, updates: Partial<PromoDesign>) => {
    let updatedDesign: PromoDesign | undefined;
    setPromoDesigns((prev) => {
      const updated = prev.map((p) => {
        if (p.id === id) {
          updatedDesign = { ...p, ...updates, updatedAt: new Date().toISOString() };
          return updatedDesign;
        }
        return p;
      });
      safeSetLocalStorage(PROMOS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    if (updatedDesign) {
      savePromoDesignToFirestore(updatedDesign);
    }
  };

  const deletePromoDesign = (id: string) => {
    appendDeletedIds(deletedPromoDesignIdsRef, setDeletedPromoDesignIds, DELETED_PROMO_DESIGN_IDS_STORAGE_KEY, [id]);
    setPromoDesigns((prev) => {
      const updated = prev.filter((p) => p.id !== id);
      safeSetLocalStorage(PROMOS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    deletePromoDesignFromFirestore(id);
  };

  const createAppointment = async (
    appointmentData: Omit<Appointment, 'id' | 'code' | 'createdAt'>,
    options?: { notifyTelegram?: boolean }
  ): Promise<Appointment> => {
    const currentYearShort = new Date().getFullYear().toString().slice(-2);
    const isPressOn = !!appointmentData.pressOnDetails;
    const isPromo = appointmentData.serviceType === 'promotion';
    let prefix = `NS${currentYearShort}_`;
    if (isPressOn) {
      prefix = isPromo ? `PP${currentYearShort}_` : `PO${currentYearShort}_`;
    } else if (isPromo) {
      prefix = `PS${currentYearShort}_`;
    }
    const randomDigits = Math.floor(1000 + Math.random() * 9000).toString();
    const newCode = `${prefix}${randomDigits}`;

    // Sube fotos de referencia (dataURL) a Supabase Storage para no inflar site_state.
    // Se comprimen antes de subir/guardar para cuidar egress y peso local.
    let referenceImage = appointmentData.referenceImage;
    let referenceImages = Array.isArray(appointmentData.referenceImages) ? [...appointmentData.referenceImages] : undefined;
    try {
      if (referenceImage && isDataImageUrl(referenceImage)) {
        referenceImage = await compressDataImageUrl(referenceImage, 1280, 0.74);
        const uploaded = await uploadImageToSupabaseStorage(referenceImage, 'appointments/references');
        if (uploaded) referenceImage = uploaded;
      }
      if (referenceImages && referenceImages.length > 0) {
        referenceImages = await Promise.all(referenceImages.map(async (img) => {
          if (typeof img === 'string' && isDataImageUrl(img)) {
            const compressed = await compressDataImageUrl(img, 1280, 0.74);
            const uploaded = await uploadImageToSupabaseStorage(compressed, 'appointments/references');
            return uploaded || compressed;
          }
          return img;
        }));
      }
    } catch (err) {
      console.warn('[appointments] image upload fallback:', err);
      // Fallback defensivo: nunca dejar base64 enorme en memoria si falló algo.
      try {
        if (referenceImage && isDataImageUrl(referenceImage)) referenceImage = await compressDataImageUrl(referenceImage, 1280, 0.72);
        if (referenceImages && referenceImages.length > 0) {
          referenceImages = await Promise.all(referenceImages.map(async (img) =>
            (typeof img === 'string' && isDataImageUrl(img)) ? await compressDataImageUrl(img, 1280, 0.72) : img
          ));
        }
      } catch {}
    }

    const newAppointment: Appointment = {
      ...appointmentData,
      referenceImage,
      referenceImages,
      id: `apt-${Date.now()}`,
      code: newCode,
      createdAt: new Date().toISOString(),
    };
    if (appointmentData.paymentOperationNumber) {
      recordOperationCode(appointmentData.paymentOperationNumber, 'appointment');
    }
    setAppointments((prev) => {
      const updated = [newAppointment, ...prev];
      safeSetLocalStorage(APPOINTMENTS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    saveAppointmentToFirestore(newAppointment);
    // Persistencia compartida obligatoria (Supabase site_state) antes de confirmar.
    const flushed = await flushSupabaseSiteStateNowRef.current();
    if (!flushed) {
      console.warn('[appointments] no se pudo confirmar flush inmediato a Supabase; queda en localStorage y se reintentará.');
    }
    if (options?.notifyTelegram !== false) {
      void notifyTelegramAppointment(newAppointment);
    }
    return newAppointment;
  };

  const updateAppointment = (id: string, updates: Partial<Appointment>): Appointment | undefined => {
    let updatedAppointment: Appointment | undefined;
    let previousAppointment: Appointment | undefined;
    setAppointments((prev) => {
      previousAppointment = prev.find((a) => a.id === id);
      const updated = prev.map((a) => {
        if (a.id === id) {
          updatedAppointment = { ...a, ...updates, updatedAt: new Date().toISOString() };
          return updatedAppointment;
        }
        return a;
      });
      safeSetLocalStorage(APPOINTMENTS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    if (updatedAppointment) {
      if (updates.paymentOperationNumber && updates.paymentOperationNumber.trim()) {
        recordOperationCode(updates.paymentOperationNumber, 'appointment');
      }
      saveAppointmentToFirestore(updatedAppointment);
      setTimeout(() => { void flushSupabaseSiteStateNowRef.current(); }, 0);
      // Si se agrega/actualiza el número de operación o datos clave tras la reserva provisional,
      // reenviar notificación a Telegram para que no quede como "No registrado".
      const prevOp = String(previousAppointment?.paymentOperationNumber || '').trim();
      const nextOp = String(updatedAppointment.paymentOperationNumber || '').trim();
      const opNowProvided = !!nextOp && nextOp !== prevOp;
      // La Clienta 2 se completa en el último paso: actualizar Telegram aunque
      // el número de operación ya estuviera registrado.
      const companionNowProvided =
        !!updatedAppointment.promoCompanion &&
        JSON.stringify(updatedAppointment.promoCompanion) !==
          JSON.stringify(previousAppointment?.promoCompanion || null);
      if (opNowProvided || companionNowProvided) {
        void notifyTelegramAppointment(updatedAppointment);
      }
    }
    return updatedAppointment;
  };

  const updateAppointmentStatus = (id: string, status: Appointment['status'], depositPaid?: boolean) => {
    let updatedAppointment: Appointment | undefined;
    setAppointments((prev) => {
      const updated = prev.map((a) => {
        if (a.id === id) {
          updatedAppointment = {
            ...a,
            status,
            depositPaid: depositPaid ?? a.depositPaid,
            updatedAt: new Date().toISOString(),
          };
          return updatedAppointment;
        }
        return a;
      });
      safeSetLocalStorage(APPOINTMENTS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    if (updatedAppointment) {
      saveAppointmentToFirestore(updatedAppointment);
    }
  };

  const deleteAppointment = (id: string) => {
    appendDeletedIds(
      deletedAppointmentIdsRef,
      setDeletedAppointmentIds,
      DELETED_APPOINTMENT_IDS_STORAGE_KEY,
      [id]
    );
    setAppointments((prev) => {
      const updated = prev.filter((a) => a.id !== id);
      safeSetLocalStorage(APPOINTMENTS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
    deleteAppointmentFromFirestore(id);
  };

  const clearCancelledAppointments = () => {
    setAppointments((prev) => {
      const cancelled = prev.filter((a) => a.status === 'cancelled');
      appendDeletedIds(
        deletedAppointmentIdsRef,
        setDeletedAppointmentIds,
        DELETED_APPOINTMENT_IDS_STORAGE_KEY,
        cancelled.map((a) => a.id)
      );
      cancelled.forEach((a) => deleteAppointmentFromFirestore(a.id));
      const updated = prev.filter((a) => a.status !== 'cancelled');
      safeSetLocalStorage(APPOINTMENTS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  // ── SINCRONIZACIÓN CON TELEGRAM ──────────────────────────────────────────
  // El backend recibe los clics de los botones y expone las decisiones.
  // Aquí se aplican al monedero virtual y al estado de los pedidos/citas.
  const telegramSalesRef = useRef({ rechargeRequests, storeOrders, appointments });
  const telegramActionsRef = useRef<TelegramAction[]>(telegramActions);
  const telegramAppliedActionsRef = useRef<string[]>(telegramAppliedActionIds);
  const telegramSyncBusyRef = useRef(false);
  useEffect(() => {
    telegramSalesRef.current = { rechargeRequests, storeOrders, appointments };
  }, [rechargeRequests, storeOrders, appointments]);
  useEffect(() => {
    telegramActionsRef.current = telegramActions;
  }, [telegramActions]);
  useEffect(() => {
    telegramAppliedActionsRef.current = telegramAppliedActionIds;
  }, [telegramAppliedActionIds]);

  const telegramHandlersRef = useRef({
    approveBeeCoinRecharge,
    rejectBeeCoinRecharge,
    updateStoreOrderStatus,
    updateAppointmentStatus,
  });
  useEffect(() => {
    telegramHandlersRef.current = {
      approveBeeCoinRecharge,
      rejectBeeCoinRecharge,
      updateStoreOrderStatus,
      updateAppointmentStatus,
    };
  });

  useEffect(() => {
    let cancelled = false;

    const markApplied = (actionId: string) => {
      if (telegramAppliedActionsRef.current.includes(actionId)) return;
      const next = [...telegramAppliedActionsRef.current, actionId].slice(-1000);
      telegramAppliedActionsRef.current = next;
      safeSetLocalStorage(TELEGRAM_APPLIED_ACTIONS_KEY, JSON.stringify(next));
      setTelegramAppliedActionIds(next);
    };

    const syncTelegramActions = async () => {
      if (telegramSyncBusyRef.current || cancelled) return;
      telegramSyncBusyRef.current = true;
      try {
        const apiActions = await fetchTelegramActions();
        // El backend ya publica las decisiones en Supabase; además se unen las
        // que este dispositivo tiene en el snapshot por si el endpoint está
        // detrás de otra instancia serverless.
        const actions = mergeRecordsById<TelegramAction>(telegramActionsRef.current, apiActions);
        if (JSON.stringify(actions) !== JSON.stringify(telegramActionsRef.current)) {
          telegramActionsRef.current = actions;
          setTelegramActions(actions);
          safeSetLocalStorage(TELEGRAM_ACTIONS_STORAGE_KEY, JSON.stringify(actions));
        }
        if (cancelled) return;

        for (const action of actions) {
          if (telegramAppliedActionsRef.current.includes(action.id)) continue;
          const { rechargeRequests: reqs, storeOrders: orders, appointments: apts } = telegramSalesRef.current;

          if (action.type === 'recharge') {
            const request = reqs.find((r) => r.id === action.targetId);
            if (!request) continue;
            if (request.status !== 'pending') {
              markApplied(action.id);
              continue;
            }
            if (action.decision === 'accept') {
              telegramHandlersRef.current.approveBeeCoinRecharge(request.id);
            } else {
              telegramHandlersRef.current.rejectBeeCoinRecharge(request.id);
            }
            markApplied(action.id);
            continue;
          }

          if (action.type === 'store') {
            const order = orders.find((o) => o.id === action.targetId || o.code === action.targetId);
            if (!order) continue;
            if (order.status !== 'pending') {
              markApplied(action.id);
              continue;
            }
            telegramHandlersRef.current.updateStoreOrderStatus(
              order.id,
              action.decision === 'accept' ? 'confirmed' : 'cancelled'
            );
            markApplied(action.id);
            continue;
          }

          if (action.type === 'appointment') {
            const appointment = apts.find((a) => a.id === action.targetId || a.code === action.targetId);
            if (!appointment) continue;
            // Aplicar solo si aún está pendiente de confirmación/depósito
            const currentStatus = String(appointment.status || '');
            if (currentStatus !== 'pending_deposit' && currentStatus !== 'pending') {
              markApplied(action.id);
              continue;
            }
            if (action.decision === 'accept') {
              telegramHandlersRef.current.updateAppointmentStatus(appointment.id, 'confirmed', true);
            } else {
              telegramHandlersRef.current.updateAppointmentStatus(appointment.id, 'cancelled', appointment.depositPaid);
            }
            markApplied(action.id);
          }
        }
      } finally {
        telegramSyncBusyRef.current = false;
      }
    };

    void syncTelegramActions();
    const interval = window.setInterval(syncTelegramActions, 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void syncTelegramActions();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, []);

  const updateSettings = (newSettings: Partial<StudioSettings>) => {
    // Los valores undefined no deben borrar lo ya guardado; las cadenas vacías sí se respetan.
    const clean = Object.fromEntries(
      Object.entries(newSettings).filter(([, value]) => value !== undefined)
    ) as Partial<StudioSettings>;
    const normalized: Partial<StudioSettings> =
      typeof clean.adminPassword === 'string'
        ? { ...clean, adminPassword: clean.adminPassword.trim() }
        : clean;

    // La contraseña se escribe primero en la clave dedicada: así el login la
    // ve de inmediato aunque Firestore falle o responda tarde.
    if (normalized.adminPassword) {
      persistAdminPassword(normalized.adminPassword);
    }

    setSettings((prev) => {
      const updated: StudioSettings = {
        ...prev,
        ...normalized,
        settingsUpdatedAt: Date.now(),
      };
      safeSetLocalStorage(SETTINGS_STORAGE_KEY, JSON.stringify(updated));
      saveSettingsToFirestore(updated);
      return updated;
    });
  };

  const resetSettings = () => {
    const restored: StudioSettings = { ...INITIAL_SETTINGS, settingsUpdatedAt: Date.now() };
    persistAdminPassword(DEFAULT_ADMIN_PASSWORD);
    setSettings(restored);
    safeSetLocalStorage(SETTINGS_STORAGE_KEY, JSON.stringify(restored));
    saveSettingsToFirestore(restored);
  };

  const resetCustomConfig = () => {
    setCustomConfig({
      level: 'moderado',
      system: 'softgel',
      shape: 'almond',
      lengthId: 'length_xs',
      addons: {
        rhinestones: false,
        previousRemoval: false,
        stilettoShape: false,
        homeService: false,
      },
      calculatedPrice: 70,
    });
  };

  const generateWhatsAppLink = (appointment: Appointment) => {
    const phone = settings.whatsappNumber || '934403311';
    const cleanPhone = '51' + phone.replace(/[^0-9]/g, '').replace(/^51/, '');

    // Formateo dinámico del código
    const currentYearShort = new Date().getFullYear().toString().slice(-2);
    let resCode = appointment.code || '';
    if (!resCode.startsWith('NS') && !resCode.startsWith('PS') && !resCode.startsWith('PO')) {
      const prefix = appointment.serviceType === 'promotion' ? `PS${currentYearShort}_` : `NS${currentYearShort}_`;
      resCode = `${prefix}${resCode}`;
    }

    const clientName = appointment.clientName || 'Clienta';
    const clientPhone = appointment.clientPhone?.trim() || 'N/A';
    const fecha = appointment.date || 'Por coordinar';
    const hora = appointment.timeSlot || 'Por coordinar';
    const isStudio =
      appointment.locationType === 'studio' ||
      !appointment.locationType ||
      (appointment.locationType !== 'home' && !appointment.homeAddress?.trim());
    const modalidad = isStudio ? 'En Estudio' : 'A Domicilio';
    const isEsmaltado = appointment.customDetails?.system === 'esmaltado_gel' ||
      (appointment.promoDesignTitle || '').toLowerCase().includes('esmaltado');
    const isPedicure = String(appointment.customDetails?.system || '').toLowerCase() === 'pedicure_gel' ||
      String(appointment.serviceName || '').toLowerCase().includes('pedicure en gel') ||
      !!appointment.pedicureSpaPackage;
    const isRemoval = appointment.serviceType === 'removal' || !!appointment.removalDetails;

    let direccion = 'N/A';
    let referencia = 'N/A';
    if (isStudio) {
      direccion = 'Av. Arnaldo Márquez 1165 N° 168';
      referencia = 'Plaza Márquez';
    } else {
      direccion = appointment.homeAddress?.trim() || 'N/A';
      referencia = appointment.homeReference?.trim() || 'N/A';
    }
    const cumpleanos = (appointment.birthDate || currentUser?.birthDate || '').trim() || 'N/A';
    const instagram = (appointment.clientInstagram || currentUser?.instagram || '').trim() || 'N/A';

    // Lista de adicionales
    const adicionalesText = (appointment.additionals && appointment.additionals.length > 0)
      ? appointment.additionals
          .map((id) => additionalsList.find((a) => a.id === id)?.name || id)
          .join(', ')
      : 'N/A';

    const montoTotal = `S/. ${appointment.totalPrice.toFixed(2)}`;
    const adelanto = `S/. ${appointment.depositRequired.toFixed(2)}`;
    const saldo = `S/. ${Math.max(0, appointment.totalPrice - appointment.depositRequired).toFixed(2)}`;
    const metodo = appointment.paymentMethod ? appointment.paymentMethod.toUpperCase() : 'YAPE';
    const operacion = appointment.paymentOperationNumber?.trim() || '';

    // Forma y largo
    const shapeObj = NAIL_SHAPES.find((s) => s.id === appointment.customDetails?.shape);
    const formaText = shapeObj ? shapeObj.name : 'Almendra';

    const lengthObj = NAIL_LENGTHS.find((l) => l.id === appointment.customDetails?.lengthId);
    const largoText = lengthObj ? (lengthObj.range || lengthObj.label).replace(' - ', ' | ') : 'Natural / Corto (S)';

    const levelText = ((appointment.customDetails?.level as any) === 'sencillo' || (appointment.customDetails?.level as any) === 'basico')
      ? 'Sutil (S)'
      : appointment.customDetails?.level === 'complejo'
      ? 'Complejo (C)'
      : 'Moderado (M)';

    // {detalles} es SOLO lo escrito en "Detalles del Diseño"; nunca el título de la promoción.
    const detallesDiseno = appointment.notes?.trim() || 'N/A';

    const formatSystemLabel = (value?: string): string => {
      const labels: Record<string, string> = {
        polygel: 'Polygel',
        softgel: 'Soft Gel',
        builder_gel: 'Builder Gel',
        builder: 'Builder Gel',
        acrilicas: 'Acrílicas',
        esmaltado_gel: 'Esmaltado en Gel',
        rubber: 'Rubber',
      };
      return value ? labels[value] || value : 'Sistema promocional';
    };
    const formatLevelLabel = (value?: string): string =>
      value === 'sencillo' ? 'Sutil (S)' : value === 'complejo' ? 'Complejo (C)' : 'Moderado (M)';

    // Promo 2x1: datos de la segunda clienta y niveles permitidos en esa promoción.
    const linkedPromo = appointment.promoDesignId
      ? promoDesigns.find((p) => p.id === appointment.promoDesignId)
      : undefined;
    const promoIsTwoForOne =
      appointment.serviceType === 'promotion' &&
      (appointment.promoType || linkedPromo?.promoType) === '2x1';
    const companion = appointment.promoCompanion;
    const hasCompanion = !!companion;
    const cliente2 = promoIsTwoForOne && hasCompanion ? (companion?.name || '').trim() : '';
    const whatsapp2 = promoIsTwoForOne && hasCompanion ? (companion?.phone || '').trim() : '';

    const allowedLevelKeys = new Set<string>();
    const companionLevelFlags = linkedPromo?.companionAllowedLevels || linkedPromo?.allowedLevels;
    if (companionLevelFlags) {
      if (companionLevelFlags.sencillo) allowedLevelKeys.add('sencillo');
      if (companionLevelFlags.moderado) allowedLevelKeys.add('moderado');
      if (companionLevelFlags.complejo) allowedLevelKeys.add('complejo');
    }
    const nivel2 =
      promoIsTwoForOne && hasCompanion && allowedLevelKeys.size >= 2 && companion?.level
        ? formatLevelLabel(companion.level)
        : '';

    // {servicio}/{servicio_2} son los SISTEMAS elegidos, jamás el título de la promoción.
    const promoSistemaLabel = formatSystemLabel(appointment.customDetails?.system);
    const promoSistema2Label =
      promoIsTwoForOne && hasCompanion ? formatSystemLabel(companion?.system) : '';

    let lines: string[] = [];

    // CASO A: RETIRO DE SISTEMA
    if (appointment.serviceType === 'removal' || appointment.removalDetails) {
      const removalServiceOverride = servicesCatalog.find((s) => s.id === 'retiro_sistema' && Array.isArray(s.removalOptions) && s.removalOptions.length > 0) || servicesCatalog.find((s) => Array.isArray(s.removalOptions) && s.removalOptions.length > 0);
      const removalCatalog = (removalServiceOverride?.removalOptions && removalServiceOverride.removalOptions.length > 0) ? removalServiceOverride.removalOptions : REMOVAL_SERVICE_OPTIONS;
      const removalOption = removalCatalog.find(
        (opt) => opt.id === appointment.removalDetails?.type
      );
      const sistemaRetiro = removalOption
        ? removalOption.title
        : appointment.removalDetails?.type === 'acrilico'
        ? 'Retiro de Acrílico / Polygel'
        : 'Retiro de Gel';

      lines = [
        '*✦ CONFIRMACIÓN DE CITA | GABEE STUDIO ✦*',
        `*✧ Reserva:* ${resCode}`,
        '──────────────────────────',
        `*✧ Cliente:* ${clientName}`,
        `*✧ WhatsApp:* ${clientPhone}`,
        `*✧ Sistema de Retiro:* ${sistemaRetiro}`,
        `*✧ Fecha:* ${fecha}`,
        `*✧ Hora:* ${hora}`,
        `*✧ Modalidad:* ${modalidad}`,
        `*✧ Dirección:* ${direccion}`,
        `*✧ Referencia:* ${referencia}`,
        `*✧ Cumpleaños:* ${cumpleanos}`,
        `*✧ Instagram:* ${instagram}`,
        `*✧ Adicionales:* ${adicionalesText}`,
        '──────────────────────────',
        `*✧ Monto Total:* ${montoTotal}`,
        `*✧ Adelanto para separar:* ${adelanto}`,
        `*✧ Saldo pendiente:* ${saldo}`,
        `*✧ Método de pago:* ${metodo}`,
        `*✧ N° de Operación:* ${operacion}`,
        '──────────────────────────',
        '*¡Hola Gaby! Ya realicé mi pago correspondiente para agendar mi cita. ¡Muchas gracias! ♡*',
      ];
    }
    // CASO B: PROMOCIONES DE SISTEMA
    else if (appointment.serviceType === 'promotion') {
      lines = [
        '*✦ CONFIRMACIÓN DE CITA PROMOCIONAL | GABEE STUDIO ✦*',
        `*✧ Reserva:* ${resCode}`,
        '──────────────────────────',
        `*✧ Cliente:* ${clientName}`,
        `*✧ WhatsApp:* ${clientPhone}`,
        ...(cliente2 ? [`*✧ Cliente 2:* ${cliente2}`] : []),
        ...(whatsapp2 ? [`*✧ WhatsApp 2:* ${whatsapp2}`] : []),
        `*✧ Sistema Clienta 1:* ${promoSistemaLabel}`,
        ...(promoSistema2Label ? [`*✧ Sistema Clienta 2:* ${promoSistema2Label}`] : []),
        `*✧ Nivel del Diseño:* ${levelText}`,
        ...(nivel2 ? [`*✧ Nivel del Diseño 2:* ${nivel2}`] : []),
        ...(['rubber', 'esmaltado_gel'].includes(String(appointment.customDetails?.system || ''))
          ? []
          : [`*✧ Forma de la punta:* ${formaText}`, `*✧ Largo de la Uña:* ${largoText}`]),
        `*✧ Detalles del Diseño:* ${detallesDiseno}`,
        `*✧ Fecha:* ${fecha}`,
        `*✧ Hora:* ${hora}`,
        `*✧ Modalidad:* ${modalidad}`,
        `*✧ Dirección:* ${direccion}`,
        `*✧ Referencia:* ${referencia}`,
        `*✧ Cumpleaños:* ${cumpleanos}`,
        `*✧ Instagram:* ${instagram}`,
        `*✧ Adicionales:* ${adicionalesText}`,
        '──────────────────────────',
        `*✧ Monto Total:* ${montoTotal}`,
        `*✧ Adelanto para separar:* ${adelanto}`,
        `*✧ Saldo pendiente:* ${saldo}`,
        `*✧ Método de pago:* ${metodo}`,
        `*✧ N° de Operación:* ${operacion}`,
        '──────────────────────────',
        '*¡Hola Gaby! Ya realicé mi pago correspondiente para agendar mi cita. ¡Muchas gracias! ♡*',
      ];

    }
    // CASO C: NUESTROS SERVICIOS (General & Esmaltado)
    else {
      const pedicurePkg = appointment.pedicureSpaPackage;
      const pedicurePkgText = pedicurePkg
        ? `${pedicurePkg.title}${(Number(pedicurePkg.extraPrice) || 0) > 0 ? ` (+S/. ${Number(pedicurePkg.extraPrice).toFixed(2)})` : ' (Incluido)'}`
        : '';
      lines = [
        '*✦ CONFIRMACIÓN DE CITA | GABEE STUDIO ✦*',
        `*✧ Reserva:* ${resCode}`,
        '──────────────────────────',
        `*✧ Cliente:* ${clientName}`,
        `*✧ WhatsApp:* ${clientPhone}`,
        `*✧ Nivel del Diseño:* ${levelText}`,
      ];

      if (isPedicure && pedicurePkgText) {
        lines.push(`*🦶 Pedicure & Spa:* ${pedicurePkgText}`);
      }

      // Omitir forma y largo en Esmaltado en Gel, Base Rubber y Pedicure en Gel.
      const isRubber = appointment.customDetails?.system === 'rubber';
      if (!isEsmaltado && !isRubber && !isPedicure) {
        lines.push(`*✧ Forma de la punta:* ${formaText}`);
        lines.push(`*✧ Largo de la Uña:* ${largoText}`);
      }

      lines.push(
        `*✧ Detalles del Diseño:* ${detallesDiseno}`,
        `*✧ Fecha:* ${fecha}`,
        `*✧ Hora:* ${hora}`,
        `*✧ Modalidad:* ${modalidad}`,
        `*✧ Dirección:* ${direccion}`,
        `*✧ Referencia:* ${referencia}`,
        `*✧ Cumpleaños:* ${cumpleanos}`,
        `*✧ Instagram:* ${instagram}`,
        `*✧ Adicionales:* ${adicionalesText}`,
        '──────────────────────────',
        `*✧ Monto Total:* ${montoTotal}`,
        `*✧ Adelanto para separar:* ${adelanto}`,
        `*✧ Saldo pendiente:* ${saldo}`,
        `*✧ Método de pago:* ${metodo}`,
        `*✧ N° de Operación:* ${operacion}`,
        '──────────────────────────',
        '*¡Hola Gaby! Ya realicé mi pago correspondiente para agendar mi cita. ¡Muchas gracias! ♡*'
      );
    }

    // Determinar flujo para seleccionar plantilla
    let flow = 'nuestros_servicios';
    if (appointment.serviceType === 'removal' || appointment.removalDetails) flow = 'retiro';
    else if (appointment.serviceType === 'promotion') {
      // Las promociones (incluso las de esmaltado) usan su plantilla promocional;
      // la variante 2x1 tiene plantilla propia.
      flow = promoIsTwoForOne ? 'promo_sistemas_2x1' : 'promo_sistemas';
    } else if (appointment.customDetails?.system === 'esmaltado_gel') flow = 'esmaltado';

    const SERVICE_SYSTEM_LABELS: Record<string, string> = {
      esmaltado_gel: 'Esmaltado en Gel',
      polygel: 'Polygel',
      softgel: 'Soft Gel',
      builder_gel: 'Builder Gel',
      builder: 'Builder Gel',
      acrilicas: 'Acrílicas',
      rubber: 'Rubber',
    };

    const removalServiceOverride = servicesCatalog.find((s) => s.id === 'retiro_sistema' && Array.isArray(s.removalOptions) && s.removalOptions.length > 0) || servicesCatalog.find((s) => Array.isArray(s.removalOptions) && s.removalOptions.length > 0);
    const removalCatalog = (removalServiceOverride?.removalOptions && removalServiceOverride.removalOptions.length > 0) ? removalServiceOverride.removalOptions : REMOVAL_SERVICE_OPTIONS;
    const removalOptionTitle = removalCatalog.find((opt) => opt.id === appointment.removalDetails?.type)?.title;

    let servicioLabel = appointment.serviceType === 'promotion'
      ? promoSistemaLabel
      : appointment.promoDesignTitle || '';
    if (!servicioLabel) {
      if (appointment.serviceType === 'removal' || appointment.removalDetails) {
        servicioLabel = removalOptionTitle || appointment.serviceName || 'Retiro de Sistema';
      } else if (appointment.serviceType === 'custom') {
        const systemKey = appointment.customDetails?.system || '';
        const systemLabel = SERVICE_SYSTEM_LABELS[systemKey] || '';
        if (systemKey === 'esmaltado_gel' || isEsmaltado) {
          servicioLabel = 'Esmaltado en Gel';
        } else {
          const rawServiceName = (appointment.serviceName || '').trim();
          const normalizedServiceName = rawServiceName.toLowerCase();
          const isGenericServiceName = !rawServiceName || normalizedServiceName === 'nuestros servicios' || normalizedServiceName === 'nuestro servicio';
          servicioLabel = systemLabel || (isGenericServiceName ? '' : rawServiceName) || SERVICE_SYSTEM_LABELS[rawServiceName.toLowerCase().replace(/\s+/g, '_')] || rawServiceName || 'Servicio';
        }
      } else {
        const rawServiceName = (appointment.serviceName || '').trim();
        const normalizedServiceName = rawServiceName.toLowerCase();
        const isGenericServiceName = !rawServiceName || normalizedServiceName === 'nuestros servicios' || normalizedServiceName === 'nuestro servicio';
        servicioLabel = isGenericServiceName ? 'Servicio' : rawServiceName;
      }
    }

    const vars: Record<string, string> = {
      codigo: resCode,
      cliente: clientName,
      cliente_2: cliente2,
      whatsapp: clientPhone,
      whatsapp_2: whatsapp2,
      servicio: servicioLabel,
      servicio_2: promoSistema2Label,
      nivel: levelText,
      nivel_2: nivel2,
      forma: formaText,
      largo: largoText,
      detalles: detallesDiseno,
      talla: '',
      kit: '',
      medidas_der: '',
      medidas_izq: '',
      anatomia: appointment.customDetails?.system === 'esmaltado_gel' ? 'N/A' : (appointment.customDetails?.shape || 'N/A'),
      fecha: fecha,
      hora: hora,
      modalidad: modalidad,
      direccion: direccion,
      referencia: referencia,
      cumpleanos: cumpleanos,
      instagram: instagram,
      adicionales: adicionalesText,
      total: montoTotal,
      adelanto: adelanto,
      saldo: saldo,
      metodo_pago: metodo,
      operacion: operacion,
      numero_operacion: operacion,
    };

    const tmpl = getWhatsAppTemplate(settings, flow);
    const rendered = renderWhatsAppTemplate(tmpl, vars, getDuoOmitVariables(flow));
    if (rendered) {
      return `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(rendered)}`;
    }

    const message = lines.join('\n');
    return `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(message)}`;
  };

  const connectGoogleSheets = async () => {};
  const disconnectGoogleSheets = async () => {};
  const syncAllToGoogleSheets = async () => {};

  return (
    <AppContext.Provider
      value={{
        currentView,
        setCurrentView,
        isAdmin,
        setIsAdmin,
        showTermsModal,
        setShowTermsModal,
        flipbookType,
        openFlipbook,
        closeFlipbook,
        showGuideModal,
        setShowGuideModal,
        isCoursesModalOpen,
        setIsCoursesModalOpen,
        isPressOnModalOpen,
        setIsPressOnModalOpen,
        pressOnInitialTab,
        pressOnInitialSetIdx,
        pressOnInitialStep,
        selectedPressOnPromoItem,
        setSelectedPressOnPromoItem,
        openPressOnModal,

        isPromoPressOnModalOpen,
        setIsPromoPressOnModalOpen,
        selectedPromoPressOnDesign,
        setSelectedPromoPressOnDesign,
        openPromoPressOnModal,
        closePromoPressOnModal,

        pressOnCatalog,
        addPressOnItem,
        updatePressOnItem,
        deletePressOnItem,
        resetPressOnCatalog,

        servicesCatalog,
        addServiceItem,
        updateServiceItem,
        deleteServiceItem,
        resetServicesCatalog,

        showAdditionalsModal,
        setShowAdditionalsModal,
        selectedAdditionals,
        toggleAdditional,
        clearAdditionals,
        additionalsTotal,
        additionalsList,
        addAdditionalItem,
        updateAdditionalItem,
        deleteAdditionalItem,
        resetAdditionalsList,

        inventoryList,
        saveAndSetInventory,
        addInventoryItem,
        updateInventoryItem,
        deleteInventoryItem,
        resetInventoryList,

        coursesList,
        addCourseItem,
        updateCourseItem,
        deleteCourseItem,
        resetCoursesList,
        selectedCourseItem,
        setSelectedCourseItem,
        isCourseModalOpen,
        setIsCourseModalOpen,
        openCourseModal,
        closeCourseModal,

        reviewsList,
        addReviewItem,
        updateReviewItem,
        deleteReviewItem,
        resetReviewsList,
        reviewedTargetIds,
        markTargetAsReviewed,

        libroReclamaciones,
        addLibroReclamacion,

        isBookingOpen,
        openBooking,
        closeBooking,
        bookingServiceType,
        selectedPromoForBooking,

        promoDesigns,
        selectedPromoForDetails,
        setSelectedPromoForDetails,
        addPromoDesign,
        updatePromoDesign,
        deletePromoDesign,

        cardOrders,
        reorderCards,

        customConfig,
        setCustomConfig,
        resetCustomConfig,

        appointments,
        createAppointment,
        updateAppointment,
        updateAppointmentStatus,
        deleteAppointment,
        clearCancelledAppointments,

        settings,
        updateSettings,
        resetSettings,

        generateWhatsAppLink,

        googleUser,
        googleAccessToken,
        spreadsheetId,
        spreadsheetUrl,
        isSyncingSheets,
        connectGoogleSheets,
        disconnectGoogleSheets,
        syncAllToGoogleSheets,

        isFirestoreConnected,
        supabaseSaveState,
        flushSupabaseNow: async () => await flushSupabaseSiteStateNowRef.current(),

        allUsers,
        refreshAccountsFromSupabase,
        currentUser,
        setCurrentUser,
        isAccountModalOpen,
        setIsAccountModalOpen,
        accountModalTab,
        setAccountModalTab,
        accountModalMode,
        setAccountModalMode,
        openAccountModal,
        isRouletteModalOpen,
        setIsRouletteModalOpen,
        registerUser,
        loginUser,
        logoutUser,
        updateUserProfile,
        verifyEmailWithToken,
        requestPasswordReset,
        resetPasswordWithToken,
        deleteUserAccount,
        updateUserCoinsAndVisits,
        purchaseBeeCoins,
        spinRoulette,

        rechargeRequests,
        requestBeeCoinRecharge,
        approveBeeCoinRecharge,
        rejectBeeCoinRecharge,
        recordOperationCode,

        isStoreModalOpen,
        setIsStoreModalOpen,
        storeOrders,
        createStoreOrder,
        updateStoreOrderStatus,
        updateStoreOrder,
        deleteStoreOrder,

        catbeeConfig,
        updateCatbeeConfig,
        resetCatbeeConfig,
        catbeeKnowledge,
        addCatbeeKnowledge,
        updateCatbeeKnowledge,
        deleteCatbeeKnowledge,
        resetCatbeeKnowledge,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
