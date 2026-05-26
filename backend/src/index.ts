import 'dotenv/config';
import app from './app';
import { setupDatabase } from './db/setup';

const PORT = Number(process.env.PORT ?? 3000);

async function main(): Promise<void> {
  console.log('🔌 Conectando a la base de datos...');
  await setupDatabase();
  app.listen(PORT, () => {
    console.log(`✅ WMS Backend corriendo en http://localhost:${PORT}`);
    console.log(`   Credenciales iniciales: admin / admin123`);
  });
}

main().catch(err => {
  console.error('❌ Error al iniciar:', err);
  process.exit(1);
});
