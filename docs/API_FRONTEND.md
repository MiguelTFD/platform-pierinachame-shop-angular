# Documentación de API para Frontend — Pierina Chame Studio

Guía completa de integración **REST + WebSockets en vivo (STOMP)** para el equipo de Frontend (Landing pública, Portal de Clientas, Panel de Trabajadoras y Panel de Administración/Dueña).

---

## 1. URLs Base (Local y Producción) y Swagger Interactivo

| Entorno | API REST (`API_BASE_URL`) | Swagger UI | WebSocket (STOMP nativo) | Fotos subidas | Keycloak (`KEYCLOAK_URL`) |
| --- | --- | --- | --- | --- | --- |
| **Local** | `http://localhost:8091` | `http://localhost:8091/swagger-ui.html` | `ws://localhost:8091/ws` | `http://localhost:8091/uploads/...` | `http://localhost:8090` |
| **Producción (Nginx HTTPS)** | `https://<tu-dominio-api>` | `https://<tu-dominio-api>/swagger-ui.html` | `wss://<tu-dominio-api>/ws` | `https://<tu-dominio-api>/uploads/...` | `https://<tu-dominio-auth>` |

- **OpenAPI JSON (Local):** `http://localhost:8091/v3/api-docs`
- **Fallback SockJS (Local):** `http://localhost:8091/ws-sockjs`
- **PostgreSQL (Local, solo localhost):** `localhost:5439` (BD `pierinachame_db`)

### Variables sugeridas para el `.env` del Frontend (Local)
```env
VITE_API_BASE_URL=http://localhost:8091
VITE_WS_URL=ws://localhost:8091/ws
VITE_KEYCLOAK_URL=http://localhost:8090
VITE_KEYCLOAK_REALM=pierinachame-realm
VITE_KEYCLOAK_CLIENT_ID=pierinachame-web
```

### Cómo levantar y validar el backend en local

**Opción A — Todo con Docker (recomendada, un solo comando):**
```bash
cp .env.example .env
docker compose up -d --build
```
*(Revisa logs de la API con `docker compose logs -f api` hasta ver `Started PlatformPierinachameApiSpringApplication`).*

**Opción B — Solo PostgreSQL + Keycloak en Docker y API con Maven (desarrollo rápido):**
```bash
# Sin .env (usa los defaults locales de application.yml: pierinachame / pierinachame)
docker compose up -d postgres keycloak
./mvnw spring-boot:run
```
*(Si ya creaste un `.env` personalizado en Windows PowerShell, carga sus variables antes de `./mvnw spring-boot:run` o usa la Opción A para evitar diferencias de credenciales con PostgreSQL).*

**Validación rápida en local:**
1. Abre Swagger UI en `http://localhost:8091/swagger-ui.html`.
2. Prueba un endpoint público: `GET http://localhost:8091/api/v1/services` (debe responder `200 OK`).
3. Prueba login de la dueña contra Keycloak (`POST http://localhost:8090/realms/pierinachame-realm/protocol/openid-connect/token`) o login/registro de clienta (`POST http://localhost:8091/api/v1/auth/register`).
4. Abre la consola de Keycloak en `http://localhost:8090` (admin/admin o las credenciales de `KC_ADMIN`/`KC_ADMIN_PASSWORD` en `.env`).

---

## 2. Autenticación y Roles

El backend soporta **dos emisores JWT** transparentes bajo el mismo header:

```http
Authorization: Bearer <accessToken>
```

