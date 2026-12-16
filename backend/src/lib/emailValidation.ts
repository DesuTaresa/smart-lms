export type UserRoleCode = 'STUDENT' | 'TRAINER' | 'ADMIN' | 'SUPER_ADMIN';

const EMAIL_PATTERNS: Record<UserRoleCode, RegExp> = {
  STUDENT: /^[a-z]{3,}[a-z0-9._-]*@student\.dev$/,
  TRAINER: /^[a-z]{3,}[a-z0-9._-]*@trainer\.dev$/,
  ADMIN: /^[a-z]{3,}[a-z0-9._-]*@admin\.dev$/,
  SUPER_ADMIN: /^[a-z]{3,}[a-z0-9._-]*@superadmin\.dev$/
};

const EXPECTED_DOMAINS: Record<UserRoleCode, string> = {
  STUDENT: 'namefathername@student.dev',
  TRAINER: 'namefathername@trainer.dev',
  ADMIN: 'namefathername@admin.dev',
  SUPER_ADMIN: 'namefathername@superadmin.dev'
};

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidRoleEmail(email: string, role: UserRoleCode): boolean {
  const normalized = normalizeEmail(email);
  return EMAIL_PATTERNS[role].test(normalized);
}

export function getRoleEmailError(email: string, role: UserRoleCode): string | null {
  const normalized = normalizeEmail(email);
  if (!normalized || !normalized.includes('@')) {
    return `Please provide a valid email address in the format ${EXPECTED_DOMAINS[role]}.`;
  }
  if (!EMAIL_PATTERNS[role].test(normalized)) {
    return `Invalid email format for ${role.toLowerCase().replace('_', ' ')} account. Required format: ${EXPECTED_DOMAINS[role]} (letters/name followed by exact domain).`;
  }
  return null;
}

export function matchesAnyManagementEmail(email: string): UserRoleCode | null {
  const normalized = normalizeEmail(email);
  if (EMAIL_PATTERNS.TRAINER.test(normalized)) return 'TRAINER';
  if (EMAIL_PATTERNS.ADMIN.test(normalized)) return 'ADMIN';
  if (EMAIL_PATTERNS.SUPER_ADMIN.test(normalized)) return 'SUPER_ADMIN';
  return null;
}
