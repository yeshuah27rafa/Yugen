// pages/cuenta/CuentaRegistro.jsx
// Registro de cliente con aceptación explícita del aviso de privacidad y las condiciones de uso.
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiPost, clientePost, setCustomerCsrfToken } from "../../api/client.js";
import { syncCartAfterLogin } from "../../utils/cartSync.js";
import PasswordField from "../../components/cuenta/PasswordField.jsx";

const PRIVACY_NOTICE_VERSION = "2026-12-09";

export default function CuentaRegistro() {
  const navigate = useNavigate();
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState({ text: "", exists: false });
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [noticeOpen, setNoticeOpen] = useState(false);

  useEffect(() => {
    if (!noticeOpen) return undefined;
    function handleKeyDown(event) {
      if (event.key === "Escape") setNoticeOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [noticeOpen]);

  function handleInvalid(event) {
    if (event.target?.name === "privacyAccepted") setNoticeOpen(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!privacyAccepted) {
      setNoticeOpen(true);
      return;
    }
    const form = event.currentTarget;
    const data = new FormData(form);
    setSending(true);
    setError({ text: "", exists: false });
    setMessage("");
    try {
      const credentials = {
        email: data.get("email"),
        password: data.get("password")
      };
      await apiPost("/cuenta/registro", {
        name: data.get("name"),
        ...credentials,
        privacyAccepted: true,
        privacyNoticeVersion: PRIVACY_NOTICE_VERSION
      });
      try {
        const session = await clientePost("/cuenta/entrar", credentials);
        setCustomerCsrfToken(session.csrfToken);
        await syncCartAfterLogin();
        form.reset();
        setPrivacyAccepted(false);
        navigate("/cuenta", { replace: true });
      } catch (loginFailure) {
        form.reset();
        setPrivacyAccepted(false);
        setMessage("Tu cuenta se creó correctamente, pero no pudimos iniciar tu sesión automáticamente. Puedes entrar con el correo y la contraseña que acabas de registrar.");
      }
    } catch (failure) {
      setError({ text: failure.message, exists: failure.status === 409 });
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="cuenta-page">
      <h1>Crear cuenta</h1>
      <form className="cuenta-form" onSubmit={handleSubmit} onInvalidCapture={handleInvalid}>
        <label className="field">Nombre<input name="name" required minLength="2" maxLength="120" autoComplete="name" /></label>
        <label className="field">Correo<input name="email" type="email" required autoComplete="email" /></label>
        <label className="field">
          Contraseña (mínimo 10 caracteres)
          <PasswordField name="password" required minLength="10" maxLength="128" autoComplete="new-password" />
        </label>
        <div className="field field--check privacy-consent">
          <label>
            <input
              name="privacyAccepted"
              type="checkbox"
              required
              checked={privacyAccepted}
              onClick={(event) => {
                event.preventDefault();
                setNoticeOpen(true);
              }}
              onChange={() => {}}
            />
            Acepto el Aviso de privacidad y las Condiciones de uso de Yugen.
          </label>
          <button className="link-button privacy-consent__read" type="button" onClick={() => setNoticeOpen(true)}>
            Leer el aviso
          </button>
        </div>
        <div className="form-foot">
          <button className="button" type="submit" disabled={sending}>{sending ? "Creando…" : "Crear cuenta"}</button>
        </div>
        <p className="status" role="status">{message}</p>
        {error.text !== "" ? (
          <div className={error.exists ? "alert-box" : "status status--error"} role="alert">
            <p>{error.text}</p>
            {error.exists ? (
              <p className="form-foot">
                <Link className="link-button" to="/cuenta/entrar">Entrar</Link>
                <Link className="link-button" to="/cuenta/recuperar">Recuperar contraseña</Link>
              </p>
            ) : null}
          </div>
        ) : null}
      </form>

      {noticeOpen ? (
        <div className="privacy-notice" role="presentation">
          <section
            className="privacy-notice__panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="privacy-notice-title"
            aria-describedby="privacy-notice-intro"
          >
            <header className="privacy-notice__head">
              <div>
                <p className="micro">Yugen · 2026-12-09</p>
                <h2 id="privacy-notice-title">Aviso de privacidad y seguridad</h2>
              </div>
              <button className="privacy-notice__close" type="button" onClick={() => setNoticeOpen(false)} aria-label="Cerrar aviso">×</button>
            </header>

            <div className="privacy-notice__body">
              <p id="privacy-notice-intro">
                En Yugen queremos que sepas qué información utilizamos cuando creas una cuenta y realizas una solicitud.
                Este aviso explica cómo se trata y protege esa información.
              </p>

              <h3>1. Información que recopilamos</h3>
              <p>
                Al crear una cuenta guardamos tu nombre, correo electrónico y contraseña protegida mediante un hash.
                La cuenta también puede almacenar tu lista de deseos y el carrito asociado.
              </p>
              <p>
                Cuando envías una solicitud, podemos guardar tu nombre, correo, WhatsApp o correo alternativo si los
                proporcionas, los productos solicitados, cantidades, comentarios, modalidad de entrega y el historial
                de estado de la solicitud.
              </p>

              <h3>2. Para qué utilizamos la información</h3>
              <p>
                Utilizamos estos datos para crear y mantener tu cuenta, recordar tus preferencias, recibir y gestionar
                solicitudes, coordinar contigo los detalles de cada pedido, dar seguimiento y atender consultas o
                incidencias relacionadas con el servicio.
              </p>

              <h3>3. Solicitudes y pagos</h3>
              <p>
                Yugen funciona mediante solicitudes y coordinación con el cliente. El sitio no procesa pagos en línea.
                Enviar una solicitud no significa que se haya realizado un cobro ni que el pedido esté confirmado.
              </p>

              <h3>4. Almacenamiento y proveedores</h3>
              <p>
                La información se almacena en los servicios tecnológicos que permiten operar Yugen, incluidos el
                alojamiento de la aplicación y la base de datos. Estos proveedores pueden procesar información técnica
                necesaria para prestar sus servicios. No vendemos tus datos personales.
              </p>

              <h3>5. Seguridad</h3>
              <p>
                Aplicamos medidas técnicas y organizativas para proteger las cuentas y la información, como el
                almacenamiento de contraseñas mediante hash, sesiones protegidas y controles contra solicitudes
                abusivas. Ningún sistema conectado a internet puede garantizar seguridad absoluta.
              </p>

              <h3>6. Acceso, actualización y eliminación</h3>
              <p>
                Puedes consultar y exportar la información disponible desde las herramientas de tu cuenta, actualizar
                los datos de perfil y solicitar la eliminación de tu cuenta. Al eliminarla, los datos de contacto y
                comentarios asociados a solicitudes pueden anonimizarse para conservar el registro operativo de estas.
                La anonimización no equivale a borrar el historial de solicitudes.
              </p>
              <p>
                No establecemos en este aviso un plazo fijo de conservación: la información se mantiene mientras sea
                necesaria para operar el servicio, atender solicitudes y cumplir obligaciones aplicables, y se elimina
                o anonimiza cuando corresponda.
              </p>

              <h3>7. Condiciones de uso</h3>
              <ul>
                <li>Debes proporcionar información correcta y mantener la confidencialidad de tu contraseña.</li>
                <li>Tu cuenta es personal; no debes utilizar el sitio para actividades ilícitas, engañosas o abusivas.</li>
                <li>Las solicitudes están sujetas a disponibilidad y a la confirmación posterior por parte de Yugen.</li>
                <li>Los precios, disponibilidad, entrega y demás detalles se coordinan con el cliente antes de confirmar.</li>
                <li>Yugen puede actualizar el catálogo, las funciones del sitio y este aviso. Los cambios relevantes se comunicarán en el sitio.</li>
              </ul>

              <h3>8. Aceptación</h3>
              <p>
                Al pulsar «Aceptar», confirmas que aceptas este Aviso de privacidad y las Condiciones de uso en la
                versión indicada arriba. Guardaremos la versión aceptada y la fecha de aceptación junto con tu cuenta.
              </p>
            </div>

            <footer className="privacy-notice__actions">
              <button className="btn-ghost" type="button" onClick={() => setNoticeOpen(false)}>Cerrar sin aceptar</button>
              <button
                className="button"
                type="button"
                onClick={() => {
                  setPrivacyAccepted(true);
                  setNoticeOpen(false);
                }}
              >
                Aceptar
              </button>
            </footer>
          </section>
        </div>
      ) : null}
    </section>
  );
}
