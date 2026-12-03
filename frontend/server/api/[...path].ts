import { allowedApi } from "../../shared/allowed";

const backend = () => (process.env.TQ_API ?? "http://127.0.0.1:8401").replace(/\/$/, "");

export default defineEventHandler((event) => {
  const path = event.path.replace(/^\/api/, "");
  if (!allowedApi(event.method, path)) {
    setResponseStatus(event, 404);
    return { detail: "Not found." };
  }
  return proxyRequest(event, `${backend()}/api${path}`);
});
