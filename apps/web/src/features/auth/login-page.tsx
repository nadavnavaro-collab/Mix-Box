import { Navigate, useSearchParams } from 'react-router-dom';
import { type LoginTab, routes, SEARCH_PARAMS } from '../../lib/routes';
import { useSearchParamsPatch } from '../../lib/use-search-param';
import { Tabs } from '../../ui/tabs';
import { authFailure } from './auth-failure';
import { LoginForm, type LoginFormProps } from './components/login-form';
import {
  RegisterForm,
  type RegisterFormProps,
} from './components/register-form';
import {
  formCardClass,
  loginLayoutClass,
  WELCOME_IMAGE,
  welcomePanelClass,
} from './constants';
import { AUTH_COPY } from './copy';
import { useLogin, useMe, useRegister } from './hooks';
import { safeReturnTo } from './safe-return-to';

const TABS = [
  { id: 'login', label: AUTH_COPY.tabs.login },
  { id: 'register', label: AUTH_COPY.tabs.register },
] as const satisfies readonly { id: LoginTab; label: string }[];

const toTab = (value: string | null): LoginTab =>
  value === 'register' ? 'register' : 'login';

/**
 * /login: the login and register tabs. Once someone is logged in (now, or
 * already) they go on to `returnTo` when it is a path on this site.
 */
export function LoginRoute() {
  const [params] = useSearchParams();
  const patch = useSearchParamsPatch();
  const me = useMe();
  const login = useLogin();
  const register = useRegister();

  const returnTo = params.get(SEARCH_PARAMS.returnTo) ?? undefined;
  if (me.data) return <Navigate to={safeReturnTo(returnTo)} replace />;

  return (
    <LoginPage
      tab={toTab(params.get(SEARCH_PARAMS.tab))}
      onTabChange={(tab) =>
        patch(
          { [SEARCH_PARAMS.tab]: tab === 'login' ? undefined : tab },
          { replace: true },
        )
      }
      login={{
        pending: login.isPending,
        failure: authFailure(login.error),
        onSubmit: (request) => login.mutate(request),
      }}
      register={{
        pending: register.isPending,
        failure: authFailure(register.error),
        loginHref: routes.login({ returnTo }),
        onSubmit: (request) => register.mutate(request),
      }}
    />
  );
}

export type LoginPageProps = {
  tab: LoginTab;
  onTabChange: (tab: LoginTab) => void;
  login: LoginFormProps;
  register: RegisterFormProps;
};

export function LoginPage({
  tab,
  onTabChange,
  login,
  register,
}: LoginPageProps) {
  return (
    <div className={loginLayoutClass}>
      <div className={welcomePanelClass}>
        <img src={WELCOME_IMAGE} alt="" className="w-full max-w-95" />
        <h1 className="m-0 text-section font-extrabold">
          {AUTH_COPY.welcome.title}
        </h1>
        <p className="m-0 text-control leading-relaxed text-ink-soft">
          {AUTH_COPY.welcome.text}
        </p>
      </div>
      <section className={formCardClass}>
        <Tabs
          label={AUTH_COPY.tabsLabel}
          tabs={TABS}
          selected={tab}
          onSelect={onTabChange}
        >
          {tab === 'login' ? (
            <LoginForm {...login} />
          ) : (
            <RegisterForm {...register} />
          )}
        </Tabs>
      </section>
    </div>
  );
}
