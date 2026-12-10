import type { InvitationStatus, User, UserInvitationSummary } from "./api";

// Convite por e-mail (TASK-781c): regras de exibição do estado e das ações.

const REVOCABLE: InvitationStatus[] = ["pending", "sent", "send_failed"];

export function invitationStatusKey(status: InvitationStatus): string {
  return `users.invitation.status.${status}`;
}

export function invitationBadgeClass(status: InvitationStatus): string {
  switch (status) {
    case "sent":
      return "badge badge-success";
    case "send_failed":
      return "badge badge-danger";
    case "expired":
      return "badge badge-warning";
    default:
      return "badge badge-muted";
  }
}

export function canRevokeInvitation(invitation: UserInvitationSummary | null | undefined): boolean {
  return !!invitation && REVOCABLE.includes(invitation.status);
}

/** Not accepted nor cancelled: still waiting for the person. */
export function isInvitationPending(invitation: UserInvitationSummary | null | undefined): boolean {
  return !!invitation && invitation.status !== "revoked";
}

/** Only an active account that still awaits its first password, with invitations on. */
export function canResendInvitation(user: Pick<User, "can_send_invitation">, enabled: boolean): boolean {
  return enabled && user.can_send_invitation === true;
}