| Tipo de Usuario | Cómo inicia sesión | Roles | Acceso |
| --- | --- | --- | --- |
| **Visitante (sin login)** | No requiere token | Público | Ver servicios, especialistas activas, fotos (`/uploads/**`), horarios en vivo (REST + WebSockets) y catálogo de productos. |
| **Clienta** | `POST /api/v1/auth/register` o `POST /api/v1/auth/login` (correo + contraseña) | `ROLE_CLIENT` | Ver/editar su perfil, enviar solicitudes de cita, ver/cancelar sus propias citas. |
| **Trabajadora (Especialista)** | Keycloak (`pierinachame-realm`, cliente `pierinachame-web`) | `ROLE_SPECIALIST`, `ROLE_STAFF` | Ver su perfil, subir su foto, gestionar **sus propios** horarios, ver **solo sus citas pagadas** (`/specialist/me`) y marcar `COMPLETED`/`NO_SHOW`. |
| **Dueña / Administradora** | Keycloak (`pierinachame-realm`, cliente `pierinachame-web`) | `ROLE_ADMIN`, `ROLE_STAFF` | Todo lo de staff + crear/editar/desactivar trabajadoras (sincronizado en vivo con Keycloak), gestionar roles y contraseñas, servicios, ver solicitudes pendientes y **marcar pagos como `PAID`**. |

### Credenciales iniciales de la Dueña (Keycloak)
- **Realm:** `pierinachame-realm`
- **Client ID (público para frontend):** `pierinachame-web`
- **Usuario / Correo:** `pierinacs@pierinachame.studio`
- **Contraseña por defecto:** `adminpierinacs369`

Ejemplo de obtención de token para pruebas rápidas contra Keycloak (Direct Access Grant):

```http
POST {KEYCLOAK_URL}/realms/pierinachame-realm/protocol/openid-connect/token
Content-Type: application/x-www-form-urlencoded

grant_type=password&client_id=pierinachame-web&username=pierinacs@pierinachame.studio&password=adminpierinacs369
```

---

## 3. Flujo de Negocio (Estados de Horarios y Citas)

### Estados de un Horario (`SlotStatus`)
- `AVAILABLE`: Disponible para solicitar reserva.
- `BOOKED`: Ocupado por una solicitud o cita activa (se actualiza en tiempo real vía WebSocket).
- `BLOCKED`: Bloqueado manualmente por la especialista o la dueña.

### Ciclo de vida de una Cita (`AppointmentStatus` + `PaymentStatus`)
1. La **clienta logueada** elige servicio + horario disponible y envía `POST /api/v1/appointments`:
   - La cita nace como **solicitud**: `status: "PENDING"` y `paymentStatus: "UNPAID"`.
   - El horario pasa inmediatamente a `BOOKED` y todos los usuarios conectados al WebSocket ven el cambio en vivo.
   - **Importante:** En este estado la cita **NO aparece** en la agenda de la trabajadora asignada (evita llenar su agenda de citas sin pagar).
2. La **dueña (`ROLE_ADMIN`)** revisa las solicitudes en `GET /api/v1/appointments/requests` y valida el pago:
   - Si **aprueba el pago** (`PATCH /api/v1/appointments/{id}/payment` con `{ "paymentStatus": "PAID" }`):
     - `paymentStatus` pasa a `"PAID"`, se guarda `paidAt`, `status` sube automáticamente a `"CONFIRMED"`, se envía correo de confirmación a la clienta y **la cita aparece al instante en la agenda de la trabajadora** (`GET /api/v1/appointments/specialist/me`).
   - Si **rechaza/cancela** la solicitud (`PATCH /api/v1/appointments/{id}/cancel`), o la clienta cancela:
     - `status` pasa a `"CANCELLED"`, el horario vuelve a `"AVAILABLE"` y el WebSocket avisa en vivo a todos los clientes en la web.
3. Cuando la trabajadora atiende a la clienta, marca la cita como `"COMPLETED"` o `"NO_SHOW"` (`PATCH /api/v1/appointments/{id}/status`). *(No se permite marcar `COMPLETED` si no está `PAID`)*.

---

## 4. Horarios en Vivo con WebSockets (STOMP)

No requiere autenticación. Ideal para la landing pública y el selector de horarios tipo cine.

### Tópicos disponibles
- `/topic/schedules` — Todos los cambios de horarios del salón.
- `/topic/schedules/date/{YYYY-MM-DD}` — Cambios solo para una fecha (ej. `/topic/schedules/date/2026-12-10`).
- `/topic/schedules/specialist/{specialistUuid}` — Cambios solo para una trabajadora específica.

