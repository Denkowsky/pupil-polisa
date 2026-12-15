import { canonical } from '@/lib/offer-input';
import type { PartnerRecord } from '@/lib/offer-feed';

export interface RadarChange {
  externalId: string;
  name: string;
  type: 'added' | 'changed' | 'removed';
  /** `critical`: zmiana linku, typu produktu albo zniknięcie oferty. */
  risk: 'info' | 'warning' | 'critical';
  fields: string[];
}
export interface RadarReport {
  source: string;
  previousAt: string | null;
  currentAt: string;
  checkedAt: string;
  summary: Record<'current' | 'added' | 'changed' | 'removed' | 'critical' | 'unchanged', number>;
  changes: RadarChange[];
}

const LABELS: Record<string, string> = {
  insurerName: 'ubezpieczyciel', productName: 'nazwa produktu', distributor: 'sprzedawca', productType: 'typ produktu', species: 'zwierzęta', affiliateUrl: 'link do oferty', owuUrl: 'link do OWU',
  monthlyPremiumFromPLN: 'składka', sumInsuredPLN: 'suma ubezpieczenia', deductible: 'udział własny', waitingPeriodDays: 'karencje', entryBeforeBirthday: 'wiek przy zawarciu umowy', coversChronicConditions: 'choroby przewlekłe',
  coversCongenitalConditions: 'wady wrodzone', thirdPartyLiability: 'OC opiekuna', medicationLimitPLN: 'limit na leki', bestFor: 'komu pasuje', pros: 'mocne strony', cons: 'ograniczenia', claimProcessSummary: 'zgłoszenie szkody',
  faq: 'pytania i odpowiedzi', mark: 'symbol marki', example: 'przykład', additionalCosts: 'dodatkowe opłaty', notes: 'dopiski', verification: 'sprawdzenie w OWU', validUntil: 'data ważności',
};
const CRITICAL = new Set(['affiliateUrl', 'productType']);
const RISK_ORDER = { critical: 0, warning: 1, info: 2 } as const;

const flat = (r: PartnerRecord): Record<string, unknown> => ({ ...r.offer, validUntil: r.validUntil });

export function changedFields(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((key) => canonical(before[key] ?? null) !== canonical(after[key] ?? null));
}
export const fieldName = (key: string): string => LABELS[key] ?? key;

/** Różnice między dwoma ostatnimi stanami katalogu sieci. Bez poprzedniego stanu zapisujemy punkt odniesienia. */
export function compareSnapshots(previous: PartnerRecord[] | null, current: PartnerRecord[]): Pick<RadarReport, 'summary' | 'changes'> {
  const changes: RadarChange[] = [];
  if (previous) {
    const old = new Map(previous.map((r) => [r.externalId, r]));
    const now = new Set(current.map((r) => r.externalId));
    for (const record of current) {
      const before = old.get(record.externalId);
      const base = { externalId: record.externalId, name: record.offer.productName };
      if (!before) {
        changes.push({ ...base, type: 'added', risk: 'info', fields: [] });
        continue;
      }
      const fields = changedFields(flat(before), flat(record));
      if (fields.length > 0) changes.push({ ...base, type: 'changed', risk: fields.some((f) => CRITICAL.has(f)) ? 'critical' : 'warning', fields: fields.map(fieldName) });
    }
    for (const record of previous) if (!now.has(record.externalId)) changes.push({ externalId: record.externalId, name: record.offer.productName, type: 'removed', risk: 'critical', fields: [] });
  }
  const count = (type: RadarChange['type']) => changes.filter((c) => c.type === type).length;
  return {
    summary: {
      current: current.length,
      added: count('added'),
      changed: count('changed'),
      removed: count('removed'),
      critical: changes.filter((c) => c.risk === 'critical').length,
      unchanged: current.length - count('added') - count('changed'),
    },
    changes: changes.sort((a, b) => RISK_ORDER[a.risk] - RISK_ORDER[b.risk] || a.name.localeCompare(b.name, 'pl')),
  };
}
