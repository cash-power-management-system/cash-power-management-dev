import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/data_base.js';

const isProd = process.env.NODE_ENV === 'production';
const configuredRounds = process.env.BCRYPT_ROUNDS === undefined ? 12 : Number(process.env.BCRYPT_ROUNDS);
if (!Number.isInteger(configuredRounds) || configuredRounds < 10 || configuredRounds > 15) {
  throw new Error('BCRYPT_ROUNDS doit être un entier compris entre 10 et 15.');
}

// Identifiants de l'administrateur : à définir dans .env (obligatoire en production)
const adminEmail = process.env.SEED_ADMIN_EMAIL || (!isProd ? 'admin@cashpower.local' : '');
const adminPassword = process.env.SEED_ADMIN_PASSWORD || (!isProd ? 'Admin@12345' : '');

if (!adminEmail || !adminPassword) {
  throw new Error('SEED_ADMIN_EMAIL et SEED_ADMIN_PASSWORD sont obligatoires en production.');
}

async function main() {
  // 1. Compagnie
  const utility = await prisma.utility.upsert({
    where: { code: 'DEMO' },
    update: {},
    create: { name: 'Compagnie Démo', code: 'DEMO' },
  });

  // 2. Administrateur
  const passwordHash = await bcrypt.hash(adminPassword, configuredRounds);
  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash,
      firstName: 'Administrateur',
      lastName: 'Cash Power',
      role: 'ADMIN',
      utilityId: utility.id,
    },
  });

  // 3. Tarif résidentiel par tranches (valeurs d'exemple à remplacer par les vrais tarifs)
  let tariff = await prisma.tariff.findFirst({
    where: { utilityId: utility.id, name: 'Résidentiel', category: 'RESIDENTIAL' },
  });
  if (!tariff) {
    tariff = await prisma.tariff.create({
      data: {
        utilityId: utility.id,
        name: 'Résidentiel',
        category: 'RESIDENTIAL',
        currency: 'USD',
        fixedFee: '0.00',
        taxRate: '0.00',
        effectiveFrom: new Date(),
      },
    });
  }

  const tiers = [
    { fromKwh: '0', toKwh: '100', pricePerKwh: '0.0500' },
    { fromKwh: '100', toKwh: '300', pricePerKwh: '0.0800' },
    { fromKwh: '300', toKwh: null, pricePerKwh: '0.1200' },
  ];

  for (const tier of tiers) {
    await prisma.tariffBlock.upsert({
      where: { tariffId_fromKwh: { tariffId: tariff.id, fromKwh: tier.fromKwh } },
      update: { toKwh: tier.toKwh, pricePerKwh: tier.pricePerKwh },
      create: { tariffId: tariff.id, ...tier },
    });
  }

  // 4. Données de démonstration (jamais en production)
  if (!isProd) {
    const agentUser = await prisma.user.upsert({
      where: { email: 'agent@cashpower.local' },
      update: {},
      create: {
        email: 'agent@cashpower.local',
        passwordHash: await bcrypt.hash('Agent@12345', configuredRounds),
        firstName: 'Agent',
        lastName: 'Démo',
        role: 'AGENT',
        utilityId: utility.id,
      },
    });

    await prisma.agent.upsert({
      where: { userId: agentUser.id },
      update: {},
      create: {
        userId: agentUser.id,
        utilityId: utility.id,
        code: 'AG-0001',
        commissionRate: '2.00',
      },
    });

    let customer = await prisma.customer.findFirst({
      where: { utilityId: utility.id, phone: '+243000000000' },
    });
    if (!customer) {
      customer = await prisma.customer.create({
        data: {
          utilityId: utility.id,
          customerNumber: 'CUST-DEMO-0001',
          firstName: 'Client',
          lastName: 'Démo',
          phone: '+243000000000',
          address: 'Avenue de test, Goma',
          city: 'Goma',
        },
      });
    }

    await prisma.meter.upsert({
      where: { meterNumber: '01234567890' },
      update: {},
      create: {
        meterNumber: '01234567890',
        serialNumber: '01234567890',
        utilityId: utility.id,
        customerId: customer.id,
        tariffId: tariff.id,
        status: 'ACTIVE',
        installedAt: new Date(),
      },
    });
  }

  console.log('Seed terminé.');
}

main()
  .catch((err) => {
    console.error('Erreur pendant le seed :', err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());