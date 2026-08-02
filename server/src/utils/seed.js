/**
 * Buildora — Admin Seed Script
 *
 * Creates a single admin user for development.
 * Reads credentials from environment variables — never hardcoded.
 *
 * Usage:
 *   cd server
 *   npm run seed
 *
 * Required env vars (in server/.env):
 *   SEED_ADMIN_NAME=Admin User
 *   SEED_ADMIN_EMAIL=admin@buildora.dev
 *   SEED_ADMIN_PASSWORD=BuildoraAdmin123!
 */
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

const seed = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/buildora';

  try {
    await mongoose.connect(uri);
    console.log('✅ MongoDB Connected for seeding');

    const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@buildora.dev';
    const adminName  = process.env.SEED_ADMIN_NAME  || 'Buildora Admin';
    const adminPass  = process.env.SEED_ADMIN_PASSWORD;

    if (!adminPass) {
      console.error('❌ SEED_ADMIN_PASSWORD is not set in .env');
      process.exit(1);
    }

    // Skip if admin already exists
    const existing = await User.findOne({ email: adminEmail.toLowerCase() });
    if (existing) {
      console.log(`ℹ️  Admin user already exists: ${adminEmail}`);
      console.log('   Skipping seed. Delete the user manually to re-seed.');
      await mongoose.disconnect();
      return;
    }

    const admin = await User.create({
      name: adminName,
      email: adminEmail.toLowerCase(),
      password: adminPass,
      role: 'Admin',
      isActive: true,
    });

    console.log('🌱 Admin user seeded successfully:');
    console.log(`   Name  : ${admin.name}`);
    console.log(`   Email : ${admin.email}`);
    console.log(`   Role  : ${admin.role}`);
    console.log('   ⚠️  Store credentials securely. Never commit them to source control.');
  } catch (error) {
    console.error('❌ Seed failed:', error.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('🔌 MongoDB disconnected');
  }
};

seed();
