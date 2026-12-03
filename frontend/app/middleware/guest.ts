export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuth();
  try {
    await auth.load();
  } catch {
    return;
  }
  if (auth.user.value) {
    const next = safeNext(to.query.next);
    return navigateTo(next, { external: next.startsWith("/unknown") });
  }
});
