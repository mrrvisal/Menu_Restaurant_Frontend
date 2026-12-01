<template>
  <section class="pricing-section" id="pricing">
    <div class="pricing-inner">
      <div class="section-header">
        <span class="section-tag">{{ i18n.t.pricing }}</span>
        <h2 class="section-title">{{ i18n.t.lp_pricing_title }}</h2>
        <p class="section-text centered">
          {{ i18n.t.lp_pricing_lead }}
        </p>
      </div>

      <div v-if="loading" class="pricing-state" role="status">
        {{ i18n.t.sub_loading }}
      </div>
      <p v-else-if="loadError" class="pricing-state pricing-error" role="alert">
        {{ i18n.t.sub_load_error }}
      </p>
      <div v-else class="pricing-grid">
        <div
          v-for="plan in plans"
          :key="plan.id"
          class="pricing-card"
          :class="{ featured: plan.recommended }"
        >
          <div class="plan-badge" v-if="plan.recommended">{{ i18n.t.lp_popular }}</div>
          <h3 class="plan-name">{{ i18n.t[`sub_plan_${plan.id}`] }}</h3>
          <div class="plan-price">
            <span class="currency">{{ plan.currency || "USD" }}</span>
            <span class="amount">{{ formatPrice(plan.price) }}</span>
            <span class="period" v-if="plan.periodDays > 0">/ {{ plan.periodDays }} {{ i18n.t.sub_days }}</span>
            <span class="period" v-else>{{ i18n.t.sub_forever }}</span>
          </div>
          <ul class="plan-features">
            <li v-for="f in plan.features" :key="f">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="3"
                stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              {{ featureName(plan.id, f) }}
            </li>
          </ul>
          <router-link
            :to="plan.price === 0 ? '/register' : '/register'"
            class="plan-btn"
            :class="{ primary: plan.id !== 'free' }"
          >
            {{ plan.price === 0 ? i18n.t.lp_get_started_free : i18n.t.lp_choose_plan }}
          </router-link>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { onMounted, ref } from "vue";
import axios from "axios";
import { useI18nStore } from "@/stores/i18n";

const i18n = useI18nStore();
const API_BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const plans = ref([]);
const loading = ref(true);
const loadError = ref(false);

async function loadPlans() {
  try {
    const response = await axios.get(`${API_BASE_URL}/api/subscriptions/plans`);
    if (!Array.isArray(response.data)) throw new Error("Invalid plan catalog response");
    plans.value = response.data;
  } catch (error) {
    console.error("Could not load public subscription plans:", error.message);
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}

function formatPrice(value) {
  return Number(value).toFixed(2);
}

function featureName(planId, feature) {
  const featureMap = i18n.t[`sub_feature_${planId}`];
  if (i18n.locale === "km" && Array.isArray(featureMap)) {
    return featureMap.find((item) => item.en === feature)?.km || feature;
  }
  return feature;
}

onMounted(loadPlans);
</script>

<style scoped>
.pricing-section {
  padding: 80px 24px;
  background: rgba(240, 253, 244, 0.45);
}
.pricing-inner {
  width: min(1180px, 100%);
  margin: 0 auto;
}
.pricing-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
}
.pricing-state {
  padding: 28px;
  color: var(--muted, #607466);
  text-align: center;
}
.pricing-error {
  color: var(--danger, #991b1b);
}
.pricing-card {
  position: relative;
  background: #fff;
  border-radius: 20px;
  padding: 32px 28px;
  border: 1px solid rgba(0, 0, 0, 0.06);
  box-shadow: 0 4px 16px rgba(20, 83, 45, 0.06);
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.pricing-card.featured {
  border: 2px solid #22c55e;
  box-shadow: 0 12px 32px rgba(34, 197, 94, 0.18);
  transform: translateY(-8px);
}
.plan-badge {
  position: absolute;
  top: -12px;
  right: 20px;
  background: #22c55e;
  color: #fff;
  font-size: 11px;
  font-weight: 800;
  padding: 4px 12px;
  border-radius: 999px;
}
.plan-name {
  margin: 0;
  font-size: 20px;
  font-weight: 900;
  color: #14532d;
}
.plan-price {
  display: flex;
  align-items: baseline;
  gap: 2px;
}
.currency {
  font-size: 20px;
  font-weight: 800;
  color: #14532d;
}
.amount {
  font-size: 44px;
  font-weight: 900;
  color: #14532d;
  line-height: 1;
}
.period {
  font-size: 13px;
  color: #6b7280;
  margin-left: 6px;
}
.plan-features {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex: 1;
}
.plan-features li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: #374151;
}
.plan-btn {
  display: block;
  text-align: center;
  padding: 12px;
  border-radius: 12px;
  border: 1.5px solid #d1d5db;
  background: #fff;
  color: #166534;
  font-weight: 800;
  text-decoration: none;
  transition: all 0.2s;
}
.plan-btn.primary {
  background: #15803d;
  color: #fff;
  border-color: #15803d;
}
.plan-btn:hover {
  transform: translateY(-2px);
}
@media (max-width: 820px) {
  .pricing-grid {
    grid-template-columns: 1fr;
  }
  .pricing-card.featured {
    transform: none;
  }
}
</style>
