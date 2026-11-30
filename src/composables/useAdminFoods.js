// Foods grid + FoodFormModal state and actions — moved verbatim out of
// AdminView.vue. Singleton refs so AdminView (Esc handler) and
// AdminFoodsTab share the exact same state as before the split.
import { ref } from "vue";
import { useAuthStore } from "@/stores/auth";
import { useFoodsStore } from "@/stores/foods";

const auth = useAuthStore();
const foods = useFoodsStore();

export const curCat = ref("");
export const searchQ = ref("");
const showForm = ref(false);
const editingFood = ref(null);
const deletingFood = ref(null);
const deletingFoodSubmitting = ref(false);
export const transferSubmitting = ref(false);
export const selectedFoodIds = ref([]);
export const selectingFoods = ref(false);
export const transferringFoods = ref(false);
export const transferAction = ref("move");
export const transferRestaurantId = ref(null);
export const transferMenuId = ref(null);
export const foodOrderSaving = ref(false);
export const foodOrderError = ref("");
let foodOrderSnapshot = null;
let foodOrderContext = null;
let foodOrderRequestId = 0;

// ─── MENU HANDLING (one menu per restaurant) ───────────────
export const menuCreating = ref(false);

export async function load() {
  const params = {};
  if (auth.currentMenuId) params.menu_id = auth.currentMenuId;
  if (curCat.value) params.category = curCat.value;
  if (searchQ.value) params.search = searchQ.value;
  await foods.fetchFoods(params);
}

function beginFoodReorder(event) {
  const categoryId = Number(event?.item?.dataset?.foodCategory);
  if (!Number.isInteger(categoryId) || categoryId < 1) return;

  foodOrderSnapshot = foods.foods.slice();
  foodOrderContext = {
    restaurantId: Number(auth.restaurantId),
    menuId: Number(auth.currentMenuId) || null,
    filterCategoryId: Number(curCat.value) || null,
  };
  foodOrderError.value = "";
}

async function saveFoodOrder() {
  if (!foodOrderSnapshot) return;
  const previousOrder = foodOrderSnapshot;
  const context = foodOrderContext;
  foodOrderSnapshot = null;
  foodOrderContext = null;

  const previousOrderForScope = context.filterCategoryId
    ? previousOrder.filter(
        (food) => Number(food.category) === context.filterCategoryId,
      )
    : previousOrder;
  const currentOrderForScope = context.filterCategoryId
    ? foods.foods.filter(
        (food) => Number(food.category) === context.filterCategoryId,
      )
    : foods.foods;
  const foodIds = currentOrderForScope.map((food) => Number(food.id));
  if (
    previousOrderForScope.every(
      (food, index) => Number(food.id) === foodIds[index],
    )
  ) {
    return;
  }

  const requestId = ++foodOrderRequestId;
  foodOrderSaving.value = true;
  foodOrderError.value = "";
  try {
    await foods.reorderFoods(
      foodIds,
      context.restaurantId,
      context.menuId,
      context.filterCategoryId,
    );
  } catch (err) {
    const sameContext =
      Number(auth.restaurantId) === context.restaurantId &&
      (Number(auth.currentMenuId) || null) === context.menuId &&
      (Number(curCat.value) || null) === context.filterCategoryId;
    const currentById = new Map(
      foods.foods.map((food) => [Number(food.id), food]),
    );
    if (sameContext) {
      if (
        currentById.size === previousOrder.length &&
        previousOrder.every((food) => currentById.has(Number(food.id)))
      ) {
        foods.foods = previousOrder.map((food) =>
          currentById.get(Number(food.id)),
        );
      }
      foodOrderError.value = "food_order_failed";
    } else {
      console.error("Could not save food order:", err);
    }
  } finally {
    if (requestId === foodOrderRequestId) foodOrderSaving.value = false;
  }
}

function resetFoodOrderState() {
  foodOrderRequestId++;
  foodOrderSnapshot = null;
  foodOrderContext = null;
  foodOrderSaving.value = false;
  foodOrderError.value = "";
}

function openAdd() {
  editingFood.value = null;
  showForm.value = true;
}
function confirmDel(food) {
  deletingFood.value = food;
}
async function doDelete() {
  const ids = deletingFood.value?.ids || (deletingFood.value ? [deletingFood.value.id] : []);
  if (!ids.length || deletingFoodSubmitting.value) return;
  deletingFoodSubmitting.value = true;
  try {
    await (ids.length === 1 ? foods.deleteFood(ids[0]) : foods.deleteFoods(ids));
    selectedFoodIds.value = [];
    deletingFood.value = null;
  } catch (err) {
    console.error(
      "Delete food failed:",
      err?.response?.data?.error || err.message,
    );
  } finally {
    deletingFoodSubmitting.value = false;
  }
}

function toggleFoodSelection(id) {
  const numericId = Number(id);
  const index = selectedFoodIds.value.indexOf(numericId);
  if (index >= 0) selectedFoodIds.value.splice(index, 1);
  else selectedFoodIds.value.push(numericId);
}

function toggleSelectAll() {
  const visibleIds = foods.foods.map((food) => Number(food.id));
  selectedFoodIds.value = selectedFoodIds.value.length === visibleIds.length
    ? []
    : visibleIds;
}

function openTransfer(action) {
  if (!selectedFoodIds.value.length) return;
  transferAction.value = action;
  transferRestaurantId.value = auth.restaurants.find((restaurant) => restaurant.id !== auth.restaurantId)?.id || null;
  transferMenuId.value = null;
  transferringFoods.value = true;
  destinationChanged();
}

async function destinationChanged() {
  transferMenuId.value = null;
  if (!transferRestaurantId.value) return;
  await foods.fetchMenus(transferRestaurantId.value);
}

async function doTransfer() {
  if (!selectedFoodIds.value.length || !transferRestaurantId.value || transferSubmitting.value) return;
  transferSubmitting.value = true;
  try {
    await foods.transferFoods(
      [...selectedFoodIds.value],
      transferAction.value,
      transferRestaurantId.value,
      transferMenuId.value,
    );
    selectedFoodIds.value = [];
    selectingFoods.value = false;
    transferringFoods.value = false;
  } finally {
    transferSubmitting.value = false;
  }
}

export function useAdminFoods() {
  return {
    curCat,
    searchQ,
    showForm,
    editingFood,
    deletingFood,
    deletingFoodSubmitting,
    menuCreating,
    selectedFoodIds,
    selectingFoods,
    transferringFoods,
    transferAction,
    transferRestaurantId,
    transferMenuId,
    transferSubmitting,
    foodOrderSaving,
    foodOrderError,
    load,
    beginFoodReorder,
    saveFoodOrder,
    resetFoodOrderState,
    openAdd,
    confirmDel,
    doDelete,
    toggleFoodSelection,
    toggleSelectAll,
    openTransfer,
    destinationChanged,
    doTransfer,
  };
}
