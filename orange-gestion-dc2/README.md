# InfraWatch Angular application

See the [repository README](../README.md) for setup and verified build/test results, and the [internship added-value report](../docs/ADDED-VALUE.md) for the contribution, source map, and demonstration guide.

From this directory:

```bash
npm ci
npm start
npm test -- --watch=false
npm run build
```

The development server uses port **4200**, with the companion backend on **8086**. The default build configuration is **development**. The explicit production build currently exceeds configured bundle/style size budgets; see the repository README for details.
