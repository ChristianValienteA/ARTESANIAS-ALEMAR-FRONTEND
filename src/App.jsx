import { useState } from 'react'
import accessoriesImage from './assets/coleccion-accesorios.png'
import Store from './Store.jsx'
import './App.css'

const collections = [
  {
    slug: 'manillas', name: 'Manillas', description: 'Diseños y colores variados',
    style: 'basket', position: '58% 23%', alt: 'Manilla de chaquira con diseño multicolor',
  },
  {
    slug: 'collar-largo', name: 'Collar largo', description: 'El largo que prefieras',
    style: 'vase', position: '27% 72%', alt: 'Collar largo de chaquira en tonos cálidos',
  },
  {
    slug: 'anillos-y-pulseras', name: 'Anillos y pulseras', description: 'Colores a tu preferencia',
    style: 'bowl', position: '73% 75%', alt: 'Pulsera y anillo de chaquira tejidos a mano',
  },
]

function App() {
  const [collection, setCollection] = useState(null)
  const showAll = () => setCollection(null)
  function openCollection(item) {
    setCollection(item)
    const store = document.getElementById('tienda')
    store.focus({ preventScroll: true })
    store.scrollIntoView()
  }
  const [menuOpen, setMenuOpen] = useState(false)
  const [cartTarget, setCartTarget] = useState(null)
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
        <div className="header-actions">
          <div ref={setCartTarget} />
          <a className="header-cta" href="#coleccion">Ver colección</a>
        </div>
      </header>

      <section className="hero-section" id="inicio">
        <div className="hero-copy">
          <p className="eyebrow">Hecho a mano · Colombia</p>
          <h1>Objetos con alma,<br /><em>historias para habitar.</em></h1>
          <p className="intro">Piezas artesanales que llevan la calidez de las manos, los materiales nobles y la belleza de lo imperfecto a cada rincón de tu hogar.</p>
          <div className="hero-actions">
            <a className="button button--primary" href="#coleccion">Explorar colección</a>
            <a className="button button--primary" href="#tienda" onClick={showAll}>Nuestra tienda</a>
            <a className="button button--primary" href="#historia">Conoce ALEMAR</a>
          </div>
        </div>

        <div className="hero-art">
          <img
            className="hero-photo"
            src={`${import.meta.env.BASE_URL}images/collar-afro.webp`}
            alt="Collar afro artesanal"
          />
          <p className="art-caption">Diseñado para acompañar<br />los días cotidianos</p>
        </div>
      </section>

      <section className="collection" id="coleccion" aria-labelledby="collection-title">
        <div className="collection-heading">
          <div>
            <p className="eyebrow">Nuestras creaciones</p>
            <h2 id="collection-title">La colección<br /><em>esencial.</em></h2>
          </div>
          <p>Accesorios que celebran el color, los detalles y el gesto paciente de lo hecho a mano.</p>
        </div>
        <div className="product-grid">
          {collections.map((item) => (
            <article key={item.slug} className={`product-card product-card--${item.style}`}>
              <div className="product-image">
                <img src={accessoriesImage} alt={item.alt} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: item.position }} />
              </div>
              <div className="product-info">
                <div><h3>{item.name}</h3><p>{item.description}</p></div>
                <button type="button" aria-label={`Ver colección de ${item.name}`} onClick={() => openCollection(item)}>
                  Ver colección
                </button>
              </div>
            </article>
          ))}
        </div>
        <div className="collection-footer"><p>Piezas hechas para acompañarte con color y personalidad.</p><a className="text-link" href="#tienda" onClick={showAll}>Ver toda la colección <span aria-hidden="true">·</span></a></div>
      </section>

      <Store cartTarget={cartTarget} collection={collection} onShowAll={showAll} />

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
