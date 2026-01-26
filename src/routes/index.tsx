import { Link, createFileRoute } from '@tanstack/react-router';
import { Authenticated, Unauthenticated } from 'convex/react';
import { useAuth } from '@workos/authkit-tanstack-react-start/client';
import { getAuth, getSignInUrl, getSignUpUrl } from '@workos/authkit-tanstack-react-start';
import type { User } from '@workos/authkit-tanstack-react-start';

export const Route = createFileRoute('/')({
  component: Home,
  loader: async () => {
    const { user } = await getAuth();
    const signInUrl = await getSignInUrl();
    const signUpUrl = await getSignUpUrl();

    return { user, signInUrl, signUpUrl };
  },
});

function Home() {
  const { user, signInUrl, signUpUrl } = Route.useLoaderData();
  return <HomeContent user={user} signInUrl={signInUrl} signUpUrl={signUpUrl} />;
}

function HomeContent({ user, signInUrl, signUpUrl }: { user: User | null; signInUrl: string; signUpUrl: string }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-sm border-b">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-between">
          <span className="font-semibold text-lg">BehaviorTrace</span>
          {user && <UserMenu user={user} />}
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4">
        <Authenticated>
          <AuthenticatedHome />
        </Authenticated>
        <Unauthenticated>
          <SignInForm signInUrl={signInUrl} signUpUrl={signUpUrl} />
        </Unauthenticated>
      </main>
    </div>
  );
}

function SignInForm({ signInUrl, signUpUrl }: { signInUrl: string; signUpUrl: string }) {
  return (
    <div className="py-20 flex flex-col items-center">
      <h1 className="text-3xl font-bold mb-2">BehaviorTrace</h1>
      <p className="text-muted mb-10">Track behaviors. See results.</p>

      <div className="w-full max-w-xs space-y-3">
        <a href={signInUrl} className="block">
          <button className="w-full h-11 bg-foreground text-background rounded-full font-medium hover:opacity-90 transition-opacity">
            Sign in
          </button>
        </a>
        <a href={signUpUrl} className="block">
          <button className="w-full h-11 border rounded-full font-medium hover:bg-foreground/5 transition-colors">
            Create account
          </button>
        </a>
      </div>
    </div>
  );
}

function AuthenticatedHome() {
  return (
    <div className="py-6">
      <nav className="space-y-1">
        <NavLink to="/log" label="Log" description="Track your daily behaviors" />
        <NavLink to="/progress" label="Progress" description="Visualize your improvement" />
        <NavLink to="/behaviors" label="Behaviors" description="Manage what you track" />
      </nav>
    </div>
  );
}

function NavLink({ to, label, description }: { to: string; label: string; description: string }) {
  return (
    <Link
      to={to}
      className="flex items-center justify-between p-4 -mx-4 hover:bg-foreground/5 transition-colors rounded-lg"
    >
      <div>
        <div className="font-medium">{label}</div>
        <div className="text-sm text-muted">{description}</div>
      </div>
      <svg className="w-5 h-5 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5l7 7-7 7" />
      </svg>
    </Link>
  );
}

function UserMenu({ user }: { user: User }) {
  const { signOut } = useAuth();

  return (
    <div className="flex items-center gap-3">
      <span className="text-sm text-muted hidden sm:block">{user.email}</span>
      <button
        onClick={() => signOut()}
        className="text-sm text-muted hover:text-foreground transition-colors"
      >
        Sign out
      </button>
    </div>
  );
}
