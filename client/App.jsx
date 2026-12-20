import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { registration, login } from '../shared/validation.js';
import { request } from './api.js';
import { Alert, Brand, Field, useSubmission } from './controls.jsx';
import { Illustration } from './Illustration.jsx';
import { Desk } from './Desk.jsx';

function Access({ api, enter, expired }) {
  const [create, setCreate] = useState(false);
  return <main className="access">
    <div className="poster">
      <div className="caption">MEDIA LIBRARY &nbsp; / &nbsp; EQUIPMENT DESK</div>
      <h1>Every piece of kit,<br/>accounted for.</h1>
      <div className="scene"><Illustration kind="Camera"/></div>
      <p>Track who has your gear, when it’s due and where it belongs.</p>
    </div>
    <div className="accessForm">
      <Brand/>
      <h2>{create ? 'Create your desk' : 'Welcome back'}</h2>
      <p>{create ? 'Start a private inventory for your equipment.' :
        expired ? 'Your session has ended. Please sign in again.' : 'Sign in to manage your equipment.'}</p>
      <Credentials key={String(create)} {...{ create, api, enter, setCreate }}/>
    </div>
  </main>;
}

function Credentials({ create, api, enter, setCreate }) {
  const { submit, errors, error, busy } = useSubmission(create ? registration : login, {}, async body => {
    enter(await api(create ? '/auth/register' : '/auth/login', { method: 'POST', body }));
  });
  return <form onSubmit={submit} noValidate>
    <fieldset disabled={busy}>
      {create && <Field label="Full name" name="name" autoComplete="name" error={errors.name}/>}
      <Field label="Email address" name="email" type="email" autoComplete="email" error={errors.email}/>
      <Field label="Password" name="password" type="password" placeholder={create ? 'At least 8 characters' : ''}
        autoComplete={create ? 'new-password' : 'current-password'} error={errors.password}/>
      <Alert>{error?.message}</Alert>
      <button className="primary">{busy ? 'Please wait…' : create ? 'Create account' : 'Sign in'} <ArrowRight/></button>
      <div className="switch">{create ? 'Have an account? ' : 'New to Kitroom? '}
        <button type="button" className="link" onClick={() => setCreate(!create)}>{create ? 'Sign in' : 'Create account'}</button>
      </div>
    </fieldset>
  </form>;
}

export function App({ api = request }) {
  const [manager, setManager] = useState();
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    api('/auth/me', { signal: controller.signal })
      .then(profile => { if (!controller.signal.aborted) setManager(profile); })
      .catch(err => {
        if (controller.signal.aborted) return;
        if (err.status === 401) setManager(null);
        else setError(err.message);
      });
    return () => controller.abort();
  }, [api]);
  if (error) return <main className="center"><Alert>{error}</Alert><button onClick={() => location.reload()}>Retry</button></main>;
  if (manager === undefined) return <main className="center" role="status">Opening Kitroom…</main>;
  if (!manager) return <Access api={api} enter={setManager} expired={expired}/>;
  return <Desk manager={manager} api={api} leave={timedOut => {
    setExpired(timedOut);
    setManager(null);
  }}/>;
}
