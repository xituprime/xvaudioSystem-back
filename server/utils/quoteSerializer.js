function isLikelyObjectIdRef(v) {
  if (v == null || typeof v !== 'object') return false;
  const ctor = v.constructor?.name;
  if (ctor === 'ObjectId' || ctor === 'ObjectID') return true;
  if (v._bsontype === 'ObjectId') return true;
  return false;
}

/** Tras populate: primer documento User en `user` o `userId` (legado). */
function getPopulatedUserFromQuote(q) {
  for (const key of ['user', 'userId']) {
    const v = q[key];
    if (v == null) continue;
    if (typeof v !== 'object') continue;
    if (isLikelyObjectIdRef(v)) continue;
    if (v._id == null) continue;
    return v;
  }
  return null;
}

function quoteOwnerRefString(q) {
  const raw = q.user ?? q.userId;
  const u = getPopulatedUserFromQuote(q);
  if (u?._id) return String(u._id);
  if (raw != null) return String(raw);
  return '';
}

function buildUserBlock(user) {
  if (!user) return null;
  const id = String(user._id ?? user.id ?? '');
  if (!id) return null;
  const name = user.name ?? '';
  const email = user.email ?? '';
  const phone = user.phone ?? '';
  const address = user.address ?? '';
  return {
    id,
    _id: user._id ?? id,
    name,
    email,
    phone,
    address,
    role: user.role,
    telefono: phone,
    direccion: address,
  };
}

function buildFrontendProfileObject(b) {
  if (!b) return null;
  const parts = String(b.name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const firstName = parts[0] || '';
  const lastName = parts.length > 1 ? parts.slice(1).join(' ') : '';
  return {
    _id: b._id,
    id: b.id,
    name: b.name,
    nombre: b.name,
    fullName: b.name,
    displayName: b.name,
    firstName,
    lastName,
    username: b.email || b.name || '',
    email: b.email,
    correo: b.email,
    mail: b.email,
    userEmail: b.email,
    user_email: b.email,
    phone: b.phone,
    telefono: b.phone,
    address: b.address,
    direccion: b.address,
    role: b.role,
  };
}

function buildContactPayload(block) {
  if (!block) return null;
  return {
    id: block.id,
    name: block.name,
    nombre: block.name,
    fullName: block.name,
    email: block.email,
    correo: block.email,
    mail: block.email,
    phone: block.phone,
    telefono: block.phone,
    tel: block.phone,
    cellphone: block.phone,
    address: block.address,
    direccion: block.address,
    role: block.role,
  };
}

function mapQuoteItem(it) {
  const productName = it.productName ?? it.name ?? '';
  const unitPrice = Number(it.unitPrice ?? it.publicPrice ?? 0);
  const subtotal = Number(
    it.subtotal != null ? it.subtotal : unitPrice * (Number(it.quantity) || 0)
  );
  return {
    productId: it.productId?._id ? String(it.productId._id) : String(it.productId),
    productName,
    quantity: it.quantity,
    unitPrice,
    subtotal,
    name: productName,
    publicPrice: unitPrice,
    purchasePrice: it.purchasePrice != null ? Number(it.purchasePrice) : undefined,
  };
}

function serializeQuote(doc, { populateUser = false } = {}) {
  if (!doc) return null;
  const q = doc.toObject ? doc.toObject() : { ...doc };
  const user = getPopulatedUserFromQuote(q);
  const userRefStr = quoteOwnerRefString(q);

  const items = (q.items || []).map((it) => mapQuoteItem(it));

  let userBlock = populateUser ? buildUserBlock(user) : null;
  if (populateUser && !userBlock && userRefStr && (q.contactName || q.contactEmail || q.contactPhone)) {
    userBlock = buildUserBlock({
      _id: userRefStr,
      name: q.contactName,
      email: q.contactEmail,
      phone: q.contactPhone,
      address: '',
    });
  }

  const profile = userBlock ? buildFrontendProfileObject(userBlock) : null;

  const total = Number(q.total ?? q.totalAmount ?? 0);
  const customerMessage = q.customerMessage || q.message || '';
  const message = q.message || q.customerMessage || '';

  const contactName =
    q.contactName != null && String(q.contactName).trim() !== ''
      ? q.contactName
      : profile?.name || '';
  const contactEmail =
    q.contactEmail != null && String(q.contactEmail).trim() !== ''
      ? q.contactEmail
      : profile?.email || '';
  const contactPhone = q.contactPhone != null ? q.contactPhone : (profile?.phone ?? '');

  const profileForFront =
    profile ||
    (userRefStr && (contactName || contactEmail)
      ? buildFrontendProfileObject({
          _id: userRefStr,
          id: userRefStr,
          name: contactName,
          email: contactEmail,
          phone: contactPhone,
          address: '',
        })
      : null);

  const base = {
    id: String(q._id),
    _id: q._id,
    /** Igual que en Mongo: ref al usuario (ObjectId → string en JSON) */
    user: userRefStr,
    userId: userRefStr,
    contactName,
    contactEmail,
    contactPhone,
    contact_name: contactName,
    contact_email: contactEmail,
    contact_phone: contactPhone,
    customerMessage,
    message,
    client_message: customerMessage,
    items,
    quoteItems: items,
    status: q.status,
    adminNotes: q.adminNotes || '',
    admin_notes: q.adminNotes || '',
    offerMessage: q.offerMessage || '',
    offer_message: q.offerMessage || '',
    total,
    totalAmount: total,
    totalEstimatedProfit: q.totalEstimatedProfit ?? 0,
    createdAt: q.createdAt,
    updatedAt: q.updatedAt,
  };

  if (profileForFront) {
    const blockForContact = buildUserBlock({
      _id: profileForFront._id,
      name: profileForFront.name,
      email: profileForFront.email,
      phone: profileForFront.phone,
      address: profileForFront.address,
      role: profileForFront.role,
    });
    const contact = blockForContact ? buildContactPayload(blockForContact) : null;

    base.userProfile = profileForFront;
    base.client = profileForFront;
    base.customer = { ...profileForFront };
    base.usuario = profileForFront;
    base.author = profileForFront;
    base.autor = profileForFront;
    base.creator = profileForFront;
    base.account = profileForFront;
    base.createdBy = { ...profileForFront };

    if (contact) {
      base.contact = contact;
      base.contacto = contact;
    }

    base.cliente = {
      id: profileForFront.id,
      nombre: profileForFront.name,
      name: profileForFront.name,
      correo: profileForFront.email,
      email: profileForFront.email,
      mail: profileForFront.email,
      telefono: profileForFront.phone,
      phone: profileForFront.phone,
      direccion: profileForFront.address,
      address: profileForFront.address,
    };

    base.customerName = contactName;
    base.clientName = contactName;
    base.nombreCliente = contactName;
    base.nombre_cliente = contactName;
    base.buyerName = contactName;
    base.requestedBy = contactName;
    base.solicitante = contactName;

    base.customerEmail = contactEmail;
    base.clientEmail = contactEmail;
    base.userEmail = contactEmail;
    base.buyerEmail = contactEmail;
    base.correoCliente = contactEmail;
    base.emailCliente = contactEmail;

    base.clientPhone = contactPhone;
    base.telefonoCliente = contactPhone;
    base.clienteTelefono = contactPhone;

    base.clientAddress = profileForFront.address;
    base.direccionCliente = profileForFront.address;
  }

  return base;
}

module.exports = { serializeQuote };
