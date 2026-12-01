<template>
  <div class="page" :style="menuThemeStyle">
    <!-- HEADER -->
    <div class="header sel-light">
      <div class="header-bg-overlay"></div>
      <div class="header-bg-pattern"></div>
      <div class="header-blob header-blob-1"></div>
      <div class="header-blob header-blob-2"></div>

      <!-- language switch — guests read the whole menu in Khmer or English -->
      <button
        class="header-lang"
        type="button"
        :title="i18n.locale === 'km' ? 'Switch to English' : 'ប្តូរទៅភាសាខ្មែរ'"
        :aria-label="i18n.locale === 'km' ? 'Switch to English' : 'ប្តូរទៅភាសាខ្មែរ'"
        @click="i18n.toggleLocale"
      >
        <AppIcon name="globe" :size="14" />
        {{ i18n.locale === "km" ? "EN" : "ខ្មែរ" }}
      </button>

      <div class="header-content">
        <div class="header-logo-ring">
          <img :src="auth.restaurant?.logoUrl ||
            auth.restaurant?.logo_url ||
            'https://res.cloudinary.com/daji2ml3y/image/upload/v1783262055/ChatGPT_Image_Jul_5_2026_09_32_32_PM_c6ziic.png'
            " class="header-logo" alt="restaurant logo" />
        </div>
        <div class="header-text">
          <h1 class="header-title">
            {{ restaurantInfo?.name }}
          </h1>
        </div>
      </div>
      <ShareMenu v-if="shareable" trigger-class="header-share" :url="shareLinks.shareUrl" :text="shareText"
        :image="shareImage" :title="i18n.t.share_title" :label="i18n.t.share" :icon-size="16" :accent="menuAccent" />
    </div>

    <!-- STICKY CONTROL BAR (tabs + search) -->
    <div class="control-bar">
      <div v-if="!initialized || availableMenuCategories.length" class="tabs-wrap">
        <div v-if="!initialized" class="tabs">
          <div v-for="n in 5" :key="n" class="sk tab-sk"></div>
        </div>
        <div v-else class="tabs">
          <button class="tab" :class="{ active: !curCat }" @click="switchCategory(null)">
            <span class="tab-label">{{ i18n.t.all }}</span>
          </button>
          <button v-for="cat in availableMenuCategories" :key="cat.id" class="tab" :class="{ active: curCat === cat.id }"
            @click="switchCategory(cat.id)">
            <span class="tab-label">{{ catLabel(cat) }}</span>
          </button>
        </div>
      </div>

      <div class="search-bar">
        <div class="search-inner">
          <svg class="search-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8">
            <circle cx="8.5" cy="8.5" r="5.5" />
            <path d="M15 15l-3-3" />
          </svg>
          <input v-model="searchQ" :placeholder="i18n.t.menu_search_ph" @input="debouncedLoad()" />
          <button v-if="searchQ" class="search-clear" @click="
            searchQ = '';
          load();
          ">
            <AppIcon name="x" :size="14" />
          </button>
        </div>
      </div>
    </div>

    <!-- MENU GRID -->
    <div class="menu-section">
      <div v-if="foods.loading || !initialized" class="food-grid">
        <div v-for="n in 10" :key="n" class="card-sk">
          <div class="sk card-img-sk"></div>
          <div class="card-body-sk">
            <div class="sk line-sk short"></div>
            <div class="sk line-sk price"></div>
          </div>
        </div>
      </div>

      <div v-else-if="filteredFoods.length" class="food-grid">
        <FoodCard v-for="food in filteredFoods" :key="food.id" :food="food" :cart-qty="cart.items[food.id]?.qty || 0"
          @add-cart="cart.add($event)" @detail="selectedFood = $event" />
      </div>

      <div v-else-if="searchQ" class="empty-state">
        <div class="empty-icon-ring">
          <AppIcon name="search" :size="36" />
        </div>
        <p class="empty-title">{{ i18n.t.menu_empty_title }}</p>
        <p class="empty-sub">{{ i18n.t.menu_empty_sub }}</p>
      </div>
    </div>

    <!-- CART FAB -->
    <Transition name="fab-pop">
      <button v-if="cart.count > 0" class="cart-fab" @click="showCart = true">
        <div class="cart-fab-images">
          <img v-for="(item, index) in cartPreviewItems" :key="item.id || index"
            :src="item.img || 'https://res.cloudinary.com/daji2ml3y/image/upload/v1789488500/no-image_c9olpk.jpg'" :alt="item.name" class="cart-fab-img" :style="{
                zIndex: cartPreviewItems.length - index,
                marginLeft: index > 0 ? '-10px' : '0',
              }" />
        </div>
        <span class="cart-fab-label">
          <span class="cart-fab-badge">{{ cart.count }}</span>
          <span class="cart-fab-total">{{ currencyStore.fmt(cart.total) }}</span>
        </span>
      </button>
    </Transition>

    <!-- CALL OWNER FAB (opposite the cart FAB) -->
    <button v-if="initialized && Boolean(restaurantInfo?.callButtonEnabled)"
      class="call-fab" @click="showCall = true">
      <AppIcon name="bell" :size="17" />
      <span class="call-fab-label">{{ i18n.t.call_owner }}</span>
    </button>

    <!-- CART MODAL -->
    <CartModal :show="showCart" :table-from-qr="tableFromQR" :restaurant-id="restaurantId" @close="showCart = false" />

    <!-- CALL OWNER MODAL -->
    <CallOwnerModal :show="showCall" :table-from-qr="tableFromQR" :restaurant-id="restaurantId"
      @close="showCall = false" />

    <FoodDetailModal
      :selected-food="selectedFood"
      :currency-store="currencyStore"
      :get-category-emoji="getCategoryEmoji"
      @close="selectedFood = null"
      @add-cart="cart.add($event); selectedFood = null"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch, onUnmounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useFoodsStore } from "@/stores/foods";
