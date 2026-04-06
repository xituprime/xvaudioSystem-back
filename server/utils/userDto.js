function isEmailVerifiedFlag(value) {
  if (value === false) return false;
  return true;
}

function toProfileJson(user) {
  if (!user) return null;
  const u = user.toObject ? user.toObject() : { ...user };
  const verified = isEmailVerifiedFlag(u.emailVerified);
  return {
    id: String(u._id),
    _id: u._id,
    email: u.email,
    name: u.name,
    role: u.role,
    phone: u.phone ?? '',
    telefono: u.phone ?? '',
    address: u.address ?? '',
    direccion: u.address ?? '',
    emailVerified: verified,
    email_verified: verified,
    createdAt: u.createdAt,
  };
}

function authUserPayload(user) {
  const p = toProfileJson(user);
  if (!p) return null;
  return {
    id: p.id,
    email: p.email,
    name: p.name,
    role: p.role,
    emailVerified: p.emailVerified,
  };
}

module.exports = { toProfileJson, authUserPayload, isEmailVerifiedFlag };
