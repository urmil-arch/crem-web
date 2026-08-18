import { createBrowserRouter, Navigate } from 'react-router-dom';
import { PublicLayout } from './components/layouts/PublicLayout';
import { AuthLayout } from './components/layouts/AuthLayout';
import { Login } from './pages/auth/Login';
import { Verify } from './pages/auth/Verify';
import { BuilderRegister } from './pages/auth/BuilderRegister';
import { Onboarding } from './pages/auth/Onboarding';
import { BuyerLayout } from './components/layouts/BuyerLayout';
import { PreBooking } from './pages/public/PreBooking';
import { BuyerProjects } from './pages/buyer/Projects';
import { BuyerProjectDetail } from './pages/buyer/ProjectDetail';
import { BuyerInquiries } from './pages/buyer/Inquiries';
import { BuyerFavorites } from './pages/buyer/Favorites';
import { BuyerAccount } from './pages/buyer/Account';
import { BuilderLayout } from './components/layouts/BuilderLayout';
import { BuilderDashboard } from './pages/builder/Dashboard';
import { BuilderListings } from './pages/builder/Listings';
import { BuilderListingNew } from './pages/builder/ListingNew';
import { BuilderListingDetail } from './pages/builder/ListingDetail';
import { BuilderInquiries } from './pages/builder/Inquiries';
import { BuilderAccount } from './pages/builder/Account';
import { AdminLayout } from './components/layouts/AdminLayout';
import { AdminDashboard } from './pages/admin/Dashboard';
import { AdminProjects } from './pages/admin/Projects';
import { AdminCompanies } from './pages/admin/Companies';
import { AdminCompanyDetail } from './pages/admin/CompanyDetail';
import { AdminBuilders } from './pages/admin/Builders';
import { AdminUsers } from './pages/admin/Users';
import { AdminRecommendations } from './pages/admin/Recommendations';
import { AdminStaff } from './pages/admin/Staff';
import { AdminPurchases } from './pages/admin/Purchases';
import { AdminReports } from './pages/admin/Reports';
import { AdminReportEditor } from './pages/admin/ReportEditor';
import { ErrorScreen } from './pages/ErrorScreen';

// Every surface sits under one pathless root route, so a single `errorElement`
// covers all of them. Without it react-router falls back to its own developer
// screen ("Hey developer, you can provide a way better UX than this...") for
// any throw during rendering and for any unmatched URL. A pathless route
// matches every path and renders only its `Outlet`, so it adds no layout of
// its own — it exists purely to own that boundary.
export const router = createBrowserRouter([
  {
    errorElement: <ErrorScreen />,
    children: [
      {
        path: '/',
        element: <PublicLayout />,
        children: [
          // The home page *is* the pre-booking page as of 2026-08-12 — the previous
          // `BuyerHome` landing page is deleted, not parked. Edge-to-edge: a
          // launch landing page whose colour bands and carousels run to the viewport
          // edge, so it takes `full` rather than `wide` and renders its own top
          // spacing under the fixed navbar. `hideNavOnScroll`: its sections (the
          // pinned trust card in particular) want the whole viewport, so the navbar
          // gets out of the way as soon as the visitor scrolls and comes back only
          // at the top.
          // `preLaunch`: this is a pre-booking page for an unlaunched product, so
          // the navbar shows the wordmark and nothing else — no nav items and no
          // "Sign in", both of which lead into surfaces that are not open yet.
          // `PublicLayout` reads it off the match, the same way it reads `full`.
          {
            index: true,
            element: <PreBooking />,
            handle: { full: true, hideNavOnScroll: true, preLaunch: true },
          },
          // Kept as a redirect rather than removed: this was the page's own URL for
          // long enough to be linked, bookmarked and shared, and it is still what
          // the copy in `prebookingContent` calls the offering.
          { path: 'pre-booking', element: <Navigate to="/" replace /> },
          { path: 'projects', element: <BuyerProjects /> },
          // Full-bleed: this page is a dense data layout, not reading-width copy
          // like Home. `PublicLayout` reads the flag off the match via useMatches.
          { path: 'projects/:id', element: <BuyerProjectDetail />, handle: { wide: true } },
        ],
      },
      {
        element: <AuthLayout />,
        children: [
          { path: '/login', element: <Login /> },
          { path: '/verify', element: <Verify /> },
        ],
      },
      // Outside AuthLayout on purpose: that is a narrow two-column card sized for a
      // phone-number form, and the company step of this wizard has more fields than
      // it can hold.
      { path: '/register/builder', element: <BuilderRegister /> },
      // Same reasoning — the photo picker needs more room than AuthLayout's card.
      { path: '/onboarding', element: <Onboarding /> },
      {
        path: '/buyer',
        element: <BuyerLayout />,
        children: [
          // The signed-in buyer's landing page is the same pre-booking page, by
          // explicit request when `BuyerHome` was removed. Worth knowing that it is
          // builder-facing copy, so this is a placeholder for a real buyer landing
          // page rather than a considered destination. `full` is read off this
          // handle by `TopNavLayout`, the same way `PublicLayout` reads it.
          { index: true, element: <PreBooking />, handle: { full: true, hideNavOnScroll: true } },
          { path: 'inquiries', element: <BuyerInquiries /> },
          { path: 'favorites', element: <BuyerFavorites /> },
          { path: 'account', element: <BuyerAccount /> },
        ],
      },
      {
        path: '/builder',
        element: <BuilderLayout />,
        children: [
          { index: true, element: <BuilderDashboard /> },
          { path: 'listings', element: <BuilderListings /> },
          { path: 'listings/new', element: <BuilderListingNew /> },
          // Opening a listing shows it; editing is a deliberate second step behind
          // the Edit button. This used to send ':id' straight to the form, so there
          // was no way to just look at a listing.
          { path: 'listings/:id', element: <BuilderListingDetail /> },
          // Same component as 'new': it loads the listing when an id is present,
          // so the create and edit forms cannot drift apart.
          { path: 'listings/:id/edit', element: <BuilderListingNew /> },
          { path: 'inquiries', element: <BuilderInquiries /> },
          { path: 'account', element: <BuilderAccount /> },
        ],
      },
      {
        path: '/admin',
        element: <AdminLayout />,
        children: [
          { index: true, element: <AdminDashboard /> },
          { path: 'projects', element: <AdminProjects /> },
          { path: 'companies', element: <AdminCompanies /> },
          { path: 'companies/:companyId', element: <AdminCompanyDetail /> },
          { path: 'builders', element: <AdminBuilders /> },
          { path: 'users', element: <AdminUsers /> },
          { path: 'recommendations', element: <AdminRecommendations /> },
          { path: 'staff', element: <AdminStaff /> },
          { path: 'purchases', element: <AdminPurchases /> },
          { path: 'reports', element: <AdminReports /> },
          { path: 'reports/new', element: <AdminReportEditor /> },
          // Same component as 'new': it loads the report when an id is present,
          // so the create and edit forms cannot drift apart.
          { path: 'reports/:reportId', element: <AdminReportEditor /> },
        ],
      },
      // Catch-all. An unmatched URL would otherwise throw a 404 route error and
      // land on the boundary above; routing it to the same component as a normal
      // match keeps the browser URL intact (no redirect to '/'), so the visitor
      // can see and correct what they typed.
      { path: '*', element: <ErrorScreen /> },
    ],
  },
]);