import { useCartStore } from "@/stores/cart";
import { useCurrencyStore } from "@/stores/currency";
import { useAuthStore } from "@/stores/auth";
import FoodCard from "@/components/FoodCard.vue";
import CartModal from "@/components/CartModal.vue";
import CallOwnerModal from "@/components/CallOwnerModal.vue";
import FoodDetailModal from "@/components/FoodDetailModal.vue";
import AppIcon from "@/components/AppIcon.vue";
import ShareMenu from "@/components/ShareMenu.vue";
import { useI18nStore } from "@/stores/i18n";
import { buildShareLinks } from "@/utils/share.mjs";
import { setSocialMeta, resetSocialMeta } from "@/utils/socialMeta.mjs";
import {
  normalizeHex,
  lighten,
  darken,
  hexToRgba,
  strongColor,
} from "@/utils/color.mjs";
import { THEME_VARS, buildThemePalette } from "@/utils/themePalette.mjs";
import axios from "axios";

const route = useRoute();
const router = useRouter();
const foods = useFoodsStore();
const cart = useCartStore();
const currencyStore = useCurrencyStore();
const auth = useAuthStore();
const i18n = useI18nStore();
const isLoggedIn = computed(() => auth.isLoggedIn);

const curCat = ref(null);
const searchQ = ref("");
const showCart = ref(false);
const showCall = ref(false);
const selectedFood = ref(null);
const initialized = ref(false);
const availableMenuCategoryIds = ref([]);
const availableMenuCategoryNames = ref([]);
const restaurantInfo = ref(null);

// The owner's chosen theme color (restaurant.theme_color) drives the whole
// customer preview palette. When the restaurant has none saved, the original
// green design is used untouched.
// --primary* aliases keep components built on the admin naming (CartModal)
// on the same restaurant color; the glow/shadow tints make shadows follow
// the theme color instead of staying hardcoded green.
const PRIMARY_ROOT_VARS = [
  "--primary",
  "--primary-dark",
  "--primary-light",
  "--primary-strong",
  "--primary-glow",
  "--primary-glow-strong",
];
let rootPrimarySnapshot = null;
function primaryVars(hex, strong) {
  return {
    "--primary": hex,
    "--primary-dark": darken(hex, 0.18),
    "--primary-light": lighten(hex, 0.28),
    "--primary-strong": strong,
    "--primary-glow": hexToRgba(strong, 0.15),
    "--primary-glow-strong": hexToRgba(strong, 0.25),
  };
}
const menuThemeStyle = computed(() => {
  const input =
    restaurantInfo.value?.themeColor || restaurantInfo.value?.theme_color;
  const vars = buildThemePalette(input);
  if (!vars) return {};
  const hex = normalizeHex(input);
  return {
    ...vars,
    ...primaryVars(hex, vars["--green-strong"]),
    "--surface-green": lighten(hex, 0.94),
    "--border-green": lighten(hex, 0.76),
    "--header-grad": `linear-gradient(145deg, ${darken(hex, 0.12)} 0%, ${lighten(hex, 0.12)} 55%, ${hex} 100%)`,
  };
});

