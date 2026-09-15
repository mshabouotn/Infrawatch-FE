import { hasInvalidPduSelection, pduAvailability } from './power-compatibility';
import { PDU } from './pdu.model';

describe('power-compatibility', () => {
  const acPdu: PDU = { id: 1, typeCourant: 'AC', puissance: 2000 };
  const dcPdu: PDU = { id: 2, typeCourant: 'DC', puissance: 800 };

  it('disables a DC alimentation for AC equipment', () => {
    const result = pduAvailability({ pdu: dcPdu, equipmentType: 'AC', requestedW: 200 });
    expect(result.disabled).toBe(true);
    expect(result.reason).toContain('équipement AC requiert une alimentation AC');
  });

  it('disables a source with insufficient remaining capacity', () => {
    const result = pduAvailability({
      pdu: acPdu,
      equipmentType: 'AC',
      requestedW: 400,
      evaluation: { puissancePdu: 2000, puissanceServeursExistants: 1800 },
    });
    expect(result.disabled).toBe(true);
    expect(result.reason).toContain('capacité restante insuffisante');
  });

  it('keeps a compatible source with remaining capacity selectable', () => {
    const result = pduAvailability({
      pdu: acPdu,
      equipmentType: 'AC',
      requestedW: 400,
      evaluation: { puissancePdu: 2000, puissanceServeursExistants: 400 },
    });
    expect(result.disabled).toBe(false);
  });

  it('rejects a DOUBLE selection when only one of two matching feeds is chosen', () => {
    expect(hasInvalidPduSelection(
      [1],
      [acPdu, { ...acPdu, id: 3 }],
      'AC',
      200,
      {},
      'DOUBLE',
    )).toBe(true);
  });
});
