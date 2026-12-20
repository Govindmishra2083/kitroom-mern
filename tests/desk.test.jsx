import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../client/App.jsx';
import { Desk } from '../client/Desk.jsx';
import { makeDemo, demoManager } from '../client/demoStore.js';
import { today } from '../shared/desk.js';

const item = { id: '1', name: 'Mirrorless', tag: 'KR-01', category: 'Camera', location: 'Shelf', revision: 0, loan: null, history: [] };
const out = { ...item, revision: 1, loan: { borrower: 'Jai', loanId: 'abc', dueDate: today(), checkedOutAt: new Date().toISOString() } };
const button = name => screen.getByRole('button', { name });
const field = name => screen.getByLabelText(name);
const show = api => render(<Desk api={api} manager={demoManager} leave={vi.fn()}/>);
const problem = (status, message) => Object.assign(new Error(message), { status });
const deferred = () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
};

async function startCheckout(api) {
  show(api);
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Check out' }));
  await user.type(field('Borrower'), 'Jai');
  return user;
}

describe('desk requests', () => {
  it('aborts an old read and ignores a late success even if transport ignores cancellation', async () => {
    const slow = deferred();
    const api = vi.fn().mockResolvedValueOnce([item]).mockReturnValueOnce(slow.promise).mockResolvedValueOnce([out]);
    show(api);
    await screen.findByText('Mirrorless');
    fireEvent.click(button('Refresh inventory'));
    fireEvent.click(button('Refresh inventory'));
    await screen.findByText('Jai');
    expect(api.mock.calls[1][1].signal.aborted).toBe(true);
    await act(async () => slow.resolve([item]));
    expect(button('Return')).toBeInTheDocument();
    expect(screen.queryByText('Check out')).toBeNull();
  });

  it('keeps borrower and due date after a failed request, then accepts a retry', async () => {
    const api = vi.fn().mockResolvedValueOnce([item]).mockRejectedValueOnce(problem(500, 'Please retry')).mockResolvedValueOnce(out);
    const user = await startCheckout(api);
    const date = field('Due date (India time)').value;
    await user.click(button('Confirm checkout'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Please retry');
    expect(field('Borrower')).toHaveValue('Jai');
    expect(field('Due date (India time)')).toHaveValue(date);
    expect(button('Confirm checkout')).toBeEnabled();
    expect(button('Check out')).toBeInTheDocument();
    await user.click(button('Confirm checkout'));
    expect(await screen.findByText('Jai')).toBeInTheDocument();
  });

  it('sends a single checkout on a double-click and uses the returned record', async () => {
    const pending = deferred();
    const api = vi.fn().mockResolvedValueOnce([item]).mockReturnValueOnce(pending.promise);
    const user = await startCheckout(api);
    await user.dblClick(button('Confirm checkout'));
    expect(button('Saving…')).toBeDisabled();
    expect(api).toHaveBeenCalledTimes(2);
    expect(api.mock.calls[1]).toEqual(['/assets/1/loans', { method: 'POST', body: {
      borrower: 'Jai', dueDate: field('Due date (India time)').value, revision: 0, note: '',
    } }]);
    await act(async () => pending.resolve({ ...out, name: 'From database' }));
    expect(button('From database')).toBeInTheDocument();
  });

  it('reloads the equipment on conflict', async () => {
    const api = vi.fn().mockResolvedValueOnce([item]).mockRejectedValueOnce(problem(409, 'Already on loan')).mockResolvedValueOnce([out]);
    const user = await startCheckout(api);
    await user.click(button('Confirm checkout'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Already on loan');
    expect(screen.getByRole('alert')).toHaveTextContent('Jai');
    expect(button('Confirm checkout')).toBeDisabled();
    await user.click(button('Cancel'));
    expect(button('Return')).toBeInTheDocument();
    expect(screen.getByText('Jai')).toBeVisible();
  });
});

describe('manager workflow', () => {
  it('registers, shows an empty inventory, then signs out', async () => {
    const user = userEvent.setup();
    const api = vi.fn().mockRejectedValueOnce(problem(401, 'Sign in')).mockResolvedValueOnce(demoManager)
      .mockResolvedValueOnce([]).mockResolvedValueOnce(null);
    render(<App api={api}/>);
    await user.click(await screen.findByRole('button', { name: 'Create account' }));
    await user.type(field('Full name'), 'Riya Patel');
    await user.type(field('Email address'), 'RIYA@example.org');
    await user.type(field('Password'), 'sample-test');
    await user.click(button('Create account'));
    expect(await screen.findByText('Your shelves are empty')).toBeVisible();
    expect(api.mock.calls[1][1].body.email).toBe('riya@example.org');
    await user.click(button('Sign out'));
    expect(await screen.findByText('Welcome back')).toBeVisible();
  });

  it('creates, edits and deletes a record via the details dialog', async () => {
    const user = userEvent.setup();
    show(makeDemo());
    await screen.findByText('Mirrorless Camera');
    await user.click(button('Add equipment'));
    await user.type(field('Equipment name'), 'Mini cam');
    await user.type(field('Storage location'), 'Office');
    await user.type(field('Asset tag'), 'kr-001');
    const submit = () => within(screen.getByRole('dialog')).getByRole('button', { name: 'Add equipment' });
    await user.click(submit());
    expect(await screen.findByText('Choose a different tag.')).toBeVisible();
    await user.type(field('Asset tag'), '1');
    await user.click(submit());
    await user.click(await screen.findByRole('button', { name: 'Mini cam' }));
    await user.click(button('Edit'));
    await user.type(field('Equipment name'), ' V2');
    await user.click(button('Save changes'));
    await user.click(button('Mini cam V2'));
    await user.click(button('Delete equipment'));
    await user.click(button('Delete'));
    expect(screen.queryByText('Mini cam V2')).toBeNull();
  });

  it('filters, checks out, returns and finds the archived loan by borrower', async () => {
    const user = userEvent.setup();
    show(makeDemo());
    await screen.findByText('Mirrorless Camera');
    await user.type(field('Search'), 'kr-001');
    await user.click(button('Check out'));
    await user.type(field('Borrower'), 'Alex Kim');
    await user.click(button('Confirm checkout'));
    await user.click(button('Loans'));
    await user.type(field('Search'), 'alex');
    await user.click(button('Return'));
    await user.click(button('Confirm return'));
    expect(await screen.findByText('No matches')).toBeVisible();
    await user.click(button('History'));
    await user.type(field('Search'), 'alex');
    expect(screen.getByText('Alex Kim')).toBeVisible();
    expect(button('Mirrorless Camera')).toBeVisible();
  });
});
