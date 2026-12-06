import { describe, expect, it } from 'vitest';

import { ApiError, BarkaPay } from '../src/index';
import { FakeFetch, jsonResponse, ok, textResponse, type Reply } from './fakeFetch';

/** A link exactly as GET /{cc}/v1/payments/links/{id} returns it. */
const LINK = {
  public_id: 'PL-0198c2f1-9f6a-7c4e-b1d2-3a4b5c6d7e8f',
  slug: '9j32HfkT2mQx4',
  url: 'https://checkout.example/9j32HfkT2mQx4',
  status: 'active',
  source: 'api',
  usage: 'single',
  amount: { type: 'fixed', value: '25000', min: null, max: null, currency: 'XOF' },
  title: 'Facture #1234',
  description: null,
  order: { id: 'INV-1234' },
  redirect: { success_url: 'https://shop.example/ok', cancel_url: null },
  restrictions: { countries: ['BF'], operators: ['orange', 'moov'] },
  payer: {
    full_name: 'Moussa Diallo',
    email: 'moussa@example.com',
    phone: null,
    locale: 'fr',
  },
  collect: { email: 'required' },
  notify: { email_invoice: true },
  expires_at: '2026-12-31T23:59:59+00:00',
  stats: { payments_count: 0, total_collected: '0' },
  paid_by_payment_public_id: null,
  created_at: '2026-11-16T10:00:00+00:00',
};

const BASE = 'https://hub.barkapay.com/bf/v1/payments/links';

function client(replies: Reply[]) {
  const http = new FakeFetch(replies);
  const barkapay = new BarkaPay({
    apiKey: 'k_id:s_secret',
    country: 'bf',
    maxRetries: 0,
    fetch: http.fn,
  });
  return { barkapay, http };
}

