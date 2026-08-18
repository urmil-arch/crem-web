import { Modal } from '../ui/Modal';
import { RolesManager } from './RolesManager';
import type { ApiTeamRoleAssignment, AssignRoleInput } from '../../services/companiesApi';
import type { ApiProject } from '../../services/projectsApi';

/**
 * Standalone-modal shell around `RolesManager`, for managing an existing team
 * member's roles from a list row (the owner's `/builder/team` page). The
 * admin console instead embeds `RolesManager` directly inside its "Edit
 * builder" modal — see `Builders.tsx` — since there the roles section is one
 * part of a bigger form rather than its own dialog.
 */

interface Member {
  _id: string;
  name: string | null;
  phone: string;
}

interface Props {
  member: Member | null;
  onClose: () => void;
  onChanged: () => void;
  listRoles: (builderId: string) => Promise<ApiTeamRoleAssignment[]>;
  assignRole: (builderId: string, input: AssignRoleInput) => Promise<ApiTeamRoleAssignment>;
  updateRoleProjects: (builderId: string, assignmentId: string, projectIds: string[]) => Promise<ApiTeamRoleAssignment>;
  removeRole: (builderId: string, assignmentId: string) => Promise<void>;
  loadProjects: () => Promise<ApiProject[]>;
}

export function AssignRolesModal({
  member, onClose, onChanged, listRoles, assignRole, updateRoleProjects, removeRole, loadProjects,
}: Props) {
  if (!member) return null;

  return (
    <Modal open={member !== null} onClose={onClose} title={`Roles — ${member.name ?? member.phone}`} wide>
      <RolesManager
        builderId={member._id}
        listRoles={listRoles}
        assignRole={assignRole}
        updateRoleProjects={updateRoleProjects}
        removeRole={removeRole}
        loadProjects={loadProjects}
        onChanged={onChanged}
      />
    </Modal>
  );
}