// The food-detail modal is Teleported to <body>, so it can't inherit the CSS
// variables from `.page`. Push them to <html> too (and clean them up on leave)
// so EVERYTHING — including teleported modals — uses the owner's color.
watch(
  () =>
    restaurantInfo.value?.themeColor || restaurantInfo.value?.theme_color || "",
  (val) => {
    const vars = buildThemePalette(val);
    const root = document.documentElement.style;
    // Snapshot any --primary* values already set inline on <html> (e.g. by
    // the owner-dashboard theme store) so they can be restored on leave.
    if (!rootPrimarySnapshot) {
      rootPrimarySnapshot = {};
      PRIMARY_ROOT_VARS.forEach((name) => {
        rootPrimarySnapshot[name] = root.getPropertyValue(name);
      });
    }
    THEME_VARS.forEach((name) => {
      if (vars && vars[name]) root.setProperty(name, vars[name]);
      else root.removeProperty(name);
    });
    if (vars) {
      const strong = vars["--green-strong"];
      const primary = primaryVars(normalizeHex(val), strong);
      Object.entries(primary).forEach(([name, value]) =>
        root.setProperty(name, value)
      );
    } else {
      PRIMARY_ROOT_VARS.forEach((name) => root.removeProperty(name));
    }
  },
  { immediate: true }
);
onUnmounted(() => {
  const root = document.documentElement.style;
  THEME_VARS.forEach((name) => root.removeProperty(name));
  // Hand the social metadata back to the app defaults from index.html
  resetSocialMeta();
  // Restore the --primary* values that were set before this page took over
  if (rootPrimarySnapshot) {
    PRIMARY_ROOT_VARS.forEach((name) => {
      const prev = rootPrimarySnapshot[name];
      if (prev) root.setProperty(name, prev);
      else root.removeProperty(name);
    });
    rootPrimarySnapshot = null;
  }
});

const restaurantSlug = computed(
  () => route.params.slug || route.query.slug || null,
);

// Try to decrypt restaurant token if provided
const encryptedToken = computed(() => route.query.rid || null);
const restaurantId = ref(null);

onMounted(async () => {
  // Slug routes are canonical; legacy RID and numeric routes remain supported.
  if (restaurantSlug.value) {
    restaurantId.value = null;
  } else if (encryptedToken.value) {
    // If encrypted token provided, decrypt it first
    try {
      const res = await axios.get(
        `${import.meta.env.VITE_API_URL}/api/qr/decrypt`,
        { params: { rid: encryptedToken.value } }
      );
      restaurantId.value = res.data.restaurantId;
    } catch {
      // Invalid or expired QR token — fall back to the id/param path below
      restaurantId.value = null;
    }
  } else {
    // Fallback to direct restaurant_id parameter
    const id = route.query.restaurant_id;
    if (id && !isNaN(id)) {
      restaurantId.value = parseInt(id);
    }
  }

  await foods.fetchCategories(getRestaurantParams());
  await loadRestaurant();
  currencyStore.setFrom(restaurantInfo.value);
  await load();
  if (!foods.error) {
    const availableFoods = foods.foods.filter(
      (food) => food.status !== "unavailable",
    );
    availableMenuCategoryIds.value = availableFoods.map((food) =>
      String(food.category),
    );
    availableMenuCategoryNames.value = availableFoods
      .map((food) => String(food.category_name || "").trim().toLowerCase())
      .filter(Boolean);
  }
  initialized.value = true;
});

function getRestaurantParams() {
  if (restaurantSlug.value) return { slug: restaurantSlug.value };
  if (restaurantId.value) return { restaurant_id: restaurantId.value };
  return {};
}

