export default defineNuxtRouteMiddleware(async (to) => {
  if (to.path === "/setup") return;
  const status = await useSetup().load();
  if (status && !status.done) return navigateTo({ path: "/setup", query: { next: to.fullPath } });
});
