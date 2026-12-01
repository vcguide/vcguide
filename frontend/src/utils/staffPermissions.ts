/**
 * Mirrors backend `canAutoApproveCatalogSubmission` so UI modals can badge
 * staff/partner/creator/moderator/admin users who publish immediately without
 * entering the moderation queue.
 */
export function canAutoApproveClient(
  permissions: readonly string[] | undefined,
  moduleModeratePerm: string
): boolean {
  if (!permissions || permissions.length === 0) return false;
  return (
    permissions.includes("*") ||
    permissions.includes(moduleModeratePerm) ||
    permissions.includes("moderation:review") ||
    permissions.includes("admin:ops") ||
    permissions.includes("submissions:auto_approve")
  );
}

/**
 * Mirrors backend moderator/admin capability for editing & deleting any catalog entry.
 */
export function canAdminEditClient(
  permissions: readonly string[] | undefined,
  moduleModeratePerm?: string
): boolean {
  if (!permissions || permissions.length === 0) return false;
  return (
    permissions.includes("*") ||
    (moduleModeratePerm ? permissions.includes(moduleModeratePerm) : false) ||
    permissions.includes("moderation:review") ||
    permissions.includes("admin:ops")
  );
}
