# Especificaciones: Códigos de Barras y QR

## Objetivo

Implementar sistema completo de códigos de barras (EAN) y QR para:
- **Productos**: Código EAN para búsqueda, QR vinculado al ID del producto
- **Estantes**: QR que permite escanear para ver inventario de esa ubicación

---

## 1. Estructura de Base de Datos

### Tabla `productos`
Agregar campos:
```sql
ALTER TABLE productos ADD COLUMN ean VARCHAR(13) UNIQUE;
ALTER TABLE productos ADD COLUMN qr_data VARCHAR(255);
```

Ejemplo de datos:
```json
{
  "id": 123,
  "nombre": "Tornillo M8",
  "ean": "5901234123457",
  "qr_data": "https://app.com/producto/123",
  "precio": 0.50,
  "stock": 1000
}
```

### Tabla `estantes`
Agregar campos:
```sql
ALTER TABLE estantes ADD COLUMN codigo_qr VARCHAR(255);
```

Ejemplo:
```json
{
  "id": 45,
  "codigo": "A-01-001",
  "codigo_qr": "https://app.com/estante/45",
  "ubicacion": "Pasillo A, fila 01, nivel 001"
}
```

---

## 2. Endpoints Requeridos

### Productos

#### GET `/api/productos/search`
Buscar por EAN o nombre
```json
// Query: ?ean=5901234123457 o ?q=Tornillo
// Response:
{
  "id": 123,
  "nombre": "Tornillo M8",
  "ean": "5901234123457",
  "qr_data": "https://app.com/producto/123",
  "precio": 0.50,
  "stock": 1000
}
```

#### POST `/api/productos`
Crear producto (auto-generar QR)
```json
// Request:
{
  "nombre": "Tornillo M8",
  "ean": "5901234123457",
  "precio": 0.50
}

// Response: mismo objeto + qr_data generado
```

#### GET `/api/productos/:id/qr`
Obtener imagen QR del producto
```
// Response: imagen PNG/SVG del QR
Content-Type: image/png
```

#### POST `/api/qr/scan/producto`
Procesar escaneo de QR de producto
```json
// Request:
{
  "qr_data": "https://app.com/producto/123"
}

// Response:
{
  "success": true,
  "producto": { ...datos del producto... }
}
```

### Estantes

#### GET `/api/estantes/:id/qr`
Obtener imagen QR del estante
```
// Response: imagen PNG/SVG del QR
```

#### POST `/api/qr/scan/estante`
Procesar escaneo de QR de estante
```json
// Request:
{
  "qr_data": "https://app.com/estante/45"
}

// Response:
{
  "success": true,
  "estante": {
    "id": 45,
    "codigo": "A-01-001",
    "productos": [ ...productos en ese estante... ]
  }
}
```

---

## 3. Dependencias NPM

```json
{
  "qrcode": "^1.5.3",
  "barcode": "^1.11.0",
  "jimp": "^0.22.0"
}
```

**Notas:**
- `qrcode`: Generar códigos QR (PNG/SVG)
- `barcode`: Validar y procesar códigos EAN/barras
- `jimp`: Procesar imágenes (opcional, para combinar QR + logo)

---

## 4. Generación de QRs

### Backend - Servicio QR

```typescript
// services/qrService.ts
import QRCode from 'qrcode';

export async function generateProductQR(productId: number): Promise<Buffer> {
  const qrData = `https://app.com/producto/${productId}`;
  return await QRCode.toBuffer(qrData, { width: 300 });
}

export async function generateEstanteQR(estanteId: number): Promise<Buffer> {
  const qrData = `https://app.com/estante/${estanteId}`;
  return await QRCode.toBuffer(qrData, { width: 300 });
}

export async function saveQRData(id: number, type: 'producto' | 'estante'): Promise<string> {
  const baseUrl = process.env.APP_BASE_URL || 'https://app.com';
  if (type === 'producto') {
    return `${baseUrl}/producto/${id}`;
  } else {
    return `${baseUrl}/estante/${id}`;
  }
}
```

### Backend - Endpoint para mostrar QR

```typescript
// routes/qr.ts
app.get('/api/productos/:id/qr', async (req, res) => {
  const { id } = req.params;
  const qrBuffer = await generateProductQR(parseInt(id));
  res.type('image/png').send(qrBuffer);
});

app.get('/api/estantes/:id/qr', async (req, res) => {
  const { id } = req.params;
  const qrBuffer = await generateEstanteQR(parseInt(id));
  res.type('image/png').send(qrBuffer);
});
```

---

## 5. Validación de EAN

```typescript
// utils/barcodeValidator.ts
export function validateEAN(ean: string): boolean {
  if (!ean || ean.length !== 13) return false;
  
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const digit = parseInt(ean[i]);
    sum += digit * (i % 2 === 0 ? 1 : 3);
  }
  
  const checkDigit = (10 - (sum % 10)) % 10;
  return checkDigit === parseInt(ean[12]);
}

export async function ensureUniqueEAN(ean: string): Promise<boolean> {
  const existing = await db.productos.findOne({ ean });
  return !existing;
}
```

---

## 6. Variables de Entorno (.env)

```env
# QR Configuration
APP_BASE_URL=http://localhost:3000
QR_SIZE=300
QR_ERROR_CORRECTION=M

# Barcode
ENABLE_EAN_VALIDATION=true
```

---

## 7. Endpoint de Búsqueda (Frontend → Backend)

Cuando el frontend escanee un QR:

```typescript
// POST /api/qr/decode
// Request: { qr_data: string (URL escaneada) }
// Response: 
// {
//   "type": "producto" | "estante",
//   "id": number,
//   "data": { ...detalles... }
// }
```

---

## 8. Seguridad

- [ ] Validar que la URL del QR pertenece al dominio de la app
- [ ] Sanitizar `qr_data` antes de procesarlo
- [ ] Rate limit en endpoints de escaneo (max 10 escaneos/min por IP)
- [ ] Los QRs deben expirar o invalidarse si el producto se elimina

---

## 9. Testing

```typescript
// test/qr.test.ts
describe('QR Generation', () => {
  it('should generate valid QR for product', async () => {
    const qr = await generateProductQR(123);
    expect(qr).toBeDefined();
    expect(qr.length).toBeGreaterThan(0);
  });

  it('should validate EAN correctly', () => {
    expect(validateEAN('5901234123457')).toBe(true);
    expect(validateEAN('5901234123456')).toBe(false);
  });
});
```

---

## 10. Próximas Etapas

1. [ ] Implementar modelos de BD con campos EAN y QR
2. [ ] Crear servicio de generación de QR
3. [ ] Agregar endpoints de escaneo
4. [ ] Integrar validación de EAN
5. [ ] Crear rutas de exposición de QR (imagen PNG)
6. [ ] Testing completo
7. [ ] Documentación de API en Swagger
