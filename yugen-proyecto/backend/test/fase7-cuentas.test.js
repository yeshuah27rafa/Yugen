// test/fase7-cuentas.test.js
// Pruebas de flujos de cliente con MongoDB en memoria. El correo se captura en memoria, no se envía.
const bcrypt = require("bcryptjs");

process.env.JWT_SECRET = "secreto-de-pruebas-muy-largo-123456";
process.env.CUSTOMER_JWT_SECRET = "otro-secreto-distinto-para-cliente-99999";
process.env.ADMIN_EMAIL = "admin@yugen.test";
process.env.ADMIN_PASSWORD_HASH = bcrypt.hashSync("clave-de-prueba", 10);
process.env.LOGIN_MAX_ATTEMPTS = "100";
process.env.MAIL_PROVIDER = "outbox";

const { before, after, test } = require("node:test");
const os = require("os");
const path = require("path");
const assert = require("node:assert");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");
const app = require("../src/app");
const seedIfEmpty = require("../src/seed");
const { OutboxMailer, setMailer } = require("../src/mail");
const Customer = require("../src/models/Customer");
const Product = require("../src/models/Product");

let mongo;
let server;
let base;
let mailer;

const EMAIL = "cliente@yugen.test";
const PASSWORD = "contraseña-segura-1";
const PRIVACY_NOTICE_VERSION = "2026-12-09";

function tokenFrom(text) {
  const match = text.match(/token=([a-f0-9]{64})/);
  return match ? match[1] : null;
}

function lastMailTo(address) {
  return mailer.sent.filter((message) => message.to === address).pop();
}

async function post(path, body, headers) {
  return fetch(base + path, {
    method: "POST",
    headers: Object.assign({ "Content-Type": "application/json" }, headers || {}),
    body: JSON.stringify(body)
  });
}

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await seedIfEmpty();
  mailer = new OutboxMailer(path.join(os.tmpdir(), "yugen-outbox-test"));
  setMailer(mailer);
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  server.close();
  await mongoose.disconnect();
  await mongo.stop();
});

test("el registro de un correo ya existente muestra alerta explícita (409)", async () => {
  const first = await post("/cuenta/registro", { name: "Ana Prueba", email: "nuevo@yugen.test", password: PASSWORD, privacyAccepted: true, privacyNoticeVersion: PRIVACY_NOTICE_VERSION });
  const second = await post("/cuenta/registro", { name: "Ana Prueba", email: "nuevo@yugen.test", password: PASSWORD, privacyAccepted: true, privacyNoticeVersion: PRIVACY_NOTICE_VERSION });
  const body = await second.json();
  assert.strictEqual(first.status, 201);
  assert.strictEqual(second.status, 409);
  assert.match(body.error, /Ya existe una cuenta/);
});

test("el registro sin aceptar el aviso de privacidad responde 400", async () => {
  const response = await post("/cuenta/registro", { name: "Ana", email: "sin-aviso@yugen.test", password: PASSWORD, privacyAccepted: false, privacyNoticeVersion: PRIVACY_NOTICE_VERSION });
  assert.strictEqual(response.status, 400);
});

test("el registro rechaza una versión antigua del aviso", async () => {
  const response = await post("/cuenta/registro", {
    name: "Ana", email: "aviso-antiguo@yugen.test", password: PASSWORD,
    privacyAccepted: true, privacyNoticeVersion: "2026-11-01"
  });
  assert.strictEqual(response.status, 400);
});

test("el registro crea una cuenta activa sin enviar correo de confirmación", async () => {
  const customer = await Customer.findOne({ email: "nuevo@yugen.test" });
  assert.ok(customer.emailVerifiedAt instanceof Date);
  assert.strictEqual(lastMailTo("nuevo@yugen.test"), undefined);
});

test("una cuenta recién creada puede iniciar sesión sin confirmar el correo", async () => {
  const response = await post("/cuenta/entrar", { email: "nuevo@yugen.test", password: PASSWORD });
  assert.strictEqual(response.status, 200);
});

test("la ruta antigua de confirmación rechaza tokens inválidos", async () => {
  const response = await post("/cuenta/verificar", { token: "token-invalido" });
  assert.strictEqual(response.status, 400);
});

test("un token con formato incorrecto responde 400 sin consultar la base", async () => {
  const response = await post("/cuenta/verificar", { token: { $ne: null } });
  assert.strictEqual(response.status, 400);
});

test("el inicio de sesión de cliente entrega cookie propia y token CSRF", async () => {
  const response = await post("/cuenta/entrar", { email: "nuevo@yugen.test", password: PASSWORD });
  const body = await response.json();
  const cookie = response.headers.getSetCookie()[0];
  assert.strictEqual(response.status, 200);
  assert.match(cookie, /yugen_cliente=/);
  assert.match(cookie, /HttpOnly/);
  assert.ok(body.csrfToken);
});

test("varios errores de contraseña no bloquean el acceso por correo", async () => {
  const attempts = await Promise.all(Array.from({ length: 7 }, () => post("/cuenta/entrar", { email: "nuevo@yugen.test", password: "clave-mala-123456" })));
  assert.ok(attempts.every((response) => response.status === 401));
});

