require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Material = require('../models/Material');

const seed = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/buildora';

  try {
    await mongoose.connect(uri);
    console.log('✅ MongoDB Connected for full seeding');

    // 1. Clear existing data
    console.log('🗑️ Clearing existing data for User, Project, Task, Material...');
    await User.deleteMany();
    await Project.deleteMany();
    await Task.deleteMany();
    await Material.deleteMany();

    // 2. Seed Users
    console.log('🌱 Seeding Users...');
    const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@buildora.dev';
    const adminName  = process.env.SEED_ADMIN_NAME  || 'Buildora Admin';
    const adminPass  = process.env.SEED_ADMIN_PASSWORD || 'BuildoraAdmin123!';

    const admin = await User.create({
      name: adminName,
      email: adminEmail.toLowerCase(),
      password: adminPass,
      role: 'Admin',
      isActive: true,
    });

    const pm1 = await User.create({ name: 'Alice PM', email: 'alice.pm@buildora.dev', password: 'password123', role: 'Project Manager' });
    const pm2 = await User.create({ name: 'Bob PM', email: 'bob.pm@buildora.dev', password: 'password123', role: 'Project Manager' });
    const foreman1 = await User.create({ name: 'Charlie Foreman', email: 'charlie.f@buildora.dev', password: 'password123', role: 'Foreman' });

    // 3. Seed Projects
    console.log('🌱 Seeding Projects...');
    const now = new Date();
    const project1 = await Project.create({
      name: 'City Center Mall Renovation',
      description: 'Major renovation of the downtown city center mall.',
      clientName: 'City Council',
      clientEmail: 'contact@citycouncil.gov',
      clientPhone: '555-0101',
      location: 'Downtown',
      projectType: 'Commercial',
      budget: 5000000,
      startDate: new Date(now.getFullYear(), now.getMonth() - 2, 1),
      expectedEndDate: new Date(now.getFullYear(), now.getMonth() + 4, 1),
      status: 'Active',
      progressPercentage: 35,
      projectManager: pm1._id,
      tags: ['Renovation', 'Commercial', 'High Priority']
    });

    const project2 = await Project.create({
      name: 'Riverside Housing Complex',
      description: 'New residential complex with 50 units by the river.',
      clientName: 'Riverside Developers LLC',
      clientEmail: 'info@riversidedev.com',
      location: 'Riverside Boulevard',
      projectType: 'Residential',
      budget: 12000000,
      startDate: new Date(now.getFullYear(), now.getMonth() - 1, 15),
      expectedEndDate: new Date(now.getFullYear() + 1, now.getMonth() + 2, 1),
      status: 'Active',
      progressPercentage: 15,
      projectManager: pm2._id,
      tags: ['Residential', 'New Build']
    });

    const project3 = await Project.create({
      name: 'Downtown Office Building',
      description: 'Construction of a new 10-story office building.',
      clientName: 'Enterprise Corp',
      clientEmail: 'facilities@enterprise.com',
      location: 'Business District',
      projectType: 'Commercial',
      budget: 8500000,
      startDate: new Date(now.getFullYear(), now.getMonth() + 1, 1),
      expectedEndDate: new Date(now.getFullYear() + 2, now.getMonth(), 1),
      status: 'Planning',
      progressPercentage: 0,
      projectManager: pm1._id,
      tags: ['Commercial']
    });

    // 4. Seed Workers (Users with role 'Worker')
    console.log('🌱 Seeding Workers...');
    const w1 = await User.create({ name: 'David Worker', email: 'david.w@buildora.dev', password: 'password123', role: 'Worker', workerRole: 'Mason', dailyWage: 120 });
    const w2 = await User.create({ name: 'Eve Worker', email: 'eve.w@buildora.dev', password: 'password123', role: 'Worker', workerRole: 'Carpenter', dailyWage: 130 });
    const w3 = await User.create({ name: 'Frank Worker', email: 'frank.w@buildora.dev', password: 'password123', role: 'Worker', workerRole: 'Electrician', dailyWage: 150 });
    const w4 = await User.create({ name: 'Grace Worker', email: 'grace.w@buildora.dev', password: 'password123', role: 'Worker', workerRole: 'Plumber', dailyWage: 140 });
    const w5 = await User.create({ name: 'Henry Worker', email: 'henry.w@buildora.dev', password: 'password123', role: 'Worker', workerRole: 'Laborer', dailyWage: 90 });
    const w6 = await User.create({ name: 'Ivy Worker', email: 'ivy.w@buildora.dev', password: 'password123', role: 'Worker', workerRole: 'Mason', dailyWage: 125 });
    const w7 = await User.create({ name: 'Jack Worker', email: 'jack.w@buildora.dev', password: 'password123', role: 'Worker', workerRole: 'Carpenter', dailyWage: 130 });
    const w8 = await User.create({ name: 'Karen Worker', email: 'karen.w@buildora.dev', password: 'password123', role: 'Worker', workerRole: 'Laborer', dailyWage: 95 });

    // Associate workers to projects
    project1.assignedWorkers = [w1._id, w2._id, w3._id];
    await project1.save();

    project2.assignedWorkers = [w4._id, w5._id, w6._id];
    await project2.save();

    project3.assignedWorkers = [w7._id, w8._id];
    await project3.save();

    // 5. Seed Tasks
    console.log('🌱 Seeding Tasks...');
    const tasksData = [
      { title: 'Site Inspection', project: project1._id, category: 'Planning', priority: 'high', status: 'completed', progress: 100, createdBy: pm1._id },
      { title: 'Demolition Phase 1', project: project1._id, category: 'Site Preparation', priority: 'medium', status: 'in_progress', progress: 50, createdBy: pm1._id, assignedTo: foreman1._id },
      { title: 'Electrical Wiring', project: project1._id, category: 'Electrical', priority: 'high', status: 'todo', progress: 0, createdBy: pm1._id },
      
      { title: 'Foundation Digging', project: project2._id, category: 'Foundation', priority: 'urgent', status: 'in_progress', progress: 20, createdBy: pm2._id },
      { title: 'Procure Cement', project: project2._id, category: 'Planning', priority: 'medium', status: 'completed', progress: 100, createdBy: pm2._id },
      
      { title: 'Initial Design Approval', project: project3._id, category: 'Planning', priority: 'high', status: 'todo', progress: 0, createdBy: pm1._id },
    ];
    await Task.insertMany(tasksData);

    // 6. Seed Materials
    console.log('🌱 Seeding Materials...');
    const materialsData = [
      { name: 'Portland Cement', category: 'Concrete', quantity: 500, unit: 'bags', minimumStock: 100, unitCost: 15, project: project1._id },
      { name: 'Rebar 12mm', category: 'Steel', quantity: 50, unit: 'tons', minimumStock: 20, unitCost: 800, project: project1._id },
      { name: 'Electrical Wire 2.5mm', category: 'Electrical', quantity: 15, unit: 'rolls', minimumStock: 20, unitCost: 45, project: project1._id },
      { name: 'Concrete Mix', category: 'Concrete', quantity: 1000, unit: 'bags', minimumStock: 200, unitCost: 12, project: project2._id },
      { name: 'Lumber 2x4', category: 'Lumber', quantity: 300, unit: 'pieces', minimumStock: 50, unitCost: 8, project: project2._id },
      { name: 'Safety Helmets', category: 'Safety', quantity: 50, unit: 'pieces', minimumStock: 10, unitCost: 15, project: project3._id },
    ];
    await Material.insertMany(materialsData);

    console.log('✅ Full database seeded successfully!');
    console.log(`   Admin Login: ${admin.email}`);
    console.log(`   PM Logins: alice.pm@buildora.dev, bob.pm@buildora.dev (Password: password123)`);
  } catch (error) {
    console.error('❌ Seed failed:', error.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('🔌 MongoDB disconnected');
  }
};

seed();
