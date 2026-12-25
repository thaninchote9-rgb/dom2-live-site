import nextCoreWebVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = [
  ...nextCoreWebVitals,
  {
    rules: {
      // The existing site intentionally uses plain anchors for its internal,
      // mostly static navigation. Converting those links is a separate UI task.
      "@next/next/no-html-link-for-pages": "off",
    },
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "public/studio/vision-*/**",
      "studio-art/*.cjs",
    ],
  },
];

export default eslintConfig;