describe('paymentLinks', () => {
  it('create → POST /payments/links, hydrated', async () => {
    const { barkapay, http } = client([ok({ payment_link: LINK }, undefined, 201)]);

    const link = await barkapay.paymentLinks.create({
      title: 'Facture #1234',
      amount: { type: 'fixed', value: 25000 },
      order: { id: 'INV-1234' },
      payer: { full_name: 'Moussa Diallo', email: 'moussa@example.com', locale: 'fr' },
      redirect: { success_url: 'https://shop.example/ok' },
      expires_at: new Date('2026-12-31T23:59:59Z'),
    });

    expect(http.lastCall?.init.method).toBe('POST');
    expect(http.lastCall?.url).toBe(BASE);
    expect(http.body()).toEqual({
      title: 'Facture #1234',
      amount: { type: 'fixed', value: 25000 },
      order: { id: 'INV-1234' },
      payer: { full_name: 'Moussa Diallo', email: 'moussa@example.com', locale: 'fr' },
      redirect: { success_url: 'https://shop.example/ok' },
      expires_at: '2026-12-31T23:59:59.000Z',
    });

    expect(link).toEqual({
      object: 'payment_link',
      publicId: 'PL-0198c2f1-9f6a-7c4e-b1d2-3a4b5c6d7e8f',
      slug: '9j32HfkT2mQx4',
      url: 'https://checkout.example/9j32HfkT2mQx4',
      status: 'active',
      source: 'api',
      usage: 'single',
      amount: { type: 'fixed', value: '25000', min: null, max: null, currency: 'XOF' },
      title: 'Facture #1234',
      description: null,
      order: { id: 'INV-1234' },
      redirect: { successUrl: 'https://shop.example/ok', cancelUrl: null },
      restrictions: { countries: ['BF'], operators: ['orange', 'moov'] },
      payer: {
        fullName: 'Moussa Diallo',
        email: 'moussa@example.com',
        phone: null,
        locale: 'fr',
      },
      collect: { email: 'required' },
      notifyEmailInvoice: true,
      expiresAt: '2026-12-31T23:59:59+00:00',
      stats: { paymentsCount: 0, totalCollected: '0' },
      paidByPaymentPublicId: null,
      createdAt: '2026-11-16T10:00:00+00:00',
      raw: LINK,
    });
  });

  it('list → GET /payments/links with filters and pagination (no last_page)', async () => {
    const { barkapay, http } = client([
      ok(
        { payment_links: [LINK, { ...LINK, public_id: 'PL-2', status: 'paid' }] },
        {
          current_page: 2,
          per_page: 2,
          total: 14,
        },
      ),
    ]);

    const page = await barkapay.paymentLinks.list({
      status: 'active,paid',
      page: 2,
      per_page: 2,
    });

    expect(http.lastCall?.init.method).toBe('GET');
    expect(http.lastCall?.url).toBe(`${BASE}?status=active%2Cpaid&page=2&per_page=2`);
    expect(page.data.map((l) => [l.publicId, l.status])).toEqual([
      ['PL-0198c2f1-9f6a-7c4e-b1d2-3a4b5c6d7e8f', 'active'],
      ['PL-2', 'paid'],
    ]);
    expect(page.meta).toEqual({ currentPage: 2, lastPage: null, perPage: 2, total: 14 });
  });

  it('list → works without arguments', async () => {
    const { barkapay, http } = client([
      ok({ payment_links: [] }, { current_page: 1, per_page: 25, total: 0 }),
    ]);

    const page = await barkapay.paymentLinks.list();
    expect(http.lastCall?.url).toBe(BASE);
    expect(page.data).toEqual([]);
  });

  it('get → GET /payments/links/{id} by PL- id or by slug', async () => {
    const { barkapay, http } = client([
      ok({ payment_link: LINK }),
      ok({ payment_link: LINK }),
    ]);

    const byId = await barkapay.paymentLinks.get(LINK.public_id);
    expect(http.lastCall?.url).toBe(`${BASE}/${LINK.public_id}`);
    expect(byId.slug).toBe('9j32HfkT2mQx4');

    await barkapay.paymentLinks.get('9j32HfkT2mQx4', { country: 'sn' });
    expect(http.lastCall?.url).toBe(
      'https://hub.barkapay.com/sn/v1/payments/links/9j32HfkT2mQx4',
    );
  });

  it('update → PATCH /payments/links/{id}, nulls preserved to clear fields', async () => {
    const { barkapay, http } = client([
      ok({ payment_link: { ...LINK, title: 'New title' } }),
    ]);

    const link = await barkapay.paymentLinks.update(LINK.public_id, {
      title: 'New title',
      description: null,
      expires_at: null,
      redirect: null,
    });

    expect(http.lastCall?.init.method).toBe('PATCH');
    expect(http.lastCall?.url).toBe(`${BASE}/${LINK.public_id}`);
    expect(http.body()).toEqual({
      title: 'New title',
      description: null,
      expires_at: null,
      redirect: null,
    });
    expect(link.title).toBe('New title');
  });

  it('cancel → DELETE /payments/links/{id}', async () => {
    const { barkapay, http } = client([
      ok({ payment_link: { ...LINK, status: 'canceled' } }),
    ]);

    const link = await barkapay.paymentLinks.cancel(LINK.public_id);

    expect(http.lastCall?.init.method).toBe('DELETE');
    expect(http.lastCall?.url).toBe(`${BASE}/${LINK.public_id}`);
    expect(http.lastCall?.init.body).toBeUndefined();
    expect(link.status).toBe('canceled');
  });

  it('pause / resume → POST /payments/links/{id}/pause|resume', async () => {
    const { barkapay, http } = client([
      ok({ payment_link: { ...LINK, status: 'paused' } }),
      ok({ payment_link: LINK }),
    ]);

    const paused = await barkapay.paymentLinks.pause(LINK.public_id);
    expect(http.lastCall?.init.method).toBe('POST');
    expect(http.lastCall?.url).toBe(`${BASE}/${LINK.public_id}/pause`);
    expect(paused.status).toBe('paused');

    const resumed = await barkapay.paymentLinks.resume(LINK.public_id);
    expect(http.lastCall?.url).toBe(`${BASE}/${LINK.public_id}/resume`);
    expect(resumed.status).toBe('active');
  });

  it('listPayments → GET /payments/links/{id}/payments with the link summary', async () => {
    const { barkapay, http } = client([
      ok(
        {
          payment_link: {
            public_id: LINK.public_id,
            slug: LINK.slug,
            status: 'active',
            stats: { payments_count: 42, total_collected: '1050000' },
          },
          payments: [
            {
              public_id: '0198d4a2-1b2c-7d3e-8f40-5a6b7c8d9e0f',
              status: 'SUCCESSFUL',
              amount: 25000,
              fees: '250.00',
              channel: 'hosted',
              link_public_id: LINK.public_id,
            },
          ],
        },
        { current_page: 1, last_page: 2, per_page: 25, total: 42 },
      ),
    ]);

    const page = await barkapay.paymentLinks.listPayments(LINK.public_id, {
      status: 'SUCCESSFUL',
      from_date: '2026-11-01',
      to_date: '2026-11-30',
    });

    expect(http.lastCall?.init.method).toBe('GET');
    expect(http.lastCall?.url).toBe(
      `${BASE}/${LINK.public_id}/payments?status=SUCCESSFUL&from_date=2026-11-01&to_date=2026-11-30`,
    );
    expect(page.data).toHaveLength(1);
    expect(page.data[0]).toMatchObject({
      object: 'payment',
      status: 'SUCCESSFUL',
      channel: 'hosted',
      linkPublicId: LINK.public_id,
    });
    expect(page.meta).toEqual({ currentPage: 1, lastPage: 2, perPage: 25, total: 42 });
    expect(page.paymentLink).toEqual({
      publicId: LINK.public_id,
      slug: LINK.slug,
      status: 'active',
      stats: { paymentsCount: 42, totalCollected: '1050000' },
    });
  });

  it('never replays a link write on a network failure or a 5xx, only on a 429', async () => {
    const reset = new Error('socket hang up');
    const writes = [
      (p: BarkaPay) => p.paymentLinks.create({ title: 't', amount: { type: 'open' } }),
      (p: BarkaPay) => p.paymentLinks.update('PL-1', { title: 't' }),
      (p: BarkaPay) => p.paymentLinks.cancel('PL-1'),
      (p: BarkaPay) => p.paymentLinks.pause('PL-1'),
      (p: BarkaPay) => p.paymentLinks.resume('PL-1'),
    ];
    const make = (replies: ConstructorParameters<typeof FakeFetch>[0]) => {
      const http = new FakeFetch(replies);
      const barkapay = new BarkaPay({
        apiKey: 'k_id:s_secret',
        country: 'bf',
        maxRetries: 2,
        fetch: http.fn,
      });
      return { http, barkapay };
    };

    for (const run of writes) {
      for (const first of [reset, textResponse(503, '{}'), textResponse(502, '')]) {
        const { http, barkapay } = make([first, ok({ payment_link: LINK })]);
        await expect(run(barkapay)).rejects.toBeInstanceOf(Error);
        expect(http.calls).toHaveLength(1);
      }

      const limited = jsonResponse(
        429,
        { status: 'error', code: 'too_many_requests' },
        { 'retry-after': '0' },
      );
      const { http, barkapay } = make([limited, ok({ payment_link: LINK })]);
      await run(barkapay);
      expect(http.calls).toHaveLength(2);
    }
  });

  it('fails loudly when a success response carries no link', async () => {
    const { barkapay } = client([ok({})]);

    const error = await barkapay.paymentLinks.get('PL-1').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toContain('data.payment_link');
  });

  it('keeps an unknown status readable through raw', async () => {
    const { barkapay } = client([ok({ payment_link: { ...LINK, status: 'archived' } })]);

    const link = await barkapay.paymentLinks.get('PL-1');
    expect(link.status).toBeNull();
    expect(link.raw.status).toBe('archived');
  });
});

