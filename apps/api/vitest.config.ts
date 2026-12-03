import { defineConfig } from "vitest/config";
import swc from "unplugin-swc";

export default defineConfig({
  // NestJS relies on decorators + emitted metadata, which esbuild (vitest's default) does not produce.
  plugins: [
    swc.vite({
      jsc: {
        parser: { syntax: "typescript", decorators: true },
        transform: { legacyDecorator: true, decoratorMetadata: true },
        target: "es2022",
        keepClassNames: true,
      },
    }),
  ],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    testTimeout: 30000,
    // e2e tests (NestJS + PGlite) share process.env, so run them serially in one fork.
    pool: "forks",
    fileParallelism: false,
  },
});
