<template>
  <section class="support-center" :class="{ 'owner-support': !isAdmin }">
    <p v-if="error" class="support-error" role="alert">{{ error }}</p>
    <p v-if="notice" class="support-notice" role="status">{{ notice }}</p>

    <form v-if="!isAdmin" class="ticket-form" @submit.prevent="submitTicket">
      <h3>{{ t.support_new_ticket }}</h3>
      <div class="form-grid">
        <label>
          <span>{{ t.support_subject }}</span>
          <input v-model.trim="form.subject" maxlength="150" required />
        </label>
        <label>
          <span>{{ t.support_category }}</span>
          <AppSelect v-model="form.category" block size="md" variant="teal" :label="t.support_category"
            :options="categories" />
        </label>
        <label>
          <span>{{ t.restaurant }}</span>
          <AppSelect v-model="form.restaurantId" block size="md" variant="teal" :label="t.restaurant"
            :options="restaurantOptions" :placeholder="t.support_no_restaurant" />
        </label>
        <label>
          <span>{{ t.support_priority }}</span>
          <AppSelect v-model="form.priority" block size="md" variant="teal" :label="t.support_priority"
            :options="ownerPriorityOptions" />
        </label>
      </div>
      <label class="message-field">
        <span>{{ t.support_message }}</span>
        <textarea v-model.trim="form.message" maxlength="5000" rows="5" required></textarea>
      </label>
      <button class="support-submit" type="submit" :disabled="submitting">
        <ButtonLoader v-if="submitting" :text="t.loading" />
        <span v-else>{{ t.support_submit }}</span>
      </button>
    </form>

    <section class="ticket-panel">
      <header class="ticket-panel-head">
        <span class="ticket-panel-title">
          <AppIcon name="headset" :size="16" /> {{ t.support_title }}
        </span>
        <div v-if="isAdmin" class="admin-filters tab-bar">
          <label class="search-box">
            <AppIcon name="search" :size="14" />
            <input v-model="search" class="search-input" :placeholder="t.search"
              @keyup.enter="page = 1; loadTickets()" />
          </label>
          <AppSelect v-model="status" size="sm" variant="teal" min-width="110px" :label="t.support_status"
            :options="statusOptions" @update:model-value="page = 1; loadTickets()" />
          <button class="export-btn" type="button" :disabled="exporting || loading" @click="exportTickets">
            <ButtonLoader v-if="exporting" :text="t.loading" />
            <template v-else><AppIcon name="download" :size="14" /> {{ t.export_csv }}</template>
          </button>
        </div>
        <span class="panel-count">{{ ticketCount }}</span>
      </header>

      <div v-if="loading && !tickets.length" class="ticket-empty loading-state">{{ t.loading }}</div>
      <div v-else-if="!tickets.length && !loadFailed" class="ticket-empty empty-state">
        <span class="empty-icon"><AppIcon name="headset" :size="26" /></span>
        <p>{{ t.support_empty }}</p>
      </div>
      <div v-else class="ticket-list">
        <article v-for="ticket in tickets" :key="ticket.id" class="ticket-card">
          <div class="ticket-top">
            <div>
              <h3>#{{ ticket.id }} · {{ ticket.subject }}</h3>
              <p class="ticket-meta">
                {{ isAdmin ? (ticket.fullName || ticket.email || t.unknown) : "" }}
                <!-- <span v-if="ticket.restaurantName || ticket.restaurantId">  {{ ticket.restaurantName || `#${ticket.restaurantId}` }}</span> -->
                {{ formatDate(ticket.createdAt) }}
              </p>
            </div>
            <span class="ticket-status" :class="`status-${ticket.status}`">{{ statusLabel(ticket.status) }}</span>
          </div>
          <p class="ticket-message">{{ ticket.message }}</p>

          <div v-if="isAdmin" class="ticket-admin-controls">
            <label>
              <span>{{ t.support_status }}</span>
              <AppSelect v-model="drafts[ticket.id].status" block size="sm" variant="teal"
                :label="t.support_status" :options="statusOptions.slice(1)" />
            </label>
            <label>
              <span>{{ t.support_priority }}</span>
              <AppSelect v-model="drafts[ticket.id].priority" block size="sm" variant="teal"
                :label="t.support_priority" :options="adminPriorityOptions" />
            </label>
            <label class="internal-note">
              <span>{{ t.support_internal_note }}</span>
              <textarea v-model="drafts[ticket.id].internalNote" maxlength="5000" rows="2"></textarea>
            </label>
            <button type="button" :disabled="savingId === ticket.id" @click="saveTicket(ticket)">
              <ButtonLoader v-if="savingId === ticket.id" :text="t.loading" />
              <span v-else>{{ t.save }}</span>
            </button>
          </div>
          <p v-else class="ticket-category">{{ categoryLabel(ticket.category) }} · {{ priorityLabel(ticket.priority) }}</p>
        </article>
      </div>

      <footer v-if="totalPages > 1" class="ticket-pagination">
        <button type="button" :disabled="page <= 1 || loading" @click="page--; loadTickets()">{{ t.previous }}</button>
        <span>{{ page }} / {{ totalPages }}</span>
        <button type="button" :disabled="page >= totalPages || loading" @click="page++; loadTickets()">{{ t.next }}</button>
      </footer>
    </section>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { storeToRefs } from "pinia";
