import type { ComponentProps } from "react";
import type { Role } from "@immediately-run/sdk";
import { ROLES } from "../lib/people";

export default function RoleSelect({ onRole, ...props }: Omit<ComponentProps<"select">, "onChange"> & {
  onRole: (role: Role) => void;
}) {
  return (
    <select {...props} onChange={(e) => onRole(e.target.value as Role)}>
      {ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
    </select>
  );
}
