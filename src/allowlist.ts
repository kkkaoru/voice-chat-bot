// Runs with bun.

interface Allowlist {
  guildIds: string[];
  userIds: string[];
}

interface AuthorizationInput {
  allowlist: Allowlist;
  userId: string;
  guildId: string;
}

const EMPTY_LENGTH: number = 0;

export type { Allowlist, AuthorizationInput };

export function hasAllowlistEntries(allowlist: Allowlist): boolean {
  return allowlist.userIds.length > EMPTY_LENGTH && allowlist.guildIds.length > EMPTY_LENGTH;
}

export function isAuthorized(input: AuthorizationInput): boolean {
  return hasAllowlistEntries(input.allowlist)
    ? input.allowlist.userIds.includes(input.userId) &&
        input.allowlist.guildIds.includes(input.guildId)
    : false;
}