import AppIcon from "@/components/AppIcon.vue";
import AppSelect from "@/components/AppSelect.vue";
import ButtonLoader from "@/components/ButtonLoader.vue";
import { downloadCsv } from "@/utils/csvExport";
import { useAuthStore } from "@/stores/auth";
import { useI18nStore } from "@/stores/i18n";
import { useSupportTicketsApi } from "@/composables/useSupportTicketsApi";

const props = defineProps({
  admin: { type: Boolean, default: false },
  showHeading: { type: Boolean, default: true },
});
const emit = defineEmits(["updated"]);
const auth = useAuthStore();
const i18n = useI18nStore();
const { t } = storeToRefs(i18n);
const api = useSupportTicketsApi();
const isAdmin = computed(() => props.admin || auth.isSuperAdmin);
const tickets = ref([]);
const loading = ref(false);
const submitting = ref(false);
const exporting = ref(false);
const savingId = ref(null);
const error = ref("");
const notice = ref("");
const loadFailed = ref(false);
const page = ref(1);
const totalPages = ref(1);
const ticketCount = ref(0);
const status = ref("");
const search = ref("");
const drafts = reactive({});
const form = reactive({
  subject: "",
  category: "technical",
  restaurantId: "",
  priority: "normal",
  message: "",
});
let feedbackTimeout;

const categories = computed(() => [
  { value: "account", label: t.value.support_category_account },
  { value: "billing", label: t.value.support_category_billing },
  { value: "menu", label: t.value.support_category_menu },
  { value: "orders", label: t.value.support_category_orders },
  { value: "technical", label: t.value.support_category_technical },
  { value: "other", label: t.value.support_category_other },
]);
const restaurantOptions = computed(() =>
  auth.restaurants.map((restaurant) => ({
    value: restaurant.id,
    label: restaurant.name,
  })),
);
const ownerPriorityOptions = computed(() => [
  { value: "normal", label: t.value.support_priority_normal },
  { value: "high", label: t.value.support_priority_high },
]);
const adminPriorityOptions = computed(() => [
  { value: "low", label: t.value.support_priority_low },
  ...ownerPriorityOptions.value,
  { value: "urgent", label: t.value.support_priority_urgent },
]);
const statusOptions = computed(() => [
  { value: "", label: t.value.all },
  { value: "open", label: t.value.support_status_open },
  { value: "in_progress", label: t.value.support_status_in_progress },
  { value: "resolved", label: t.value.support_status_resolved },
]);
const exportColumns = computed(() => [
  { key: "id", label: t.value.id },
  { key: "fullName", label: t.value.full_name },
  { key: "email", label: t.value.email },
  { key: "restaurantName", label: t.value.restaurant },
  { key: "subject", label: t.value.support_subject },
  { key: "category", label: t.value.support_category },
  { key: "priority", label: t.value.support_priority },
  { key: "status", label: t.value.support_status },
  { key: "message", label: t.value.support_message },
  { key: "internalNote", label: t.value.support_internal_note },
  { key: "createdAt", label: t.value.created_at },
]);

