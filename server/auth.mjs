import crypto from 'node:crypto';

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function makeSeededUser({ id, username, email, password, role, name, subtitle }) {
  const salt = `aushadhivani_${id}_salt`;
  return {
    id,
    username: username.toLowerCase(),
    email: email.toLowerCase(),
    role,
    name,
    subtitle,
    salt,
    passwordHash: hashPassword(password, salt),
  };
}

export function createSeedUsers() {
  return [
    makeSeededUser({
      id: 'usr_doctor_1',
      username: 'dr.verma',
      email: 'doctor@aushadhivani.in',
      password: 'doctor123',
      role: 'doctor',
      name: 'Dr. Arvind Verma',
      subtitle: 'OPD General Physician · Clinic #1',
    }),
    makeSeededUser({
      id: 'usr_patient_1',
      username: 'ramesh',
      email: 'patient@aushadhivani.in',
      password: 'patient123',
      role: 'patient',
      name: 'Ramesh Sharma',
      subtitle: 'Age 68 · Chronic Care Patient',
    }),
    makeSeededUser({
      id: 'usr_caregiver_1',
      username: 'ananya',
      email: 'caregiver@aushadhivani.in',
      password: 'caregiver123',
      role: 'caregiver',
      name: 'Ananya Sharma',
      subtitle: 'Family Caregiver · Bengaluru',
    }),
  ];
}

export function sanitizeUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    name: user.name,
    subtitle: user.subtitle,
  };
}

export function verifyUserCredentials(users, identifier, password) {
  const normalized = String(identifier ?? '').trim().toLowerCase();
  if (!normalized || !password) return null;

  const user = users.find(
    (u) => u.email === normalized || u.username === normalized
  );
  if (!user) return null;

  const candidateHash = hashPassword(String(password), user.salt);
  const expectedBuf = Buffer.from(user.passwordHash, 'hex');
  const candidateBuf = Buffer.from(candidateHash, 'hex');
  if (expectedBuf.length !== candidateBuf.length) return null;

  return crypto.timingSafeEqual(expectedBuf, candidateBuf) ? user : null;
}

export function createNewUserRecord({ username, email, password, role, name, subtitle }) {
  const salt = crypto.randomBytes(16).toString('hex');
  const id = `usr_${role}_${crypto.randomBytes(4).toString('hex')}`;
  return {
    id,
    username: username.trim().toLowerCase(),
    email: email.trim().toLowerCase(),
    role,
    name: name.trim(),
    subtitle: subtitle?.trim() || `${role.charAt(0).toUpperCase() + role.slice(1)} Account`,
    salt,
    passwordHash: hashPassword(password, salt),
  };
}

export function createSessionToken() {
  return crypto.randomBytes(24).toString('hex');
}