test("una clave incorrecta responde 401 sin exponer un contador de intentos", async () => {
  const wrong = await post("/cuenta/entrar", { email: "nuevo@yugen.test", password: "clave-mala-123456" });
  const unknown = await post("/cuenta/entrar", { email: "no-existe@yugen.test", password: "clave-mala-123456" });
  const a = await wrong.json();
  const b = await unknown.json();
  assert.strictEqual(wrong.status, 401);
  assert.strictEqual(unknown.status, 404);
  assert.match(b.error, /No encontramos una cuenta/);
  assert.strictEqual(a.remainingAttempts, undefined);
});

test("recuperar contraseña responde igual para correo registrado y no registrado", async () => {
  const known = await post("/cuenta/recuperar", { email: "nuevo@yugen.test" });
  const unknown = await post("/cuenta/recuperar", { email: "fantasma@yugen.test" });
  const a = await known.json();
  const b = await unknown.json();
  assert.strictEqual(known.status, 202);
  assert.strictEqual(a.message, b.message);
});

test("restablecer contraseña cierra las sesiones anteriores y el enlace es de un solo uso", async () => {
  const session = await post("/cuenta/entrar", { email: "nuevo@yugen.test", password: PASSWORD });
  const oldCookie = session.headers.getSetCookie()[0].split(";")[0];
  await post("/cuenta/recuperar", { email: "nuevo@yugen.test" });
  const token = tokenFrom(lastMailTo("nuevo@yugen.test").text);

  const reset = await post("/cuenta/restablecer", { token, password: "nueva-clave-segura-2" });
  const reuse = await post("/cuenta/restablecer", { token, password: "otra-clave-segura-3" });
  assert.strictEqual(reset.status, 200);
  assert.strictEqual(reuse.status, 400);

  const me = await fetch(base + "/cuenta/me", { headers: { Cookie: oldCookie } });
  assert.strictEqual(me.status, 401);
});

test("el cliente puede guardar y recuperar su lista de deseos", async () => {
  const login = await post("/cuenta/entrar", { email: "nuevo@yugen.test", password: "nueva-clave-segura-2" });
  const session = await login.json();
  const cookie = login.headers.getSetCookie()[0].split(";")[0];
  const product = await Product.findOne();
  assert.ok(product);
  const save = await fetch(base + "/cuenta/favoritos", {
    method: "PUT",
    headers: { "Content-Type": "application/json", Cookie: cookie, "X-CSRF-Token": session.csrfToken },
    body: JSON.stringify({ productIds: [String(product._id), String(product._id)] })
  });
  const savedBody = await save.json();
  assert.strictEqual(save.status, 200);
  assert.strictEqual(savedBody.products.length, 1);
  assert.strictEqual(String(savedBody.products[0]._id), String(product._id));
  const read = await fetch(base + "/cuenta/favoritos", { headers: { Cookie: cookie } });
  const readBody = await read.json();
  assert.strictEqual(read.status, 200);
  assert.strictEqual(readBody.products.length, 1);
  assert.strictEqual(readBody.products[0].slug, product.slug);
});

test("la lista de deseos requiere sesión y CSRF para modificaciones", async () => {
  const anonymous = await fetch(base + "/cuenta/favoritos");
  assert.strictEqual(anonymous.status, 401);
  const login = await post("/cuenta/entrar", { email: "nuevo@yugen.test", password: "nueva-clave-segura-2" });
  const cookie = login.headers.getSetCookie()[0].split(";")[0];
  const blocked = await fetch(base + "/cuenta/favoritos", {
    method: "PUT", headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ productIds: [] })
  });
  assert.strictEqual(blocked.status, 403);
});

test("cambiar la contraseña exige la actual", async () => {
  const login = await post("/cuenta/entrar", { email: "nuevo@yugen.test", password: "nueva-clave-segura-2" });
  const body = await login.json();
  const cookie = login.headers.getSetCookie()[0].split(";")[0];
  const wrong = await post("/cuenta/clave", { currentPassword: "equivocada-123456", newPassword: "otra-clave-segura-4" }, { Cookie: cookie, "X-CSRF-Token": body.csrfToken });
  assert.strictEqual(wrong.status, 400);
});

test("las escrituras de cliente sin CSRF responden 403", async () => {
  const login = await post("/cuenta/entrar", { email: "nuevo@yugen.test", password: "nueva-clave-segura-2" });
  const cookie = login.headers.getSetCookie()[0].split(";")[0];
  const response = await post("/cuenta/salir", {}, { Cookie: cookie });
  assert.strictEqual(response.status, 403);
});

test("un cliente no puede usar sus cookies en el panel administrativo", async () => {
  const login = await post("/cuenta/entrar", { email: "nuevo@yugen.test", password: "nueva-clave-segura-2" });
  const cookie = login.headers.getSetCookie()[0].split(";")[0];
  const response = await fetch(base + "/admin/products", { headers: { Cookie: cookie } });
  assert.strictEqual(response.status, 401);
});

test("tras confirmar el correo, la cuenta queda marcada como verificada", async () => {
  const customer = await Customer.findOne({ email: "nuevo@yugen.test" });
  assert.ok(customer.emailVerifiedAt instanceof Date);
});