### Payload recibido en tiempo real (`SlotStatusChangedEvent`)

```json
{
  "slotId": 42,
  "specialistId": "a1b2c3d4-0000-4000-8000-000000000001",
  "specialistName": "Ana Torres",
  "slotDate": "2026-12-10",
  "startTime": "14:00:00",
  "endTime": "15:00:00",
  "status": "BOOKED",
  "eventType": "BOOKED",
  "occurredAt": "2026-11-27T17:30:00Z"
}
```

Valores posibles de `eventType`: `"CREATED"`, `"BOOKED"`, `"RELEASED"`, `"BLOCKED"`, `"UNBLOCKED"`.

### Ejemplo de integración Frontend (TypeScript / React / Angular / Vue con `@stomp/stompjs`)

```ts
import { Client } from '@stomp/stompjs';

const stompClient = new Client({
  brokerURL: 'ws://localhost:8091/ws', // en prod: wss://api.tudominio.com/ws
  reconnectDelay: 5000,
  heartbeatIncoming: 10000,
  heartbeatOutgoing: 10000,
});

stompClient.onConnect = () => {
  const selectedDate = '2026-12-10';
  stompClient.subscribe(`/topic/schedules/date/${selectedDate}`, (message) => {
    const event = JSON.parse(message.body);
    // Actualiza tu lista local de slots en estado (React/Zustand/Pinia/Signals):
    // - Si event.eventType === 'CREATED' -> agrega el slot
    // - Si no -> actualiza el status del slot con id === event.slotId
    console.log('Cambio en vivo:', event);
  });
};

stompClient.activate();
```

---

## 5. Referencia Completa de Endpoints REST

### A. Autenticación de Clientas (Público)

#### `POST /api/v1/auth/register` — Registrar nueva clienta
- **Auth:** Público
- **Request (`201 Created`):**
```json
{
  "firstName": "Carla",
  "lastName": "Ruiz",
  "address": "Av. Primavera 123, Surco",
  "phoneNumber": "999888777",
  "email": "carla@example.com",
  "password": "MiPasswordSeguro123",
  "documentType": "DNI",
  "documentNumber": "12345678"
}
```
*(Campos obligatorios: `firstName`, `lastName`, `address`, `phoneNumber`, `email`, `password` mín. 8 caracteres. `documentType` y `documentNumber` son opcionales).*

- **Response (`201 Created`):**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
  "tokenType": "Bearer",
  "expiresIn": 86400,
  "client": {
    "id": 1,
    "firstName": "Carla",
    "lastName": "Ruiz",
    "address": "Av. Primavera 123, Surco",
    "phoneNumber": "999888777",
    "email": "carla@example.com",
    "documentType": "DNI",
    "documentNumber": "12345678",
    "isActive": true,
    "createdAt": "2026-11-27T17:10:00Z",
    "updatedAt": "2026-11-27T17:10:00Z"
  }
}
```

#### `POST /api/v1/auth/login` — Iniciar sesión como clienta
- **Auth:** Público
- **Request:**
```json
{
  "email": "carla@example.com",
  "password": "MiPasswordSeguro123"
}
```
- **Response (`200 OK`):** Mismo objeto `ClientAuthResponse` que `/register` (`expiresIn: 2592000` = **30 días**). Si las credenciales son inválidas devuelve `401 Unauthorized`.

#### `POST /api/v1/auth/refresh` — Renovar sesión de clienta por 30 días más
- **Auth:** `ROLE_CLIENT` (`Authorization: Bearer <token-actual>`)
- **Response (`200 OK`):** Devuelve un nuevo `ClientAuthResponse` con otros **30 días** de vigencia (siempre que la cuenta siga `isActive: true`). Ideal para llamar silenciosamente al abrir la app y mantener la sesión viva indefinidamente.

> **Sesiones Staff / Dueña (Keycloak):** `access_token` válido por **30 días**, inactividad SSO de **30 días** y sesión máxima de **90 días** (con `rememberMe` activado). Además, el frontend puede renovar usando `grant_type=refresh_token` contra `/realms/pierinachame-realm/protocol/openid-connect/token`.

---

### B. Perfil de Clienta y Administración de Clientes

| Método | Ruta | Auth | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/clients/me` | `ROLE_CLIENT` | Obtiene el perfil de la clienta autenticada. |
| `PUT` | `/api/v1/clients/me` | `ROLE_CLIENT` | Actualiza `firstName`, `lastName`, `address`, `phoneNumber`, `documentType`, `documentNumber`. |
| `GET` | `/api/v1/clients?pageNumber=0&pageSize=20` | `ROLE_ADMIN` | Lista paginada de clientas registradas (máx. `pageSize=60`). |
| `GET` | `/api/v1/clients/{id}` | `ROLE_ADMIN` | Detalle de una clienta por ID. |
| `PATCH` | `/api/v1/clients/{id}/active?active=false` | `ROLE_ADMIN` | Eliminación lógica / reactivación de una clienta (impide iniciar sesión o reservar citas sin borrar su historial). |