describe('payments.create — always a direct payment', () => {
  const DIRECT = {
    operator: 'ORANGE',
    phone_number: '74123456',
    amount: 10000,
    otp: '012345',
    order: { id: 'ORDER-1', unique: true },
  };

  it('POST /payments → a Payment, body sent as given', async () => {
    const { barkapay, http } = client([
      ok({ payment: { public_id: 'p-1', status: 'SUCCESSFUL' } }),
    ]);

    const result = await barkapay.payments.create(DIRECT);

    expect(http.calls).toHaveLength(1);
    expect(http.lastCall?.url).toBe('https://hub.barkapay.com/bf/v1/payments');
    expect(http.body()).toEqual(DIRECT);
    expect(result.object).toBe('payment');
    expect(result.status).toBe('SUCCESSFUL');
  });

  it('never reroutes to the payment-link endpoint, whatever the body says', async () => {
    const { barkapay, http } = client([
      ok({ payment: { public_id: 'p-1', status: 'SUCCESSFUL' } }),
    ]);

    await barkapay.payments.create({ ...DIRECT, channel: 'hosted' });

    expect(http.calls).toHaveLength(1);
    expect(http.lastCall?.url).toBe('https://hub.barkapay.com/bf/v1/payments');
  });

  it('sends return_url and cancel_url when given', async () => {
    const { barkapay, http } = client([
      ok(
        { payment: { public_id: 'p-1', status: 'PROCESSING_OPERATOR' } },
        undefined,
        202,
      ),
    ]);

    await barkapay.payments.create(
      {
        ...DIRECT,
        operator: 'WAVE',
        return_url: 'https://shop.example/thanks?cart=42',
        cancel_url: 'https://shop.example/cart',
      },
      { country: 'sn' },
    );

    expect(http.lastCall?.url).toBe('https://hub.barkapay.com/sn/v1/payments');
    expect(http.body()).toMatchObject({
      return_url: 'https://shop.example/thanks?cart=42',
      cancel_url: 'https://shop.example/cart',
    });
  });

  it('leaves return_url and cancel_url out of the body when not given', async () => {
    const { barkapay, http } = client([
      ok({ payment: { public_id: 'p-1', status: 'SUCCESSFUL' } }),
    ]);

    await barkapay.payments.create(DIRECT);

    const body = http.body();
    expect(body).not.toHaveProperty('return_url');
    expect(body).not.toHaveProperty('cancel_url');
    expect(body).not.toHaveProperty('mode');
  });

  it('sends mode: qr and hydrates the QR code of the 202', async () => {
    const { barkapay, http } = client([
      ok(
        {
          payment: {
            public_id: 'p-1',
            status: 'PROCESSING_OPERATOR',
            operator: 'ORANGE',
            mode: 'qr',
            qr_code: 'iVBORw0KGgo',
            deep_links: { maxit: 'https://sugu.orange-sonatel.com/mp/q1' },
            expires_at: '2026-12-06T10:15:00.000000Z',
          },
        },
        undefined,
        202,
      ),
    ]);

    const payment = await barkapay.payments.create(
      {
        operator: 'ORANGE',
        phone_number: '771234567',
        amount: 5000,
        mode: 'qr',
        order: { id: 'ORDER-2', unique: true },
      },
      { country: 'sn' },
    );

    expect(http.lastCall?.url).toBe('https://hub.barkapay.com/sn/v1/payments');
    expect(http.body()).toMatchObject({ operator: 'ORANGE', mode: 'qr' });
    expect(http.body()).not.toHaveProperty('otp');
    expect(payment.status).toBe('PROCESSING_OPERATOR');
    expect(payment.mode).toBe('qr');
    expect(payment.qrCode).toBe('iVBORw0KGgo');
    expect(payment.deepLinks).toEqual({ maxit: 'https://sugu.orange-sonatel.com/mp/q1' });
    expect(payment.expiresAt).toBe('2026-12-06T10:15:00.000000Z');
  });
});