const tableFromQR = computed(() => {
  const t = route.query.table;
  return t && !isNaN(t) ? parseInt(t) : null;
});

// ─── SHARING (every platform) ──────────────────────────────
// The share button appears as soon as we know WHICH restaurant this page
// shows — sharing /menu without a restaurant would send people to an empty
// menu. `shareLinks.shareUrl` is the crawler-friendly preview card, so chats
// show the restaurant logo + name; it falls back to the plain menu URL.
const DEFAULT_LOGO =
  "https://res.cloudinary.com/daji2ml3y/image/upload/v1783262055/ChatGPT_Image_Jul_5_2026_09_32_32_PM_c6ziic.png";

const shareable = computed(
  () =>
    !!(route.params.slug || route.query.slug || route.query.rid || route.query.restaurant_id || restaurantInfo.value),
);
const shareLinks = computed(() =>
  buildShareLinks({
    rid: route.query.rid || null,
    restaurantId: restaurantId.value,
    slug: restaurantSlug.value,
    table: tableFromQR.value,
  }),
);
const shareImage = computed(
  () =>
    restaurantInfo.value?.logoUrl ||
    restaurantInfo.value?.logo_url ||
    DEFAULT_LOGO,
);
const shareText = computed(() =>
  String(i18n.t.share_menu_message || "{name}").replace(
    "{name}",
    restaurantInfo.value?.name || i18n.t.app_name,
  ),
);
const menuAccent = computed(
  () =>
    restaurantInfo.value?.themeColor || restaurantInfo.value?.theme_color || "",
);

// Keep the page's own social metadata in step with the restaurant being shown
// (browsers, Google and every "share this page" dialog read these).
watch(
  restaurantInfo,
  (info) => {
    if (!info) return;
    setSocialMeta({
      title: `${info.name} — ${i18n.t.app_name}`,
      description: shareText.value,
      image: shareImage.value,
      url: shareLinks.value.spaUrl,
      siteName: info.name,
    });
  },
  { immediate: true },
);

async function loadRestaurant() {
  let merged = null;

  // 1) Fetch fresh restaurant data from the public API by slug or legacy id.
  if (restaurantSlug.value || restaurantId.value) {
    try {
      const identifier = restaurantSlug.value || restaurantId.value;
      const res = await axios.get(
        `${import.meta.env.VITE_API_URL}/api/restaurants/${encodeURIComponent(identifier)}`
      );
      merged = res.data;
      if (merged?.id) restaurantId.value = merged.id;
    } catch {
      // Public fetch failed (bad id / network) — fall back to cached/owner data
      merged = null;
    }
  }

  // 2) Fall back to the owner's restaurant from the auth store. This has the
  //    logo already (from /api/auth/me) and covers cases where the visitor
  //    is the logged-in owner viewing /menu without a restaurant_id param,
  //    or where the fetch returned no/old-format logo.
  let authed = null;
  if (auth.restaurants.length) {
    authed =
      auth.restaurants.find((r) => r.id === Number(restaurantId.value)) ||
      auth.restaurant ||
      null;
  }

  if (authed && !merged) {
    merged = { ...authed };
  }

  if (merged) {
    // Normalize the logo field so both camelCase and snake_case work.
    const logo =
      merged.logoUrl ||
      merged.logo_url ||
      (authed ? authed.logoUrl || authed.logo_url : null) ||
      null;
    merged.logoUrl = logo;
    merged.logo_url = logo;
  }

  restaurantInfo.value = merged;
}

let searchTimer = null;

const filteredFoods = computed(() =>
  foods.foods.filter((food) => food.status !== "unavailable"),
);
const availableMenuCategories = computed(() => {
  const categoryIds = new Set(availableMenuCategoryIds.value);
  const categoryNames = new Set(availableMenuCategoryNames.value);
  return foods.categories.filter((category) => {
    const name = String(
      category.label_km || category.label || category.name || "",
    )
      .trim()
      .toLowerCase();
    return (
      categoryIds.has(String(category.id)) || (name && categoryNames.has(name))
    );
  });
});
const cartPreviewItems = computed(() => Object.values(cart.items).slice(0, 3));

