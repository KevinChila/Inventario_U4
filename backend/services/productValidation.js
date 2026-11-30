function validate(body, partial = false) {
  const out = {};
  for (const key of ['nombre', 'descripcion']) if (body[key] !== undefined) {
    if (typeof body[key] !== 'string' || !body[key].trim() || body[key].trim().length > (key === 'nombre' ? 120 : 1000)) return `Campo ${key} inválido.`;
    out[key] = body[key].trim();
  }
  if (body.precio !== undefined) {
    if (!['string','number'].includes(typeof body.precio) || String(body.precio).trim() === '') return 'El precio es obligatorio.';
    const value = Number(body.precio);
    if (!Number.isFinite(value) || value < 0) return 'El precio debe ser un número mayor o igual a cero.';
    out.precio = value;
  }
  if (!partial && (!out.nombre || !out.descripcion || out.precio === undefined)) return 'nombre, descripcion y precio son obligatorios.';
  return out;
}
module.exports = { validate };
