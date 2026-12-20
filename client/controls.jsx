import { useId, useRef, useState } from 'react';
import { CircleAlert } from 'lucide-react';
import { fieldErrors } from '../shared/validation.js';

export function Brand() {
  return <div className="brand">
    <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
      <rect width="40" height="40" rx="11" fill="#5c40dc" />
      <path d="M9 10h6v20H9zM17 19l8-9h7L23 20l9 10h-8l-7-9z" fill="white"/>
      <path d="M17 21l7 9h8l-9-10z" fill="#c6f5ae"/>
    </svg>Kitroom
  </div>;
}

export function Alert({ children }) {
  return children && <div className="alert" role="alert"><CircleAlert size={18}/><span>{children}</span></div>;
}

export function Field({ label, error, choices, multiline, ...props }) {
  const id = useId();
  const attrs = { id, ...props, 'aria-invalid': !!error, 'aria-describedby': error ? id + '-err' : undefined };
  return <div className="field">
    <label htmlFor={id}>{label}</label>
    {choices ? <select {...attrs}>{choices.map(c => <option key={c}>{c}</option>)}</select> :
      multiline ? <textarea rows="3" {...attrs}/> : <input {...attrs}/>}
    {error && <small id={id + '-err'}>{error}</small>}
  </div>;
}

// Capture values before disabling controls. Uncontrolled fields retain drafts on failure.
export function useSubmission(schema, extras, save) {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function submit(event) {
    event.preventDefault();
    if (lock.current) return;
    const values = { ...Object.fromEntries(new FormData(event.currentTarget)), ...extras };
    const parsed = schema?.safeParse(values);
    if (parsed && !parsed.success) {
      setError({ message: 'Check the highlighted fields.', fields: fieldErrors(parsed.error) });
      return;
    }
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await save(parsed?.data ?? values);
    } catch (problem) {
      setError(problem);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { submit, busy, error, errors: error?.fields ?? {} };
}
