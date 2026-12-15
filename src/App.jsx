import { useState } from 'react'
import accessoriesImage from './assets/coleccion-accesorios.png'
import Store from './Store.jsx'
import './App.css'

function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)

  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#inicio" aria-label="Artesanías ALEMAR, inicio">
          <span className="brand-mark" aria-hidden="true">A</span>
          <span>ARTESANÍAS <strong>ALEMAR</strong></span>
        </a>
        <button className="menu-toggle" type="button" aria-label="Abrir menú" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
          <span></span><span></span>
        </button>
        <nav className={menuOpen ? 'navigation navigation--open' : 'navigation'} aria-label="Navegación principal">
          <a href="#coleccion" onClick={closeMenu}>Colección</a>
          <a href="#historia" onClick={closeMenu}>Nuestra historia</a>
          <a href="#contacto" onClick={closeMenu}>Contacto</a>
        </nav>
        <a className="header-cta" href="#coleccion">Ver piezas</a>
      </header>

      <section className="hero-section" id="inicio">
        <div className="hero-copy">
          <p className="eyebrow">Hecho a mano · Colombia</p>
          <h1>Objetos con alma,<br /><em>historias para habitar.</em></h1>
          <p className="intro">Piezas artesanales que llevan la calidez de las manos, los materiales nobles y la belleza de lo imperfecto a cada rincón de tu hogar.</p>
          <div className="hero-actions">
            <a className="button button--primary" href="#coleccion">Explorar colección</a>
            <a className="text-link" href="#historia">Conoce ALEMAR <span aria-hidden="true">·</span></a>
          </div>
        </div>

        <div className="hero-art" aria-label="Composición decorativa inspirada en artesanía tejida" role="img">
          <div className="sun"></div>
          <div className="arch arch--back"></div>
          <div className="woven-bowl"><div className="bowl-rim"></div><div className="bowl-body"></div><div className="bowl-shadow"></div></div>
          <div className="vase"><span className="vase-neck"></span><span className="vase-body"></span><i className="stem stem--one"></i><i className="stem stem--two"></i><i className="leaf leaf--one"></i><i className="leaf leaf--two"></i></div>
          <p className="art-caption">Diseñado para acompañar<br />los días cotidianos</p>
        </div>
      </section>

      <section className="collection" id="coleccion" aria-labelledby="collection-title">
        <div className="collection-heading">
          <div>
            <p className="eyebrow">Selección de piezas</p>
            <h2 id="collection-title">La colección<br /><em>esencial.</em></h2>
          </div>
          <p>Accesorios que celebran el color, los detalles y el gesto paciente de lo hecho a mano.</p>
        </div>
        <div className="product-grid">
          <article className="product-card product-card--basket">
            <div className="product-image"><img src={accessoriesImage} alt="Manilla de chaquira con diseño multicolor" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '58% 23%' }} /></div>
            <div className="product-info"><div><h3>Manillas</h3><p>Diseños y colores variados</p></div><button type="button" aria-label="Ver manillas">Ver pieza</button></div>
          </article>
          <article className="product-card product-card--vase">
            <div className="product-image"><img src={accessoriesImage} alt="Collar largo de chaquira en tonos cálidos" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '27% 72%' }} /></div>
            <div className="product-info"><div><h3>Collar largo</h3><p>El largo que prefieras</p></div><button type="button" aria-label="Ver collar largo">Ver pieza</button></div>
          </article>
          <article className="product-card product-card--bowl">
            <div className="product-image"><img src={accessoriesImage} alt="Pulsera y anillo de chaquira tejidos a mano" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '73% 75%' }} /></div>
            <div className="product-info"><div><h3>Anillos y pulseras</h3><p>Colores a tu preferencia</p></div><button type="button" aria-label="Ver anillos y pulseras">Ver pieza</button></div>
          </article>
        </div>
        <div className="collection-footer"><p>Piezas hechas para acompañarte con color y personalidad.</p><a className="text-link" href="#contacto">Ver toda la colección <span aria-hidden="true">·</span></a></div>
      </section>

      <Store />

      <section className="values" aria-label="Valores de Artesanías ALEMAR">
        <p><span>01</span> Materiales con carácter</p>
        <p><span>02</span> Oficios que perduran</p>
        <p><span>03</span> Belleza en lo cotidiano</p>
      </section>
      <span className="anchor-target" id="historia" aria-hidden="true"></span>
      <span className="anchor-target" id="contacto" aria-hidden="true"></span>
    </main>
  )
}

export default App
