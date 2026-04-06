const Product = require('../models/Product');

function parseNumericField(value) {
  if (value === undefined || value === null || value === '') return undefined;
  const n = Number(value);
  return Number.isNaN(n) ? undefined : n;
}

/** Campos permitidos desde multipart (sin existingImages ni imageUrl crudo si no aplica) */
function parseProductBody(body) {
  return {
    name: body.name,
    description: body.description !== undefined ? String(body.description) : undefined,
    category: body.category,
    publicPrice: parseNumericField(body.publicPrice),
    purchasePrice: parseNumericField(body.purchasePrice),
    stock: parseNumericField(body.stock),
    brand: body.brand !== undefined ? String(body.brand) : undefined,
  };
}

function stripUndefined(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

/** Normaliza respuesta: images[] siempre; imageUrl = primera URL (compat) */
function normalizeProductResponse(obj) {
  if (!obj) return obj;
  const o = typeof obj.toObject === 'function' ? obj.toObject() : { ...obj };
  if (!Array.isArray(o.images)) o.images = [];
  if (o.images.length === 0 && o.imageUrl) {
    o.images = [o.imageUrl];
  }
  o.imageUrl = o.images[0] || o.imageUrl || '';
  return o;
}

const getProducts = async (req, res, next) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });

    const isAdmin = req.user?.role === 'admin';
    const data = products.map((p) => {
      const obj = normalizeProductResponse(p);
      if (!isAdmin) {
        delete obj.purchasePrice;
      }
      return obj;
    });

    res.status(200).json({
      success: true,
      count: data.length,
      data,
    });
  } catch (error) {
    next(error);
  }
};

const getProductById = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Producto no encontrado.',
      });
    }

    const obj = normalizeProductResponse(product);
    if (req.user?.role !== 'admin') {
      delete obj.purchasePrice;
    }

    res.status(200).json({
      success: true,
      data: obj,
    });
  } catch (error) {
    next(error);
  }
};

function parseImagesFromBody(body) {
  if (!body?.images) return [];
  try {
    const parsed = typeof body.images === 'string' ? JSON.parse(body.images) : body.images;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((u) => typeof u === 'string' && u.trim());
  } catch {
    return [];
  }
}

const createProduct = async (req, res, next) => {
  try {
    const fields = parseProductBody(req.body);
    const uploaded = req.uploadedImageUrls || [];
    let images = [...uploaded];
    if (images.length === 0) {
      images = parseImagesFromBody(req.body);
    }

    const payload = stripUndefined({
      name: fields.name,
      category: fields.category,
      publicPrice: fields.publicPrice,
      purchasePrice: fields.purchasePrice,
      stock: fields.stock,
      description: fields.description !== undefined ? fields.description : '',
      brand: fields.brand !== undefined ? fields.brand : '',
      images,
    });

    const product = await Product.create(payload);
    const data = normalizeProductResponse(product);

    res.status(201).json({
      success: true,
      message: 'Producto creado correctamente.',
      data,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Parsea existingImages: string JSON o array. null = campo no enviado.
 */
function parseExistingImagesParam(body) {
  if (!Object.prototype.hasOwnProperty.call(body, 'existingImages')) {
    return { mode: 'omit' };
  }
  const raw = body.existingImages;
  if (raw === undefined || raw === null || raw === '') {
    return { mode: 'explicit', urls: [] };
  }
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!Array.isArray(parsed)) {
      return { mode: 'error', message: 'existingImages debe ser un array JSON de URLs.' };
    }
    const urls = parsed.filter((u) => typeof u === 'string' && u.trim());
    return { mode: 'explicit', urls };
  } catch {
    return { mode: 'error', message: 'existingImages no es un JSON válido.' };
  }
}

const updateProduct = async (req, res, next) => {
  try {
    const existing = await Product.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Producto no encontrado.',
      });
    }

    const parsed = parseExistingImagesParam(req.body);
    if (parsed.mode === 'error') {
      return res.status(400).json({ success: false, message: parsed.message });
    }

    const currentImages = Array.isArray(existing.images) && existing.images.length > 0
      ? [...existing.images]
      : existing.imageUrl
        ? [existing.imageUrl]
        : [];

    const allowedSet = new Set(currentImages);
    const newUrls = req.uploadedImageUrls || [];

    let finalImages;
    if (parsed.mode === 'omit') {
      finalImages = [...currentImages, ...newUrls];
    } else {
      const kept = parsed.urls.filter((url) => allowedSet.has(url));
      finalImages = [...kept, ...newUrls];
    }

    const fields = stripUndefined(parseProductBody(req.body));
    delete fields.existingImages;

    const updatePayload = {
      ...fields,
      images: finalImages,
    };

    const product = await Product.findByIdAndUpdate(req.params.id, updatePayload, {
      new: true,
      runValidators: true,
    });

    const data = normalizeProductResponse(product);

    res.status(200).json({
      success: true,
      message: 'Producto actualizado correctamente.',
      data,
    });
  } catch (error) {
    next(error);
  }
};

const deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Producto no encontrado.',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Producto eliminado correctamente.',
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  normalizeProductResponse,
};