---

### C. Categorías de Servicios (1:N) y Servicios de Belleza (N:M Especialistas)

| Método | Ruta | Auth | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/services/categories` | **Público** | Lista categorías de servicios activas (`id`, `name`, `description`, `imageUrl`, `isActive`). |
| `GET` | `/api/v1/services/categories/{id}` | **Público** | Detalle de una categoría de servicio activa. |
| `POST` | `/api/v1/services/categories` | `ROLE_ADMIN` | Crea categoría de servicios (JSON: `{ "name": "Uñas", "description": "Manicure y pedicure" }`). |
| `POST` | `/api/v1/services/categories/with-image` | `ROLE_ADMIN` | Crea categoría de servicios + sube su foto en una sola petición (`multipart/form-data`: `data` JSON + `file` imagen). |
| `POST` | `/api/v1/services/categories/{id}/image` | `ROLE_ADMIN` | Sube o reemplaza la foto de una categoría de servicios (`multipart/form-data`, campo `file`; servida en `/uploads/service-categories/<uuid>.<ext>`). |
| `PUT` | `/api/v1/services/categories/{id}` | `ROLE_ADMIN` | Edita nombre/descripción/`imageUrl` de una categoría de servicios. |
| `PATCH` | `/api/v1/services/categories/{id}/active?active=false` | `ROLE_ADMIN` | Eliminación lógica / reactivación de una categoría de servicios. |
| `GET` | `/api/v1/services?categoryId=1` | **Público** | Lista servicios activos con `categoryId` y `categoryName` (`categoryId` es opcional). |
| `GET` | `/api/v1/services/{serviceId}` | **Público** | Detalle de un servicio activo (`BeautyServiceView`). |
| `GET` | `/api/v1/services/{serviceId}/specialists` | **Público** | Lista trabajadoras activas que realizan ese servicio. |
| `GET` | `/api/v1/services/by-specialist/{specialistId}` | **Público** | Lista servicios activos que ofrece una trabajadora. |
| `POST` | `/api/v1/services` | `ROLE_ADMIN` | Crea un servicio de belleza (JSON, ligado 1:N a `categoryId`). |
| `POST` | `/api/v1/services/with-image` | `ROLE_ADMIN` | Crea un servicio + sube su foto en una sola petición (`multipart/form-data`: `data` JSON + `file` imagen). |
| `PUT` | `/api/v1/services/{serviceId}` | `ROLE_ADMIN` | Edita datos de un servicio (`name`, `description`, `categoryId`, `durationMinutes`, `price`, `imageUrl`, `isActive`). |
| `POST` | `/api/v1/services/{serviceId}/image` | `ROLE_ADMIN` | Sube o reemplaza la foto de un servicio (`multipart/form-data`, campo `file`; servida en `/uploads/services/<uuid>.<ext>`). |
| `POST` | `/api/v1/services/{serviceId}/specialists/{specialistId}` | `ROLE_ADMIN` | Asigna una especialista a un servicio (N:M). |
| `DELETE` | `/api/v1/services/{serviceId}/specialists/{specialistId}` | `ROLE_ADMIN` | Quita una especialista de un servicio. |
| `PATCH` | `/api/v1/services/{serviceId}/active?active=false` | `ROLE_ADMIN` | Activa o desactiva un servicio (eliminación lógica). |

- **Body `POST /api/v1/services`:**
```json
{
  "name": "Manicure Gel",
  "description": "Limpieza profunda, cutículas y esmaltado en gel",
  "categoryId": 1,
  "durationMinutes": 60,
  "price": 80.00,
  "imageUrl": "https://..."
}
```

---

### D. Horarios en Vivo por Especialista (1:N)

| Método | Ruta | Auth | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/schedules?date=2026-12-10&serviceId=1&specialistId=...` | **Público** | Consulta la grilla de horarios (disponibles, ocupados y bloqueados). Si se omite `date`, usa hoy (`America/Lima`). |
| `GET` | `/api/v1/schedules/specialists/{specialistId}?date=2026-12-10` | **Público** | Horarios de una especialista específica (si se omite `date`, devuelve desde hoy en adelante). |
| `GET` | `/api/v1/schedules/slots/{slotId}` | **Público** | Detalle de un horario por ID. |
| `POST` | `/api/v1/schedules/specialists/{specialistId}/slots` | `ROLE_STAFF` *(propio o `ROLE_ADMIN`)* | Crea de 1 a 100 horarios en lote para una especialista (valida solapamientos y difunde `CREATED` por WebSocket). |
| `PATCH` | `/api/v1/schedules/slots/{slotId}/status` | `ROLE_STAFF` *(propio o `ROLE_ADMIN`)* | Cambia estado entre `AVAILABLE` y `BLOCKED` (difunde por WebSocket). No permite modificar un slot `BOOKED`. |

