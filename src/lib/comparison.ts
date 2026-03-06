const normalizeIdentifier = (value: string): string => {
  return value.replace(/[\s_-]/g, '').toLowerCase();
};

const isCustomerIdKey = (key: string): boolean => {
  const normalized = normalizeIdentifier(key);
  return (normalized.includes('customer') && normalized.includes('id')) ||
    (normalized.includes('cust') && normalized.includes('id'));
};

const findCustomerIdColumn = (rows: any[] = []): string | null => {
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    for (const key of Object.keys(row)) {
      if (isCustomerIdKey(key)) {
        return key;
      }
    }
  }
  return null;
};

const normalizeIdValue = (value: any): string | null => {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return String(value);
};

const extractIdSet = (rows: any[], column: string): Set<string> => {
  const idSet = new Set<string>();
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const rawValue = row[column];
    const normalizedValue = normalizeIdValue(rawValue);
    if (normalizedValue !== null) {
      idSet.add(normalizedValue);
    }
  }
  return idSet;
};

export interface CustomerIdComparison {
  status: 'PASS';
  differences: string[];
}

export const tryCustomerIdComparison = (
  sourceRows: any[] = [],
  targetRows: any[] = []
): CustomerIdComparison | null => {
  if (!Array.isArray(sourceRows) || !Array.isArray(targetRows)) {
    return null;
  }

  const sourceKey = findCustomerIdColumn(sourceRows);
  const targetKey = findCustomerIdColumn(targetRows);
  if (!sourceKey || !targetKey) {
    return null;
  }

  const sourceIds = extractIdSet(sourceRows, sourceKey);
  const targetIds = extractIdSet(targetRows, targetKey);

  if (sourceIds.size === 0 || targetIds.size === 0) {
    return null;
  }

  const missingFromTarget = [...sourceIds].filter((value) => !targetIds.has(value));
  const missingFromSource = [...targetIds].filter((value) => !sourceIds.has(value));

  if (missingFromTarget.length === 0 && missingFromSource.length === 0) {
    return {
      status: 'PASS',
      differences: [
        `Customer ID values (${sourceKey} ↔ ${targetKey}) are present in both datasets.`
      ]
    };
  }

  return null;
};
