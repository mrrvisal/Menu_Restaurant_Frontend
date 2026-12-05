<template>
  <RouterView />
</template>

<script setup>
import { onMounted } from "vue";
import { useAuthStore } from "@/stores/auth";
import { useBasicDevToolsGuard } from "@/composables/useBasicDevToolsGuard";

const auth = useAuthStore();
useBasicDevToolsGuard();

onMounted(() => {
  auth.restoreToken();
});
</script>
