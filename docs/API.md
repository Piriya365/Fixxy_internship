# FIXXY API contract

Both apps build against this file and `packages/shared` (`@fixxy/shared`). Change the two together.

- Base URL: `http://localhost:4000/api` in development (`NEXT_PUBLIC_API_URL` on the web side).
- All bodies are JSON. Dates are ISO 8601 strings; appointment `date` is `YYYY-MM-DD` in `Asia/Bangkok`.
- Errors use the NestJS shape `ApiError`: `{ statusCode, message, error? }` (`message` may be a string array from validation).
- Data and auth live in the existing Firebase project (`fixxymotorservice`): Cloud Firestore + Firebase Auth.
  The web app signs users in with the Firebase Web SDK (email/password and Google) and sends `Authorization: Bearer <Firebase ID token>`.
  The API verifies it with `firebase-admin` (`verifyIdToken`), then upserts `users/{uid}` (`role` defaults to `customer`; the API never lets a client set `role`).
  Admins are made by setting `role: "admin"` on `users/{uid}` in the Firebase console.
- Firestore collections stay compatible with the legacy app: `products`, `orders`, `appointments`, `users`. Documents written by the old Vue app
  (e.g. products without `category`/`stock`, `image` instead of `imageUrl`, possibly base64 `data:` images; order items with `id`; appointments with `time`
  and no `serviceSlug`) must still read correctly through the API's mappers with safe defaults.
- Auth levels below: **public**, **user** (any signed-in user), **admin**.

| Method | Path | Auth | Body / query | Response |
|---|---|---|---|---|
| GET | `/health` | public | | `{ status: "ok" }` |
| GET | `/me` | user | | `Profile` (`fullName` is stored as `name` on `users/{uid}` for legacy compatibility) |
| GET | `/me/orders` | user | | `Order[]` newest first, always only the caller's (admins included) |
| GET | `/me/appointments` | user | | `Appointment[]` newest first, always only the caller's |
| PATCH | `/me` | user | `{ fullName?, phone? }` | `Profile` |
| GET | `/products` | public | `?q=&category=&brand=&sort=newest\|price_asc\|price_desc\|name&sale=true` | `Product[]` |
| GET | `/products/brands` | public | | `string[]` (distinct, sorted) |
| GET | `/products/:id` | public | | `Product` (404 if missing) |
| GET | `/products/:id/image?v=` | public | | The bytes of a legacy inline (base64) photo. Product responses link here instead of embedding `data:` images; with the current `v` it is cached for a year (404 if the product has no inline raster image) |
| POST | `/products` | admin | `ProductInput` | `Product` (201) |
| PUT | `/products/:id` | admin | `ProductUpdateInput` (no `stock`) | `Product` |
| PATCH | `/products/:id/stock` | admin | `StockAdjustInput` `{ delta, note? }` | `Product`; 409 if the result would be below 0 |
| DELETE | `/products/:id` | admin | | `{ id }` |
| GET | `/orders` | user | | `Order[]` newest first; own orders, admin sees all (admin console uses this) |
| GET | `/orders/:id` | user | | `Order` (404 if not owner and not admin) |
| POST | `/orders` | user | `CreateOrderInput` | `Order` (201). Prices come from the DB, never the client. Stock is checked and decremented in one transaction; 409 if a product lacks stock, if `expectedTotal` is sent and differs from the server total ("prices changed"), or if the user already has `MAX_OPEN_ORDERS_PER_USER` pending orders. 400 if subtotal > `MAX_ORDER_SUBTOTAL`. |
| PATCH | `/orders/:id/status` | admin | `{ status: OrderStatus, note? }` | `Order` (appends to `timeline`; cancelling restores stock once). 409 unless the change is in `ORDER_TRANSITIONS`. |
| GET | `/appointments` | user | | `Appointment[]` newest first; own, admin sees all |
| GET | `/appointments/availability` | public | `?date=YYYY-MM-DD` | `DayAvailability`. 400 if outside today..today+`BOOKING_WINDOW_DAYS`. |
| POST | `/appointments` | user | `CreateAppointmentInput` | `Appointment` (201). 409 if the slot already holds `BAYS_PER_SLOT` non-cancelled bookings, 400 on Sunday / past / unknown slot. 409 if the user already has `MAX_ACTIVE_APPOINTMENTS_PER_USER` pending/confirmed bookings or `MAX_APPOINTMENTS_PER_USER_PER_DAY` on that date. |
| PATCH | `/appointments/:id/status` | admin | `{ status: AppointmentStatus, note? }` | `Appointment`; 409 unless the change is in `APPOINTMENT_TRANSITIONS` |
| PATCH | `/appointments/:id/cancel` | user (owner) | | `Appointment`; 409 unless status is in `CUSTOMER_CANCELLABLE` |
| GET | `/admin/stats` | admin | | `AdminStats` |

Status changes always append `{ status, at, note }` to `timeline`; creation writes the first `pending` event.

Rate limiting: `GET /products*`, `GET /appointments/availability` and `/health` are not throttled by the API (the web server fetches products server-side from one IP; limit those in nginx). Everything else: 100 requests / 15 min per client IP. Behind a proxy `TRUST_PROXY` must be set.

Anonymous Firebase sessions (`firebase.sign_in_provider === "anonymous"`) are rejected with 401.
