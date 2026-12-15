import { lazy, Suspense, useId, useRef, useState } from 'react';
import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { Alert, Flex, styled } from '@jfrader/ui';
import { Button } from '../../components/Button';
import { useMutation, useQuery } from '@tanstack/react-query';
import { getRouteApi, useNavigate, useRouter } from '@tanstack/react-router';
import type { AuthMethod, Session } from '../../api/types';
import { ErrorNotice } from '../../components/ErrorNotice';
import { FormTextField } from '../../components/FormTextField';
import { wrappingControlText } from '../../components/control-styles';
import { safeRedirectPath } from '../../lib/safe-redirect';
import { useControlSize } from '../shell/use-shell-layout';
import { visuallyHidden } from '../../components/visually-hidden';
import { AuthLayout } from './AuthLayout';
import { signInWithNostr, signInWithPasskey, signInWithPassword } from './ceremonies';
import { AUTH_METHOD_LABEL } from './labels';
import { HostInstruction } from './HostInstruction';
import { LOGIN_NOTICE, loginState } from './login-state';
import { NostrSignerControl } from './NostrSignerControl';
import { useNostrSigner } from './use-nostr-signer';
import { bootstrapQueryOptions } from './queries';
import { SignInNotice } from './SignInNotice';
import { METHOD_COPY, SIGN_IN_COPY, signInProblem } from './sign-in-problem';
import { useCooldown } from './use-cooldown';
import { useSessionStart } from './use-session-start';
import { LogoutButton } from './LogoutButton';

const EnrollForm = lazy(() => import('./EnrollForm').then((module) => ({ default: module.EnrollForm })));
const route = getRouteApi('/login');

const Hidden = styled.span(visuallyHidden);
const Line = styled.p({ margin: 0 });

const SIGN_IN: Record<Exclude<AuthMethod, 'password'>, () => Promise<Session>> = {
  passkey: signInWithPasskey,
  nostr: signInWithNostr,
};