// Guests switch the whole page between Khmer and English. Category names use
// the stored English label when the owner added one, otherwise fall back to Khmer.
function catLabel(cat) {
  if (!cat) return "";
  return i18n.locale === "en"
    ? cat.label_en || cat.name_en || cat.label_km || cat.label || cat.name
    : cat.label_km || cat.label || cat.name;
}

function getCategoryEmoji(category) {
  const icons = {
    "made-to-order": "food",
    "ready-cooked": "food",
    dessert: "food",
  };
  return icons[category] || "food";
}

async function load() {
  const params = { ...getRestaurantParams() };
  if (curCat.value) params.category = curCat.value;
  if (searchQ.value) params.search = searchQ.value;
  await foods.fetchFoods(params);
}

function switchCategory(slug) {
  curCat.value = slug;
  load();
}

function debouncedLoad() {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => load(), 350);
}

function goAdmin() {
  if (auth.isSuperAdmin) router.push("/super-admin");
  else router.push("/dashboard");
}
</script>

<style scoped>
/* ============================================================
   CSS VARIABLES (unchanged palette)
   ============================================================ */
.page {
  --green-pale: #f0fdf4;
  --green-soft: #bbf7d0;
  --green-light: #4ade80;
  --green-mid: #16a34a;
  --green-dark: #14532d;
  --orange: #ea580c;
  --white: #ffffff;
  --text-dark: #111827;
  --text-light: #6b7280;
  --radius: 20px;
  --shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.06), 0 1px 2px rgba(0, 0, 0, 0.03);
  --shadow-md: 0 6px 20px var(--shadow-tint-soft, rgba(16, 24, 20, 0.08));
  --shadow-lg: 0 20px 50px var(--shadow-tint, rgba(16, 24, 20, 0.16));

  min-height: 100vh;
  background: var(--green-pale, #f4faf6);
  font-family: "Hanuman", "Noto Sans Khmer", system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
}

/* ============================================================
   SKELETON SHIMMER
   ============================================================ */
@keyframes shimmer {
  0% {
    background-position: -700px 0;
  }

  100% {
    background-position: 700px 0;
  }
}

