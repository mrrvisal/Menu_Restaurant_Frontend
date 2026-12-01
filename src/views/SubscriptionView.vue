<template>
  <main
    class="sub-page"
    :class="{ embedded: props.embedded, 'has-feature-header': showFeatureHeader }"
  >
    <header v-if="showFeatureHeader" class="subscription-topbar">
      <h1 class="subscription-topbar-title">
        <AppIcon name="sparkle" :size="20" aria-hidden="true" />
        {{ i18n.t.subscription || "Subscription" }}
      </h1>
      <div class="subscription-topbar-actions">
        <button
          type="button"
          class="subscription-topbar-button subscription-topbar-language"
          :aria-label="i18n.locale === 'km' ? 'Switch to English' : 'ប្តូរទៅភាសាខ្មែរ'"
          @click="i18n.toggleLocale"
        >
          {{ i18n.locale === "km" ? "EN" : "ខ្មែរ" }}
        </button>
      </div>
    </header>
    <div class="sub-inner">
      <p v-if="error" class="notice error-notice" role="alert">{{ error }}</p>
      <div v-if="pendingPayment?.status === 'pending' && !paymentTracking" class="notice pending-payment-notice">
        <span>{{ i18n.t.sub_pending_checkout_notice }}</span>
        <button
          type="button"
          class="payment-inline-retry"
          :disabled="cancellingCheckout"
          @click="cancelPendingCheckout"
        >
          {{ cancellingCheckout ? i18n.t.loading : i18n.t.sub_cancel_checkout }}
        </button>
      </div>
      <p v-if="pendingPayment?.status === 'review'" class="notice payment-review-notice" role="alert">
        {{ i18n.t.sub_payment_review }}
      </p>
      <p v-if="checkoutCancelError" class="notice error-notice" role="alert">
        {{ checkoutCancelError }}
      </p>
      <section v-if="upcoming" class="notice upcoming-plan-notice" role="status">
        <span>
          {{ i18n.t.sub_scheduled_plan }}:
          <strong>{{ planName(upcoming.plan_id) }}</strong>
          · {{ i18n.t.sub_starts }} {{ formatDate(upcoming.starts_at) }}
        </span>
      </section>
      <p
        v-if="expiredSubscription && current?.plan_id === 'free'"
        class="notice payment-review-notice"
        role="status"
      >
        {{ i18n.t.sub_expired_plan }}:
        <strong>{{ planName(expiredSubscription.plan_id) }}</strong>
        · {{ i18n.t.sub_expires }} {{ formatDate(expiredSubscription.expires_at) }}
        <span class="status-pill expired">{{ statusLabel(expiredSubscription.status) }}</span>
      </p>
      <div v-if="pageLoading" class="subscription-loading" role="status" :aria-label="i18n.t.sub_loading" aria-busy="true">
        <div class="subscription-current-skeleton">
          <span class="subscription-skeleton skeleton-current-label"></span>
          <span class="subscription-skeleton skeleton-current-value"></span>
          <span class="subscription-skeleton skeleton-current-expiry"></span>
        </div>
        <div class="plans-grid subscription-skeleton-grid" aria-hidden="true">
          <article v-for="plan in 3" :key="plan" class="plan-card subscription-plan-skeleton">
            <span class="subscription-skeleton skeleton-plan-title"></span>
            <span class="subscription-skeleton skeleton-plan-price"></span>
            <span class="subscription-skeleton skeleton-plan-feature"></span>
            <span class="subscription-skeleton skeleton-plan-feature"></span>
            <span class="subscription-skeleton skeleton-plan-feature skeleton-plan-feature-short"></span>
            <span class="subscription-skeleton skeleton-plan-button"></span>
          </article>
        </div>
      </div>

      <template v-else>
        <section v-if="current" class="current-card" aria-label="Current subscription">
          <div>
            <span class="current-label">{{ i18n.t.sub_current_plan }}</span>
            <strong>{{ planName(current.plan_id) }}</strong>
            <!-- <span class="status-pill" :class="current.status">{{ statusLabel(current.status) }}</span> -->
          </div>
          <p>
            <span v-if="current.starts_at" class="expires">
              {{ i18n.t.sub_starts }} {{ formatDate(current.starts_at) }}
            </span>
            <span v-if="current.expires_at" class="expires">
              <span> ·</span>
            {{ i18n.t.sub_expires }} {{ formatDate(current.expires_at) }}
            <span>·</span>
            {{ remainingDays(current.expires_at) }} {{ i18n.t.sub_days_remaining }}
            </span>
            <span v-else class="expires">
              · {{ i18n.t.sub_forever }}
            </span>
          </p>
        </section>

        <section
          v-if="usage && route.query.feature !== 'kitchen_display'"
          class="usage-card"
          aria-label="Subscription usage"
        >
          <!-- <div class="usage-heading">
            <div>
              <span class="current-label">{{ i18n.t.sub_usage_title }}</span>
              <strong>{{ usage.ordersThisMonth.month }}</strong>
            </div>
            <span class="usage-timezone">
              {{ i18n.t.sub_usage_timezone }} · {{ usage.ordersThisMonth.timeZone }}
            </span>
          </div> -->
          <div class="usage-summary">
            <div class="usage-stat">
              <span>{{ i18n.t.sub_usage_restaurants }}</span>
              <strong>{{ usageValue(usage.restaurants) }}</strong>
            </div>
            <div class="usage-stat">
              <span>{{ i18n.t.sub_usage_orders }}</span>
              <strong>{{ usageValue(usage.ordersThisMonth) }}</strong>
            </div>
          </div>
          <div v-for="restaurant in usage.productsPerRestaurant" :key="restaurant.restaurantId" class="usage-restaurant">
            <strong>{{ restaurant.restaurantName }}</strong>
            <div class="usage-summary">
              <div class="usage-stat">
                <span>{{ i18n.t.sub_usage_products }}</span>
                <strong>{{ usageValue(restaurant) }}</strong>
              </div>
              <div class="usage-stat">
                <span>{{ i18n.t.sub_usage_categories }}</span>
                <strong>{{ usageValue(usage.categoriesPerRestaurant.find((item) => item.restaurantId === restaurant.restaurantId)) }}</strong>
              </div>
            </div>
          </div>
        </section>

        <p
        v-if="
          !cancelledNoticeDismissed &&
          (checkoutCancelledMessage || cancelledPayment?.status === 'cancelled')
        "
        class="notice pending-payment-notice"
        role="status"
      >
        {{ checkoutCancelledMessage || i18n.t.sub_cancelled_qr_warning }}
      </p>
        <div
        v-if="paymentTracking"
        class="notice pending-payment-notice"
        :class="{ 'has-error': Boolean(pollError) }"
        :role="pollError ? 'alert' : 'status'"
      >
        <span>{{ pollErrorMessage || i18n.t.sub_payment_tracked }}</span>
        <button
          v-if="pendingPayment?.status === 'pending' && !paymentModalOpen"
          type="button"
          class="payment-inline-retry"
          :disabled="cancellingCheckout"
          @click="cancelPendingCheckout"
        >
          {{ cancellingCheckout ? i18n.t.loading : i18n.t.sub_cancel_checkout }}
        </button>
        <!-- <button
          v-if="pollError"
          type="button"
          class="payment-inline-retry"
          @click="checkPaymentAgain"
        >
          {{ i18n.t.sub_check_again }}
        </button> -->
      </div>

        <section class="plans-grid" aria-label="Available subscription plans">
          <article
            v-for="plan in plans"
            :key="plan.id"
            class="plan-card"
            :class="{ featured: plan.recommended }"
          >
            <span v-if="plan.recommended" class="popular-label">{{ i18n.t.sub_most_popular }}</span>
            <h2>{{ planName(plan.id) }}</h2>
            <p class="price">
              <strong>{{ plan.currency }} {{ formatPrice(plan.price) }}</strong>
              <span v-if="plan.periodDays > 0">/ {{ plan.periodDays }} {{ i18n.t.sub_days }}</span>
              <span v-else>{{ i18n.t.sub_forever }}</span>
            </p>
            <ul>
              <li v-for="feature in plan.features" :key="feature">{{ featureName(plan.id, feature) }}</li>
            </ul>
            <button
              class="choose-btn"
              :class="{ secondary: plan.price === 0 }"
              :disabled="
                Boolean(loadingPlanId) ||
                paymentTracking ||
                paymentNeedsReview ||
                bakongDailyLimitReached ||
                Boolean(upcoming) ||
                isCurrentPlan(plan) ||
                isFreePlanBlocked(plan)
              "
              @click="choose(plan)"
            >
              {{ buttonLabel(plan) }}
            </button>
          </article>
        </section>
      </template>
    </div>

    <div
      v-if="paymentTracking && paymentModalOpen"
      class="qr-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-title"
    >
      <section ref="qrBoxElement" class="qr-box" @click.stop>
        <button
          class="modal-close"
          type="button"
          :aria-label="i18n.t.sub_close_payment"
          @click="closeQr"
        >
          ×
        </button>
        <div v-if="paymentSucceeded" class="payment-success" role="status" aria-live="polite">
          <span
            v-for="piece in celebrationPieces"
            :key="piece.id"
            class="celebration-piece"
            :style="{
              '--piece-left': piece.left,
              '--piece-delay': piece.delay,
              '--piece-duration': piece.duration,
              '--piece-color': piece.color,
              '--piece-rotation': piece.rotation,
            }"
            aria-hidden="true"
          ></span>
          <span class="success-icon" aria-hidden="true">✓</span>
          <h2 id="payment-title">{{ i18n.t.sub_payment_confirmed }}</h2>
        </div>
        <template v-else>
          <div class="khqr-header">
            <svg class="khqr-logo" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 370 112" width="370" height="112" role="img" aria-label="KHQR" focusable="false"><path fill="#E1232E" fill-rule="evenodd" d="M77.3 101.0 C70.5 100.9 69.0 100.9 68.7 100.7 C68.0 100.1 32.5 64.3 32.3 63.9 C32.2 63.8 32.0 63.6 31.8 63.5 C31.0 63.0 31.0 62.3 31.0 82.1 C31.0 98.6 31.0 100.5 30.7 100.7 C30.3 101.2 17.2 101.1 16.7 100.7 L16.3 100.4 L16.3 60.0 C16.3 27.9 16.4 19.5 16.5 19.4 C16.8 19.1 30.4 19.1 30.8 19.3 C31.0 19.5 31.0 22.0 31.0 37.1 C31.0 46.8 31.0 54.8 31.1 54.8 C31.3 55.2 32.0 55.0 32.4 54.4 C32.9 53.8 40.5 46.1 59.1 27.4 L67.3 19.2 L75.8 19.1 C80.5 19.1 84.4 19.2 84.5 19.2 C84.9 19.5 84.6 19.8 83.5 20.9 C82.8 21.6 78.9 25.4 74.8 29.5 C70.7 33.6 62.6 41.7 56.7 47.5 C48.0 56.1 46.0 58.1 46.0 58.4 C46.1 58.7 47.2 60.0 49.0 61.8 C50.6 63.4 52.8 65.7 53.9 66.8 C57.1 70.1 61.7 74.9 65.7 78.9 C67.6 80.9 70.3 83.6 71.5 84.9 C72.7 86.2 76.6 90.2 80.2 93.9 C83.8 97.5 86.7 100.5 86.7 100.6 C86.7 100.8 86.1 101.2 85.9 101.1 C85.7 101.1 81.9 101.1 77.3 101.0 Z M105.4 100.8 C99.1 100.8 98.8 100.7 98.6 100.4 C98.2 99.9 98.2 20.0 98.6 19.5 L98.9 19.1 L105.7 19.1 C110.6 19.2 112.6 19.2 112.8 19.3 C113.0 19.5 113.0 22.2 113.0 36.2 L113.0 52.8 L113.4 53.1 C113.9 53.5 154.1 53.5 154.6 53.1 L155.0 52.8 L155.0 36.2 C155.0 22.5 155.0 19.5 155.2 19.4 C155.4 19.2 165.8 19.1 168.9 19.2 C169.7 19.2 169.7 16.4 169.7 60.1 L169.7 100.5 L169.3 100.7 C168.7 101.1 155.7 101.1 155.3 100.7 C155.0 100.5 155.0 98.7 155.0 83.2 C155.0 69.6 155.0 65.8 154.8 65.6 C154.5 65.2 113.5 65.2 113.2 65.6 C113.0 65.8 113.0 69.6 113.0 83.2 L113.0 100.5 L112.6 100.7 C112.4 100.9 112.2 101.0 112.1 101.0 C112.0 100.9 109.0 100.9 105.4 100.8 Z M225.2 100.8 L194.8 100.8 L193.2 100.2 C189.8 99.0 187.2 96.7 185.7 93.5 C184.6 91.2 184.7 93.1 184.7 60.2 C184.7 30.0 184.7 29.1 185.3 27.4 C186.0 25.2 188.7 21.9 190.4 21.0 C190.7 20.9 191.0 20.7 191.2 20.6 C191.3 20.4 192.2 20.1 193.2 19.7 L195.0 19.2 L225.4 19.2 L255.8 19.2 L257.3 19.7 C258.1 19.9 259.3 20.4 259.9 20.8 C261.9 21.9 264.6 24.9 265.2 26.6 C265.3 27.0 265.5 27.4 265.6 27.6 C265.7 27.8 265.9 28.4 266.0 29.0 C266.2 30.2 266.3 91.2 266.1 91.5 C265.9 91.8 265.4 91.7 265.0 91.2 C264.8 91.0 262.1 88.2 259.0 85.1 C255.6 81.7 253.3 79.3 253.3 79.1 C253.3 78.9 253.3 69.7 253.3 58.6 L253.2 38.4 L252.6 37.1 C251.6 34.9 250.1 33.5 247.7 32.6 L246.3 32.0 L225.4 32.0 C209.6 32.0 204.3 32.1 203.9 32.2 C203.6 32.3 202.9 32.6 202.4 32.8 C200.5 33.5 198.6 35.7 197.9 37.9 L197.5 39.0 L197.5 60.0 L197.5 81.0 L197.9 82.2 C198.2 83.4 198.3 83.6 199.5 85.0 C200.7 86.5 202.7 87.7 204.5 88.0 C205.3 88.1 212.2 88.2 225.2 88.2 C243.7 88.1 244.7 88.2 245.1 88.4 C245.3 88.6 247.7 91.0 250.4 93.7 C253.2 96.4 255.8 98.9 256.2 99.3 C257.2 100.3 257.3 100.9 256.3 100.9 C256.0 100.9 242.0 100.9 225.2 100.8 Z M329.6 87.4 C320.9 78.7 315.9 73.6 315.9 73.4 C315.8 72.9 316.4 72.7 317.1 72.9 C317.4 72.9 320.9 73.0 324.9 73.0 C328.9 73.0 332.5 73.0 332.8 73.0 C333.3 73.0 334.2 73.8 343.8 83.4 C354.9 94.4 359.2 98.6 360.2 99.5 C360.7 99.9 360.8 100.2 360.8 100.5 L360.8 100.9 L352.0 100.9 L343.3 101.0 L329.6 87.4 Z M290.1 100.7 C285.1 99.7 281.4 96.3 280.1 91.6 C279.8 90.7 279.8 89.3 279.7 76.3 C279.6 56.5 279.9 53.1 281.8 47.2 C282.4 45.4 283.8 42.1 284.4 41.2 C284.4 41.0 284.7 40.5 284.9 40.1 C285.1 39.6 285.5 39.1 285.6 38.8 C285.8 38.6 286.2 38.0 286.6 37.4 C289.0 33.8 293.9 28.6 296.6 26.9 C296.9 26.7 297.6 26.2 298.3 25.8 C299.8 24.8 301.2 24.0 302.6 23.3 C303.2 23.0 304.1 22.7 304.4 22.5 C305.7 21.9 307.3 21.3 308.7 20.9 C309.5 20.7 310.3 20.5 310.3 20.4 C310.4 20.4 311.2 20.2 312.2 20.0 C313.1 19.8 314.4 19.6 314.9 19.5 C315.6 19.3 317.5 19.2 320.5 19.2 C325.3 19.2 328.8 19.7 330.9 20.4 C331.3 20.6 332.1 20.8 332.7 21.0 C333.3 21.2 334.2 21.5 334.7 21.7 C335.2 21.9 336.2 22.3 336.9 22.6 C347.6 27.0 356.5 37.3 359.7 49.2 C360.6 52.2 361.2 56.2 361.2 58.7 C361.2 59.9 361.4 59.9 354.7 59.9 C347.7 59.8 348.2 60.0 348.2 57.9 C348.2 54.9 346.9 50.5 345.1 47.0 C341.9 40.9 336.1 35.8 329.7 33.6 C326.2 32.4 324.3 32.1 320.3 32.1 C316.5 32.1 314.5 32.4 311.2 33.6 C305.8 35.5 300.2 39.7 297.6 43.9 C297.3 44.3 296.9 44.9 296.7 45.2 C296.5 45.5 296.2 46.1 296.0 46.4 C295.8 46.8 295.5 47.3 295.3 47.6 C295.2 47.9 295.0 48.2 295.0 48.4 C295.0 48.5 294.8 48.9 294.6 49.4 C294.4 49.8 294.1 50.5 294.0 51.0 C293.9 51.5 293.7 52.2 293.5 52.5 C293.4 52.8 293.1 54.2 292.9 55.6 L292.5 58.1 L292.5 79.2 C292.5 99.4 292.5 100.3 292.2 100.6 C291.9 100.8 290.9 100.9 290.1 100.7 Z M213.0 74.9 C212.1 74.5 211.2 73.7 210.7 72.6 L210.1 71.7 L210.2 60.0 L210.2 48.3 L210.7 47.4 C211.3 46.3 212.6 45.2 213.5 45.0 C213.8 45.0 219.3 44.9 225.6 44.9 C238.4 44.9 237.5 44.8 238.9 46.1 C239.3 46.4 239.8 47.1 240.1 47.6 L240.6 48.6 L240.6 61.6 C240.6 74.2 240.6 74.5 240.3 74.8 C240.0 75.2 239.7 75.2 226.8 75.2 C215.8 75.2 213.5 75.1 213.0 74.9 Z"/></svg>
          </div>
          <div class="payment-summary">
            <p class="merchant-name">{{ merchantName }}</p>
            <h2 id="payment-title" class="payment-amount">
              {{ formatAmount(amount) }} <span>{{ currency }}</span>
            </h2>
          </div>
          <div v-if="!qrExpired" class="payment-qr-wrap">
            <img class="payment-qr" :src="qrImg" :alt="i18n.t.sub_qr_alt" />
          </div>
          <div v-else class="qr-expired" role="status" aria-live="polite">
            {{ i18n.t.sub_checking_after_expiry }}
          </div>
          <div v-if="pollError" class="payment-poll-feedback" role="alert">
            <p>{{ pollErrorMessage }}</p>
            <!-- <button type="button" @click="checkPaymentAgain">
              {{ i18n.t.sub_check_again }}
            </button> -->
          </div>
          <p v-else-if="!qrExpired" class="payment-status" role="status" aria-live="polite">
            {{ statusMessage }}
          </p>
          <div class="payment-footer">
            <p
              v-if="expiresAt && !qrExpired"
              class="expiry-note qr-countdown"
              role="timer"
              aria-live="off"
            >
              <span>{{ i18n.t.sub_time_remaining }}</span>
              <strong>{{ countdownText }}</strong>
            </p>
            <p v-if="qrDownloadError" class="qr-download-error" role="alert">
              {{ qrDownloadError }}
            </p>
            <button
              v-if="!qrExpired"
              class="download-qr-btn"
              :class="{ 'is-loading': qrDownloadLoading }"
              type="button"
              :disabled="!qrImg || qrDownloadLoading"
              :aria-busy="qrDownloadLoading"
              @click="downloadPaymentQr"
            >
              <ButtonLoader v-if="qrDownloadLoading" :text="i18n.t.sub_downloading_qr" />
              <span v-else>{{ i18n.t.sub_download_qr }}</span>
            </button>
          </div>
        </template>
      </section>
    </div>
  </main>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import axios from "axios";
