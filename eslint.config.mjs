import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const forbiddenPackages = {
  group: ["@kira-joo/*", "@skil-dev/*"],
  message: "LMS is standalone: private packages are not allowed (C-09). Copy/adapt the source instead.",
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "no-restricted-imports": ["error", { patterns: [forbiddenPackages] }],
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  {
    // Client-side code must never import server-only modules (ARCHITECTURE §2.2).
    files: [
      "src/components/**/*.{ts,tsx}",
      "src/features/*/components/**/*.{ts,tsx}",
      "src/features/*/hooks/**/*.{ts,tsx}",
      "src/features/*/client/**/*.{ts,tsx}",
      "src/features/*/*.schemas.ts",
      "src/features/*/*.types.ts",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            forbiddenPackages,
            {
              group: [
                "@/features/*/server/*",
                "@/lib/database/*",
                "@/lib/auth/*",
                "@/lib/http/*",
                "@/lib/email/*",
                "@/lib/jobs/*",
                "typeorm",
                "pg",
              ],
              message: "Server-only module imported from client-side code (ARCHITECTURE §2.2).",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "coverage/**"]),
]);

export default eslintConfig;
