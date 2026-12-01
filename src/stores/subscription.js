import { defineStore } from "pinia";
import { computed, ref } from "vue";
import axios from "axios";
import { useAuthStore } from "@/stores/auth";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const CACHE_TTL_MS = 30 * 1000;

export const useSubscriptionStore = defineStore("subscription", () => {
  const auth = useAuthStore();
  const data = ref(null);
  const loading = ref(false);
  const error = ref(null);
  const loadedUserId = ref(null);
  const loadedAt = ref(0);

  const capabilities = computed(() => data.value?.capabilities || {});
  const usage = computed(() => data.value?.usage || null);
  const current = computed(() => data.value?.subscription || null);
  const upcoming = computed(() => data.value?.upcomingSubscription || null);

  function canAccess(feature) {
    if (!auth.isLoggedIn || loadedUserId.value !== auth.user?.id) return false;
    if (auth.isSuperAdmin) return true;
    return capabilities.value[feature] === true;
  }

  async function load(force = false) {
    const userId = auth.user?.id;
    if (!auth.isLoggedIn || !userId) {
      throw new Error("Sign in to load subscription access");
    }

    if (
      !force &&
      data.value &&
      loadedUserId.value === userId &&
      Date.now() - loadedAt.value < CACHE_TTL_MS
    ) {
      return data.value;
    }

    loading.value = true;
    error.value = null;
    try {
      const response = await axios.get(`${API_BASE_URL}/api/subscriptions/me`);
      data.value = response.data;
      loadedUserId.value = userId;
      loadedAt.value = Date.now();
      return data.value;
    } catch (requestError) {
      error.value = requestError;
      throw requestError;
    } finally {
      loading.value = false;
    }
  }

  function setData(value) {
    data.value = value;
    loadedUserId.value = auth.user?.id || null;
    loadedAt.value = Date.now();
  }

  function clear() {
    data.value = null;
    error.value = null;
    loadedUserId.value = null;
    loadedAt.value = 0;
  }

  return {
    capabilities,
    canAccess,
    clear,
    current,
    data,
    error,
    load,
    loading,
    setData,
    upcoming,
    usage,
  };
});
