import type { SheetUserProfile, UserRole } from '../types/lab';
import { sanitizeSheetCell } from './crypto';

export class AuthExpiredError extends Error {
  constructor(message = 'Your Google Sheets session expired. Please sign in again.') {
    super(message);
    this.name = 'AuthExpiredError';
  }
}

export const USER_SHEET_HEADERS = [
  'UserID',
  'Username',
  'Email',
  'FullName',
  'Role',
  'Department',
  'Phone',
  'PasswordHash_PBKDF2',
  'Salt',
  'Status',
  'CreatedAt',
  'LastLogin',
];

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

async function sheetsRequest<T>(
  url: string,
  token: string,
  init: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  if (res.status === 401) {
    throw new AuthExpiredError();
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    let message = `Google Sheets request failed (${res.status})`;
    try {
      const parsed = JSON.parse(errText) as { error?: { message?: string } };
      if (parsed.error?.message) message = parsed.error.message;
    } catch {
      // keep default message
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export interface SheetMeta {
  title: string;
  firstSheetTitle: string;
  firstSheetId: number;
}

export async function getSpreadsheetMeta(
  token: string,
  spreadsheetId: string
): Promise<SheetMeta> {
  const data = await sheetsRequest<{
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  }>(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties(sheetId,title)`,
    token
  );
  const first = data.sheets?.[0]?.properties;
  if (!first?.title || first.sheetId === undefined) {
    throw new Error('Could not find a sheet tab inside this spreadsheet.');
  }
  return {
    title: data.properties?.title ?? 'Google Sheet',
    firstSheetTitle: first.title,
    firstSheetId: first.sheetId,
  };
}

export async function createUsersSpreadsheet(
  token: string,
  title = 'GMH Lab Suite - User Login Profiles'
): Promise<{ spreadsheetId: string; sheetTitle: string; spreadsheetUrl: string }> {
  const created = await sheetsRequest<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    sheets?: Array<{ properties?: { title?: string } }>;
  }>(SHEETS_BASE, token, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: [
        {
          properties: {
            title: 'UserProfiles',
            gridProperties: { frozenRowCount: 1 },
          },
        },
      ],
    }),
  });
  const sheetTitle = created.sheets?.[0]?.properties?.title ?? 'UserProfiles';
  const headerRange = encodeURIComponent(`${sheetTitle}!A1:L1`);
  await sheetsRequest(
    `${SHEETS_BASE}/${encodeURIComponent(created.spreadsheetId)}/values/${headerRange}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({ values: [USER_SHEET_HEADERS] }),
    }
  );
  return {
    spreadsheetId: created.spreadsheetId,
    sheetTitle,
    spreadsheetUrl: created.spreadsheetUrl,
  };
}

export async function ensureHeadersPresent(
  token: string,
  spreadsheetId: string,
  sheetTitle: string
): Promise<void> {
  const range = encodeURIComponent(`${sheetTitle}!A1:L1`);
  const existing = await sheetsRequest<{ values?: string[][] }>(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${range}`,
    token
  );
  if (!existing.values || existing.values.length === 0 || existing.values[0].length === 0) {
    await sheetsRequest(
      `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${range}?valueInputOption=RAW`,
      token,
      {
        method: 'PUT',
        body: JSON.stringify({ values: [USER_SHEET_HEADERS] }),
      }
    );
  }
}

const VALID_ROLES: UserRole[] = [
  'Super Admin',
  'Billing Lead',
  'Lab Tech',
  'Accountant',
  'Pharmacist / Store',
];

function rowToProfile(row: string[], rowIndex: number): SheetUserProfile {
  const roleCandidate = (row[4] ?? 'Lab Tech') as UserRole;
  const statusCandidate = (row[9] ?? 'Active').toLowerCase() === 'inactive' ? 'Inactive' : 'Active';
  return {
    rowIndex,
    userId: row[0] ?? `USR-${rowIndex}`,
    username: row[1] ?? '',
    email: row[2] ?? '',
    fullName: row[3] ?? '',
    role: VALID_ROLES.includes(roleCandidate) ? roleCandidate : 'Lab Tech',
    department: row[5] ?? 'General',
    phone: row[6] ?? '',
    passwordHash: row[7] ?? '',
    passwordSalt: row[8] ?? '',
    status: statusCandidate,
    createdAt: row[10] ?? '',
    lastLogin: row[11] ?? '',
  };
}

function profileToRow(p: Omit<SheetUserProfile, 'rowIndex'>): string[] {
  return [
    sanitizeSheetCell(p.userId),
    sanitizeSheetCell(p.username),
    sanitizeSheetCell(p.email),
    sanitizeSheetCell(p.fullName),
    sanitizeSheetCell(p.role),
    sanitizeSheetCell(p.department),
    sanitizeSheetCell(p.phone),
    p.passwordHash,
    p.passwordSalt,
    sanitizeSheetCell(p.status),
    sanitizeSheetCell(p.createdAt),
    sanitizeSheetCell(p.lastLogin),
  ];
}

export async function fetchUserProfiles(
  token: string,
  spreadsheetId: string
): Promise<{ meta: SheetMeta; profiles: SheetUserProfile[] }> {
  const meta = await getSpreadsheetMeta(token, spreadsheetId);
  const range = encodeURIComponent(`${meta.firstSheetTitle}!A2:L500`);
  const data = await sheetsRequest<{ values?: string[][] }>(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${range}`,
    token
  );
  const rows = data.values ?? [];
  const profiles = rows
    .map((r, idx) => rowToProfile(r, idx + 2))
    .filter((p) => p.username.trim().length > 0 || p.email.trim().length > 0);
  return { meta, profiles };
}

export async function appendUserProfiles(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  profiles: Array<Omit<SheetUserProfile, 'rowIndex'>>
): Promise<void> {
  await ensureHeadersPresent(token, spreadsheetId, sheetTitle);
  const range = encodeURIComponent(`${sheetTitle}!A:L`);
  await sheetsRequest(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({ values: profiles.map(profileToRow) }),
    }
  );
}

export async function updateUserProfileRow(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  profile: SheetUserProfile
): Promise<void> {
  const range = encodeURIComponent(`${sheetTitle}!A${profile.rowIndex}:L${profile.rowIndex}`);
  await sheetsRequest(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${range}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({ values: [profileToRow(profile)] }),
    }
  );
}

export async function deleteUserProfileRow(
  token: string,
  spreadsheetId: string,
  sheetId: number,
  rowIndex: number
): Promise<void> {
  await sheetsRequest(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId,
                dimension: 'ROWS',
                startIndex: rowIndex - 1,
                endIndex: rowIndex,
              },
            },
          },
        ],
      }),
    }
  );
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match?.[1]) return match[1];
  return trimmed;
}