.sk {
  background: linear-gradient(90deg,
      var(--green-pale, #e6f4ea) 25%,
      var(--green-soft, #d3ecdc) 50%,
      var(--green-pale, #e6f4ea) 75%);
  background-size: 700px 100%;
  animation: shimmer 1.5s infinite linear;
  border-radius: 10px;
}

.tab-sk {
  height: 34px;
  width: 84px;
  flex-shrink: 0;
  border-radius: 999px;
  margin: 4px;
}

.card-sk {
  background: #fff;
  border-radius: var(--radius);
  overflow: hidden;
  box-shadow: var(--shadow-sm);
  border: 1px solid var(--green-soft, #eaf5ed);
}

.card-img-sk {
  width: 100%;
  aspect-ratio: 1 / 1;
  border-radius: 0;
  flex-shrink: 0;
}

.card-body-sk {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.line-sk {
  height: 12px;
  width: 100%;
  border-radius: 6px;
}

.line-sk.short {
  width: 60%;
}

.line-sk.price {
  width: 40%;
  height: 16px;
}

/* ============================================================
   HEADER (Layered, modern glass composition — now animated)
   ============================================================ */
.header {
  position: relative;
  background: var(--header-grad,
      linear-gradient(145deg, #0f766e 0%, #22c55e 55%, #16a34a 100%));
  background-size: 200% 200%;
  animation: headerGradientShift 8s ease-in-out infinite;
  padding: 40px 20px 56px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 190px;
  border-radius: 0 0 32px 32px;
}

@keyframes headerGradientShift {

  0%,
  100% {
    background-position: 0% 50%;
  }

  50% {
    background-position: 100% 50%;
  }
}

@media (max-width: 480px) {
  .header {
    padding: 30px 16px 44px;
    min-height: 160px;
    border-radius: 0 0 24px 24px;
  }
}

.header-bg-overlay {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at 50% 0%, rgba(255, 255, 255, 0.12) 0%, transparent 62%);
  pointer-events: none;
}

.header-bg-pattern {
  position: absolute;
  inset: -28px;
  opacity: 0.08;
  background-image: radial-gradient(circle, #fff 1.5px, transparent 1.5px);
  background-size: 28px 28px;
  pointer-events: none;
  animation: patternDrift 12s linear infinite;
}

@keyframes patternDrift {
  from {
    transform: translate(0, 0);
  }

  to {
    transform: translate(-28px, -28px);
  }
}

.header-blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(30px);
  pointer-events: none;
}

.header-blob-1 {
  width: 180px;
  height: 180px;
  background: rgba(255, 255, 255, 0.14);
  top: -90px;
  right: -50px;
  animation: floatBlob1 7s ease-in-out infinite;
}

.header-blob-2 {
  width: 140px;
  height: 140px;
  background: var(--header-blob2, rgba(20, 83, 45, 0.25));
  bottom: -80px;
  left: -40px;
  animation: floatBlob2 9s ease-in-out infinite;
}

@keyframes floatBlob1 {

  0%,
  100% {
    transform: translate(0, 0) scale(1);
  }

  50% {
    transform: translate(-16px, 18px) scale(1.08);
  }
}

@keyframes floatBlob2 {

  0%,
  100% {
    transform: translate(0, 0) scale(1);
  }

  50% {
    transform: translate(14px, -14px) scale(1.06);
  }
}

.header-content {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  max-width: 400px;
  width: 100%;
  animation: headerContentIn 0.7s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}

@keyframes headerContentIn {
  from {
    opacity: 0;
    transform: translateY(14px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.header-logo-ring {
  width: 100px;
  height: 100px;
  border-radius: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 3px solid rgba(255, 255, 255, 0.35);
  box-shadow:
    0 0 0 8px rgba(255, 255, 255, 0.1),
    0 10px 28px rgba(0, 0, 0, 0.18);
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(6px);
  transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
  animation:
    logoPopIn 0.6s 0.1s cubic-bezier(0.34, 1.56, 0.64, 1) both,
    logoFloat 4.5s 0.7s ease-in-out infinite;
}

@keyframes logoPopIn {
  from {
    opacity: 0;
    transform: scale(0.6) rotate(-8deg);
  }

  to {
    opacity: 1;
    transform: scale(1) rotate(0deg);
  }
}

@keyframes logoFloat {

  0%,
  100% {
    transform: translateY(0);
  }

  50% {
    transform: translateY(-6px);
  }
}

@media (max-width: 480px) {
  .header-logo-ring {
    width: 76px;
    height: 76px;
  }
}

.header-logo-ring:hover {
  transform: scale(1.05) rotate(1deg);
  animation-play-state: paused;
}

.header-logo {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.header-text {
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.header-eyebrow {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--header-fg, rgba(255, 255, 255, 0.75));
}

.header-title {
  color: var(--header-fg, #fff);
  font-size: 23px;
  font-weight: 800;
  margin: 0;
  line-height: 1.3;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
  animation: titleFadeUp 0.6s 0.25s ease both;
}

@keyframes titleFadeUp {
  from {
    opacity: 0;
    transform: translateY(10px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (max-width: 480px) {
  .header-title {
    font-size: 19px;
  }
}

/* ── Share button (top-right of the header) ────────────────
   The class is handed to <ShareMenu> via trigger-class, so this
   rule styles the component's root button.                    */
.header-share {
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 4;
  height: 38px;
  padding: 0 15px;
  border-radius: 999px;
  color: var(--header-fg, #fff);
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.32);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  font-size: 12.5px;
  font-weight: 700;
  transition:
    background 0.18s ease,
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

.header-share:hover {
  background: rgba(255, 255, 255, 0.28);
  transform: translateY(-1px);
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.16);
}

.header-share:active {
  transform: translateY(0) scale(0.97);
}

@media (max-width: 560px) {
  .header-share {
    top: 12px;
    right: 12px;
    height: 34px;
    padding: 0 12px;
  }
}

/* ── Language switch (top-left of the header) ────────────────
   Mirrors the share pill on the right so guests can flip the
   whole menu between Khmer and English.                         */
.header-lang {
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 4;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 15px;
  border-radius: 999px;
  color: var(--header-fg, #fff);
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.32);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  transition:
    background 0.18s ease,
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

.header-lang:hover {
  background: rgba(255, 255, 255, 0.28);
  transform: translateY(-1px);
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.16);
}

.header-lang:active {
  transform: translateY(0) scale(0.97);
}

@media (max-width: 560px) {
  .header-lang {
    top: 12px;
    right: 12px;
    height: 34px;
    padding: 0 12px;
  }
}

/* ============================================================
   CONTROL BAR (tabs + search grouped as a floating card)
   ============================================================ */
.control-bar {
  position: sticky;
  top: 0;
  z-index: 50;
  margin: -28px 12px 0;
  background: var(--white);
  border-radius: 22px;
  box-shadow: 0 20px 50px var(--shadow-tint, rgba(16, 24, 20, 0.16));
  border: 1px solid var(--green-soft, #eaf5ed);
  overflow: hidden;
}

@media (max-width: 480px) {
  .control-bar {
    margin: -22px 8px 0;
    border-radius: 18px;
  }
}

/* ============================================================
   TABS
   ============================================================ */
.tabs-wrap {
  overflow-x: auto;
  scrollbar-width: none;
  border-bottom: 1px solid var(--green-pale, #eef7f0);
}

.tabs-wrap::-webkit-scrollbar {
  display: none;
}

.tabs {
  display: flex;
  min-width: max-content;
  padding: 10px 12px;
  gap: 6px;
}

.tab {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 9px 16px;
  font-size: 13px;
  font-family: inherit;
  font-weight: 600;
  color: var(--text-light);
  border: none;
  background: transparent;
  cursor: pointer;
  white-space: nowrap;
  border-radius: 999px;
  transition: all 0.2s ease;
}

@media (max-width: 480px) {
  .tab {
    padding: 8px 13px;
    font-size: 12px;
  }
}

.tab-label {
  letter-spacing: 0.01em;
}

.tab.active {
  color: var(--on-primary, #fff);
  font-weight: 700;
  background: linear-gradient(135deg, var(--green-mid), var(--green-light));
  box-shadow: 0 4px 12px var(--glow-strong, rgba(22, 163, 74, 0.3));
}

.tab:hover:not(.active) {
  color: var(--green-dark);
  background: var(--green-pale);
}

/* ============================================================
   SEARCH
   ============================================================ */
.search-bar {
  padding: 12px 14px 14px;
}

.search-inner {
  position: relative;
  max-width: 100%;
  margin: 0 auto;
}

.search-icon {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  width: 17px;
  height: 17px;
  color: #9ca3af;
  pointer-events: none;
}

.search-bar input {
  width: 100%;
  padding: 12px 40px 12px 42px;
  border: 1.5px solid var(--green-soft, #e3f5e8);
  border-radius: 16px;
  font-size: 14px;
  font-family: inherit;
  background: var(--green-pale, #f6fdf8);
  color: var(--text-dark);
  outline: none;
  transition: all 0.2s;
  box-sizing: border-box;
}

.search-bar input:focus {
  border-color: var(--green-strong, var(--green-light));
  background: #fff;
  box-shadow: 0 0 0 4px var(--glow-soft, rgba(74, 222, 128, 0.14));
}

.search-bar input::placeholder {
  color: #9ca3af;
}

.search-clear {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  background: #d1d5db;
  color: #fff;
  border: none;
  border-radius: 50%;
  width: 20px;
  height: 20px;
  font-size: 11px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s;
}

.search-clear:hover {
  background: #9ca3af;
}

/* ============================================================
   MENU SECTION & GRID
   ============================================================ */
.menu-section {
  padding: 22px 14px 120px;
}

@media (max-width: 480px) {
  .menu-section {
    padding: 18px 10px 100px;
  }
}

.food-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 16px;
}

@media (max-width: 480px) {
  .food-grid {
    gap: 10px;
  }
}

@media (max-width: 1100px) {
  .food-grid {
    grid-template-columns: repeat(4, 1fr);
  }
}

@media (max-width: 800px) {
  .food-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 560px) {
  .food-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 360px) {
  .food-grid {
    grid-template-columns: 1fr;
  }
}

/* ============================================================
   EMPTY STATE
   ============================================================ */
.empty-state {
  text-align: center;
  padding: 64px 20px 40px;
}

.empty-icon-ring {
  width: 78px;
  height: 78px;
  margin: 0 auto 16px;
  border-radius: 50%;
  background: var(--green-pale);
  color: var(--green-strong, var(--green-mid));
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--text-dark);
  margin-bottom: 6px;
}

.empty-sub {
  font-size: 13px;
  color: var(--text-light);
}

/* ============================================================
   CALL OWNER FAB (bottom-right — the cart FAB owns the left)
   ============================================================ */
.call-fab {
  position: fixed;
  bottom: 26px;
  right: 16px;
  background: linear-gradient(135deg, var(--green-mid, #16a34a), var(--green-light, #4ade80));
  color: var(--on-primary, #fff);
  border: none;
  border-radius: 50px;
  padding: 11px 18px;
  font-size: 13.5px;
  font-family: inherit;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  z-index: 100;
  box-shadow: 0 10px 28px var(--primary-glow-strong, rgba(22, 163, 74, 0.46));
  transition: all 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.call-fab:hover {
  transform: translateY(-4px) scale(1.02);
  box-shadow: 0 14px 34px var(--primary-glow-strong, rgba(22, 163, 74, 0.46));
}

.call-fab:active {
  transform: scale(0.97);
}

@media (max-width: 480px) {
  .call-fab {
    bottom: 18px;
    right: 12px;
    padding: 9px 14px;
    font-size: 12px;
  }
}

/* ============================================================
   CART FAB
   ============================================================ */
.cart-fab {
  position: fixed;
  bottom: 26px;
  left: 16px;
  background: linear-gradient(135deg, var(--green-mid), var(--green-light));
  color: var(--on-primary, #fff);
  border: none;
  border-radius: 50px;
  padding: 7px 20px 7px 7px;
  font-size: 14px;
  font-family: inherit;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 10px 28px var(--primary-glow-strong, rgba(22, 163, 74, 0.46));
  display: flex;
  align-items: center;
  gap: 10px;
  z-index: 100;
  transition: all 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
}

@media (max-width: 480px) {
  .cart-fab {
    bottom: 18px;
    left: 12px;
    padding: 6px 14px 6px 6px;
    font-size: 12px;
    gap: 8px;
  }

  .cart-fab-img {
    width: 28px;
    height: 28px;
  }

  .cart-fab-badge {
    width: 18px;
    height: 18px;
    font-size: 10px;
  }

  .cart-fab-total {
    font-size: 11px;
  }
}

.cart-fab:hover {
  transform: translateY(-4px) scale(1.02);
  box-shadow: 0 14px 34px var(--primary-glow-strong, rgba(22, 163, 74, 0.46));
}

.cart-fab:active {
  transform: scale(0.97);
}

.cart-fab-images {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.cart-fab-img {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid rgba(255, 255, 255, 0.5);
  background: #fff3e0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  position: relative;
}

.cart-fab-label {
  display: flex;
  align-items: center;
  gap: 8px;
}

.cart-fab-badge {
  background: #fff;
  color: var(--green-strong, var(--green-mid));
  border-radius: 50%;
  width: 22px;
  height: 22px;
  font-size: 11px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.cart-fab-total {
  font-size: 13px;
}

.fab-pop-enter-active {
  animation: fabIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.fab-pop-leave-active {
  animation: fabIn 0.18s reverse ease-in;
}

@keyframes fabIn {
  from {
    transform: translateY(18px) scale(0.85);
    opacity: 0;
  }

  to {
    transform: translateY(0) scale(1);
    opacity: 1;
  }
}

/* ============================================================
   ADMIN FAB
   ============================================================ */
.fab-admin {
  position: fixed;
  bottom: 26px;
  right: 16px;
  background: #1f2937;
  color: #e5e7eb;
  border: none;
  border-radius: 50px;
  padding: 12px 18px;
  font-size: 13px;
  font-family: inherit;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
  display: flex;
  align-items: center;
  gap: 7px;
  z-index: 100;
  transition: all 0.2s;
}

.fab-admin:hover {
  background: #111827;
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
}

/* ============================================================
   TRANSITIONS
   ============================================================ */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.22s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>