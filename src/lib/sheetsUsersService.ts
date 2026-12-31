import type { SheetUserProfile, SheetUserStatus, UserRole } from '../types/lab';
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
  'ApprovedBy',
  'Notes',
  'Locked',
  'LockReason',
  'SubscriptionEndDate',
  'PasswordUpdatedAt',
  'LoginCount',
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
  const headerRange = encodeURIComponent(`${sheetTitle}!A1:S1`);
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
  const range = encodeURIComponent(`${sheetTitle}!A1:S1`);
  const existing = await sheetsRequest<{ values?: string[][] }>(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${range}`,
    token
  );
  const firstRow = existing.values?.[0] ?? [];
  if (firstRow.length < USER_SHEET_HEADERS.length) {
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
  'Developer',
  'Super Admin',
  'Billing Lead',
  'Lab Tech',
  'Accountant',
  'Pharmacist / Store',
];

function parseStatus(raw: string | undefined): SheetUserStatus {
  const s = (raw ?? 'Active').trim().toLowerCase();
  if (s === 'pending' || s === 'pending approval') return 'Pending';
  if (s === 'rejected') return 'Rejected';
  if (s === 'inactive') return 'Inactive';
  return 'Active';
}

function rowToProfile(row: string[], rowIndex: number): SheetUserProfile {
  const roleCandidate = (row[4] ?? 'Lab Tech') as UserRole;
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
    status: parseStatus(row[9]),
    createdAt: row[10] ?? '',
    lastLogin: row[11] ?? '',
    approvedBy: row[12] ?? '',
    notes: row[13] ?? '',
    locked: String(row[14] ?? '').trim().toLowerCase() === 'true' || String(row[14] ?? '').trim().toLowerCase() === 'yes' || String(row[14] ?? '').trim().toLowerCase() === 'locked',
    lockReason: row[15] ?? '',
    subscriptionEndDate: (row[16] ?? '').trim(),
    passwordUpdatedAt: (row[17] ?? '').trim(),
    loginCount: row[18] ? Math.max(0, Number(row[18]) || 0) : 0,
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
    sanitizeSheetCell(p.approvedBy ?? ''),
    sanitizeSheetCell(p.notes ?? ''),
    p.locked ? 'Locked' : 'Unlocked',
    sanitizeSheetCell(p.lockReason ?? ''),
    sanitizeSheetCell(p.subscriptionEndDate ?? ''),
    sanitizeSheetCell(p.passwordUpdatedAt ?? ''),
    String(Math.max(0, Number(p.loginCount) || 0)),
  ];
}

export async function fetchUserProfiles(
  token: string,
  spreadsheetId: string
): Promise<{ meta: SheetMeta; profiles: SheetUserProfile[] }> {
  const meta = await getSpreadsheetMeta(token, spreadsheetId);
  const range = encodeURIComponent(`${meta.firstSheetTitle}!A2:S500`);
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
  const range = encodeURIComponent(`${sheetTitle}!A:S`);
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
  await ensureHeadersPresent(token, spreadsheetId, sheetTitle);
  const range = encodeURIComponent(`${sheetTitle}!A${profile.rowIndex}:S${profile.rowIndex}`);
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

export async function upsertUserProfileToSheet(
  token: string,
  spreadsheetId: string,
  profile: Omit<SheetUserProfile, 'rowIndex'>
): Promise<{ action: 'updated' | 'appended'; rowIndex: number }> {
  const cleanId = extractSpreadsheetId(spreadsheetId);
  const { meta, profiles } = await fetchUserProfiles(token, cleanId);
  const match = profiles.find(
    (p) =>
      p.userId === profile.userId ||
      (profile.email && p.email.toLowerCase() === profile.email.toLowerCase()) ||
      (profile.username && p.username.toLowerCase() === profile.username.toLowerCase())
  );
  if (match) {
    const merged: SheetUserProfile = {
      ...match,
      ...profile,
      rowIndex: match.rowIndex,
      passwordHash: profile.passwordHash || match.passwordHash,
      passwordSalt: profile.passwordSalt || match.passwordSalt,
      passwordUpdatedAt: profile.passwordUpdatedAt || match.passwordUpdatedAt,
      loginCount: Math.max(match.loginCount ?? 0, profile.loginCount ?? 0),
    };
    await updateUserProfileRow(token, cleanId, meta.firstSheetTitle, merged);
    return { action: 'updated', rowIndex: match.rowIndex };
  }
  await appendUserProfiles(token, cleanId, meta.firstSheetTitle, [profile]);
  return { action: 'appended', rowIndex: profiles.length + 2 };
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match?.[1]) return match[1];
  return trimmed;
}
