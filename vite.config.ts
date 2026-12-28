/// <reference types="vitest/config" />
import babel from "@rolldown/plugin-babel";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react({
      jsxImportSource: "@emotion/react",
    }),
    babel({
      plugins: ["./scripts/babel-plugin-jsx-source-location.cjs"],
    }),
  ],
  build: {
    chunkSizeWarningLimit: 6000,
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    css: true,
    // 测试发现范围：保留 Vitest 默认排除，另加本地未跟踪工作目录 .scratch
    // （其中的 *.test.ts 是调试草稿，不能进 pnpm test 门禁）。
    exclude: [
      "**/node_modules/**",
      "**/dist/**",
      "**/cypress/**",
      "**/.{idea,git,cache,output,temp}/**",
      "**/{karma,rollup,webpack,vite,vitest,jest,ava,babel,nyc,cypress,tsup,build,eslint,stylelint}.config.*",
      "**/.scratch/**",
    ],
    // Policy/timeline pages render data-dense DOM trees. The 5s Vitest default
    // leaves too little headroom on loaded CI runners, so the budget is widened.
    testTimeout: 20000,
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      // These are regression guards, not goals: the build fails if coverage drops below
      // them. Statements/lines/functions sit comfortably above 90. Branches do not, because
      // most of the remainder are environment guards (`typeof window === "undefined"`) and
      // defensive fallbacks for data fields that are always populated in the current
      // datasets — reaching 90% would mean deleting globals or mocking the data files.
      thresholds: {
        branches: 80,
        functions: 90,
        lines: 94,
        statements: 93,
      },
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/main.tsx",
        "src/vite-env.d.ts",
        "src/**/*.test.{ts,tsx}",
        "src/**/index.ts",
        "src/pages/ancient/china/runtime.ts",
        // WebGL scene builder: needs a real WebGL context, which jsdom does not
        // provide. Pure layout/geometry lives in rank-tree-layout.ts and is tested.
        "src/pages/ancient/china-ranks/rank-tree-scene.ts",
        // 官制立体树场景同为 WebGL 命令式对象；布局在 office-tree-layout.ts（已测）。
        "src/pages/ancient/china-qing-officials/office-tree-scene.ts",
        // Leaflet 场景：jsdom 无真实瓦片环境（getBoundingClientRect 全零、无网络）。
        // 纯几何/规格在 territory-overlays.ts（已测），页面测试 mock 本模块。
        "src/pages/ancient/china-territory/leaflet-scene.ts",
        // 霍去病旅程图层：命令式 Leaflet（停靠点/累计路线），同 leaflet-scene 口径，
        // 页面测试 vi.mock 本模块；停靠点数据不变量在 huo-qubing-journey-data.test.ts。
        "src/pages/ancient/china-territory/huo-qubing-journey-scene.ts",
        // 孙子兵法立体沙盘（博物馆式 3D 地形浮雕）需真实 WebGL；数据/几何由
        // tactical-scenes / board-geometry 测试守护，无 WebGL 时回落 SVG 平面图。
        "src/pages/ancient/china-sunzi/diorama-scene.ts",
      ],
    },
  },
});