import ButtonLoader from "@/components/ButtonLoader.vue";
import AppIcon from "@/components/AppIcon.vue";
import NotificationBell from "@/components/NotificationBell.vue";
import { useAuthStore } from "@/stores/auth";
import { useI18nStore } from "@/stores/i18n";
import { useThemeStore } from "@/stores/theme";
import { getApiErrorMessage } from "@/utils/apiErrors";
import { useSubscriptionStore } from "@/stores/subscription";

const props = defineProps({
  embedded: {
    type: Boolean,
    default: false,
  },
});

const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const PAYMENT_TTL_MS = 3 * 60 * 1000;
const DAILY_LIMIT_RETRY_MS = 24 * 60 * 60 * 1000;
const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const i18n = useI18nStore();
const theme = useThemeStore();
const subscriptionStore = useSubscriptionStore();
const showFeatureHeader = computed(
  () => !props.embedded && route.query.feature === "kitchen_display",
);

const plans = ref([]);
const current = ref(null);
const upcoming = ref(null);
const expiredSubscription = ref(null);
const usage = ref(null);
const pendingPayment = ref(null);
const cancelledPayment = ref(null);
const pageLoading = ref(true);
const loadingPlanId = ref("");
const error = ref("");
const checkoutCancelError = ref("");
const checkoutCancelledMessage = ref("");
const cancelledNoticeDismissed = ref(false);
const cancellingCheckout = ref(false);
const paymentTracking = ref(false);
const paymentNeedsReview = ref(false);
const bakongDailyLimitReached = ref(false);
const paymentModalOpen = ref(false);
const qrImg = ref("");
const qrBoxElement = ref(null);
const qrDownloadError = ref("");
const qrDownloadLoading = ref(false);
const amount = ref(0);
const currency = ref("USD");
const merchantName = ref("Digital Menu");
const md5Hash = ref("");
const expiresAt = ref("");
const pollStatus = ref("UNPAID");
const paymentSucceeded = ref(false);
const qrExpired = ref(false);
const pollError = ref("");
const pollRetryable = ref(true);
const countdownSeconds = ref(0);
let pollTimer = null;
let dailyLimitRetryTimer = null;
let countdownTimer = null;
let successCloseTimer = null;
let cancelledNoticeTimer = null;
const celebrationColors = ["#22a653", "#f5b82e", "#d93639", "#3b82f6", "#a855f7"];
const celebrationPieces = Array.from({ length: 22 }, (_, index) => ({
  id: index,
  left: `${(index * 47 + 5) % 100}%`,
  delay: `${(index % 7) * 0.06}s`,
  duration: `${1.2 + (index % 5) * 0.12}s`,
  color: celebrationColors[index % celebrationColors.length],
  rotation: `${(index * 67) % 360}deg`,
}));
const paymentStatusErrorKeys = {
  BAKONG_NOT_CONFIGURED: "sub_bakong_not_configured",
  BAKONG_TOKEN_REJECTED: "sub_bakong_token_rejected",
  BAKONG_API_URL_INVALID: "sub_bakong_api_url_invalid",
  BAKONG_DAILY_LIMIT_EXCEEDED: "sub_bakong_daily_limit",
  BAKONG_PAYMENT_UNAVAILABLE: "sub_bakong_payment_unavailable",
  UNKNOWN: "sub_status_error",
};

