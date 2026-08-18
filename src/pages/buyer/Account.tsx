import { AccountProfile } from '../../components/ui/AccountProfile';
import { BuilderRegistrationCta } from '../../components/ui/BuilderRegistrationCta';
import { RoleGuard } from '../../components/layouts/RoleGuard';

export function BuyerAccount() {
  return (
    <RoleGuard role="buyer">
      {(user) => (
        <AccountProfile user={user}>
          <BuilderRegistrationCta phone={user.phone} />
        </AccountProfile>
      )}
    </RoleGuard>
  );
}