/** Screens spec §6: `/login` holds sign-in, enrollment and the host-only recovery wording. */
export function LoginPage() {
  const { redirect, notice, enroll } = route.useSearch();
  const navigate = useNavigate();
  const router = useRouter();
  const startSession = useSessionStart();
  const size = useControlSize();
  const bootstrap = useQuery(bootstrapQueryOptions);
  const enrolling = enroll === 1;
  const enteredEnrollment = useRef(false);
  // Leaving enrollment returns focus to the sign-in action the operator came from.
  const [backFromEnroll, setBackFromEnroll] = useState(false);
  const cooldown = useCooldown();
  const [password, setPassword] = useState('');
  const nostrReasonId = useId();
  const signerAvailable = useNostrSigner();

  const enter = (session: Session) => {
    startSession(session);
    void navigate({ href: safeRedirectPath(redirect), replace: true });
  };
  const signIn = useMutation({
    mutationFn: (method: AuthMethod) => method === 'password'
      ? signInWithPassword(password)
      : SIGN_IN[method](),
    onSuccess: (session) => {
      setPassword('');
      enter(session);
    },
    onError: (error, method) => {
      setPassword('');
      const problem = signInProblem(error, method);
      if (problem.kind === 'rate_limited') cooldown.start(problem.seconds);
    },
  });
  const reload = (
    <Button variant="outline" size={size} sx={wrappingControlText(size)} onClick={() => void bootstrap.refetch()} loading={bootstrap.isFetching}>
      Reload
    </Button>
  );
  const enrollmentAction = bootstrap.data?.enrollment_available && (
    <Button variant="ghost" size={size} sx={wrappingControlText(size)} onClick={() => {
      enteredEnrollment.current = true;
      setPassword('');
      setBackFromEnroll(true);
      void navigate({ to: '/login', search: { redirect, notice, enroll: 1 } });
    }} disabled={signIn.isPending}>
      Enroll a sign-in method
    </Button>
  );

  const browser = { passkey: browserSupportsWebAuthn(), nostr: signerAvailable, password: true as const };
  const state = loginState({ browser: { ...browser, nostr: true }, bootstrap, enrolling });
  if (notice === 'sign_out_failed') {
    return (
      <AuthLayout title="Sign out">
        <Alert tone="warning">{LOGIN_NOTICE[notice]}</Alert>
        <LogoutButton variant="outline" retry />
      </AuthLayout>
    );
  }
  switch (state.kind) {
    case 'loading':
      return (
        <AuthLayout title="Sign in" busy>
          <Hidden role="status">Loading sign-in</Hidden>
        </AuthLayout>
      );
    case 'unsupported':
      return (
        <AuthLayout title="Sign in">
          {state.missing.map((method) => (
            <Line key={method}>{METHOD_COPY[method].unsupported}</Line>
          ))}
          {enrollmentAction}
        </AuthLayout>
      );
    case 'error':
      return (
        <AuthLayout title="Sign in">
          <ErrorNotice error={bootstrap.error} />
          {reload}
        </AuthLayout>
      );
    case 'no_method':
      return (
        <AuthLayout title="Sign in">
          <Flex direction="column" gap="sm">
            <Line>{SIGN_IN_COPY.noMethod}</Line>
            <HostInstruction ending=", then reload this page." />
          </Flex>
          {reload}
        </AuthLayout>
      );
    case 'enroll':
      return (
        <AuthLayout title="Enroll">
          <Suspense fallback={<Hidden role="status">Loading enrollment</Hidden>}>
            <EnrollForm
              browser={browser}
              onBack={
                bootstrap.data?.login_available
                  ? () => {
                      if (enteredEnrollment.current) router.history.back();
                      else void navigate({ to: '/login', search: { redirect, notice }, replace: true });
                      setBackFromEnroll(true);
                    }
                  : null
              }
              onSession={enter}
              autoFocus={enteredEnrollment.current}
            />
          </Suspense>
        </AuthLayout>
      );
    case 'sign_in': {
      const pending = (method: AuthMethod) => signIn.isPending && signIn.variables === method;
      // Prefer passkey, then password; Nostr is primary only when it is the sole method.
      const nostrPrimary = !state.passkey && !state.password;
      return (
        <AuthLayout title="Sign in">
          {notice && <Alert tone="info">{LOGIN_NOTICE[notice]}</Alert>}
          {state.password && (
            <form onSubmit={(event) => {
              event.preventDefault();
              if (!password || signIn.isPending || cooldown.active) return;
              signIn.mutate('password');
            }}>
              <Flex direction="column" gap="md">
                <FormTextField
                  label={AUTH_METHOD_LABEL.password}
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  size="lg"
                  value={password}
                  onValueChange={setPassword}
                  disabled={signIn.isPending || cooldown.active}
                  autoFocus={backFromEnroll && !state.passkey}
                  required
                />
                <Button type="submit" tone={state.passkey ? undefined : 'accent'}
                  variant={state.passkey ? 'outline' : 'solid'} size={state.passkey ? size : 'lg'}
                  sx={wrappingControlText(state.passkey ? size : 'lg')}
                  loading={pending('password')} disabled={cooldown.active || signIn.isPending}>
                  {SIGN_IN_COPY.passwordSubmit}
                </Button>
              </Flex>
            </form>
          )}
          {state.passkey && (
            <Button
              tone="accent"
              size="lg"
              sx={wrappingControlText('lg')}
              loading={pending('passkey')}
              disabled={cooldown.active || pending('nostr') || pending('password')}
              autoFocus={backFromEnroll}
              onClick={() => signIn.mutate('passkey')}
            >
              Continue with passkey
            </Button>
          )}
          {state.nostr && (
            <Flex direction="column" gap="sm">
              <Button
                tone={nostrPrimary ? 'accent' : undefined}
                variant={nostrPrimary ? 'solid' : 'outline'}
                size={nostrPrimary ? 'lg' : size}
                sx={wrappingControlText(nostrPrimary ? 'lg' : size)}
                loading={pending('nostr')}
                disabled={!browser.nostr || cooldown.active || pending('passkey') || pending('password')}
                autoFocus={backFromEnroll && nostrPrimary}
                aria-describedby={browser.nostr ? undefined : nostrReasonId}
                onClick={() => signIn.mutate('nostr')}
              >
                Sign in with Nostr
              </Button>
              {!browser.nostr && <Line id={nostrReasonId}>{METHOD_COPY.nostr.unsupported}</Line>}
              <NostrSignerControl disabled={signIn.isPending} />
            </Flex>
          )}
          {signIn.isError && signIn.variables && (
            <SignInNotice problem={signInProblem(signIn.error, signIn.variables)} />
          )}
          {enrollmentAction}
        </AuthLayout>
      );
    }
  }
}
