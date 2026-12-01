// Category form + category delete confirm — moved verbatim out of
// AdminView.vue. Singleton state shared by AdminView's Esc handler,
// AdminCategoriesTab and the AdminCategoryFormModal.
import { ref } from "vue";
import { useFoodsStore } from "@/stores/foods";
import { useI18nStore } from "@/stores/i18n";
import { useAuthStore } from "@/stores/auth";

const foods = useFoodsStore();
const i18n = useI18nStore();
const auth = useAuthStore();

const showCatForm = ref(false);
const editingCat = ref(null);
const catSubmitting = ref(false);
const catSuccess = ref("");
const catErrors = ref("");
const catLabelKm = ref("");
const deletingCat = ref(null);
const deletingCatSubmitting = ref(false);
const catOrderSaving = ref(false);
let categoryOrderSnapshot = null;
let categoryOrderContext = null;
let categoryOrderRequestId = 0;

function beginCategoryReorder() {
  categoryOrderSnapshot = foods.categories.slice();
  categoryOrderContext = {
    restaurantId: Number(auth.restaurantId),
    menuId: Number(auth.currentMenuId) || null,
  };
}

async function saveCategoryOrder() {
  if (!categoryOrderSnapshot) return;
  const previousOrder = categoryOrderSnapshot;
  const context = categoryOrderContext;
  categoryOrderSnapshot = null;
  categoryOrderContext = null;

  const categoryIds = foods.categories.map((category) => Number(category.id));
  if (
    previousOrder.every(
      (category, index) => Number(category.id) === categoryIds[index],
    )
  ) {
    return;
  }

  const requestId = ++categoryOrderRequestId;
  catOrderSaving.value = true;
  try {
    await foods.reorderCategories(
      categoryIds,
      context.restaurantId,
      context.menuId,
    );
  } catch (err) {
    const sameContext =
      Number(auth.restaurantId) === context.restaurantId &&
      (Number(auth.currentMenuId) || null) === context.menuId;
    const currentById = new Map(
      foods.categories.map((category) => [Number(category.id), category]),
    );
    if (sameContext) {
      if (
        currentById.size === previousOrder.length &&
        previousOrder.every((category) =>
          currentById.has(Number(category.id)),
        )
      ) {
        foods.categories = previousOrder.map((category) =>
          currentById.get(Number(category.id)),
        );
      }
    } else {
      console.error("Could not save category order:", err);
    }
  } finally {
    if (requestId === categoryOrderRequestId) catOrderSaving.value = false;
  }
}

function resetCategoryOrderState() {
  categoryOrderRequestId++;
  categoryOrderSnapshot = null;
  categoryOrderContext = null;
  catOrderSaving.value = false;
}

function openCatForm(cat = null) {
  editingCat.value = cat;
  catSuccess.value = "";
  catErrors.value = "";
  catLabelKm.value = cat ? cat.label_km : "";
  showCatForm.value = true;
}
async function submitCategory() {
  catSuccess.value = "";
  catErrors.value = "";
  if (!catLabelKm.value.trim()) {
    catErrors.value = i18n.t.category_name_required;
    return;
  }
  catSubmitting.value = true;
  try {
    const data = { label_km: catLabelKm.value.trim() };
    if (editingCat.value) {
      await foods.updateCategory(editingCat.value.id, data);
      catSuccess.value = i18n.t.category_updated;
      setTimeout(() => {
        showCatForm.value = false;
        editingCat.value = null;
        catSuccess.value = "";
      }, 1200);
    } else {
      await foods.addCategory(data);
      catSuccess.value = i18n.t.category_created;
      catLabelKm.value = "";
      setTimeout(() => {
        catSuccess.value = "";
      }, 1500);
    }
  } catch (err) {
    catErrors.value =
      err.response?.data?.code === "DUPLICATE_CATEGORY"
        ? i18n.t.dup_category || "You already have a category with this name"
        : err.response?.data?.error || i18n.t.generic_error;
  } finally {
    catSubmitting.value = false;
  }
}
function confirmDelCat(cat) {
  deletingCat.value = cat;
}
async function doDeleteCat() {
  if (!deletingCat.value || deletingCatSubmitting.value) return;
  deletingCatSubmitting.value = true;
  try {
    await foods.deleteCategory(deletingCat.value.id);
    deletingCat.value = null;
  } catch (err) {
    alert(err.response?.data?.error || i18n.t.category_delete_failed);
  } finally {
    deletingCatSubmitting.value = false;
  }
}

export function useAdminCategories() {
  return {
    showCatForm,
    editingCat,
    catSubmitting,
    catSuccess,
    catErrors,
    catLabelKm,
    deletingCat,
    deletingCatSubmitting,
    catOrderSaving,
    openCatForm,
    submitCategory,
    confirmDelCat,
    doDeleteCat,
    beginCategoryReorder,
    saveCategoryOrder,
    resetCategoryOrderState,
  };
}
