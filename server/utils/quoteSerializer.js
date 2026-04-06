function serializeQuote(doc, { populateUser = false } = {}) {
  if (!doc) return null;
  const q = doc.toObject ? doc.toObject() : { ...doc };
  const user =
    q.userId && typeof q.userId === 'object' && q.userId !== null && 'email' in q.userId ? q.userId : null;
  const userIdStr = user?._id != null ? String(user._id) : String(q.userId);

  const items = (q.items || []).map((it) => ({
    productId: it.productId?._id ? String(it.productId._id) : String(it.productId),
    quantity: it.quantity,
    name: it.name,
    publicPrice: it.publicPrice,
    purchasePrice: it.purchasePrice,
    subtotal: it.subtotal,
  }));

  return {
    id: String(q._id),
    _id: q._id,
    userId: userIdStr,
    items,
    quoteItems: items,
    message: q.message || '',
    client_message: q.message || '',
    status: q.status,
    adminNotes: q.adminNotes || '',
    admin_notes: q.adminNotes || '',
    offerMessage: q.offerMessage || '',
    offer_message: q.offerMessage || '',
    totalAmount: q.totalAmount ?? 0,
    totalEstimatedProfit: q.totalEstimatedProfit ?? 0,
    createdAt: q.createdAt,
    updatedAt: q.updatedAt,
    ...(populateUser && user
      ? {
          user: { id: String(user._id), name: user.name, email: user.email, phone: user.phone || '' },
        }
      : {}),
  };
}

module.exports = { serializeQuote };
