import { handleDeleteAccount, type DeleteAccountDeps } from '../../supabase/functions/delete-account/handler.ts';

function setup(over: Partial<DeleteAccountDeps> = {}) {
  const deleted: string[] = [];
  let events = 0;
  const deps: DeleteAccountDeps = {
    authenticate: async (req) => (req.headers.get('Authorization') === 'Bearer user-token' ? { userId: 'user-1', isGuest: false } : null),
    deleteUser: async (id) => {
      deleted.push(id);
    },
    recordDeleted: async () => {
      events += 1;
    },
    ...over,
  };
  return { deps, deleted, events: () => events };
}

const post = (token: string | null, body: unknown = {}) =>
  new Request('https://x/functions/v1/delete-account', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(body),
  });

describe('delete-account', () => {
  it('deletes the caller and leaves one anonymous account_deleted event', async () => {
    const { deps, deleted, events } = setup();
    const res = await handleDeleteAccount(post('user-token'), deps);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'deleted' });
    expect(deleted).toEqual(['user-1']);
    expect(events()).toBe(1);
  });

  it('only ever deletes the caller, whatever the body says', async () => {
    const { deps, deleted } = setup();
    await handleDeleteAccount(post('user-token', { user_id: 'someone-else' }), deps);
    expect(deleted).toEqual(['user-1']);
  });

  it('needs a signed-in caller', async () => {
    const { deps, deleted } = setup();
    expect((await handleDeleteAccount(post(null), deps)).status).toBe(401);
    expect((await handleDeleteAccount(post('stolen'), deps)).status).toBe(401);
    expect(deleted).toEqual([]);
  });

  it('reports a failed delete and records nothing', async () => {
    const { deps, events } = setup({
      deleteUser: async () => {
        throw new Error('auth down');
      },
    });
    const res = await handleDeleteAccount(post('user-token'), deps);
    expect(res.status).toBe(500);
    expect(events()).toBe(0);
  });

  it('still succeeds if the event cannot be written', async () => {
    const { deps } = setup({
      recordDeleted: async () => {
        throw new Error('events down');
      },
    });
    expect((await handleDeleteAccount(post('user-token'), deps)).status).toBe(200);
  });

  it('asks RevenueCat to forget the caller after the account is gone (Stage 50)', async () => {
    const order: string[] = [];
    const { deps } = setup({
      deleteUser: async (id) => {
        order.push(`delete ${id}`);
      },
      forgetStoreCustomer: async (id) => {
        order.push(`forget ${id}`);
      },
    });
    expect((await handleDeleteAccount(post('user-token', { user_id: 'someone-else' }), deps)).status).toBe(200);
    expect(order).toEqual(['delete user-1', 'forget user-1']);
  });

  it('still succeeds if RevenueCat cannot be reached, and never asks when the delete failed', async () => {
    const forgot: string[] = [];
    const down = setup({
      forgetStoreCustomer: async () => {
        throw new Error('revenuecat down');
      },
    });
    expect((await handleDeleteAccount(post('user-token'), down.deps)).status).toBe(200);
    const failed = setup({
      deleteUser: async () => {
        throw new Error('auth down');
      },
      forgetStoreCustomer: async (id) => {
        forgot.push(id);
      },
    });
    expect((await handleDeleteAccount(post('user-token'), failed.deps)).status).toBe(500);
    expect(forgot).toEqual([]);
  });
});
