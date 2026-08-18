import { MOCK_PROJECTS } from '../buyer/mockData';

/**
 * Still mock: report purchases belong to the commerce service, which has not
 * been built yet (Razorpay, entitlements and subscriptions are all "not
 * started" — see ../crem-stud/CLAUDE.md). Backs the Purchases page and part
 * of the Dashboard.
 *
 * Previously derived from MOCK_USERS' purchasedReportIds; that file is gone
 * now that Users is real, so the buyer side of a "purchase" is inlined here
 * instead. Nothing about that change is a step toward this being real data —
 * it is exactly as mock as before, just no longer coupled to a file that had
 * to stay around only for this.
 */
const MOCK_BUYERS = [
  { id: 'mock-buyer-1', name: 'Urmil Ramani', phone: '9876543219', purchasedReportIds: ['1', '2', '3'] },
  { id: 'mock-buyer-2', name: 'Priya Mehta', phone: '9812345670', purchasedReportIds: ['2'] },
  { id: 'mock-buyer-3', name: 'Neha Patel', phone: '9812345672', purchasedReportIds: ['1'] },
];

export const REPORT_PRICE = 499;

export interface Purchase {
  userId: string;
  userName: string;
  userPhone: string;
  projectId: string;
  projectName: string;
  builderName: string;
  city: string;
}

export const PURCHASES: Purchase[] = MOCK_BUYERS.flatMap((buyer) =>
  buyer.purchasedReportIds.map((projectId) => {
    const project = MOCK_PROJECTS.find((p) => p.id === projectId);
    return {
      userId: buyer.id,
      userName: buyer.name,
      userPhone: buyer.phone,
      projectId,
      projectName: project?.name ?? 'Unknown project',
      builderName: project?.builderName ?? '—',
      city: project?.city ?? '—',
    };
  })
);
