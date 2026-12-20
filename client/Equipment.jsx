import { useEffect, useRef } from 'react';
import { ArrowUpRight, MapPin, Pencil, Trash2, Undo2, X } from 'lucide-react';
import { CATEGORIES, dueLabel, formatDate, stateOf, today, addDays } from '../shared/desk.js';
import { asset, edit, checkout, revision } from '../shared/validation.js';
import { Alert, Field, useSubmission } from './controls.jsx';
import { Illustration } from './Illustration.jsx';

export const labels = { all: 'Total items', available: 'Available', out: 'On-time loans', overdue: 'Overdue' };

function Badge({ item, day }) {
  const status = stateOf(item, day);
  return <span className={'badge ' + status}>{status === 'out' ? 'On loan' : labels[status]}</span>;
}

function Action({ item, open }) {
  return <button className={item.loan ? 'secondary' : 'tinted'} onClick={() => open(item.loan ? 'back' : 'out', item)}>
    {item.loan ? <>Return <Undo2/></> : <>Check out <ArrowUpRight/></>}
  </button>;
}

export function Equipment({ item, day, open, compact }) {
  return <article className={'equipment ' + stateOf(item, day)}>
    <button className={'art ' + item.category} aria-label={'View ' + item.name} onClick={() => open('view', item)}>
      <Illustration kind={item.category}/>
      {!compact && <Badge item={item} day={day}/>}
    </button>
    <div className="identity">
      <div className="meta"><code>{item.tag}</code> · {item.category}</div>
      <h3><button className="plain" onClick={() => open('view', item)}>{item.name}</button></h3>
    </div>
    {compact && <Badge item={item} day={day}/>}
    <div className="cardFoot">
      {item.loan ? <div className="loanSummary">
        <strong>{item.loan.borrower}</strong>
        <span>{dueLabel(item.loan.dueDate, day)}</span>
      </div> : <span className="shelf"><MapPin/>{item.location}</span>}
      <Action item={item} open={open}/>
    </div>
  </article>;
}

export function Record({ item, entry, open }) {
  return <article className="record">
    <div><code>{item.tag}</code><h3><button className="plain" onClick={() => open('view', item)}>{item.name}</button></h3></div>
    <div><small>Borrower</small>{entry.borrower}</div>
    <div><small>Checked out</small>{formatDate(entry.checkedOutAt)}</div>
    <div><small>Returned</small>{formatDate(entry.returnedAt)}</div>
    {entry.note && <p>{entry.note}</p>}
  </article>;
}

function Details({ item, open, day }) {
  return <>
    <div className={'art ' + item.category}><Illustration kind={item.category}/><Badge item={item} day={day}/></div>
    <div className="meta"><code>{item.tag}</code> · {item.category} · {item.location}</div>
    {item.loan && <div className="loanInfo">
      <strong>{item.loan.borrower}</strong>
      <span>Checked out {formatDate(item.loan.checkedOutAt)} · Due {formatDate(item.loan.dueDate)}</span>
      {item.loan.note && <p>{item.loan.note}</p>}
    </div>}
    <div className="actions">
      {!item.loan && <button className="icon dangerText" aria-label="Delete equipment" onClick={() => open('remove', item)}><Trash2/></button>}
      <button className="secondary" onClick={() => open('edit', item)}><Pencil/> Edit</button>
      <Action item={item} open={open}/>
    </div>
    <h3>Recent returns</h3>
    {!item.history.length && <p>No returns recorded.</p>}
    {item.history.map(entry => <div className="past" key={entry.loanId}>
      <strong>{entry.borrower}</strong><span>{formatDate(entry.returnedAt)}</span>
    </div>)}
  </>;
}

const titles = { add: 'Add equipment', edit: 'Edit equipment', remove: 'Delete equipment?', out: 'Check out', back: 'Record return' };
const actions = { add: 'Add equipment', edit: 'Save changes', remove: 'Delete', out: 'Confirm checkout', back: 'Confirm return' };

export function EquipmentDialog({ mode, item, current, day, open, save, close }) {
  const ref = useRef(null);
  const schemas = { add: asset, edit, remove: revision, out: checkout(today()) };
  const extras = item && mode !== 'back' ? { revision: item.revision } : {};
  const { busy, submit, errors, error } = useSubmission(schemas[mode], extras, save);
  const stale = item && current?.revision !== item.revision;
  useEffect(() => {
    const dialog = ref.current;
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute('open', '');
    return () => dialog.close?.();
  }, []);
  return <dialog ref={ref} aria-labelledby="title" onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
    <div className="dialogHead">
      <h2 id="title">{titles[mode] || item.name}</h2>
      <button className="icon" aria-label="Close" disabled={busy} onClick={close}><X/></button>
    </div>
    {mode === 'view' ? <Details {...{ item, day, open }}/> :
      <form onSubmit={submit} noValidate>
        {item && <p className="summary"><code>{item.tag}</code> {item.name}</p>}
        <fieldset disabled={busy}>
          {['add', 'edit'].includes(mode) && <>
            <Field label="Equipment name" name="name" defaultValue={item?.name} placeholder="Mirrorless camera" error={errors.name}/>
            <div className="pair">
              <Field label="Asset tag" name="tag" placeholder="CAM-01" defaultValue={item?.tag} error={errors.tag}/>
              <Field label="Category" choices={CATEGORIES} name="category" defaultValue={item?.category} error={errors.category}/>
            </div>
            <Field label="Storage location" name="location" defaultValue={item?.location} placeholder="Locker A" error={errors.location}/>
          </>}
          {mode === 'out' && <>
            <Field label="Borrower" name="borrower" error={errors.borrower} placeholder="Full name"/>
            <Field label="Due date (India time)" name="dueDate" type="date" min={day} defaultValue={addDays(day, 3)} error={errors.dueDate}/>
            <Field label="Note (optional)" name="note" multiline placeholder="Accessories or condition" error={errors.note}/>
          </>}
          {mode === 'remove' && <p>This permanently deletes the item and all its return records.</p>}
          {mode === 'back' && <div className="loanInfo">
            <strong>{item.loan.borrower}</strong>
            <span>Due {formatDate(item.loan.dueDate)} · Store in {item.location}</span>
            {item.loan.note && <p>{item.loan.note}</p>}
          </div>}
          <Alert>{error && <>{error.message}{stale && (current?.loan ?
            ' ' + current.loan.borrower + ' has this item. Close the form to see the latest details.' :
            ' Close this form to see the updated inventory.')}</>}</Alert>
          <div className="actions">
            <button className="secondary" type="button" onClick={close}>Cancel</button>
            <button disabled={!!stale} className={mode === 'remove' ? 'danger' : 'primary'}>{busy ? 'Saving…' : actions[mode]}</button>
          </div>
        </fieldset>
      </form>}
  </dialog>;
}
