import { defineStore } from "pinia";
import { ref, watch } from "vue";
import axios from "axios";
import { useAuthStore } from "./auth";

const API_BASE_URL = import.meta.env.VITE_API_URL;

export const useFoodsStore = defineStore("foods", () => {
  const auth = useAuthStore();
  const foods = ref([]);
  const categories = ref([]);
  const menus = ref([]);
  const menusLoading = ref(false);
  const categoriesLoading = ref(false);
  const loading = ref(false);
  const error = ref(null);
  let menusRequestId = 0;
  let categoriesRequestId = 0;
  let foodsRequestId = 0;

  // Clear in-memory food & category data when switching user or restaurant
  watch(
    () => [auth.user?.id, auth.restaurantId],
    () => {
      menusRequestId++;
      categoriesRequestId++;
      foodsRequestId++;
      foods.value = [];
      categories.value = [];
      menus.value = [];
      menusLoading.value = false;
      categoriesLoading.value = false;
      loading.value = false;
      error.value = null;
    },
  );

  function activeRestaurantId() {
    return auth.restaurantId;
  }

  // ─── MENUS ────────────────────────────────────────────────
  async function fetchMenus(restaurantId = null) {
    const id = restaurantId || activeRestaurantId();
    const requestId = ++menusRequestId;
    if (!id) {
      menus.value = [];
      menusLoading.value = false;
      return;
    }
    menusLoading.value = true;
    try {
      const res = await axios.get(`${API_BASE_URL}/api/menus`, {
        params: { restaurant_id: id },
      });
      if (
        requestId === menusRequestId &&
        Number(activeRestaurantId()) === Number(id)
      ) {
        menus.value = res.data;
      }
    } finally {
      if (requestId === menusRequestId) menusLoading.value = false;
    }
  }

  async function addMenu(name) {
    const id = activeRestaurantId();
    const res = await axios.post(`${API_BASE_URL}/api/menus`, {
      restaurant_id: id,
      name,
    });
    menus.value.push(res.data);
    return res.data;
  }

  async function updateMenu(id, name) {
    const res = await axios.patch(`${API_BASE_URL}/api/menus/${id}`, { name });
    const idx = menus.value.findIndex((m) => m.id === id);
    if (idx !== -1) menus.value[idx] = res.data;
    return res.data;
  }

  async function deleteMenu(id) {
    await axios.delete(`${API_BASE_URL}/api/menus/${id}`);
    menus.value = menus.value.filter((m) => m.id !== id);
    foods.value = foods.value.filter((f) => f.menu_id !== id);
    categories.value = categories.value.filter((c) => c.menu_id !== id);
  }

  // ─── CATEGORIES ───────────────────────────────────────────
  async function fetchCategories(params = {}, restaurantId = null) {
    const id = restaurantId || activeRestaurantId();
    const requestId = ++categoriesRequestId;
    if (!id) {
      categories.value = [];
      categoriesLoading.value = false;
      return;
    }
    categoriesLoading.value = true;
    try {
      const res = await axios.get(`${API_BASE_URL}/api/categories`, {
        params: { restaurant_id: id, ...params },
      });
      if (
        requestId === categoriesRequestId &&
        Number(activeRestaurantId()) === Number(id)
      ) {
        // Deduplicate categories by normalized name/label
        const seen = new Set();
        categories.value = (res.data || []).filter((cat) => {
          const key = String(cat.label_km || cat.label || cat.name || "")
            .trim()
            .toLowerCase();
          if (!key || seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      }
    } finally {
      if (requestId === categoriesRequestId) categoriesLoading.value = false;
    }
  }

  // ─── FOODS ────────────────────────────────────────────────
  async function fetchFoods(params = {}, restaurantId = null) {
    const id = restaurantId || activeRestaurantId();
    const requestId = ++foodsRequestId;
    if (!id) {
      foods.value = [];
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      const res = await axios.get(`${API_BASE_URL}/api/foods`, {
        params: { restaurant_id: id, ...params },
      });
      if (
        requestId === foodsRequestId &&
        Number(activeRestaurantId()) === Number(id)
      ) {
        // Map img to img_url for frontend compatibility
        foods.value = res.data.map((food) => ({
          ...food,
          img_url: food.img,
        }));
      }
    } catch (e) {
      if (requestId === foodsRequestId) error.value = e.message;
    } finally {
      if (requestId === foodsRequestId) loading.value = false;
    }
  }

  async function addFood(formData) {
    const id = activeRestaurantId();
    formData.append("restaurant_id", id);
    if (auth.currentMenuId) formData.append("menu_id", auth.currentMenuId);
    const res = await axios.post(`${API_BASE_URL}/api/foods`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    const newFood = { ...res.data, img_url: res.data.img };
    foods.value.push(newFood);
    return newFood;
  }

  async function updateFood(id, formData) {
    const res = await axios.patch(`${API_BASE_URL}/api/foods/${id}`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    const updatedFood = { ...res.data, img_url: res.data.img };
    const idx = foods.value.findIndex((f) => f.id === id);
    if (idx !== -1) foods.value[idx] = updatedFood;
    return updatedFood;
  }

  async function toggleStatus(id) {
    const res = await axios.patch(`${API_BASE_URL}/api/foods/${id}/status`);
    const idx = foods.value.findIndex((f) => f.id === id);
    if (idx !== -1) foods.value[idx].status = res.data.status;
  }

  async function reorderFoods(foodIds, restaurantId, menuId, categoryId = null) {
    const res = await axios.put(`${API_BASE_URL}/api/foods/reorder`, {
      restaurant_id: restaurantId,
      menu_id: menuId,
      category_id: categoryId,
      food_ids: foodIds,
    });
    return res.data;
  }

  async function addCategory(data) {
    const id = activeRestaurantId();
    const res = await axios.post(`${API_BASE_URL}/api/categories`, {
      restaurant_id: id,
      menu_id: auth.currentMenuId,
      ...data,
    });
    categories.value.push(res.data);
    return res.data;
  }

  async function reorderCategories(categoryIds, restaurantId, menuId = null) {
    const res = await axios.put(`${API_BASE_URL}/api/categories/reorder`, {
      restaurant_id: restaurantId,
      menu_id: menuId,
      category_ids: categoryIds,
    });
    return res.data;
  }

  async function updateCategory(id, data) {
    const res = await axios.patch(`${API_BASE_URL}/api/categories/${id}`, data);
    const idx = categories.value.findIndex((c) => c.id === id);
    if (idx !== -1) categories.value[idx] = res.data;
    return res.data;
  }

  async function deleteCategory(id) {
    await axios.delete(`${API_BASE_URL}/api/categories/${id}`);
    categories.value = categories.value.filter((c) => c.id !== id);
  }

  async function deleteFood(id) {
    await axios.delete(`${API_BASE_URL}/api/foods/${id}`);
    foods.value = foods.value.filter((f) => f.id !== id);
  }

  async function deleteFoods(ids) {
    await axios.post(`${API_BASE_URL}/api/foods/bulk-delete`, { ids });
    const selected = new Set(ids.map(Number));
    foods.value = foods.value.filter((f) => !selected.has(Number(f.id)));
  }

  async function transferFoods(ids, action, restaurantId, menuId = null) {
    const res = await axios.post(`${API_BASE_URL}/api/foods/bulk-transfer`, {
      ids,
      action,
      restaurant_id: restaurantId,
      menu_id: menuId,
    });
    if (action === "move") {
      const selected = new Set(ids.map(Number));
      foods.value = foods.value.filter((f) => !selected.has(Number(f.id)));
    }
    return res.data;
  }

  return {
    foods,
    categories,
    menus,
    menusLoading,
    categoriesLoading,
    loading,
    error,
    fetchCategories,
    fetchFoods,
    fetchMenus,
    addMenu,
    updateMenu,
    deleteMenu,
    addFood,
    updateFood,
    toggleStatus,
    reorderFoods,
    deleteFood,
    deleteFoods,
    transferFoods,
    addCategory,
    reorderCategories,
    updateCategory,
    deleteCategory,
  };
});
