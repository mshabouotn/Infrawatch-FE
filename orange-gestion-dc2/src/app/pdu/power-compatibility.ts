import { EvaluationChargeDTO, PDU } from './pdu.model';

export type EquipmentPowerType = 'AC' | 'DC';
export type EquipmentFeedMode = 'SIMPLE' | 'DOUBLE';

export interface PduAvailability {
  disabled: boolean;
  reason: string | null;
}

export function pduAvailability(options: {
  pdu: PDU;
  equipmentType?: EquipmentPowerType | null;
  requestedW?: number | null;
  evaluation?: EvaluationChargeDTO | null;
}): PduAvailability {
  const { pdu, equipmentType, requestedW, evaluation } = options;

  if (equipmentType && pdu.typeCourant && pdu.typeCourant !== equipmentType) {
    return {
      disabled: true,
      reason: `Indisponible — équipement ${equipmentType} requiert une alimentation ${equipmentType}`,
    };
  }

  const capacityW = evaluation?.puissancePdu ?? pdu.puissance ?? 0;
  if (capacityW <= 0) {
    return {
      disabled: true,
      reason: 'Indisponible — alimentation non configurée',
    };
  }

  const existingW = evaluation?.puissanceServeursExistants ?? 0;
  const demandW = requestedW ?? 0;
  if (demandW > 0 && existingW + demandW > capacityW) {
    return {
      disabled: true,
      reason: 'Indisponible — capacité restante insuffisante',
    };
  }

  return { disabled: false, reason: null };
}

export function hasInvalidPduSelection(
  selectedIds: number[],
  pdus: PDU[],
  equipmentType?: EquipmentPowerType | null,
  requestedW?: number | null,
  evaluations: Record<number, EvaluationChargeDTO | null> = {},
  feedMode?: EquipmentFeedMode | null,
): boolean {
  if (selectedIds.some(id => {
    const pdu = pdus.find(p => p.id === id);
    if (!pdu) return true;
    return pduAvailability({
      pdu,
      equipmentType,
      requestedW,
      evaluation: evaluations[id],
    }).disabled;
  })) {
    return true;
  }

  if (feedMode === 'DOUBLE' && equipmentType) {
    const matching = pdus.filter(p => p.typeCourant === equipmentType);
    const selectedMatching = selectedIds.filter(id =>
      matching.some(p => p.id === id)
    );
    if (selectedIds.length > 0 && matching.length >= 2 && selectedMatching.length < 2) {
      return true;
    }
  }

  return false;
}

export function incompatibleSelectedIds(
  selectedIds: number[],
  pdus: PDU[],
  equipmentType?: EquipmentPowerType | null,
): number[] {
  if (!equipmentType) return [];
  return selectedIds.filter(id => {
    const pdu = pdus.find(p => p.id === id);
    return !pdu || pdu.typeCourant !== equipmentType;
  });
}
