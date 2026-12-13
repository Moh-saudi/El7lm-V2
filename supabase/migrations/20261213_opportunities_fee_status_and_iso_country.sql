-- Migrate existing opportunities:
-- 1) Any opportunity with missing/zero fee (unless explicitly marked feeStatus = 'free') becomes feeStatus = 'unknown'.
-- 2) Any opportunity with positive numeric fee AND isPaid = true becomes feeStatus = 'paid' with feeAmount / feeCurrency.
-- 3) Normalize country names to ISO-3166-1 alpha-2 codes in both `country` and `metadata.countryCode`.

UPDATE public.opportunities
SET
  country = CASE
    WHEN TRIM(country) IN ('مصر', 'EG', 'eg') THEN 'EG'
    WHEN TRIM(country) IN ('تركيا', 'TR', 'tr') THEN 'TR'
    WHEN TRIM(country) IN ('الإمارات', 'الامارات', 'AE', 'ae') THEN 'AE'
    WHEN TRIM(country) IN ('المغرب', 'MA', 'ma') THEN 'MA'
    WHEN TRIM(country) IN ('السويد', 'SE', 'se') THEN 'SE'
    WHEN TRIM(country) IN ('قطر', 'QA', 'qa') THEN 'QA'
    WHEN TRIM(country) IN ('إسبانيا', 'اسبانيا', 'ES', 'es') THEN 'ES'
    WHEN TRIM(country) IN ('فنلندا', 'FI', 'fi') THEN 'FI'
    WHEN TRIM(country) IN ('الدنمارك', 'DK', 'dk') THEN 'DK'
    WHEN TRIM(country) IN ('البرتغال', 'PT', 'pt') THEN 'PT'
    WHEN TRIM(country) IN ('النرويج', 'NO', 'no') THEN 'NO'
    WHEN TRIM(country) IN ('السعودية', 'SA', 'sa') THEN 'SA'
    ELSE country
  END,
  metadata = (
    COALESCE(metadata, '{}'::jsonb)
    || jsonb_build_object(
      'countryCode',
      CASE
        WHEN TRIM(country) IN ('مصر', 'EG', 'eg') THEN 'EG'
        WHEN TRIM(country) IN ('تركيا', 'TR', 'tr') THEN 'TR'
        WHEN TRIM(country) IN ('الإمارات', 'الامارات', 'AE', 'ae') THEN 'AE'
        WHEN TRIM(country) IN ('المغرب', 'MA', 'ma') THEN 'MA'
        WHEN TRIM(country) IN ('السويد', 'SE', 'se') THEN 'SE'
        WHEN TRIM(country) IN ('قطر', 'QA', 'qa') THEN 'QA'
        WHEN TRIM(country) IN ('إسبانيا', 'اسبانيا', 'ES', 'es') THEN 'ES'
        WHEN TRIM(country) IN ('فنلندا', 'FI', 'fi') THEN 'FI'
        WHEN TRIM(country) IN ('الدنمارك', 'DK', 'dk') THEN 'DK'
        WHEN TRIM(country) IN ('البرتغال', 'PT', 'pt') THEN 'PT'
        WHEN TRIM(country) IN ('النرويج', 'NO', 'no') THEN 'NO'
        WHEN TRIM(country) IN ('السعودية', 'SA', 'sa') THEN 'SA'
        ELSE COALESCE(metadata->>'countryCode', country)
      END,
      'feeStatus',
      CASE
        WHEN metadata->>'feeStatus' = 'free' THEN 'free'
        WHEN COALESCE((metadata->>'isPaid')::boolean, false) = true
          AND NULLIF(TRIM(COALESCE(metadata->>'feeAmount', metadata->>'fee', '')), '') IS NOT NULL
          AND (NULLIF(TRIM(COALESCE(metadata->>'feeAmount', metadata->>'fee', '')), ''))::numeric > 0
          THEN 'paid'
        ELSE 'unknown'
      END,
      'feeAmount',
      CASE
        WHEN COALESCE((metadata->>'isPaid')::boolean, false) = true
          AND NULLIF(TRIM(COALESCE(metadata->>'feeAmount', metadata->>'fee', '')), '') IS NOT NULL
          AND (NULLIF(TRIM(COALESCE(metadata->>'feeAmount', metadata->>'fee', '')), ''))::numeric > 0
          THEN to_jsonb((NULLIF(TRIM(COALESCE(metadata->>'feeAmount', metadata->>'fee', '')), ''))::numeric)
        ELSE 'null'::jsonb
      END,
      'feeCurrency',
      CASE
        WHEN COALESCE((metadata->>'isPaid')::boolean, false) = true
          AND NULLIF(TRIM(COALESCE(metadata->>'feeAmount', metadata->>'fee', '')), '') IS NOT NULL
          AND (NULLIF(TRIM(COALESCE(metadata->>'feeAmount', metadata->>'fee', '')), ''))::numeric > 0
          THEN to_jsonb(COALESCE(NULLIF(TRIM(COALESCE(metadata->>'feeCurrency', metadata->>'currency', '')), ''), 'USD'))
        ELSE 'null'::jsonb
      END,
      'isPaid',
      CASE
        WHEN COALESCE((metadata->>'isPaid')::boolean, false) = true
          AND NULLIF(TRIM(COALESCE(metadata->>'feeAmount', metadata->>'fee', '')), '') IS NOT NULL
          AND (NULLIF(TRIM(COALESCE(metadata->>'feeAmount', metadata->>'fee', '')), ''))::numeric > 0
          THEN true
        ELSE false
      END,
      'isFrom',
      COALESCE((metadata->>'isFrom')::boolean, false)
    )
  );
