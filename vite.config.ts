import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_AMAP_");
  if (
    mode === "personal" &&
    (![env.VITE_AMAP_KEY, env.VITE_AMAP_SECURITY_CODE].every((v) =>
      /^[a-f0-9]{32}$/i.test(v ?? ""),
    ) ||
      env.VITE_AMAP_SERVICE_HOST)
  )
    throw Error(
      "个人构建需要独立的 Web Key 和安全密钥，请检查 .env.personal.local",
    );
  return {
    plugins: [react(), tailwind()],
    resolve: {
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    build: { target: "chrome100" },
  };
});
