import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Fathi Factory API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let cookie: string;

  let companyId: number;
  let otherCompanyId: number;
  let smallSizeId: number;
  let bigSizeId: number;

  let smallOrderId: number;
  let bigOrderId: number;

  const CAN_NAME = 'برتقال';

  beforeAll(async () => {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL غير مضبوط. شغّل الاختبار عبر npm run test:e2e');
    }
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
    process.env.AUTH_DISABLED = 'false';

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    prisma = app.get(PrismaService);

    const passwordHash = await bcrypt.hash('secret123', 4);
    await prisma.user.create({ data: { username: 'admin', passwordHash } });

    const company = await prisma.company.create({ data: { name: 'شركة الاختبار' } });
    const otherCompany = await prisma.company.create({ data: { name: 'شركة أخرى' } });
    const smallSize = await prisma.canSize.create({ data: { label: 'نص لتر', sortValue: 0.5 } });
    const bigSize = await prisma.canSize.create({ data: { label: 'دبل', sortValue: 3 } });

    companyId = company.id;
    otherCompanyId = otherCompany.id;
    smallSizeId = smallSize.id;
    bigSizeId = bigSize.id;
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  function http() {
    return request(app.getHttpServer());
  }

  it('يرفض الطلبات غير المسجلة', async () => {
    await http().get('/api/companies').expect(401);
  });

  it('يرفض تسجيل الدخول ببيانات خاطئة', async () => {
    await http()
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'wrong' })
      .expect(401);
  });

  it('يسجل الدخول ويعيد كوكي httpOnly', async () => {
    const response = await http()
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'secret123' })
      .expect(200);

    const setCookie = response.headers['set-cookie'] as unknown as string[];
    expect(setCookie?.length).toBeTruthy();
    expect(setCookie[0]).toContain('HttpOnly');
    cookie = setCookie[0].split(';')[0];
  });

  it('استلام طرد يزيد الرصيد ويسجل الحركة', async () => {
    const response = await http()
      .post('/api/stock/receive')
      .set('Cookie', cookie)
      .send({ companyId, name: CAN_NAME, sizeId: smallSizeId, sheets: 1500, cansPerSheet: 12 })
      .expect(201);

    expect(response.body.before).toBe(0);
    expect(response.body.after).toBe(18_000);
    expect(response.body.canType.stockCans).toBe(18_000);
    expect(response.body.movement).toMatchObject({
      type: 'RECEIVE',
      sheets: 1500,
      cansPerSheet: 12,
      cans: 18_000,
    });
  });

  it('الاستلام لنفس النوع يزيد الرصيد ولا ينشئ نوعًا جديدًا', async () => {
    const response = await http()
      .post('/api/stock/receive')
      .set('Cookie', cookie)
      .send({ companyId, name: CAN_NAME, sizeId: smallSizeId, sheets: 100, cansPerSheet: 12 })
      .expect(201);

    expect(response.body.before).toBe(18_000);
    expect(response.body.after).toBe(19_200);

    const type = await prisma.canType.findUnique({
      where: {
        companyId_name_sizeId: { companyId, name: CAN_NAME, sizeId: smallSizeId },
      },
    });
    expect(type?.stockCans).toBe(19_200);

    const movements = await prisma.stockMovement.count({ where: { canTypeId: type!.id } });
    expect(movements).toBe(2);
  });

  it('إنشاء طلب يغطيه الرصيد يكون جاهزًا فورًا', async () => {
    const response = await http()
      .post('/api/orders')
      .set('Cookie', cookie)
      .send({
        companyId,
        name: CAN_NAME,
        sizeId: smallSizeId,
        quantityThousands: 18,
        orderDate: new Date().toISOString(),
      })
      .expect(201);

    expect(response.body.merged).toBe(false);
    expect(response.body.order.quantityCans).toBe(18_000);
    smallOrderId = response.body.order.id;

    const list = await http().get('/api/orders').set('Cookie', cookie).expect(200);
    const order = list.body.find((item: { id: number }) => item.id === smallOrderId);
    expect(order.displayStatus).toBe('READY');
    expect(order.stockCans).toBe(19_200);
  });

  it('الطلب الجديد لنفس النوع يندمج مع الطلب المفتوح', async () => {
    const response = await http()
      .post('/api/orders')
      .set('Cookie', cookie)
      .send({
        companyId,
        name: CAN_NAME,
        sizeId: smallSizeId,
        quantityThousands: 2,
        orderDate: new Date().toISOString(),
      })
      .expect(201);

    expect(response.body.merged).toBe(true);
    expect(response.body.order.id).toBe(smallOrderId);
    expect(response.body.order.quantityCans).toBe(20_000);

    const list = await http().get('/api/orders').set('Cookie', cookie).expect(200);
    const order = list.body.find((item: { id: number }) => item.id === smallOrderId);
    expect(order.displayStatus).toBe('UNAVAILABLE');
    expect(order.shortfallCans).toBe(800);
    expect(order.suggestedSheets).toBe(67);
  });

  it('تحت الطباعة ثم طلب إضافي يتطلب تأكيدًا', async () => {
    await http()
      .patch(`/api/orders/${smallOrderId}/printing`)
      .set('Cookie', cookie)
      .send({ inPrinting: true })
      .expect(200);

    let list = await http().get('/api/orders').set('Cookie', cookie).expect(200);
    let order = list.body.find((item: { id: number }) => item.id === smallOrderId);
    expect(order.displayStatus).toBe('PRINTING');

    const conflict = await http()
      .post('/api/orders')
      .set('Cookie', cookie)
      .send({
        companyId,
        name: CAN_NAME,
        sizeId: smallSizeId,
        quantityThousands: 1,
        orderDate: new Date().toISOString(),
      })
      .expect(409);
    expect(conflict.body.code).toBe('ORDER_IN_PRINTING');

    const confirmed = await http()
      .post('/api/orders')
      .set('Cookie', cookie)
      .send({
        companyId,
        name: CAN_NAME,
        sizeId: smallSizeId,
        quantityThousands: 1,
        orderDate: new Date().toISOString(),
        confirmPrintingMerge: true,
      })
      .expect(201);
    expect(confirmed.body.merged).toBe(true);
    expect(confirmed.body.order.quantityCans).toBe(21_000);

    list = await http().get('/api/orders').set('Cookie', cookie).expect(200);
    order = list.body.find((item: { id: number }) => item.id === smallOrderId);
    expect(order.displayStatus).toBe('PRINTING');
  });

  it('وصول طرد يجعل الطلب تحت الطباعة أخضر تلقائيًا', async () => {
    await http()
      .post('/api/stock/receive')
      .set('Cookie', cookie)
      .send({ companyId, name: CAN_NAME, sizeId: smallSizeId, sheets: 200, cansPerSheet: 12 })
      .expect(201);

    const list = await http().get('/api/orders').set('Cookie', cookie).expect(200);
    const order = list.body.find((item: { id: number }) => item.id === smallOrderId);
    expect(order.stockCans).toBe(21_600);
    expect(order.inPrinting).toBe(true);
    expect(order.displayStatus).toBe('READY');
    expect(order.shortfallCans).toBe(0);
  });

  it('تم التصنيع يخصم من المخزن ويسجل حركة CONSUME', async () => {
    const canType = await prisma.canType.findUnique({
      where: {
        companyId_name_sizeId: { companyId, name: CAN_NAME, sizeId: smallSizeId },
      },
    });

    await http()
      .post(`/api/orders/${smallOrderId}/complete`)
      .set('Cookie', cookie)
      .expect(200);

    const after = await prisma.canType.findUnique({ where: { id: canType!.id } });
    expect(canType!.stockCans - after!.stockCans).toBe(21_000);
    expect(after!.stockCans).toBe(600);

    const consume = await prisma.stockMovement.findFirst({
      where: { orderId: smallOrderId, type: 'CONSUME' },
    });
    expect(consume?.cans).toBe(21_000);

    const order = await prisma.order.findUnique({ where: { id: smallOrderId } });
    expect(order?.status).toBe('DONE');
    expect(order?.inPrinting).toBe(false);
  });

  it('إنشاء طلب بعد التصنيع ينشئ طلبًا جديدًا', async () => {
    const response = await http()
      .post('/api/orders')
      .set('Cookie', cookie)
      .send({
        companyId,
        name: CAN_NAME,
        sizeId: smallSizeId,
        quantityThousands: 1,
        orderDate: new Date().toISOString(),
      })
      .expect(201);

    expect(response.body.merged).toBe(false);
    expect(response.body.order.id).not.toBe(smallOrderId);
    expect(response.body.order.quantityCans).toBe(1_000);
  });

  it('قاعدة البيانات تمنع طلبين مفتوحين لنفس النوع', async () => {
    const canType = await prisma.canType.findUnique({
      where: {
        companyId_name_sizeId: { companyId, name: CAN_NAME, sizeId: smallSizeId },
      },
    });

    await expect(
      prisma.order.create({
        data: {
          canTypeId: canType!.id,
          quantityCans: 500,
          orderDate: new Date(),
          status: 'OPEN',
        },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('تم التصنيع يرفض عند نقص الرصيد ويترك المخزن كما هو', async () => {
    const created = await http()
      .post('/api/orders')
      .set('Cookie', cookie)
      .send({
        companyId: otherCompanyId,
        name: 'أزرق',
        sizeId: bigSizeId,
        quantityThousands: 5,
        orderDate: new Date().toISOString(),
      })
      .expect(201);

    bigOrderId = created.body.order.id;

    const type = await prisma.canType.findUnique({
      where: {
        companyId_name_sizeId: { companyId: otherCompanyId, name: 'أزرق', sizeId: bigSizeId },
      },
    });
    expect(type?.stockCans).toBe(0);

    const response = await http()
      .post(`/api/orders/${bigOrderId}/complete`)
      .set('Cookie', cookie)
      .expect(400);
    expect(response.body.code).toBe('INSUFFICIENT_STOCK');
    expect(response.body.shortfallCans).toBe(5_000);

    const after = await prisma.canType.findUnique({ where: { id: type!.id } });
    expect(after?.stockCans).toBe(0);

    const consume = await prisma.stockMovement.count({
      where: { canTypeId: type!.id, type: 'CONSUME' },
    });
    expect(consume).toBe(0);
  });

  it('يرتب الطلبات تصاعديًا حسب الحجم مع نزول المنفذة أسفل القائمة', async () => {
    const list = await http().get('/api/orders').set('Cookie', cookie).expect(200);

    const ranks = list.body.map((item: { status: string }) =>
      item.status === 'OPEN' ? 0 : 1,
    );
    expect(ranks).toEqual([...ranks].sort((a: number, b: number) => a - b));

    for (const status of ['OPEN', 'DONE']) {
      const sizes = list.body
        .filter((item: { status: string }) => item.status === status)
        .map((item: { sizeSortValue: number }) => item.sizeSortValue);
      expect(sizes).toEqual([...sizes].sort((a: number, b: number) => a - b));
    }

    const firstDoneIndex = list.body.findIndex(
      (item: { status: string }) => item.status === 'DONE',
    );
    const lastOpenIndex = list.body
      .map((item: { status: string }) => item.status)
      .lastIndexOf('OPEN');
    expect(firstDoneIndex).toBeGreaterThan(lastOpenIndex);
  });

  it('حذف الطلب يزيله نهائيًا من قاعدة البيانات', async () => {
    await http().delete(`/api/orders/${bigOrderId}`).set('Cookie', cookie).expect(200);

    const list = await http().get('/api/orders').set('Cookie', cookie).expect(200);
    expect(
      list.body.find((item: { id: number }) => item.id === bigOrderId),
    ).toBeUndefined();

    const order = await prisma.order.findUnique({ where: { id: bigOrderId } });
    expect(order).toBeNull();
  });

  it('الداشبورد يرجع العدادات والنواقص', async () => {
    const response = await http().get('/api/dashboard').set('Cookie', cookie).expect(200);

    expect(response.body.counts).toMatchObject({
      READY: expect.any(Number),
      PRINTING: expect.any(Number),
      UNAVAILABLE: expect.any(Number),
      DONE: expect.any(Number),
      CANCELLED: expect.any(Number),
    });
    expect(response.body.totalStockCans).toBe(600);
    expect(Array.isArray(response.body.shortfalls)).toBe(true);
    expect(response.body.shortfalls[0]).toMatchObject({
      name: CAN_NAME,
      shortfallCans: 400,
    });
  });

  it('المخزن يرجع آخر عدد عبوات في الفرخ', async () => {
    const response = await http().get('/api/stock').set('Cookie', cookie).expect(200);
    const row = response.body.find(
      (item: { companyId: number; name: string; sizeId: number }) =>
        item.companyId === companyId && item.name === CAN_NAME && item.sizeId === smallSizeId,
    );
    expect(row.lastCansPerSheet).toBe(12);
    expect(row.stockCans).toBe(600);
  });

  it('تعديل الطلب يحدث كل بياناته', async () => {
    const created = await http()
      .post('/api/orders')
      .set('Cookie', cookie)
      .send({
        companyId: otherCompanyId,
        name: 'أحمر',
        sizeId: bigSizeId,
        quantityThousands: 1,
        orderDate: '2026-01-01',
      })
      .expect(201);

    const orderId = created.body.order.id;

    const updated = await http()
      .patch(`/api/orders/${orderId}`)
      .set('Cookie', cookie)
      .send({
        companyId: otherCompanyId,
        name: 'أحمر',
        sizeId: bigSizeId,
        quantityThousands: 3,
        orderDate: '2026-02-01',
      })
      .expect(200);

    expect(updated.body.merged).toBe(false);
    expect(updated.body.order.quantityCans).toBe(3_000);
    expect(updated.body.order.orderDate).toContain('2026-02-01');

    const list = await http().get('/api/orders').set('Cookie', cookie).expect(200);
    const order = list.body.find((item: { id: number }) => item.id === orderId);
    expect(order.quantityCans).toBe(3_000);
    expect(order.name).toBe('أحمر');
  });

  it('تعديل الطرد يحدث بياناته وأفرخه ورصيده', async () => {
    const received = await http()
      .post('/api/stock/receive')
      .set('Cookie', cookie)
      .send({
        companyId: otherCompanyId,
        name: 'أسود',
        sizeId: bigSizeId,
        sheets: 10,
        cansPerSheet: 12,
      })
      .expect(201);

    const typeId = received.body.canType.id;
    expect(received.body.after).toBe(120);

    const updated = await http()
      .patch(`/api/stock/${typeId}`)
      .set('Cookie', cookie)
      .send({
        companyId: otherCompanyId,
        name: 'أسود مطفي',
        sizeId: bigSizeId,
        sheets: 20,
        cansPerSheet: 12,
        stockCans: 240,
      })
      .expect(200);

    expect(updated.body.before).toBe(120);
    expect(updated.body.after).toBe(240);
    expect(updated.body.canType.name).toBe('أسود مطفي');
    expect(updated.body.canType.stockCans).toBe(240);

    const lastReceive = await prisma.stockMovement.findFirst({
      where: { canTypeId: typeId, type: 'RECEIVE' },
      orderBy: { createdAt: 'desc' },
    });
    expect(lastReceive).toMatchObject({ sheets: 20, cansPerSheet: 12, cans: 240 });

    const adjust = await prisma.stockMovement.findFirst({
      where: { canTypeId: typeId, type: 'ADJUST' },
    });
    expect(adjust?.cans).toBe(120);

    const stock = await http().get('/api/stock').set('Cookie', cookie).expect(200);
    const row = stock.body.find((item: { id: number }) => item.id === typeId);
    expect(row).toMatchObject({
      name: 'أسود مطفي',
      stockCans: 240,
      lastSheets: 20,
      lastCansPerSheet: 12,
    });
  });
});