const statusMessage = computed(() => {
  if (pollStatus.value === "PAID") return i18n.t.sub_payment_confirmed;
  if (pollStatus.value === "CANCELLED") return i18n.t.sub_payment_cancelled;
  if (pollStatus.value === "REVIEW") return i18n.t.sub_payment_review;
  if (paymentTracking.value && countdownSeconds.value === 0) return i18n.t.sub_checking_after_expiry;
  if (pollStatus.value === "EXPIRED") return i18n.t.sub_payment_expired;
  return i18n.t.sub_waiting_payment;
});

const pollErrorMessage = computed(() => {
  const translationKey = paymentStatusErrorKeys[pollError.value];
  return translationKey ? i18n.t[translationKey] : pollError.value;
});

const countdownText = computed(() => {
  const total = Math.max(0, countdownSeconds.value);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
});

function formatAmount(value) {
  return Number(value).toLocaleString(i18n.locale === "km" ? "km-KH" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function authHeaders() {
  return { Authorization: `Bearer ${auth.token}` };
}

function dismissCancelledNotice() {
  if (cancelledNoticeTimer) {
    clearTimeout(cancelledNoticeTimer);
    cancelledNoticeTimer = null;
  }
  checkoutCancelledMessage.value = "";
  cancelledNoticeDismissed.value = true;
}

function showCancelledNotice(message = "", qrExpiresAt = "") {
  if (cancelledNoticeTimer) {
    clearTimeout(cancelledNoticeTimer);
    cancelledNoticeTimer = null;
  }
  checkoutCancelledMessage.value = message;
  cancelledNoticeDismissed.value = false;
  const expiryTime = new Date(qrExpiresAt).getTime();
  if (!Number.isFinite(expiryTime)) return;
  const delay = expiryTime - Date.now();
  if (delay <= 0) {
    dismissCancelledNotice();
    return;
  }
  cancelledNoticeTimer = setTimeout(dismissCancelledNotice, delay);
}

function clearDailyLimitRetry() {
  if (dailyLimitRetryTimer) {
    clearTimeout(dailyLimitRetryTimer);
    dailyLimitRetryTimer = null;
  }
}

function scheduleDailyLimitRetry(retryAt, paymentHash = md5Hash.value) {
  clearDailyLimitRetry();
  const retryTime = retryAt ? new Date(retryAt).getTime() : NaN;
  const delay = Number.isFinite(retryTime)
    ? Math.max(0, retryTime - Date.now())
    : DAILY_LIMIT_RETRY_MS;

  dailyLimitRetryTimer = setTimeout(() => {
    dailyLimitRetryTimer = null;
    if (paymentHash) {
      if (!paymentTracking.value || md5Hash.value !== paymentHash) return;
      bakongDailyLimitReached.value = false;
      pollError.value = "";
      pollRetryable.value = true;
      void checkPaymentStatus();
      return;
    }

    bakongDailyLimitReached.value = false;
    error.value = "";
  }, delay);
}

function isCurrentPlan(plan) {
  return current.value?.plan_id === plan.id && current.value?.status === "active";
}

function isFreePlanBlocked(plan) {
  return (
    plan.id === "free" &&
    current.value?.status === "active" &&
    current.value?.plan_id !== "free"
  );
}

function buttonLabel(plan) {
  if (isCurrentPlan(plan)) return i18n.t.sub_current_plan;
  if (isFreePlanBlocked(plan)) return i18n.t.sub_paid_plan_active;
  if (upcoming.value) return i18n.t.sub_plan_change_scheduled;
  if (bakongDailyLimitReached.value) return i18n.t.sub_bakong_daily_limit_short;
  if (paymentNeedsReview.value) return i18n.t.sub_payment_review_short;
  if (paymentTracking.value) return i18n.t.sub_waiting_payment;
  if (loadingPlanId.value === plan.id) return i18n.t.sub_preparing_checkout;
  if (plan.price === 0) return i18n.t.sub_choose_free;
  const activePlan = plans.value.find((item) => item.id === current.value?.plan_id);
  if (!activePlan || activePlan.id === "free") return i18n.t.sub_subscribe;
  return plan.rank > activePlan.rank
    ? i18n.t.sub_upgrade
    : i18n.t.sub_downgrade;
}

function planName(planId) {
  const plan = plans.value.find((item) => item.id === planId);
  if (!plan) return planId;
  if (i18n.locale === "km") {
    return i18n.t[`sub_plan_${planId}`] || plan.name;
  }
  return plan.name;
}

function featureName(planId, feature) {
  if (i18n.locale === "km") {
    const featureMap = i18n.t[`sub_feature_${planId}`];
    return featureMap?.find((item) => item.en === feature)?.km || feature;
  }
  return feature;
}

function statusLabel(status) {
  return i18n.t[`sub_status_${status}`] || status;
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString(i18n.locale === "km" ? "km-KH" : "en-US");
}

function formatPrice(value) {
  return Number(value || 0).toFixed(2);
}

function remainingDays(value) {
  const expiresAt = new Date(value).getTime();
  if (!Number.isFinite(expiresAt)) return 0;
  return Math.max(0, Math.ceil((expiresAt - Date.now()) / 86400000));
}

function usageValue(value) {
  if (!value) return "—";
  return `${Number(value.used || 0)} / ${value.unlimited ? "∞" : value.limit}`;
}

function formatDateTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleTimeString(i18n.locale === "km" ? "km-KH" : "en-US", {
        hour: "2-digit",
        minute: "2-digit",
      });
}

async function load() {
  pageLoading.value = true;
  error.value = "";
  try {
    const [plansResponse, mineResponse] = await Promise.all([
      axios.get(`${API_BASE}/api/subscriptions/plans`),
      axios.get(`${API_BASE}/api/subscriptions/me`, { headers: authHeaders() }),
    ]);
    plans.value = plansResponse.data;
    current.value = mineResponse.data.subscription;
    upcoming.value = mineResponse.data.upcomingSubscription || null;
    expiredSubscription.value = mineResponse.data.expiredSubscription || null;
    usage.value = mineResponse.data.usage || null;
    pendingPayment.value = mineResponse.data.pendingPayment || null;
    cancelledPayment.value = mineResponse.data.cancelledPayment || null;
    if (cancelledPayment.value?.status === "cancelled") {
      showCancelledNotice(
        checkoutCancelledMessage.value,
        cancelledPayment.value.qr_expires_at,
      );
    }
    subscriptionStore.setData(mineResponse.data);
    paymentNeedsReview.value = pendingPayment.value?.status === "review";
    bakongDailyLimitReached.value =
      pendingPayment.value?.last_check_error === "BAKONG_DAILY_LIMIT_EXCEEDED";
    if (!bakongDailyLimitReached.value) clearDailyLimitRetry();
    resumePendingPayment(pendingPayment.value);
    if (bakongDailyLimitReached.value && !paymentTracking.value) {
      error.value = i18n.t.sub_bakong_daily_limit;
      scheduleDailyLimitRetry(pendingPayment.value?.next_check_at, "");
    }
  } catch (err) {
    error.value = getApiErrorMessage(err, i18n.t.sub_load_error);
  } finally {
    pageLoading.value = false;
  }
}

function choose(plan) {
  void startCheckout(plan);
}

async function startCheckout(plan) {
  if (paymentTracking.value || bakongDailyLimitReached.value) return;
  dismissCancelledNotice();
  loadingPlanId.value = plan.id;
  error.value = "";
  try {
    const response = await axios.post(
      `${API_BASE}/api/subscriptions/checkout`,
      { planId: plan.id },
      { headers: authHeaders() },
    );
    if (response.data.status === "active") {
      await load();
      return;
    }

    paymentTracking.value = true;
    paymentModalOpen.value = true;
    qrImg.value = response.data.qrImage;
    amount.value = response.data.amount;
    currency.value = response.data.currency || "USD";
    merchantName.value = response.data.merchantName || "Digital Menu";
    md5Hash.value = response.data.md5;
    pendingPayment.value = {
      id: response.data.subscriptionId,
      plan_id: plan.id,
      status: "pending",
      bakong_md5: response.data.md5,
      amount: response.data.amount,
      currency: response.data.currency || "USD",
    };
    expiresAt.value = response.data.expiresAt || "";
    pollStatus.value = "UNPAID";
    paymentSucceeded.value = false;
    qrExpired.value = false;
    pollError.value = "";
    pollRetryable.value = true;
    startCountdown();
    startPolling();
  } catch (err) {
    const checkoutCode = err.response?.data?.code;
    if (checkoutCode === "BAKONG_DAILY_LIMIT_EXCEEDED") {
      bakongDailyLimitReached.value = true;
      error.value = i18n.t.sub_bakong_daily_limit;
      scheduleDailyLimitRetry(err.response?.data?.retryAt, "");
      return;
    }
    if (checkoutCode === "PAYMENT_PENDING" || checkoutCode === "PAYMENT_REVIEW") {
      await load();
      return;
    }
    error.value = getApiErrorMessage(err, i18n.t.sub_checkout_error);
  } finally {
    loadingPlanId.value = "";
  }
}

async function checkPaymentStatus() {
  if (!md5Hash.value || !paymentTracking.value) return;
  const paymentHash = md5Hash.value;
  try {
    const response = await axios.get(
      `${API_BASE}/api/subscriptions/status/${encodeURIComponent(paymentHash)}`,
      { headers: authHeaders() },
    );
    if (!paymentTracking.value || md5Hash.value !== paymentHash) return;
    clearDailyLimitRetry();
    bakongDailyLimitReached.value = false;
    error.value = "";
    pollStatus.value = response.data.status;
    if (pollStatus.value === "REVIEW") {
      pendingPayment.value = response.data.subscription || pendingPayment.value;
      paymentNeedsReview.value = true;
      stopCountdown();
      paymentModalOpen.value = false;
    }
    if (pollStatus.value === "EXPIRED") {
      resetPaymentModal();
      return;
    }
    if (pollStatus.value === "CANCELLED") {
      resetPaymentModal();
      return;
    }
    pollError.value = "";
    pollRetryable.value = true;
    if (pollStatus.value === "PAID") {
      stopCountdown();
      stopPolling();
      paymentModalOpen.value = true;
      paymentSucceeded.value = true;
      pendingPayment.value = null;
      paymentNeedsReview.value = false;
      void load();
      if (successCloseTimer) clearTimeout(successCloseTimer);
      successCloseTimer = setTimeout(resetPaymentModal, 3000);
      return;
    }

  } catch (err) {
    if (!paymentTracking.value || md5Hash.value !== paymentHash) return;
    const responseData = err.response?.data;
    pollRetryable.value = responseData?.retryable !== false;
    if (responseData?.code === "BAKONG_DAILY_LIMIT_EXCEEDED") {
      bakongDailyLimitReached.value = true;
      scheduleDailyLimitRetry(responseData.retryAt);
    }
    pollError.value = paymentStatusErrorKeys[responseData?.code] ? responseData.code : "UNKNOWN";
    if (bakongDailyLimitReached.value) stopPolling();
  }

  if (!paymentTracking.value || md5Hash.value !== paymentHash) return;
  if (
    !bakongDailyLimitReached.value &&
    paymentTracking.value &&
    (pollStatus.value === "UNPAID" ||
      pollStatus.value === "REVIEW" ||
      (pollStatus.value === "EXPIRED" && countdownSeconds.value === 0) ||
      (pollError.value && pollRetryable.value))
  ) {
    const delay =
      pollStatus.value === "EXPIRED" || pollStatus.value === "REVIEW"
        ? 60000
        : pollError.value
          ? 30000
          : 15000;
    pollTimer = setTimeout(checkPaymentStatus, delay);
  }
}

async function cancelPendingCheckout() {
  const pending = pendingPayment.value;
  if (!pending?.bakong_md5 || cancellingCheckout.value) return;
  cancellingCheckout.value = true;
  checkoutCancelError.value = "";
  checkoutCancelledMessage.value = "";
  try {
    const response = await axios.post(
      `${API_BASE}/api/subscriptions/cancel/${encodeURIComponent(pending.bakong_md5)}`,
      {},
      { headers: authHeaders() },
    );
    if (response.data.status === "CANCELLED") {
      pendingPayment.value = null;
      if (md5Hash.value === pending.bakong_md5) resetPaymentModal();
      showCancelledNotice(
        i18n.t.sub_cancelled_qr_warning,
        response.data.paymentStillPossibleUntil,
      );
      await load();
    } else {
      checkoutCancelError.value = i18n.t.sub_cancel_error;
    }
  } catch (err) {
    checkoutCancelError.value = getApiErrorMessage(err, i18n.t.sub_cancel_error);
  } finally {
    cancellingCheckout.value = false;
  }
}

function startPolling() {
  stopPolling();
  void checkPaymentStatus();
}

function checkPaymentAgain() {
  if (!paymentTracking.value) return;
  clearDailyLimitRetry();
  stopPolling();
  bakongDailyLimitReached.value = false;
  pollError.value = "";
  pollRetryable.value = true;
  void checkPaymentStatus();
}

function resumePendingPayment(subscription) {
  if (
    !["pending", "expired", "cancelled", "review"].includes(subscription?.status) ||
    subscription.expires_at ||
    !subscription.bakong_md5 ||
    paymentTracking.value
  ) {
    return;
  }

  const createdAt = new Date(subscription.created_at).getTime();
  expiresAt.value = Number.isFinite(createdAt)
    ? new Date(createdAt + PAYMENT_TTL_MS).toISOString()
    : "";
  paymentTracking.value = true;
  paymentModalOpen.value = false;
  md5Hash.value = subscription.bakong_md5;
  amount.value = Number(subscription.amount) || 0;
  currency.value = subscription.currency || "USD";
  pollStatus.value = "UNPAID";
  paymentSucceeded.value = false;
  qrExpired.value = false;
  pollError.value = "";
  pollRetryable.value = true;
  startCountdown();
  startPolling();
}

function stopPolling() {
  if (pollTimer) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
}

function updateCountdown() {
  const expires = new Date(expiresAt.value).getTime();
  if (!Number.isFinite(expires)) {
    countdownSeconds.value = 0;
    return;
  }

  countdownSeconds.value = Math.max(0, Math.ceil((expires - Date.now()) / 1000));
  if (countdownSeconds.value === 0) {
    qrExpired.value = true;
    paymentModalOpen.value = false;
    dismissCancelledNotice();
    stopCountdown();
    void checkPaymentStatus();
  }
}

function startCountdown() {
  stopCountdown();
  updateCountdown();
  if (countdownSeconds.value > 0) {
    countdownTimer = setInterval(updateCountdown, 1000);
  }
}

function stopCountdown() {
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

async function downloadPaymentQr() {
  if (!qrBoxElement.value || !qrImg.value || qrExpired.value || qrDownloadLoading.value) return;

  qrDownloadLoading.value = true;
  qrDownloadError.value = "";
  try {
    const { default: html2canvas } = await import("html2canvas");
    const scale = 2;
    const cardCanvas = await html2canvas(qrBoxElement.value, {
      backgroundColor: null,
      scale,
      ignoreElements: (element) =>
        element.matches(
          ".modal-close, .qr-countdown, .download-qr-btn, .qr-download-error, .payment-status, .payment-poll-feedback",
        ),
    });
    if (qrExpired.value) return;

    const padding = 24 * scale;
    const canvas = document.createElement("canvas");
    canvas.width = cardCanvas.width + padding * 2;
    canvas.height = cardCanvas.height + padding * 2;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare the payment QR image");
    context.fillStyle = "#f3f4f6";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(cardCanvas, padding, padding);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Could not encode payment QR card");
    if (qrExpired.value) return;

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "subscription-payment-qr.png";
    link.style.display = "none";
    qrBoxElement.value.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (err) {
    console.error("Failed to download payment QR card:", err);
    qrDownloadError.value = i18n.t.sub_qr_download_error;
  } finally {
    qrDownloadLoading.value = false;
  }
}

async function closeQr() {
  paymentModalOpen.value = false;
}

function resetPaymentModal() {
  clearDailyLimitRetry();
  stopPolling();
  stopCountdown();
  if (successCloseTimer) {
    clearTimeout(successCloseTimer);
    successCloseTimer = null;
  }
  paymentModalOpen.value = false;
  paymentTracking.value = false;
  qrImg.value = "";
  currency.value = "USD";
  merchantName.value = "Digital Menu";
  md5Hash.value = "";
  expiresAt.value = "";
  paymentSucceeded.value = false;
  qrExpired.value = false;
  pollError.value = "";
  bakongDailyLimitReached.value = false;
  dismissCancelledNotice();
}

onMounted(() => {
  theme.load();
  load();
});
onUnmounted(() => {
  clearDailyLimitRetry();
  stopPolling();
  stopCountdown();
  if (cancelledNoticeTimer) clearTimeout(cancelledNoticeTimer);
  if (successCloseTimer) clearTimeout(successCloseTimer);
});
</script>

<style scoped>
.sub-page {
  min-height: 100vh;
  color: var(--text, #17251d);
  padding: 32px 0 32px;
}

.sub-page.has-feature-header {
  padding-top: 0;
  background: #f8fafc;
}

.subscription-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 72px;
  padding: 12px clamp(20px, 2.2vw, 32px);
  border-bottom: 2px solid #f4d0bd;
  background: #f8fafc;
  margin-bottom: 25px;
}

.subscription-topbar-title {
  display: flex;
  align-items: center;
  gap: 9px;
  color: #4a2b11;
  font-size: 25px;
  letter-spacing: -0.025em;
}

.subscription-topbar-title :deep(svg) {
  flex: 0 0 auto;
  color: #ed4d00;
}

.subscription-topbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.subscription-topbar-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  border: 1px solid #dfe6ef;
  border-radius: 50%;
  background: #fff;
  color: #172033;
  font: inherit;
  cursor: pointer;
}

.subscription-topbar-language {
  border-color: #ffd1b9;
  background: #fff9f5;
  color: #4a2b11;
  font-size: 11px;
  font-weight: 700;
}

.subscription-topbar-profile {
  border-color: #ed4d00;
  background: #ed4d00;
  color: #fff;
}

.subscription-topbar-actions :deep(.nb-btn) {
  width: 36px;
  height: 36px;
  min-width: 36px;
}

.sub-page.embedded {
  min-height: 0;
  padding: 10px 0px 0px;
  background: var(--surface-soft, #f7faf8);
}

@media (max-width: 600px) {
  .subscription-topbar {
    min-height: 64px;
    padding: 10px 14px;
  }

  .subscription-topbar-title {
    gap: 7px;
    font-size: 21px;
  }

  .subscription-topbar-actions {
    gap: 6px;
  }

  .subscription-topbar-button,
  .subscription-topbar-actions :deep(.nb-btn) {
    width: 34px;
    height: 34px;
    min-width: 34px;
    flex-basis: 34px;
  }
}

.page-header {
  position: relative;
  margin: 0 auto 32px;
  text-align: center;
}

.sub-lang-toggle {
  position: absolute;
  top: 0;
  right: 0;
  min-width: 44px;
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--border-green, var(--border, #d5ead9));
  border-radius: 999px;
  background: var(--surface, #fff);
  color: var(--primary-strong, var(--primary, #16803c));
  font: inherit;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
}

.sub-lang-toggle:hover {
  background: var(--surface-green, #eff8f0);
}

.eyebrow {
  margin: 0 0 8px;
  color: var(--primary-strong, var(--primary, #16803c));
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

h1 {
  margin: 0;
  color: var(--ink, var(--primary-dark, #123b25));
  font-size: clamp(32px, 5vw, 46px);
  letter-spacing: -0.04em;
}

.sub-lead {
  margin: 12px 0 0;
  color: var(--muted, #64736a);
  font-size: 16px;
}

.subscription-current-skeleton {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 57px;
  margin: 0 32px 24px;
  padding: 16px 20px;
  border: 1px solid var(--border-green, var(--border, #d5ead9));
  border-radius: 14px;
  background: var(--surface-green, #eff8f0);
}

.subscription-skeleton {
  display: block;
  border-radius: 6px;
  background: linear-gradient(90deg, #e8edf0 25%, #f5f7f8 37%, #e8edf0 63%);
  background-size: 400% 100%;
  animation: subscription-skeleton-shimmer 1.4s ease infinite;
}

.skeleton-current-label {
  width: 120px;
  height: 13px;
}

.skeleton-current-value {
  width: 96px;
  height: 18px;
}

.skeleton-current-expiry {
  width: 130px;
  height: 13px;
  margin-left: auto;
}

.subscription-plan-skeleton {
  min-height: 300px;
}

.skeleton-plan-title {
  width: 55%;
  height: 22px;
}

.skeleton-plan-price {
  width: 72%;
  height: 42px;
  margin: 18px 0 28px;
}

.skeleton-plan-feature {
  width: 100%;
  height: 14px;
  margin-bottom: 14px;
}

.skeleton-plan-feature-short {
  width: 68%;
}

.skeleton-plan-button {
  width: 100%;
  height: 44px;
  margin-top: auto;
  border-radius: 10px;
}

@keyframes subscription-skeleton-shimmer {
  to {
    background-position: -100% 0;
  }
}

.notice {
  margin: 0 32px 22px;
  padding: 13px 16px;
  border-radius: 12px;
}

.error-notice {
  color: #991b1b;
  background: #fef2f2;
}

.payment-review-notice {
  color: #854d0e;
  background: #fefce8;
}

.pending-payment-notice {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 12px;
  color: #14532d;
  background: #f0fdf4;
}

.payment-inline-retry {
  flex: 0 0 auto;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
}

.pending-payment-notice.has-error {
  color: #991b1b;
  background: #fef2f2;
}

.current-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin: 0 32px 24px;
  padding: 16px 20px;
  border: 1px solid var(--border-green, var(--border, #d5ead9));
  border-radius: 14px;
  background: var(--surface-green, #eff8f0);
}

@media (prefers-reduced-motion: reduce) {
  .subscription-skeleton {
    animation: none;
  }
}

.current-card > div {
  display: flex; 
  justify-content: center; 
  align-items: center;
  gap: 10px;
}

.current-label {
  color: var(--muted, #607466);
  font-size: 12px;
}

.current-card strong {
  color: var(--primary-dark, var(--ink, #14532d));
  font-size: 17px;
}

.usage-card {
  margin: 0 32px 24px;
  padding: 18px 20px;
  border: 1px solid var(--border, #e1e9e3);
  border-radius: 14px;
  background: var(--surface, #fff);
}

.usage-heading,
.usage-summary,
.usage-restaurant {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.usage-heading > div {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.usage-heading strong,
.usage-restaurant > strong {
  color: var(--primary-dark, var(--ink, #14532d));
}

.usage-timezone {
  color: var(--muted, #64736a);
  font-size: 12px;
}

.usage-summary {
  justify-content: flex-start;
  /* margin-top: 14px; */
}

.usage-stat {
  display: grid;
  gap: 4px;
  min-width: 130px;
}

.usage-stat span {
  color: var(--muted, #64736a);
  font-size: 12px;
}

.usage-stat strong {
  color: var(--text, #17251d);
  font-size: 15px;
}

.usage-restaurant {
  align-items: center;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid var(--border, #e1e9e3);
}

.status-pill {
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--surface-green, #dcfce7);
  color: var(--primary-dark, #166534);
  font-size: 12px;
  font-weight: 800;
  text-transform: capitalize;
}

.status-pill.pending {
  background: #fef3c7;
  color: #92400e;
}

.status-pill.expired,
.status-pill.cancelled {
  background: #fee2e2;
  color: #991b1b;
}

.expires {
  margin-left: auto;
  color: var(--muted, #64736a);
  font-size: 13px;
}

.plans-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: stretch;
  padding-left: 32px;
  padding-right: 32px;
  gap: 20px;
}

.plan-card {
  position: relative;
  display: flex;
  flex-direction: column;
  padding: 28px;
  border: 1px solid var(--border, #e1e9e3);
  border-radius: 18px;
  background: var(--surface, #fff);
  box-shadow: 0 5px 10px var(--primary-glow, rgb(22 53 34 / 5%));
}

.plan-card.featured {
  border: 2px solid var(--primary, #22a653);
  box-shadow: 0 10px 20px var(--primary-glow-strong, rgb(22 163 74 / 12%));
}

.popular-label {
  position: absolute;
  top: -13px;
  right: 20px;
  padding: 6px 11px;
  border-radius: 999px;
  background: var(--primary, #16803c);
  color: var(--on-primary, #fff);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.plan-card h2 {
  margin: 0;
  color: var(--primary-dark, var(--ink, #163d27));
  font-size: 20px;
}

.price {
  display: flex;
  align-items: baseline;
  gap: 7px;
  margin: 12px 0 22px;
  color: var(--muted, #708077);
  font-size: 13px;
}

.price strong {
  color: var(--primary-dark, var(--ink, #14532d));
  font-size: 35px;
  letter-spacing: -0.04em;
}

.plan-card ul {
  display: grid;
  gap: 12px;
  margin: 0 0 28px;
  padding: 0;
  list-style: none;
}

.plan-card li {
  color: var(--text, #44564a);
  font-size: 14px;
}

.plan-card li::before {
  margin-right: 9px;
  color: var(--primary, #16a34a);
  content: "✓";
  font-weight: 900;
}

.choose-btn,
.close-btn {
  width: 100%;
  padding: 5px 16px;
  margin-top: auto;
  border: 0;
  border-radius: 10px;
  background: var(--primary, #16803c);
  color: var(--on-primary, #fff);
  font: inherit;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.15s ease, transform 0.15s ease;
}

.choose-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 44px;
  min-height: 44px;
  flex-shrink: 0;
  white-space: nowrap;
  text-align: center;
  line-height: 1.2;
}

.choose-btn:hover:not(:disabled),
.close-btn:hover {
  transform: translateY(-1px);
  background: var(--primary-dark, #116b32);
}

.choose-btn.secondary {
  border: 1px solid var(--border-green, var(--border, #cfe0d3));
  background: var(--surface-green, #f4f8f5);
  color: var(--primary-dark, #205333);
}

.choose-btn:disabled {
  opacity: 0.58;
  cursor: not-allowed;
}

.qr-modal {
  position: fixed;
  z-index: 1000;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(0, 0, 0, 0.4);
}

.qr-box {
  position: relative;
  width: min(100%, 350px);
  overflow: hidden;
  padding: 0 0 14px;
  border-radius: 18px;
  background: var(--surface, #fff);
  text-align: center;
  box-shadow: 0 24px 70px rgb(0 0 0 / 24%);
}

.qr-box h2 {
  margin: 0;
  color: var(--ink, var(--primary-dark, #153c26));
  font-size: 23px;
}

.khqr-header {
  position: relative;
  display: grid;
  height: 50px;
  place-items: center;
  border-radius: 18px 18px 0 0;
  background: #d93639;
}

/* .khqr-header::after {
  position: absolute;
  right: 0;
  bottom: -17px;
  width: 0;
  height: 0;
  border-top: 17px solid #fff;
  border-left: 20px solid transparent;
  content: "";
} */

  .khqr-header::after {
    content: "";
    position: absolute;
    right: 0;
    bottom: -20px;
    border-top: 24px solid #d93639;
    border-left: 24px solid transparent;
  }

.khqr-logo {
  display: block;
  width: 74px;
  max-width: 70%;
  height: auto;
  filter: brightness(0) invert(1);
}

.payment-summary {
  padding: 16px 30px 17px;
  border-bottom: 2px dashed #d9d9d9;
  text-align: left;
}

.merchant-name {
  overflow: hidden;
  margin: 0 0 7px;
  color: #292929;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.03em;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}

.payment-summary h2 {
  color: #090909;
  font-size: 24px;
  line-height: 1;
}

.payment-summary h2 span {
  margin-left: 3px;
  color: #333;
  font-size: 12px;
  font-weight: 500;
}

.payment-success {
  position: relative;
  display: grid;
  min-height: 220px;
  align-content: center;
  justify-items: center;
  overflow: hidden;
  gap: 16px;
  padding: 44px 24px 28px;
}

.payment-success::before {
  position: absolute;
  top: 37px;
  left: 50%;
  width: 108px;
  height: 108px;
  border: 2px solid rgb(34 166 83 / 32%);
  border-radius: 50%;
  content: "";
  transform: translateX(-50%) scale(0.55);
  animation: success-ring 700ms ease-out both;
}

.celebration-piece {
  position: absolute;
  z-index: 1;
  top: -12px;
  left: var(--piece-left);
  width: 8px;
  height: 12px;
  border-radius: 2px;
  background: var(--piece-color);
  opacity: 0;
  pointer-events: none;
  animation: success-confetti var(--piece-duration) var(--piece-delay) ease-out both;
}

.celebration-piece:nth-of-type(3n) {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.success-icon {
  position: relative;
  z-index: 2;
  display: grid;
  width: 100px;
  height: 100px;
  place-items: center;
  border-radius: 50%;
  background: var(--surface-green, #dcfce7);
  color: var(--primary-dark, #15803d);
  font-size: 50px;
  font-weight: 800;
  animation: success-pop 650ms cubic-bezier(0.2, 1.6, 0.4, 1) both;
}

.payment-success h2 {
  position: relative;
  z-index: 2;
  animation: success-message 450ms 180ms ease-out both;
}

@keyframes success-pop {
  0% { opacity: 0; transform: scale(0.25) rotate(-18deg); }
  70% { opacity: 1; transform: scale(1.14) rotate(5deg); }
  100% { transform: scale(1) rotate(0); }
}

@keyframes success-ring {
  to { opacity: 0; transform: translateX(-50%) scale(1.45); }
}

@keyframes success-confetti {
  0% { opacity: 0; transform: translateY(0) rotate(0); }
  12% { opacity: 1; }
  100% {
    opacity: 0;
    transform: translateY(250px) rotate(var(--piece-rotation));
  }
}

@keyframes success-message {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

@media (prefers-reduced-motion: reduce) {
  .payment-success::before,
  .celebration-piece,
  .success-icon,
  .payment-success h2 {
    animation: none;
  }
}

.payment-instructions,
.expiry-note 
{
  color: var(--muted, #66756b);
  font-size: 13px;
  line-height: 1.5;
}

.payment-footer {
  display: flex;
  /* flex-wrap: wrap; */
  justify-content: space-between;
  gap: 12px;
  padding: 0 18px;
}

.qr-download-error {
  margin: 0 0 10px;
  color: #b91c1c;
  font-size: 12px;
}

.download-qr-btn {
  width: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 41.5px;
  padding: 6px 14px;
  margin: 0 0 12px;
  border: 1px solid #d93639;
  border-radius: 9px;
  background: #fff;
  color: #d93639;
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
}

/* .download-qr-btn.is-loading {
  width: 100%;
} */

.download-qr-btn:hover:not(:disabled) {
  background: #fff5f5;
}

.download-qr-btn:disabled {
  opacity: 0.58;
  cursor: not-allowed;
}

.payment-footer .payment-instructions {
  margin: 0 0 12px;
}

.payment-qr {
  display: block;
  width: min(100%, 200px);
  height: auto;
  margin: 0 auto;
}

.payment-qr-wrap {
  padding: 28px 20px 20px;
}

.qr-expired {
  display: grid;
  min-height: 232px;
  place-items: center;
  padding: 24px;
  color: var(--muted, #66756b);
  font-size: 14px;
  line-height: 1.5;
  text-align: center;
}

.payment-status {
  margin: 0 18px 12px;
  color: var(--muted, #66756b);
  font-size: 12px;
  text-align: center;
}

.payment-poll-feedback {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 18px 18px;
}

.payment-poll-feedback p {
  margin: 0;
  color: #b91c1c;
  font-size: 12px;
  text-align: center;
}

.payment-poll-feedback button {
  flex-shrink: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: #b91c1c;
  font: inherit;
  font-size: 12px;
  text-decoration: underline;
  cursor: pointer;
}

.modal-close {
  position: absolute;
  z-index: 1;
  top: 7px;
  right: 10px;
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 50%;
  display: flex;
  justify-content: center;
  align-items: center;
  background: transparent;
  color: #ffffff;
  font-size: 23px;
  cursor: pointer;
}

.status {
  margin: 12px 0 0;
  color: #a16207;
  font-size: 14px;
  font-weight: 800;
}

.status.paid {
  color: var(--primary-dark, #15803d);
}

.status.expired,
.status.cancelled {
  color: #b91c1c;
}

.expiry-note {
  margin: 0 0 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.expiry-note strong {
  min-width: 58px;
  color: var(--primary-strong, var(--primary));
  font-size: 16px;
  font-variant-numeric: tabular-nums;
}

.qr-countdown {
  width: 50%;
  margin: 0 0 10px;
  padding: 8px 10px;
  border-radius: 9px;
  background: #f1f5fc;
}

.close-btn {
  margin-top: 8px;
}


@media (max-width: 1100px) {
  .plans-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 1024px) {
  .current-card {
    margin-left: 24px;
    margin-right: 24px;
  }
  .subscription-current-skeleton, .notice {
    margin-left: 24px;
    margin-right: 24px;
  }
  .plans-grid {
    padding-left: 24px;
    padding-right: 24px;
  }
}

@media (max-width: 600px) {
  .plans-grid {
    grid-template-columns: 1fr;
    margin: 0 auto;
  }

  .plan-card {
    height: auto;
    min-height: 0;
  }
}

@media (max-width: 900px) {
  h1 {
    font-size: clamp(24px, 6vw, 32px);
  }

  .sub-lead {
    font-size: 14px;
  }

  .plan-card h2 {
    font-size: 18px;
  }

  .price strong {
    font-size: 34px;
  }

  .plan-card li {
    font-size: 13px;
  }

  .choose-btn,
  .close-btn {
    font-size: 12px;
  }

  .popular-label {
    font-size: 10px;
  }

  .current-card {
    margin-left: 14px;
    margin-right: 14px;
    flex-wrap: wrap;
  }
  .usage-card {
    margin-left: 14px;
    margin-right: 14px;
  }
  .subscription-current-skeleton, .notice {
    margin-left: 14px;
    margin-right: 14px;
  }
  .plans-grid {
    padding-left: 14px;
    padding-right: 14px;
  }
}

@media (max-width: 520px) {
  h1 {
    font-size: 24px;
  }

  .eyebrow {
    font-size: 10px;
  }

  .sub-lead {
    font-size: 13px;
  }

  .current-card strong {
    font-size: 15px;
  }
  .usage-heading,
  .usage-restaurant {
    align-items: flex-start;
    flex-direction: column;
  }
  .usage-summary {
    flex-wrap: wrap;
  }

  .qr-box h2 {
    font-size: 18px;
  }

  .qr-box .payment-summary h2 {
    font-size: 24px;
  }

  .payment-instructions,
  .expiry-note {
    font-size: 12px;
  }
}

@media (max-width:480px) {
  .current-card {
    margin-left: 10px;
    margin-right: 10px;
  }
  .usage-card {
    margin-left: 10px;
    margin-right: 10px;
  }
  .subscription-current-skeleton, .notice {
    margin-left: 10px;
    margin-right: 10px;
  }
  .plans-grid {
    padding-left: 10px;
    padding-right: 10px;
  }
}

@media (max-width: 380px) {
  h1 {
    font-size: 22px;
  }

  .sub-lead {
    font-size: 12px;
  }

  .plan-card h2 {
    font-size: 16px;
  }

  .price strong {
    font-size: 30px;
  }

  .plan-card li {
    font-size: 12px;
  }

  .choose-btn,
  .close-btn {
    font-size: 11px;
  }

  .current-card {
    margin-left: 6px;
    margin-right: 6px;
  }
  .subscription-current-skeleton, .notice {
    margin-left: 6px;
    margin-right: 6px;
  }
  .plans-grid {
    padding-left: 6px;
    padding-right: 6px;
  }
}
</style>
