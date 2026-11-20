import coreWebVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = [
  { ignores: ["node_modules/**", ".next/**", "out/**"] },
  ...coreWebVitals,
  {
    rules: {
      // New-in-eslint-config-next@16 rules flagging pre-existing src patterns —
      // out of plan 023 scope (api.ts redirect plumbing is pinned by vitest tests;
      // auth-context mount-fetch is intentional). Revisit in follow-up plans.
      "@next/next/no-location-assign-relative-destination": "off",
      "react-hooks/set-state-in-effect": "off",
    },
  },
];

export default eslintConfig;
