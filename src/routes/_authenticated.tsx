import { Outlet, createFileRoute, redirect } from '@tanstack/react-router';
import { getAuth, getSignInUrl } from '@workos/authkit-tanstack-react-start';
import { Suspense } from 'react';

export const Route = createFileRoute('/_authenticated')({
  loader: async ({ location }) => {
    const { user } = await getAuth();
    if (!user) {
      const path = location.pathname;
      const href = await getSignInUrl({ data: { returnPathname: path } });
      throw redirect({ href });
    }
  },
  component: AuthenticatedLayout,
});

function PageSkeleton() {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-sm border-b">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center">
          <div className="w-5 h-5 bg-muted/50 rounded animate-pulse mr-6" />
          <div className="h-5 w-24 bg-muted rounded animate-pulse" />
        </div>
      </header>
      <main className="max-w-xl mx-auto px-4 py-6">
        <div className="space-y-4">
          <div className="h-8 w-32 bg-muted rounded animate-pulse" />
          <div className="h-24 bg-muted/50 rounded-lg animate-pulse" />
          <div className="h-24 bg-muted/50 rounded-lg animate-pulse" />
        </div>
      </main>
    </div>
  );
}

function AuthenticatedLayout() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Outlet />
    </Suspense>
  );
}
