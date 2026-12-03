export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuth();
  try {
    await auth.load();
  } catch {
    return;
  }
  if (!auth.user.value) return navigateTo({ path: "/login", query: { next: to.fullPath } });
});
