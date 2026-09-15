export function formatPower(watts: number | null | undefined): string {
  const value = watts ?? 0;
  return value >= 1000
    ? `${(value / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} kW`
    : `${Math.round(value).toLocaleString('fr-FR')} W`;
}

export function formatPowerRatio(usedW: number | null | undefined, availableW: number | null | undefined): string {
  if (availableW == null || availableW <= 0) {
    return `${formatPower(usedW)} / —`;
  }
  return `${formatPower(usedW)} / ${formatPower(availableW)}`;
}

export function powerUsagePercent(usedW: number | null | undefined, availableW: number | null | undefined): number | null {
  if (availableW == null || availableW <= 0) return null;
  return Math.round(((usedW ?? 0) / availableW) * 100);
}