- **Body `POST /api/v1/schedules/specialists/{specialistId}/slots`:**
```json
{
  "slots": [
    { "slotDate": "2026-12-10", "startTime": "09:00", "endTime": "10:00" },
    { "slotDate": "2026-12-10", "startTime": "10:00", "endTime": "11:00" }
  ]
}
```

- **Body `PATCH /api/v1/schedules/slots/{slotId}/status`:**
```json
{
  "status": "BLOCKED"
}
```

---

### E. Solicitudes de Citas, Pagos y Agendas

| Método | Ruta | Auth | Descripción |
| --- | --- | --- | --- |
| `POST` | `/api/v1/appointments` | `ROLE_CLIENT` | Crea solicitud de cita (`PENDING` + `UNPAID`). Recomendado enviar header `X-Idempotency-Key: <uuid>` para evitar duplicados ante doble clic/reintentos. |
| `GET` | `/api/v1/appointments/my?pageNumber=0&pageSize=20` | `ROLE_CLIENT` | Historial de solicitudes y citas de la clienta logueada. |
| `PATCH` | `/api/v1/appointments/my/{appointmentId}/cancel` | `ROLE_CLIENT` | Cancela su propia cita y libera el horario en vivo por WebSocket. |
| `GET` | `/api/v1/appointments/code/{bookingCode}` | `ROLE_CLIENT` *(dueña)* o `ROLE_STAFF` | Consulta una cita por código único. |
| `PATCH` | `/api/v1/appointments/code/{bookingCode}/cancel` | `ROLE_CLIENT` *(dueña)* o `ROLE_STAFF` | Cancela por código único y libera horario en vivo. |
| `GET` | `/api/v1/appointments/requests?date=&pageNumber=0&pageSize=20` | `ROLE_ADMIN` | **Panel Dueña:** lista solicitudes pendientes sin pagar (`UNPAID` + `PENDING`). |
| `PATCH` | `/api/v1/appointments/{appointmentId}/payment` | `ROLE_ADMIN` | **Panel Dueña:** marca pago como `PAID` (confirma la cita y la vuelve visible a la trabajadora) o `REFUNDED`. |
| `GET` | `/api/v1/appointments?date=&specialistId=&paymentStatus=&pageNumber=0&pageSize=20` | `ROLE_ADMIN` | **Panel Dueña:** listado general filtrable por fecha, especialista y `paymentStatus` (`UNPAID`, `PAID`, `REFUNDED`). |
| `GET` | `/api/v1/appointments/specialist/me?date=&pageNumber=0&pageSize=20` | `ROLE_STAFF` | **Panel Trabajadora:** devuelve **únicamente sus citas pagadas (`PAID`)** no canceladas. |
| `GET` | `/api/v1/appointments/specialist/{specialistId}?date=...` | `ROLE_STAFF` *(propio o `ROLE_ADMIN`)* | Agenda pagada (`PAID`) de una trabajadora específica. |
| `PATCH` | `/api/v1/appointments/{appointmentId}/cancel` | `ROLE_STAFF` *(propio o `ROLE_ADMIN`)* | Cancela la cita y libera el horario en vivo por WebSocket. |
| `PATCH` | `/api/v1/appointments/{appointmentId}/status` | `ROLE_STAFF` *(propio o `ROLE_ADMIN`)* | Marca `COMPLETED` (requiere estar `PAID`) o `NO_SHOW`. |

