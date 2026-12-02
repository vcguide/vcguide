interface RoleCapabilityHint {
  code?: string | null;
  weight?: number | null;
  permissions?: readonly string[] | null;
}

/**
 * Mirrors backend `canAutoApproveCatalogSubmission` so UI modals can badge
 * staff/partner/creator/moderator/admin users who publish immediately without
 * entering the moderation queue.
 */
export function canAutoApproveClient(
  permissions: readonly string[] | undefined,
  moduleModeratePerm: string,
  roleHint?: RoleCapabilityHint | null
): boolean {
  const effectivePerms =
    permissions && permissions.length > 0
      ? permissions
      : (roleHint?.permissions ?? undefined);
  if (effectivePerms && effectivePerms.length > 0) {
    return (
      effectivePerms.includes("*") ||
      effectivePerms.includes(moduleModeratePerm) ||
      effectivePerms.includes("moderation:review") ||
      effectivePerms.includes("admin:ops") ||
      effectivePerms.includes("submissions:auto_approve")
    );
  }
  const weight = roleHint?.weight ?? 0;
  const code = (roleHint?.code ?? "").toLowerCase();
  return (
    weight >= 30 ||
    ["owner", "admin", "moderator", "cartographer", "creator"].includes(code)
  );
}

/**
 * Mirrors backend moderator/admin capability for editing & deleting any catalog entry.
 */
export function canAdminEditClient(
  permissions: readonly string[] | undefined,
  moduleModeratePerm?: string,
  roleHint?: RoleCapabilityHint | null
): boolean {
  const effectivePerms =
    permissions && permissions.length > 0
      ? permissions
      : (roleHint?.permissions ?? undefined);
  if (effectivePerms && effectivePerms.length > 0) {
    return (
      effectivePerms.includes("*") ||
      (moduleModeratePerm ? effectivePerms.includes(moduleModeratePerm) : false) ||
      effectivePerms.includes("moderation:review") ||
      effectivePerms.includes("admin:ops")
    );
  }
  const weight = roleHint?.weight ?? 0;
  const code = (roleHint?.code ?? "").toLowerCase();
  return (
    weight >= 60 || ["owner", "admin", "moderator"].includes(code)
  );
}
