import { TopNavLayout } from './TopNavLayout';

const ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'Projects', to: '/projects' },
  { label: 'Dashboard', to: '/builder' },
  { label: 'Listings', to: '/builder/listings' },
  { label: 'Inquiries', to: '/builder/inquiries' },
];

export function BuilderLayout() {
  return <TopNavLayout role="builder" items={ITEMS} wide />;
}
