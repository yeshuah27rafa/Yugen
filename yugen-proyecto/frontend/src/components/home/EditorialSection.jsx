// components/home/EditorialSection.jsx
// Por qué existe Yugen: criterio de selección. Texto propio, sin atribuir significados a productos concretos.
import { Link } from "react-router-dom";

export default function EditorialSection() {
  return (
    <section className="manifesto" id="manifiesto" aria-labelledby="editorial-title">
      <span className="manifesto__kanji" aria-hidden="true" lang="ja">幽玄</span>
      <div className="manifesto__body" data-reveal>
        <p className="micro">Por qué existe Yugen</p>
        <h2 id="editorial-title">No vendemos lo que más se pide. Guardamos lo que se queda.</h2>
        <p className="manifesto__lead">
          Seleccionamos pines, mangas, figuras y mousepads por su conexión con una obra: su estética, su atmósfera y aquello que permanece después de verla.
        </p>
        <dl className="criteria">
          <div><dt>Conexión</dt><dd>Una pieza debe conectar con una obra, no con una moda.</dd></div>
          <div><dt>Criterio</dt><dd>Elegimos con intención y sabemos por qué está aquí.</dd></div>
          <div><dt>Atmósfera</dt><dd>Buscamos que conserve algo de su esencia.</dd></div>
        </dl>
      </div>
      <aside className="manifesto__def" data-reveal>
        <p className="micro" lang="ja">幽玄 · yūgen</p>
        <p>Lo profundo y sutil; aquello que sugiere más de lo que muestra.</p>
        <Link className="text-link" to="/manifiesto">Descubre por qué existe Yugen</Link>
      </aside>
    </section>
  );
}
