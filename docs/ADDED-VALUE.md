# Internship added value — Frontend

## Scope and baseline

This report describes substantive working-tree changes reviewed against commit `fde4dd6f5b6f2fc898a121f07ee57920c7c26273` (`InfraWatch`), including new files. Original LF line endings were restored before publication; line-ending-only differences are excluded from the contribution.

The existing application already contained inventory CRUD, rack/U visualization, occupancy dashboards, authentication, PDU management, and AI interfaces. This contribution extends those workflows with electrical information and assignment feedback.

## User-facing value

| Before | Added behavior | Practical value |
|---|---|---|
| Rack detail focused on U occupancy/equipment | Power panel with estimated demand and individual source load/capacity/status | Examine physical space and electrical capacity in one view |
| Room/site views lacked the new power totals | Used/available power and utilization in the room view and per-data-center dashboard | Review demand without opening every PDU |
| Missing values could look like low demand | Rack missing/estimated consumption messages and room/site partial-data labels | Expose the limits of inventory-derived figures |
| Source selection lacked new restrictions | Disable mismatched AC/DC, unconfigured, or insufficient-capacity sources with reasons | Explain invalid choices before submission |
| A current-type change could retain incompatible selections | Remove incompatible selected PDUs | Keep the form consistent with equipment requirements |
| Edit evaluation counted existing equipment | Send the current equipment ID for exclusion | Avoid counting its consumption twice |
| Redundancy setting absent from the form | One-source or two-source A/B control per current type | Expose backend configuration in the UI |
| Account forms sent email casing/whitespace as entered | Normalize login, reset-request, profile, and user-form email | Reduce inconsistencies across account workflows |

Several PDU labels are also aligned with “IT Power” and “Alimentation”. This updates terminology in affected screens; the entire existing application is not a new contribution.

The expected benefit is easier interpretation and earlier feedback during planning. Operator time savings and incident reduction have not been measured.

## End-to-end workflow

```mermaid
flowchart TD
    A[Open data-center dashboard] --> B[Read used / available power]
    B --> C[Open room and rack]
    C --> D[Inspect source capacity and data quality]
    D --> E[Choose equipment type, watts and sources]
    E --> F[Frontend explains incompatible choices]
    F --> G[Backend validates submitted assignment]
```

The backend owns calculations and submitted-assignment checks. The frontend renders typed summaries and provides earlier form feedback. See the [backend report](https://github.com/mshabouotn/Infrawatch-BE/blob/main/docs/ADDED-VALUE.md) for formulas and endpoints.

## Implementation map

Paths are relative to `orange-gestion-dc2/src/app/`.

| Files | Contribution |
|---|---|
| `datacenter/salle-view/U/U.component.{ts,html,scss}` | Rack panel, per-source statuses/bars, data quality, missing-source, loading/empty messages |
| `datacenter/salle-view/salle-view.component.{ts,html,scss}` | Room power alongside physical occupancy |
| `dashboard/salle-dashboard.component.{ts,html,scss}` | Data-center power above the room dashboard |
| `datacenter/serveurs/form/serveur-form.component.{ts,html,scss}` | Source evaluation, disabled choices/reasons, selection cleanup, double-feed feedback, edit exclusion |
| `pdu/power-compatibility.ts` | Reusable pure compatibility/selection functions |
| `pdu/power-format.ts` | French-locale W/kW display, ratios, percentages |
| `pdu/pdu.model.ts`, `pdu/pdu.service.ts` | Typed rack/scope contracts and requests to three new summary endpoints |
| `pdu/pdu-config.component.{html,scss}` | Source-count control |
| `auth/`, `layout/MAJ_profil/profile.component.ts`, `users/user/form/user-form.component.ts` | Email normalization in affected submissions |

## Indicator semantics

- Figures derive from inventory consumption and configured PDU ratings, not live meter readings or kWh.
- `usedW` is equipment demand. `availableW` is total capacity under the backend aggregation rule, not unused headroom. Redundant same-type capacities are not added together.
- Watts convert to kW only for display; the legacy equipment field `consommationKW` currently carries watts.
- Rack states include normal, major, critical, unconfigured, and insufficient data. Bars are capped visually at 100%; the numeric value can still indicate overload.
- Missing scope data displays a placeholder. Incomplete data is marked “données partielles”. Rack panels expose estimation details; room/site chips specifically flag `INSUFFICIENT`.
- Source-count indicators describe configuration expectations, not verified physical redundancy.

## Demonstration guide

Use a demonstration database and the matching backend changes.

1. Open `/datacenter/:id/salles` and inspect the power chip above the room dashboard.
2. Open `/salleview/:id`, compare occupancy and power, then open a rack's U modal.
3. Inspect A/B sources, individual loads/statuses, and quality messages for known, estimated, and missing active-equipment consumption.
4. In the equipment form, choose AC equipment on a mixed AC/DC rack. Observe the disabled DC source and its explanation.
5. Enter a demand exceeding remaining capacity, then a compatible lower demand; observe selection validity and submission feedback.
6. Select double alimentation with only one of two compatible sources. Edit existing equipment and inspect the evaluation request's `excludeServeurId`.
7. Inspect the one/two-source choice in PDU configuration.

These are presentation/manual acceptance steps; they were not executed in a browser during documentation.

## Validation and limitations

Validation date: **2026-09-15**.

| Check | Result |
|---|---|
| `npm test -- --watch=false` | Passed: 2 files, 6 tests |
| Added `power-compatibility.spec.ts` | 4 cases: AC/DC mismatch, insufficient capacity, valid source, incomplete double selection |
| `npm run build` | Passed using development default; template/Sass warnings remain |
| `npm run build -- --configuration production` | Failed budgets: initial bundle approximately 1.97 MB versus 1 MB; multiple component styles above 8 kB |
| Browser/API end-to-end demonstration | Not run |

The four new tests cover pure compatibility helpers. Formatting, template interaction, network failures, and all backend error responses are not covered by those cases.

Power summaries load on view initialization/rack change; the existing occupancy SSE stream does not refresh them, so reopening a view may be necessary after edits. When evaluation is unavailable, the helper can fall back to stored capacity and zero existing demand; backend validation remains necessary. Empty source selections are allowed, and double alimentation requires two selected sources only when two matching sources exist. Localhost API URLs and production bundle/style sizes remain deployment work.

## Résumé pour le rapport de stage

La contribution frontend intègre la dimension électrique aux parcours de gestion existants. Les responsables peuvent consulter la puissance utilisée et disponible au niveau du datacenter, de la salle et du rack, examiner chaque source d'alimentation et identifier les données incomplètes ou estimées. Le formulaire d'équipement explique les incompatibilités AC/DC et les capacités insuffisantes, tout en tenant compte de la modification d'un équipement déjà installé. Ces évolutions rapprochent la visualisation de l'infrastructure des décisions d'affectation et de planification.