function statusLabel(value) {
  return ({
    open: t.value.support_status_open,
    in_progress: t.value.support_status_in_progress,
    resolved: t.value.support_status_resolved,
  })[value] || value;
}

function categoryLabel(value) {
  return categories.value.find((item) => item.value === value)?.label || value;
}

function priorityLabel(value) {
  return ({
    low: t.value.support_priority_low,
    normal: t.value.support_priority_normal,
    high: t.value.support_priority_high,
    urgent: t.value.support_priority_urgent,
  })[value] || value;
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

function clearFeedback() {
  if (feedbackTimeout !== undefined) clearTimeout(feedbackTimeout);
  feedbackTimeout = undefined;
  error.value = "";
  notice.value = "";
}

function showFeedback(message, type) {
  clearFeedback();
  if (type === "error") error.value = message;
  else notice.value = message;
  feedbackTimeout = setTimeout(clearFeedback, 4000);
}

async function loadTickets() {
  loading.value = true;
  clearFeedback();
  loadFailed.value = false;
  try {
    const result = isAdmin.value
      ? await api.fetchAdminTickets({ page: page.value, limit: 20, status: status.value, search: search.value.trim() })
      : await api.fetchOwnerTickets({ page: page.value, limit: 20 });
    tickets.value = result.tickets || [];
    ticketCount.value = Number(result.pagination?.total ?? tickets.value.length) || 0;
    totalPages.value = Math.max(1, result.pagination?.totalPages || 1);
    for (const ticket of tickets.value) {
      drafts[ticket.id] = {
        status: ticket.status,
        priority: ticket.priority,
        internalNote: ticket.internalNote || "",
      };
    }
  } catch (err) {
    loadFailed.value = true;
    showFeedback(err.response?.data?.error || t.value.support_load_error, "error");
  } finally {
    loading.value = false;
  }
}

async function exportTickets() {
  exporting.value = true;
  clearFeedback();
  try {
    const filters = { status: status.value, search: search.value.trim(), limit: 100 };
    const firstPage = await api.fetchAdminTickets({ ...filters, page: 1 });
    const rows = [...(firstPage.tickets || [])];
    const totalPages = Math.max(1, firstPage.pagination?.totalPages || 1);
    for (let currentPage = 2; currentPage <= totalPages; currentPage += 1) {
      const result = await api.fetchAdminTickets({ ...filters, page: currentPage });
      rows.push(...(result.tickets || []));
    }
    downloadCsv(rows, exportColumns.value, "support-tickets.csv");
  } catch (err) {
    showFeedback(err.response?.data?.error || t.value.support_load_error, "error");
  } finally {
    exporting.value = false;
  }
}

async function submitTicket() {
  submitting.value = true;
  clearFeedback();
  try {
    await api.createTicket({
      ...form,
      restaurantId: form.restaurantId || null,
    });
    form.subject = "";
    form.message = "";
    form.restaurantId = "";
    page.value = 1;
    await loadTickets();
    if (!loadFailed.value) showFeedback(t.value.support_submitted, "success");
  } catch (err) {
    showFeedback(err.response?.data?.error || t.value.support_submit_error, "error");
  } finally {
    submitting.value = false;
  }
}

async function saveTicket(ticket) {
  savingId.value = ticket.id;
  clearFeedback();
  try {
    await api.updateTicket(ticket.id, drafts[ticket.id]);
    emit("updated");
    await loadTickets();
    if (!loadFailed.value) showFeedback(t.value.support_saved, "success");
  } catch (err) {
    showFeedback(err.response?.data?.error || t.value.support_save_error, "error");
  } finally {
    savingId.value = null;
  }
}

onMounted(loadTickets);
onBeforeUnmount(() => clearTimeout(feedbackTimeout));
</script>

<style scoped>
.support-center {
  --support-primary: var(--primary, #0f766e);
  --support-primary-strong: var(--primary-strong, var(--support-primary));
  --support-surface: var(--surface, #fff);
  --support-surface-tint: var(--surface-green, color-mix(in srgb, var(--support-primary) 6%, #fff));
  --support-border: var(--border, #e2e8f0);
  --support-text: var(--text, #172b26);
  --support-muted: var(--muted, #64736e);
  display: grid;
  gap: 18px;
  min-width: 0;
  color: var(--support-text);
}

.support-center.owner-support { margin-left: 32px; margin-right: 32px; }
.support-heading { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
.support-heading h2 { margin: 0; font-size: 21px; color: var(--support-text); }
.support-heading p { margin: 6px 0 0; color: var(--support-muted); font-size: 13px; }
.ticket-panel {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--support-border);
  border-radius: 18px;
  background: var(--support-surface);
  box-shadow: 0 2px 12px rgba(0, 0, 0, .04);
}
.ticket-panel-head {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 68px;
  padding: 14px 20px;
  border-bottom: 1px solid var(--support-border);
  background: var(--surface-soft, color-mix(in srgb, var(--support-primary) 4%, var(--support-surface)));
}
.ticket-panel-title {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  color: var(--support-text);
  font-family: "Hanuman", serif;
  font-size: 14.5px;
  font-weight: 700;
  white-space: nowrap;
}
.ticket-panel-title :deep(svg) { color: var(--support-primary-strong); }
.panel-count {
  flex: 0 0 auto;
  padding: 3px 12px;
  border: 1px solid var(--border-green, color-mix(in srgb, var(--support-primary) 24%, var(--support-border)));
  border-radius: 999px;
  background: var(--support-surface-tint);
  color: var(--support-primary-strong);
  font-size: 11.5px;
  font-weight: 700;
}
.support-refresh, .admin-filters button, .ticket-admin-controls button, .ticket-pagination button {
  border: 1px solid var(--support-border);
  border-radius: 9px;
  background: var(--support-surface);
  color: var(--support-primary-strong);
  padding: 9px 12px;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: border-color .15s ease, background-color .15s ease, color .15s ease, box-shadow .15s ease;
}
.support-refresh { display: inline-flex; gap: 7px; align-items: center; }
.support-refresh:hover, .admin-filters button:hover:not(:disabled), .ticket-admin-controls button:hover:not(:disabled),
.ticket-pagination button:hover:not(:disabled) {
  border-color: var(--support-primary-strong);
  background: var(--support-surface-tint);
}
.support-refresh:focus-visible, .admin-filters button:focus-visible, .support-submit:focus-visible,
.ticket-admin-controls button:focus-visible, .ticket-pagination button:focus-visible {
  outline: 2px solid var(--support-primary);
  outline-offset: 2px;
}
.support-refresh:disabled, button:disabled { opacity: .55; cursor: not-allowed; }
.support-error, .support-notice { margin: 0; padding: 10px 12px; border-radius: 9px; font-size: 13px; }
.support-error {
  border: 1px solid color-mix(in srgb, var(--red, #c62828) 25%, var(--support-border));
  background: color-mix(in srgb, var(--red, #c62828) 8%, var(--support-surface));
  color: var(--red-dark, #b71c1c);
}
.support-notice {
  border: 1px solid var(--border-green, color-mix(in srgb, var(--support-primary) 25%, var(--support-border)));
  background: var(--support-surface-tint);
  color: var(--support-primary-strong);
}
.ticket-form, .ticket-empty {
  border: 1px solid var(--support-border);
  border-radius: 14px;
  background: var(--support-surface);
}
.ticket-form { display: grid; gap: 14px; min-width: 0; padding: 18px; }
.ticket-form h3, .ticket-top h3 { margin: 0; color: var(--support-text); }
.ticket-form h3 { font-size: 16px; }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; align-items: start; }
.ticket-form label, .ticket-admin-controls label { display: grid; gap: 6px; min-width: 0; color: var(--support-muted); font-size: 12px; font-weight: 600; }
.ticket-form label :deep(.as-root), .ticket-admin-controls label :deep(.as-root) { width: 100%; }
.ticket-form input, .ticket-form textarea, .search-input, .ticket-admin-controls textarea {
  box-sizing: border-box;
  width: 100%;
  min-height: 40px;
  padding: 9px 10px;
  border: 1px solid var(--support-border);
  border-radius: 8px;
  background: var(--support-surface);
  color: var(--support-text);
  font: inherit;
  font-size: 13px;
  transition: border-color .15s ease, box-shadow .15s ease;
}
.ticket-form input::placeholder, .search-input::placeholder { color: var(--muted-light, #9ca3af); }
.ticket-form input:focus, .ticket-form textarea:focus, .search-box:focus-within, .ticket-admin-controls textarea:focus {
  border-color: var(--support-primary);
  outline: none;
  box-shadow: 0 0 0 3px var(--primary-glow, color-mix(in srgb, var(--support-primary) 18%, transparent));
}
.search-box {
  display: flex;
  flex: 1 1 210px;
  align-items: center;
  gap: 7px;
  min-width: 150px;
  padding: 0 10px;
  border: 1.5px solid var(--support-border);
  border-radius: 9px;
  background: var(--support-surface);
  color: var(--support-muted);
  transition: border-color .15s ease, box-shadow .15s ease;
}
.search-box :deep(svg) { flex: 0 0 auto; }
.search-input {
  min-width: 0;
  min-height: 36px;
  padding: 6px 0;
  border: 0;
  outline: 0;
  background: transparent;
  box-shadow: none !important;
}
.search-input:focus { border: 0 !important; }
.ticket-form textarea, .ticket-admin-controls textarea { resize: vertical; }
.message-field { display: grid; gap: 6px; color: var(--support-muted); font-size: 12px; font-weight: 600; }
.support-submit {
  justify-self: start;
  border: 1px solid var(--support-primary-strong);
  border-radius: 9px;
  background: var(--support-primary);
  color: var(--on-primary, #fff);
  padding: 10px 16px;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: background-color .15s ease, box-shadow .15s ease, transform .15s ease;
}
.support-submit:hover:not(:disabled) {
  background: var(--primary-dark, var(--support-primary-strong));
  box-shadow: 0 4px 14px var(--primary-glow, transparent);
  transform: translateY(-1px);
}
.support-submit:disabled { opacity: .6; cursor: not-allowed; }
.admin-filters {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 160px));
  flex: 0 1 auto;
  align-items: center;
  gap: 10px;
  min-width: 0;
  margin-left: auto;
}
.admin-filters :deep(.as-root) { width: 100%; min-width: 0; }
.admin-filters :deep(.as-control) { box-sizing: border-box; height: 40px; min-height: 40px; }
.admin-filters .search-box { box-sizing: border-box; width: 100%; height: 40px; min-width: 0; }
.export-btn {
  display: inline-flex;
  box-sizing: border-box;
  flex: 0 0 160px;
  width: 160px;
  height: 40px;
  align-items: center;
  justify-content: center;
  gap: 6px;
  white-space: nowrap;
}
.export-btn:hover:not(:disabled) { border-color: var(--support-primary); color: var(--support-text); }
.export-btn:disabled { opacity: .55; cursor: not-allowed; }
.ticket-list {
  display: flex;
  flex-direction: column;
  max-height: min(68vh, 760px);
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}
.ticket-card {
  display: grid;
  gap: 12px;
  min-width: 0;
  padding: 18px 20px;
  border-bottom: 1px solid var(--support-border);
  background: var(--support-surface);
  transition: background-color .15s ease;
}
.ticket-card:last-child { border-bottom: 0; }
.ticket-card:hover { background: var(--surface-soft, color-mix(in srgb, var(--support-primary) 3%, var(--support-surface))); }
.ticket-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; min-width: 0; }
.ticket-top h3 { font-size: 15px; }
.ticket-meta, .ticket-category { margin: 6px 0 0; color: var(--support-muted); font-size: 12px; }
.ticket-status {
  flex: 0 0 auto;
  border-radius: 999px;
  padding: 5px 9px;
  background: var(--support-surface-tint);
  color: var(--support-primary-strong);
  font-size: 11px;
  font-weight: 700;
}
.status-open { background: color-mix(in srgb, var(--support-primary) 8%, var(--support-surface)); color: var(--support-primary-strong); }
.status-in_progress { background: color-mix(in srgb, var(--support-primary) 16%, var(--support-surface)); color: var(--support-primary-strong); }
.status-resolved { background: var(--support-surface-tint); color: var(--support-primary-strong); }
.ticket-message { margin: 0; color: var(--support-text); font-size: 13px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
.ticket-admin-controls { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; padding-top: 12px; border-top: 1px solid var(--support-border); }
.ticket-admin-controls .internal-note { grid-column: 1 / -1; }
.ticket-admin-controls button { justify-self: start; }
.ticket-pagination { display: flex; justify-content: center; align-items: center; gap: 12px; color: var(--support-muted); font-size: 13px; }
.ticket-empty { padding: 30px; color: var(--support-muted); text-align: center; }
.ticket-panel .ticket-empty { border: 0; border-radius: 0; }
.ticket-empty.empty-state { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 44px 20px; }
.empty-icon { display: grid; place-items: center; width: 52px; height: 52px; border-radius: 50%; background: var(--support-surface-tint); color: var(--support-primary-strong); }
.empty-state p { margin: 0; max-width: 34ch; color: var(--support-muted); font-size: 14px; line-height: 1.7; }
.ticket-panel .ticket-pagination { padding: 12px 16px; border-top: 1px solid var(--support-border); }
@media (max-width: 1024px) {
  .support-center.owner-support { margin-left: 24px; margin-right: 24px; }
}
@media (max-width: 900px) {
  .support-center.owner-support { margin-left: 14px; margin-right: 14px; }
}
@media (max-width: 480px) {
  .support-center.owner-support { margin-left: 10px; margin-right: 10px; }
}
@media (max-width: 380px) {
  .support-center.owner-support { margin-left: 6px; margin-right: 6px; }
}
@media (max-width: 720px) {
  .support-heading { flex-direction: column; }
  .form-grid, .ticket-admin-controls { grid-template-columns: 1fr; }
  .ticket-admin-controls .internal-note { grid-column: auto; }
  .ticket-top { flex-wrap: wrap; }
}
@media (max-width: 900px) {
  .ticket-panel-head { flex-wrap: wrap; }
  .admin-filters { flex: 1 1 100%; order: 3; margin-left: 0; }
  .admin-filters { grid-template-columns: repeat(auto-fit, 160px); }
  .admin-filters .search-box { flex: 1 1 180px; }
  .ticket-panel-head > .panel-count { margin-left: auto; }
}
@media (max-width: 480px) {
  .ticket-panel-head { padding: 14px; }
  .ticket-panel-title { font-size: 13px; }
  .admin-filters { grid-template-columns: 160px; gap: 8px; }
  .admin-filters .search-box { flex: 1 1 100%; }
  .admin-filters :deep(.as-root) { flex: 1 1 130px; }
  .ticket-card { padding: 14px; }
  .ticket-admin-controls { grid-template-columns: 1fr; }
  .ticket-admin-controls .internal-note { grid-column: auto; }
}
</style>
