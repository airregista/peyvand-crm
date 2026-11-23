# Quickstart: 016-shadcn-charts-migration

## Verification Commands

1. **Verify No Emojis**:
   ```bash
   node frontend/scripts/scan-emojis.js
   ```

2. **Run Chart Tests**:
   ```bash
   npm --prefix frontend test frontend/src/components/charts/__tests__/chart-components.test.tsx
   ```

3. **Run All Frontend Tests**:
   ```bash
   npm --prefix frontend test
   ```

4. **Verify TypeScript & Linting**:
   ```bash
   npm --prefix frontend run typecheck
   npm --prefix frontend run lint
   ```