- **Body `POST /api/v1/appointments`:**
  - Header opcional recomendado: `X-Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000`
```json
{
  "serviceId": 1,
  "timeSlotId": 42,
  "notes": "Sin acetona, por favor"
}
```

- **Response (`201 Created` — `AppointmentDetailView`):**
```json
{
  "id": 77,
  "bookingCode": "b2f1c9a0-...",
  "status": "PENDING",
  "paymentStatus": "UNPAID",
  "paidAt": null,
  "priceAtBooking": 80.00,
  "notes": "Sin acetona, por favor",
  "createdAt": "2026-11-27T17:15:00Z",
  "clientId": 1,
  "clientFullName": "Carla Ruiz",
  "clientAddress": "Av. Primavera 123, Surco",
  "clientEmail": "carla@example.com",
  "clientPhone": "999888777",
  "specialistId": "a1b2c3d4-0000-4000-8000-000000000001",
  "specialistName": "Ana Torres",
  "specialistSpecialty": "Manicurista",
  "serviceId": 1,
  "serviceName": "Manicure Gel",
  "serviceDurationMinutes": 60,
  "timeSlotId": 42,
  "slotDate": "2026-12-10",
  "startTime": "14:00:00",
  "endTime": "15:00:00"
}
```

- **Body `PATCH /api/v1/appointments/{appointmentId}/payment`:**
```json
{
  "paymentStatus": "PAID"
}
```

- **Body `PATCH /api/v1/appointments/{appointmentId}/status`:**
```json
{
  "status": "COMPLETED"
}
```

---

### F. Trabajadoras (Especialistas), Fotos de Perfil y Roles en Vivo con Keycloak

