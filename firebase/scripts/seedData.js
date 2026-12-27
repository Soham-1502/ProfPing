/**
 * @file seedData.js
 * Seeds realistic institutional demo users and directory entries for testing.
 *
 * Usage:
 *   node scripts/seedData.js
 */

import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const serviceAccountPath = path.resolve(__dirname, '../serviceAccountKey.json');

if (fs.existsSync(serviceAccountPath)) {
  const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: process.env.FIREBASE_DATABASE_URL || 'https://demo-profping-default-rtdb.firebaseio.com',
  });
} else {
  const projectId = process.env.FIREBASE_PROJECT_ID || 'demo-profping';
  admin.initializeApp({
    projectId,
    databaseURL: process.env.FIREBASE_DATABASE_URL || `https://${projectId}-default-rtdb.firebaseio.com`,
  });
}

const auth = admin.auth();
const db = admin.database();

// Seeded accounts get a password you choose; none is hard-coded in this public repository.
const DEFAULT_PASSWORD = process.env.SEED_PASSWORD;
if (!DEFAULT_PASSWORD || DEFAULT_PASSWORD.length < 12) {
  console.error('Set SEED_PASSWORD (at least 12 characters) before seeding.');
  process.exit(1);
}

const DEMO_USERS = [
  {
    email: 'principal@sfit.ac.in',
    name: 'Demo Principal',
    role: 'principal',
    department: null,
    designation: 'Principal',
  },
  {
    email: 'hod.cmpn@sfit.ac.in',
    name: 'Demo HOD CMPN',
    role: 'hod',
    department: 'CMPN',
    designation: 'HOD Computer Engineering',
  },
  {
    email: 'hod.inft@sfit.ac.in',
    name: 'Demo HOD INFT',
    role: 'hod',
    department: 'INFT',
    designation: 'HOD Information Technology',
  },
  {
    email: 'faculty.snehal@sfit.ac.in',
    name: 'Demo Faculty One',
    role: 'faculty',
    department: 'CMPN',
    designation: 'Assistant Professor',
    initialStatus: { state: 'available', message: 'Available in Lab 304' },
  },
  {
    email: 'faculty.rahul@sfit.ac.in',
    name: 'Demo Faculty Two',
    role: 'faculty',
    department: 'CMPN',
    designation: 'Associate Professor',
    initialStatus: { state: 'in_lecture', message: 'Delivering Operating Systems (TE CMPN A)' },
  },
  {
    email: 'faculty.priya@sfit.ac.in',
    name: 'Demo Faculty Three',
    role: 'faculty',
    department: 'INFT',
    designation: 'Assistant Professor',
    initialStatus: { state: 'busy', message: 'Project review in progress' },
  },
  {
    email: 'faculty.amit@sfit.ac.in',
    name: 'Demo Faculty Four',
    role: 'faculty',
    department: 'EXTC',
    designation: 'Professor',
    initialStatus: { state: 'off_campus', message: 'Attending University Syndicate meeting' },
  },
  {
    email: 'demo@student.sfit.ac.in',
    name: 'Demo Student',
    role: 'student',
    department: 'CMPN',
    designation: 'Student (TE CMPN)',
  },
];

async function seed() {
  console.log('\n🌱 Starting ProfPing database and user seeding...\n');

  for (const u of DEMO_USERS) {
    try {
      let userRecord;
      try {
        userRecord = await auth.getUserByEmail(u.email);
        console.log(`- Updating existing user ${u.email} (${userRecord.uid})`);
      } catch (err) {
        if (err.code === 'auth/user-not-found') {
          userRecord = await auth.createUser({
            email: u.email,
            password: DEFAULT_PASSWORD,
            displayName: u.name,
            emailVerified: true,
          });
          console.log(`- Created new user ${u.email} (${userRecord.uid})`);
        } else {
          throw err;
        }
      }

      // 1. Assign custom claims
      const claims = { role: u.role, department: u.department };
      await auth.setCustomUserClaims(userRecord.uid, claims);

      // 2. Set /users/{uid}
      await db.ref(`users/${userRecord.uid}`).set({
        uid: userRecord.uid,
        email: u.email,
        name: u.name,
        role: u.role,
        department: u.department,
        designation: u.designation,
        updatedAt: admin.database.ServerValue.TIMESTAMP,
      });

      // 3. Set /faculty/{uid} & /status/{uid} if faculty or hod
      if (u.role === 'faculty' || u.role === 'hod') {
        await db.ref(`faculty/${userRecord.uid}`).set({
          uid: userRecord.uid,
          name: u.name,
          department: u.department,
          designation: u.designation,
          email: u.email,
        });

        const initialStatus = u.initialStatus || { state: 'available', message: 'Available in cabin' };
        await db.ref(`status/${userRecord.uid}`).set({
          state: initialStatus.state,
          message: initialStatus.message,
          updatedAt: admin.database.ServerValue.TIMESTAMP,
        });

        // Seed initial log
        const logRef = db.ref(`logs/${userRecord.uid}`).push();
        await logRef.set({
          state: initialStatus.state,
          message: initialStatus.message,
          timestamp: admin.database.ServerValue.TIMESTAMP,
        });
      }

      console.log(`  ✓ ${u.email} configured as [${u.role.toUpperCase()}]`);
    } catch (err) {
      console.error(`  ✗ Error configuring ${u.email}:`, err.message);
    }
  }

  console.log('\n✅ Seeding complete! Sign in with your SEED_PASSWORD\n');
  process.exit(0);
}

seed();
