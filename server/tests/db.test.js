import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '../src/config/db.js';

const CODE = 'TEST-DB';

async function cleanup() {
  const utility = await prisma.utility.findUnique({ where: { code: CODE } });
  if (!utility) return;
  await prisma.meter.deleteMany({ where: { utilityId: utility.id } });
  await prisma.customer.deleteMany({ where: { utilityId: utility.id } });
  await prisma.tariff.deleteMany({ where: { utilityId: utility.id } }); // supprime aussi les tranches (cascade)
  await prisma.utility.delete({ where: { id: utility.id } });
}

describe('Base de données', () => {
  beforeAll(cleanup);
  afterAll(async () => {
    await cleanup();
    await prisma.$disconnect();
  });

  it('se connecte à PostgreSQL', async () => {
    const result = await prisma.$queryRaw`SELECT 1 AS ok`;
    expect(result[0].ok).toBe(1);
  });

  it('crée un compteur lié à un client et à un tarif', async () => {
    const utility = await prisma.utility.create({ data: { name: 'Compagnie test', code: CODE } });
    const tariff = await prisma.tariff.create({
      data: {
        utilityId: utility.id,
        name: 'Test',
        tiers: { create: [{ fromKwh: '0', toKwh: '100', pricePerKwh: '0.0500' }] },
      },
    });
    const customer = await prisma.customer.create({
      data: { utilityId: utility.id, fullName: 'Client test', phone: '+243111111111', address: 'Goma' },
    });
    const meter = await prisma.meter.create({
      data: {
        serialNumber: 'TEST-0001',
        utilityId: utility.id,
        customerId: customer.id,
        tariffId: tariff.id,
      },
      include: { customer: true, tariff: { include: { tiers: true } } },
    });

    expect(meter.status).toBe('INACTIVE');
    expect(meter.customer.fullName).toBe('Client test');
    expect(meter.tariff.tiers).toHaveLength(1);
  });

  it('refuse un numéro de série en double', async () => {
    const utility = await prisma.utility.findUnique({ where: { code: CODE } });
    const tariff = await prisma.tariff.findFirst({ where: { utilityId: utility.id } });

    await expect(
      prisma.meter.create({
        data: { serialNumber: 'TEST-0001', utilityId: utility.id, tariffId: tariff.id },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('conserve la précision des décimaux (kWh)', async () => {
    const meter = await prisma.meter.update({
      where: { serialNumber: 'TEST-0001' },
      data: { balanceKwh: '12.345' },
    });
    expect(meter.balanceKwh.toString()).toBe('12.345');
  });

  it('supprime les tranches avec le tarif (cascade)', async () => {
    const utility = await prisma.utility.findUnique({ where: { code: CODE } });
    const tariff = await prisma.tariff.create({
      data: {
        utilityId: utility.id,
        name: 'Tarif jetable',
        tiers: { create: [{ fromKwh: '0', pricePerKwh: '0.1000' }] },
      },
    });
    await prisma.tariff.delete({ where: { id: tariff.id } });
    expect(await prisma.tariffTier.count({ where: { tariffId: tariff.id } })).toBe(0);
  });
});