| Método | Ruta | Auth | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/profiles/specialists` | **Público** | Lista trabajadoras activas (id, nombre, apellido, especialidad, bio, `avatarUrl`). |
| `GET` | `/api/v1/profiles/specialists/{id}` | **Público** | Perfil público de una trabajadora activa. |
| `GET` | `/uploads/avatars/{archivo}` | **Público** | Sirve la imagen subida (`<img src="{API_BASE_URL}{avatarUrl}" />`). |
| `GET` | `/api/v1/profiles?pageNumber=0&pageSize=20` | `ROLE_ADMIN` | Lista paginada completa del staff (activas e inactivas). |
| `POST` | `/api/v1/profiles/specialists` | `ROLE_ADMIN` | Registra trabajadora (crea cuenta + contraseña + roles en **Keycloak** y guarda el mismo UUID en PostgreSQL). |
| `POST` | `/api/v1/profiles/specialists/with-avatar` | `ROLE_ADMIN` | Igual que arriba pero en `multipart/form-data` (`data` JSON + `file` imagen). |
| `PUT` | `/api/v1/profiles/specialists/{id}` | `ROLE_ADMIN` | Edita datos o desactiva (`isActive: false` deshabilita el login en Keycloak al instante). |
| `POST` | `/api/v1/profiles/specialists/{id}/avatar` | `ROLE_ADMIN` | Sube o reemplaza la foto de una trabajadora (`multipart/form-data`, campo `file`). |
| `PUT` | `/api/v1/profiles/specialists/{id}/password` | `ROLE_ADMIN` | Resetea la contraseña en Keycloak (`{ "newPassword": "...", "temporary": false }`). |
| `GET` | `/api/v1/profiles/roles` | `ROLE_ADMIN` | Lista roles del realm en Keycloak. |
| `POST` | `/api/v1/profiles/roles` | `ROLE_ADMIN` | Crea un nuevo rol en Keycloak (`{ "name": "MANAGER", "description": "..." }`). |
| `GET` | `/api/v1/profiles/specialists/{id}/roles` | `ROLE_ADMIN` | Lista los roles actuales de una trabajadora en Keycloak. |
| `POST` | `/api/v1/profiles/specialists/{id}/roles` | `ROLE_ADMIN` | Asigna roles en Keycloak (`{ "roles": ["SPECIALIST"] }`). |
| `DELETE` | `/api/v1/profiles/specialists/{id}/roles` | `ROLE_ADMIN` | Quita roles en Keycloak (`{ "roles": ["ADMIN"] }`). |
| `POST` | `/api/v1/profiles/sync` | `ROLE_STAFF` | Sincroniza el perfil propio desde el JWT de Keycloak. |
| `GET` | `/api/v1/profiles/me` | `ROLE_STAFF` | Ver perfil propio. |
| `PUT` | `/api/v1/profiles/me` | `ROLE_STAFF` | Editar datos propios (`firstName`, `lastName`, `phoneNumber`, `specialty`, `bio`). |
| `POST` | `/api/v1/profiles/me/avatar` | `ROLE_STAFF` | Subir foto propia (`multipart/form-data`, campo `file`). |

- **Body `POST /api/v1/profiles/specialists`:**
```json
{
  "email": "ana.torres@pierinachame.studio",
  "password": "PasswordSegura123",
  "firstName": "Ana",
  "lastName": "Torres",
  "phoneNumber": "987654321",
  "specialty": "Manicurista",
  "bio": "Especialista en uñas acrílicas y gel",
  "documentType": "DNI",
  "documentNumber": "45678912",
  "roles": ["SPECIALIST"],
  "isActive": true
}
```
*(Reglas de fotos: solo imágenes binarias válidas **JPEG, PNG o WEBP**, máximo **5 MB**).*

- **Ejemplo Frontend para crear trabajadora + foto en 1 solo request (`POST /api/v1/profiles/specialists/with-avatar`):**
```ts
const formData = new FormData();
formData.append(
  'data',
  new Blob([JSON.stringify(specialistPayload)], { type: 'application/json' })
);
if (selectedFile) {
  formData.append('file', selectedFile);
}

