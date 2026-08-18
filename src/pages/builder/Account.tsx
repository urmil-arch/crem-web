import { AccountProfile } from '../../components/ui/AccountProfile';
import { RoleGuard } from '../../components/layouts/RoleGuard';

export function BuilderAccount() {
  return (
    <RoleGuard role="builder">{(user) => <AccountProfile user={user} />}</RoleGuard>
  );
}
