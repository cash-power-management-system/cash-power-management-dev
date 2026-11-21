import { prisma } from '../src/config/db.js';

const ok = (msg) => console.log(`✅ ${msg}`);
const ko = (msg) => {
  console.error(`❌ ${msg}`);
  process.exitCode = 1;
};

async function main() {
  // 1. Connexion et version de PostgreSQL
  const [{ version }] = await prisma.$queryRaw`SELECT version()`;
  ok(`Connexion réussie : ${version.split(',')[0]}`);

  // 2. Les tables existent et le seed est passé
  const [utilities, users, customers, meters, tariffs, tiers] = await Promise.all([
    prisma.utility.count(),
    prisma.user.count(),
    prisma.customer.count(),
    prisma.meter.count(),
    prisma.tariff.count(),
    prisma.tariffTier.count(),
  ]);
  console.table({ utilities, users, customers, meters, tariffs, tiers });
  utilities > 0 ? ok('Compagnie présente') : ko('Aucune compagnie : lancer le seed');
  users > 0 ? ok('Utilisateur(s) présent(s)') : ko('Aucun utilisateur : lancer le seed');

  // 3. Relations : compteur -> client + tarif -> tranches
  const meter = await prisma.meter.findFirst({
    include: { customer: true, tariff: { include: { tiers: true } } },
  });
  if (meter) {
    ok(`Compteur ${meter.serialNumber} : client "${meter.customer?.fullName}", tarif "${meter.tariff.name}" (${meter.tariff.tiers.length} tranches)`);
  } else {
    console.log('ℹ️  Aucun compteur (normal en production)');
  }

  // 4. Contrainte d'unicité
  try {
    await prisma.utility.create({ data: { name: 'Doublon', code: 'DEMO' } });
    ko('La contrainte unique sur utilities.code ne fonctionne pas');
  } catch (err) {
    err.code === 'P2002' ? ok('Contrainte unique respectée (P2002)') : ko(`Erreur inattendue : ${err.message}`);
  }

  // 5. Transaction avec annulation (rien ne doit rester en base)
  try {
    await prisma.$transaction(async (tx) => {
      await tx.utility.create({ data: { name: 'Temporaire', code: 'TMP-ROLLBACK' } });
      throw new Error('annulation volontaire');
    });
  } catch (err) {
    if (err.message !== 'annulation volontaire') throw err;
  }
  const leftover = await prisma.utility.findUnique({ where: { code: 'TMP-ROLLBACK' } });
  leftover ? ko('Le rollback a échoué') : ok('Rollback de transaction fonctionnel');
}

main()
  .catch((err) => {
    console.error('Erreur :', err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());