const res = await fetch(`${API_BASE_URL}/api/v1/profiles/specialists/with-avatar`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${adminToken}` }, // NO fijar Content-Type manualmente
  body: formData,
});
```

---

### G. Catálogo de Productos Retail, Marcas y Categorías

| Método | Ruta | Auth | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/catalog/brands` | **Público** | Lista marcas activas (`id`, `name`, `isActive`). |
| `GET` | `/api/v1/catalog/brands/{id}` | **Público** | Obtiene una marca activa por ID. |
| `POST` | `/api/v1/catalog/brands` | `ROLE_ADMIN` | Crea una marca (`{ "name": "OPI" }`). Devuelve `201 Created` o `409 Conflict` si ya existe. |
| `PUT` | `/api/v1/catalog/brands/{id}` | `ROLE_ADMIN` | Edita el nombre de una marca (`{ "name": "OPI Pro" }`). |
| `PATCH` | `/api/v1/catalog/brands/{id}/active?active=false` | `ROLE_ADMIN` | Eliminación lógica / reactivación de una marca. |
| `GET` | `/api/v1/catalog/categories` | **Público** | Lista categorías activas (`id`, `name`, `imageUrl`, `isActive`). |
| `GET` | `/api/v1/catalog/categories/{id}` | **Público** | Obtiene una categoría activa por ID. |
| `POST` | `/api/v1/catalog/categories` | `ROLE_ADMIN` | Crea una categoría (JSON: `{ "name": "Esmaltes" }`). Devuelve `201 Created` o `409 Conflict` si ya existe. |
| `POST` | `/api/v1/catalog/categories/with-image` | `ROLE_ADMIN` | Crea categoría de productos + sube su foto en una sola petición (`multipart/form-data`: `data` JSON + `file` imagen). |
| `POST` | `/api/v1/catalog/categories/{id}/image` | `ROLE_ADMIN` | Sube o reemplaza la foto de una categoría de productos (`multipart/form-data`, campo `file`; servida en `/uploads/product-categories/<uuid>.<ext>`). |
| `PUT` | `/api/v1/catalog/categories/{id}` | `ROLE_ADMIN` | Edita el nombre/`imageUrl` de una categoría. |
| `PATCH` | `/api/v1/catalog/categories/{id}/active?active=false` | `ROLE_ADMIN` | Eliminación lógica / reactivación de una categoría. |
| `GET` | `/api/v1/catalog/products?pageNumber=0&pageSize=20` | **Público** | Lista paginada de productos activos (`id`, `name`, `brandName`, `startingPrice`). |
| `POST` | `/api/v1/catalog/products` | `ROLE_ADMIN` | Crea producto con `brandId`, `name`, `baseDescription`, `categoryIds`, `skus`. |
| `PATCH` | `/api/v1/catalog/products/{productId}/active?active=false` | `ROLE_ADMIN` | Eliminación lógica / reactivación de un producto (oculta del catálogo público sin borrar historial). |

---

## 6. Manejo Estándar de Errores (RFC 7807 `ProblemDetail`)

Todos los errores devuelven JSON con esta estructura:

```json
{
  "type": "https://api.pierinachame.com/errors/slot-unavailable",
  "title": "Time Slot Unavailable",
  "status": 409,
  "detail": "Time slot 42 is already booked or unavailable.",
  "instance": "/api/v1/appointments",
  "timestamp": "2026-11-27T17:30:00Z"
}
```

| Código HTTP | `type` | Cuándo ocurre |
| --- | --- | --- |
| `400 Bad Request` | `/errors/bad-request` | Validación de campos fallida, imagen inválida, especialista no ofrece ese servicio, `endTime <= startTime`. |
| `401 Unauthorized` | `/errors/unauthorized` | Token ausente/expirado o correo/contraseña incorrectos en `/auth/login`. |
| `403 Forbidden` | `/errors/forbidden` | Rol insuficiente (`CLIENT` intentando endpoint `ADMIN`/`STAFF`, o trabajadora intentando modificar horarios/citas ajenas). |
| `404 Not Found` | `/errors/not-found` | Recurso inexistente (servicio, horario, cita, especialista, rol). |
| `409 Conflict` | `/errors/slot-unavailable` | Horario ya reservado o solapado (muestra un toast al usuario invitándolo a elegir otro horario). |
| `409 Conflict` | `/errors/conflict` | Correo duplicado al registrar clienta/trabajadora o rol duplicado. |
| `409 Conflict` | `/errors/invalid-state` | Transición inválida (ej. completar cita `UNPAID`, pagar cita `CANCELLED`, cancelar cita `COMPLETED`). |
