export type AppRole =
  | "super_admin"
  | "content_director"
  | "editor"
  | "researcher"
  | "client_admin"
  | "client_reviewer"
  | "student"
  | "service_account"
  | "owner"
  | "admin"
  | "member";

export type RoleTier = "factory" | "supervisor" | "student";

export function resolveRoleTier(role: AppRole | null, isSuperAdmin: boolean): RoleTier {
  if (
    isSuperAdmin ||
    role === "super_admin" ||
    role === "content_director" ||
    role === "editor" ||
    role === "researcher"
  ) {
    return "factory";
  }

  if (
    role === "client_admin" ||
    role === "client_reviewer" ||
    role === "owner" ||
    role === "admin"
  ) {
    return "supervisor";
  }

  return "student";
}

export function getRoleBadgeLabel(tier: RoleTier): string {
  switch (tier) {
    case "factory":
      return "Fábrica FCIA";
    case "supervisor":
      return "Painel do Gestor";
    case "student":
      return "Sala de Aula";
  }
}

export function getHumanRoleLabel(role: AppRole | string | null | undefined): string {
  switch (role) {
    case "super_admin":
      return "Diretor Master";
    case "content_director":
      return "Diretor de Conteúdo";
    case "editor":
    case "researcher":
      return "Produção Editorial";
    case "owner":
    case "admin":
    case "client_admin":
    case "client_reviewer":
      return "Gestor";
    case "member":
    case "student":
    default:
      return "Colaborador";
  }
}

export function canManageVouchers(role: AppRole | null, isSuperAdmin: boolean): boolean {
  return isSuperAdmin || role === "super_admin" || role === "content_director";
}
