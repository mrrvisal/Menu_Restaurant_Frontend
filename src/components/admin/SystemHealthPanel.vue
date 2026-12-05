<template>
  <section class="health-panel">
    <p v-if="error" class="health-error" role="alert">{{ error }}</p>
    <div v-if="loading && !health" class="health-loading">{{ t.loading }}</div>
    <template v-else-if="health">
      <div class="health-summary" :class="`health-${health.status}`">
        <span>{{ t.health_overall }}</span>
        <strong>{{ health.status === "healthy" ? t.health_healthy : t.health_degraded }}</strong>
        <small>{{ t.health_uptime }}: {{ uptime }}</small>
      </div>
      <div class="health-checks">
        <article v-for="check in checks" :key="check.key" class="health-check">
          <div class="check-title">
            <h3>{{ check.label }}</h3>
            <span class="check-status" :class="`check-${check.status}`">{{ statusText(check.status) }}</span>
          </div>
          <p v-if="check.key === 'database' && check.latencyMs !== null">
            {{ t.health_latency }}: {{ check.latencyMs }} ms
          </p>
        </article>
      </div>
      <p class="health-timestamp">{{ t.health_checked_at }}: {{ checkedAt }}</p>
    </template>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import { storeToRefs } from "pinia";
import AppIcon from "@/components/AppIcon.vue";
import { useI18nStore } from "@/stores/i18n";
import { useSuperAdminApi } from "@/composables/useSuperAdminApi";

const i18n = useI18nStore();
const { t } = storeToRefs(i18n);
const api = useSuperAdminApi();
const health = ref(null);
const loading = ref(false);
const error = ref("");

const checks = computed(() => {
  const items = health.value?.checks || {};
  return [
    { key: "api", label: t.value.health_api, ...items.api },
    { key: "database", label: t.value.health_database, ...items.database },
    { key: "email", label: t.value.health_email, ...items.email },
    { key: "telegram", label: t.value.health_telegram, ...items.telegram },
  ];
});
const uptime = computed(() => {
  const seconds = health.value?.uptimeSeconds || 0;
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${days}d ${hours}h ${minutes}m`;
});
const checkedAt = computed(() => {
  if (!health.value?.checkedAt) return "—";
  return new Date(health.value.checkedAt).toLocaleString();
});

function statusText(status) {
  if (status === "healthy") return t.value.health_healthy;
  if (status === "configured") return t.value.health_configured;
  if (status === "not_configured") return t.value.health_not_configured;
  return t.value.health_unavailable;
}

async function loadHealth() {
  loading.value = true;
  error.value = "";
  try {
    health.value = await api.fetchHealth();
  } catch (err) {
    health.value = err.response?.data?.checks
      ? {
          ...err.response.data,
          status: err.response.data.status || "degraded",
        }
      : health.value;
    error.value = err.response?.data?.error || t.value.health_error;
  } finally {
    loading.value = false;
  }
}

onMounted(loadHealth);
</script>

<style scoped>
.health-panel { display: grid; gap: 16px; }
.health-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; }
.health-heading h2 { margin: 0; color: #172b26; font-size: 21px; }
.health-heading p { margin: 6px 0 0; color: #64736e; font-size: 13px; }
.health-heading button { display: inline-flex; align-items: center; gap: 7px; padding: 9px 12px; border: 1px solid #d5e0dc; border-radius: 9px; background: #fff; color: #205b4f; font: inherit; font-size: 13px; cursor: pointer; }
.health-heading button:disabled { opacity: .55; cursor: not-allowed; }
.health-error { margin: 0; padding: 10px 12px; border-radius: 9px; background: #fff1f0; color: #a12822; font-size: 13px; }
.health-loading { padding: 36px; border: 1px solid #e0e9e5; border-radius: 13px; color: #71807a; text-align: center; background: #fff; }
.health-summary { display: grid; grid-template-columns: 1fr auto; gap: 6px 14px; align-items: center; padding: 18px; border: 1px solid #bfe4cb; border-radius: 13px; background: #effaf2; color: #25643a; }
.health-degraded { border-color: #f0c4bd; background: #fff3f1; color: #9c3025; }
.health-summary strong { text-transform: capitalize; }
.health-summary small { grid-column: 1 / -1; opacity: .8; }
.health-checks { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.health-check { padding: 16px; border: 1px solid #e0e9e5; border-radius: 13px; background: #fff; }
.check-title { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.check-title h3 { margin: 0; color: #223b33; font-size: 14px; }
.check-status { border-radius: 999px; padding: 5px 9px; background: #edf4f1; color: #3b5f52; font-size: 11px; font-weight: 700; }
.check-healthy, .check-configured { background: #e8f7ed; color: #27713e; }
.check-unavailable { background: #fff0ef; color: #9c3025; }
.health-check p, .health-timestamp { margin: 10px 0 0; color: #71807a; font-size: 12px; }
.health-timestamp { margin: 0; }
@media (max-width: 600px) { .health-checks { grid-template-columns: 1fr; } }
</style>
