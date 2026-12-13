import {
  OPPORTUNITY_TYPE_VALUES,
  OpportunityFeeBasis,
  OpportunityFeeStatus,
  OpportunityType,
} from '@/types/opportunities';
import { resolveCountryIso } from '@/components/opportunities/countries';

const VALID_FEE_STATUSES = new Set<OpportunityFeeStatus>(['free', 'paid', 'unknown']);
const VALID_FEE_BASES = new Set<OpportunityFeeBasis>(['per_player', 'per_team', 'per_person']);

export class OpportunityValidationError extends Error {
  status = 400;
}

export function isValidOpportunityTypeValue(val: unknown): val is OpportunityType {
  return (
    typeof val === 'string' &&
    (OPPORTUNITY_TYPE_VALUES as readonly string[]).includes(val)
  );
}

function cleanNullableDate(val: unknown): string | null | undefined {
  if (val === undefined) return undefined;
  if (val === null) return null;
  const trimmed = String(val).trim();
  return trimmed ? trimmed : null;
}

export function sanitizeOpportunityPayload(
  rawInput: Record<string, unknown>,
  options: { isPatch?: boolean } = {},
): Record<string, unknown> {
  const { isPatch = false } = options;
  const out: Record<string, unknown> = { ...rawInput };

  // 1. Validate opportunityType strictly as enum
  if ('opportunityType' in out && out.opportunityType !== undefined) {
    if (!isValidOpportunityTypeValue(out.opportunityType)) {
      throw new OpportunityValidationError(
        `نوع الفرصة غير صالح. القيم المسموحة: ${OPPORTUNITY_TYPE_VALUES.join(', ')}`,
      );
    }
  } else if (!isPatch) {
    out.opportunityType = 'trial';
  }

  // 2. Clean nullable dates (empty string "" -> null)
  if ('applicationDeadline' in out) {
    const cleanDeadline = cleanNullableDate(out.applicationDeadline);
    out.applicationDeadline = cleanDeadline;
    if (!('deadline' in out)) {
      out.deadline = cleanDeadline;
    }
  }
  if ('deadline' in out) {
    out.deadline = cleanNullableDate(out.deadline);
  }
  if ('startDate' in out) {
    out.startDate = cleanNullableDate(out.startDate);
  }
  if ('endDate' in out) {
    out.endDate = cleanNullableDate(out.endDate);
  }

  // 3. Normalize ISO country code
  if ('countryCode' in out || 'country' in out) {
    const rawCountry = (out.countryCode ?? out.country) as string | undefined;
    const iso = resolveCountryIso(rawCountry);
    if (iso) {
      out.country = iso;
      out.countryCode = iso;
    } else if (typeof rawCountry === 'string' && rawCountry.trim()) {
      out.country = rawCountry.trim();
    } else if (rawCountry === '' || rawCountry === null) {
      out.country = null;
      out.countryCode = null;
    }
  }

  // 4. Normalize structured fees
  const hasFeeFields =
    'feeStatus' in out ||
    'feeAmount' in out ||
    'fee' in out ||
    'isPaid' in out ||
    'feeCurrency' in out ||
    'currency' in out ||
    'feeBasis' in out ||
    'isFrom' in out;

  if (hasFeeFields || !isPatch) {
    const rawAmount = out.feeAmount ?? out.fee;
    const numericAmount =
      rawAmount !== null && rawAmount !== undefined && rawAmount !== ''
        ? Number(rawAmount)
        : NaN;
    const hasPositiveAmount = Number.isFinite(numericAmount) && numericAmount > 0;

    let feeStatus: OpportunityFeeStatus = 'unknown';
    if (typeof out.feeStatus === 'string' && VALID_FEE_STATUSES.has(out.feeStatus as OpportunityFeeStatus)) {
      feeStatus = out.feeStatus as OpportunityFeeStatus;
    } else if (out.isPaid === true && hasPositiveAmount) {
      feeStatus = 'paid';
    }

    if (feeStatus === 'paid') {
      if (!hasPositiveAmount) {
        throw new OpportunityValidationError('قيمة الرسوم مطلوبة ويجب أن تكون أكبر من صفر');
      }
      const currency = String(out.feeCurrency || out.currency || 'EUR').trim().toUpperCase() || 'EUR';
      const basisRaw = String(out.feeBasis || 'per_player').trim();
      const feeBasis: OpportunityFeeBasis = VALID_FEE_BASES.has(basisRaw as OpportunityFeeBasis)
        ? (basisRaw as OpportunityFeeBasis)
        : 'per_player';
      const isFrom = Boolean(out.isFrom);

      out.feeStatus = 'paid';
      out.feeAmount = numericAmount;
      out.feeCurrency = currency;
      out.feeBasis = feeBasis;
      out.isFrom = isFrom;
      out.isPaid = true;
      out.fee = numericAmount;
      out.currency = currency;
    } else {
      out.feeStatus = feeStatus; // 'free' or 'unknown'
      out.feeAmount = null;
      out.feeCurrency = null;
      out.feeBasis = null;
      out.isFrom = false;
      out.isPaid = false;
      out.fee = null;
      out.currency = null;
    }
  }

  return out;
}
