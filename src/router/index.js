import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { useSubscriptionStore } from "@/stores/subscription";

const routes = [
  {
    path: "/",
    name: "Landing",
    component: () => import("@/views/LandingView.vue"),
  },
  {
    path: "/login",
    name: "Login",
    component: () => import("@/views/LoginView.vue"),
    meta: { guestOnly: true },
  },
  {
    path: "/login/super-admin",
    name: "SuperAdminLogin",
    component: () => import("@/views/SuperAdminLoginView.vue"),
    meta: { guestOnly: true },
  },
  {
    path: "/register",
    name: "Register",
    component: () => import("@/views/RegisterView.vue"),
  },
  {
    path: "/forgot-password",
    name: "ForgotPassword",
    component: () => import("@/views/ForgotPasswordView.vue"),
  },
  {
    path: "/reset-password",
    name: "ResetPassword",
    component: () => import("@/views/ResetPasswordView.vue"),
  },
  {
    path: "/verify-email",
    name: "VerifyEmail",
    component: () => import("@/views/VerifyEmailView.vue"),
  },
  {
    // Google OAuth landing pad (forwards ID token to opener or fallback)
    path: "/auth/google/callback",
    name: "GoogleAuthCallback",
    component: () => import("@/views/GoogleAuthCallback.vue"),
  },
  {
    path: "/subscription",
    name: "Subscription",
    component: () => import("@/views/SubscriptionView.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/menu",
    name: "MenuPublic",
    component: () => import("@/views/MenuView.vue"),
  },
  {
    path: "/menu/:slug",
    name: "MenuPublicSlug",
    component: () => import("@/views/MenuView.vue"),
  },
  {
    path: "/demo",
    name: "DemoMenu",
    component: () => import("@/views/DemoMenuView.vue"),
  },
  {
    path: "/dashboard",
    name: "Dashboard",
    component: () => import("@/views/AdminView.vue"),
    meta: { requiresAuth: true },
  },
  {
    // Menu Studio — generate the menu as a sized image / PDF
    path: "/menu-studio",
    name: "MenuStudio",
    component: () => import("@/views/MenuStudioView.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/admin",
    redirect: "/dashboard",
  },
  {
    // Kitchen Display System for kitchen screen
    path: "/kds",
    name: "Kds",
    component: () => import("@/views/KdsView.vue"),
    meta: { requiresAuth: true },
  },
  {
    // Guest order live status tracking
    path: "/track",
    name: "Track",
    component: () => import("@/views/TrackView.vue"),
  },
  {
    path: "/super-admin",
    name: "SuperAdmin",
    component: () => import("@/views/SuperAdminView.vue"),
    meta: { requiresAuth: true, requiresSuperAdmin: true },
  },
  {
    // 404 Not Found fallback
    path: "/:pathMatch(.*)*",
    name: "NotFound",
    component: () => import("@/views/NotFoundView.vue"),
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach(async (to, from, next) => {
  const auth = useAuthStore();

  if (to.meta.requiresAuth && !auth.isLoggedIn) {
    return next("/login");
  }

  // Signed-in users don't belong on the auth pages
  if (to.meta.guestOnly && auth.isLoggedIn) {
    return next(auth.isSuperAdmin ? "/super-admin" : "/dashboard");
  }

  // Block unverified users from accessing protected pages
  if (to.meta.requiresAuth && auth.isLoggedIn && !auth.isEmailVerified) {
    return next(
      `/verify-email?email=${encodeURIComponent(auth.user?.email || "")}`,
    );
  }

  if (to.meta.requiresSuperAdmin && !auth.isSuperAdmin) {
    return next("/admin");
  }

  if (to.name === "Kds" && !auth.isSuperAdmin) {
    const subscription = useSubscriptionStore();
    try {
      await subscription.load();
    } catch {
      return next({
        path: "/subscription",
        query: { feature: "kitchen_display" },
      });
    }
    if (!subscription.canAccess("kitchen_display")) {
      return next({
        path: "/subscription",
        query: { feature: "kitchen_display" },
      });
    }
  }

  next();
});

export default router;
