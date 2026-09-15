# InfraWatch — Frontend

Angular interface for InfraWatch, a data-center management application developed in the context of an internship at Orange Tunisie. It presents physical inventory, rack occupancy, dashboards, equipment forms, and power distribution configuration.

## Internship contribution

These changes add **electrical capacity visibility and guided power assignment**: rack source details, room/site summaries, data-quality indicators, and actionable AC/DC and capacity feedback during equipment assignment.

- [Added-value report: before/after behavior, implementation, demonstration, and limits](docs/ADDED-VALUE.md)
- [Companion backend](https://github.com/mshabouotn/Infrawatch-BE)
- [Angular application](orange-gestion-dc2)

## Run locally

Use a Node.js version supported by the installed Angular 21 toolchain and npm.

```bash
cd orange-gestion-dc2
npm ci
npm start
```

Open `http://localhost:4200`. Start the backend on **8086**; current API clients use localhost URLs. AI prediction expects a separate service on **8000**. Local API URLs need configuration before deployment to another host.

## Validation

From `orange-gestion-dc2`:

```bash
npm test -- --watch=false
npm run build
npm run build -- --configuration production
```

Results on **2026-09-15**:

- Unit tests: **6 passed**, including four added power-compatibility tests.
- Default build: **passed**, with Angular template and Sass deprecation warnings. `angular.json` sets the default build to **development**.
- Explicit production build: **failed size budgets**; initial bundle approximately 1.97 MB against a 1 MB limit, with multiple component styles exceeding 8 kB. Production optimization remains outstanding.

No browser end-to-end validation was performed in this pass.
