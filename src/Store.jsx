import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const CART_STORAGE_KEY = 'alemar_cart_v1'

function validCartItems(cart) {
  return Object.fromEntries(
    Object.entries(cart).filter(
      ([productId, quantity]) =>
        productId.trim() !== '' &&
        Number.isSafeInteger(quantity) &&
        quantity > 0
    )
  )
}

function loadCart() {
  try {
    const storedCart = localStorage.getItem(CART_STORAGE_KEY)
    if (!storedCart) return {}

    const cart = JSON.parse(storedCart)
    if (!cart || typeof cart !== 'object' || Array.isArray(cart)) return {}

    return validCartItems(cart)
  } catch (error) {
    console.error('Error al recuperar el carrito:', error)
    return {}
  }
}

const formatPrice = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
})

const formatOrderDate = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium',
  timeZone: 'America/Bogota',
})

const orderStatusLabels = {
  PENDING: 'Pendiente',
  PAID: 'Pagado',
  PREPARING: 'En preparación',
  SHIPPED: 'Enviado',
  DELIVERED: 'Entregado',
  CANCELLED: 'Cancelado',
}

function formatOrderNumber(orderNumber) {
  return String(orderNumber).padStart(3, '0')
}

export default function Store({ cartTarget, collection, onShowAll }) {
  const [products, setProducts] = useState(null)
  const [error, setError] = useState('')
  const [session, setSession] = useState(null)
  const [loginError, setLoginError] = useState('')
  const [signingIn, setSigningIn] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [recoveringPassword, setRecoveringPassword] = useState(false)
  const [sendingRecovery, setSendingRecovery] = useState(false)
  const [recoveryMessage, setRecoveryMessage] = useState(null)
  const [orderHistory, setOrderHistory] = useState({ orders: null, nextCursor: null })
  const [ordersError, setOrdersError] = useState('')
  const [loadingOrders, setLoadingOrders] = useState(false)
  const [cart, setCart] = useState(loadCart)
  const [shippingAddress, setShippingAddress] = useState('')
  const [submittingOrder, setSubmittingOrder] = useState(false)
  const [checkoutMessage, setCheckoutMessage] = useState(null)
  const [productsRevision, setProductsRevision] = useState(0)
  const latestOrdersRequest = useRef(0)
  const orderAttempt = useRef(null)
  const cartDialog = useRef(null)
  const accountDialog = useRef(null)
  const { orders, nextCursor: nextOrderCursor } = orderHistory

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(validCartItems(cart)))
    } catch (error) {
      console.error('Error al guardar el carrito:', error)
    }
  }, [cart])

  async function handleLogin({ email, password }) {
    let response
    let data

    try {
      response = await fetch('http://localhost:3001/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      data = await response.json()
    } catch {
      throw new Error('No se pudo conectar con la API.')
    }

    if (!response.ok) {
      throw new Error(data.message ?? 'No se pudo iniciar sesión.')
    }

    setSession({ user: data.user, token: data.token })
  }

  async function handlePasswordRecovery(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim()

    setSendingRecovery(true)
    setRecoveryMessage(null)

    try {
      const response = await fetch('http://localhost:3001/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })

      if (!response.ok) {
        throw new Error()
      }

      setRecoveryMessage({
        error: false,
        text: 'Si hay una cuenta asociada a ese correo, recibirás un enlace para restablecer tu contraseña.',
      })
    } catch {
      setRecoveryMessage({
        error: true,
        text: 'No pudimos enviar la solicitud. Inténtalo de nuevo más tarde.',
      })
    } finally {
      setSendingRecovery(false)
    }
  }

  async function handleLoginSubmit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)

    setLoginError('')
    setSigningIn(true)

    try {
      await handleLogin({
        email: form.get('email'),
        password: form.get('password'),
      })
      setShowPassword(false)
    } catch (error) {
      setLoginError(error.message)
    } finally {
      setSigningIn(false)
    }
  }

  function handleLogout() {
    if (submittingOrder) return

    latestOrdersRequest.current += 1
    orderAttempt.current = null
    setSession(null)
    setOrderHistory({ orders: null, nextCursor: null })
    setOrdersError('')
    setLoadingOrders(false)
    setLoginError('')
    setShippingAddress('')
    setCheckoutMessage(null)
  }

  async function loadOrders(cursor = null) {
    const requestId = ++latestOrdersRequest.current
    setOrdersError('')
    setLoadingOrders(true)

    try {
      const url = new URL('http://localhost:3001/api/orders/me')
      if (cursor) url.searchParams.set('cursor', cursor)

      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${session.token}` },
        cache: 'no-store',
      })

      if (!response.ok) {
        if (requestId === latestOrdersRequest.current) {
          setOrdersError('No se pudieron cargar los pedidos.')
        }
        return
      }

      const { orders: page, nextCursor } = await response.json()
      if (requestId !== latestOrdersRequest.current) return

      setOrderHistory((previousHistory) => ({
        orders: cursor ? [...previousHistory.orders, ...page] : page,
        nextCursor,
      }))
    } catch {
      if (requestId === latestOrdersRequest.current) {
        setOrdersError('No se pudo conectar con la API.')
      }
    } finally {
      if (requestId === latestOrdersRequest.current) {
        setLoadingOrders(false)
      }
    }
  }

  function changeQuantity(product, delta) {
    if (submittingOrder) return
    updateDrawerCart((currentCart) => {
      const quantity = currentCart[product.id] ?? 0
      const next = quantity + delta
      if (next < 0 || (delta > 0 && next > product.stock)) return currentCart

      return { ...currentCart, [product.id]: next }
    })
  }

  function removeFromCart(productId) {
    if (submittingOrder) return

    updateDrawerCart((currentCart) => {
      const updatedCart = { ...currentCart }
      delete updatedCart[productId]
      return updatedCart
    })
  }

  async function submitOrder(event) {
    event.preventDefault()
    if (submittingOrder || !session || cartProducts.length === 0) return

    const address = shippingAddress.trim()
    if (!address) {
      setCheckoutMessage({ error: true, text: 'Ingresa la dirección de envío.' })
      return
    }

    const body = JSON.stringify({
      shippingAddress: address,
      items: cartProducts.map((product) => ({
        productId: product.id,
        quantity: cart[product.id],
      })),
    })

    if (orderAttempt.current?.body !== body) {
      orderAttempt.current = { body, key: crypto.randomUUID() }
    }

    setSubmittingOrder(true)
    setCheckoutMessage(null)

    try {
      const response = await fetch('http://localhost:3001/api/orders', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.token}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': orderAttempt.current.key,
        },
        body,
      })
      const data = await response.json()

      if (!response.ok) {
        setCheckoutMessage({
          error: true,
          text: data.message ?? 'No se pudo crear el pedido.',
        })
        return
      }

      orderAttempt.current = null
      setCart({})
      setShippingAddress('')
      setProductsRevision((revision) => revision + 1)
      setCheckoutMessage({ error: false, text: `Pedido confirmado: #${formatOrderNumber(data.order.orderNumber)}` })
      await loadOrders()
    } catch {
      setCheckoutMessage({
        error: true,
        text: 'No se pudo verificar el pedido. Reintenta con los mismos datos.',
      })
    } finally {
      setSubmittingOrder(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()

    async function loadProducts() {
      try {
        const response = await fetch('http://localhost:3001/api/products', {
          signal: controller.signal,
        })
        if (!response.ok) throw new Error('No se pudieron cargar los productos.')

        const data = await response.json()
        setProducts(data.products)
      } catch {
        if (!controller.signal.aborted) {
          setError('No se pudieron cargar los productos.')
        }
      }
    }

    loadProducts()
    return () => controller.abort()
  }, [productsRevision])

  const catalog = products
  const visibleProducts = collection
    ? catalog?.filter((product) => product.category?.slug === collection.slug)
    : catalog
  const drawerCart = cart
  const updateDrawerCart = setCart
  const drawerProducts = catalog?.filter(
    (product) => cart[product.id] > 0
  ) ?? []
  // Los pedidos solo admiten productos del backend.
  const cartProducts = drawerProducts

  const cartTotal = cartProducts.reduce(
    (total, product) => total + product.price * cart[product.id],
    0,
  )
  const drawerSubtotal = drawerProducts.reduce(
    (total, product) =>
      total + product.price * drawerCart[product.id],
    0,
  )

  const drawerTotal = drawerSubtotal

  const cartQuantity = drawerProducts.reduce(
    (quantity, product) => quantity + drawerCart[product.id],
    0,
  )

  return (
    <section id="tienda" tabIndex={-1} aria-label="Nuestra tienda">

      {cartTarget && createPortal(
        <div className="header-tools">
          <button
            className="cart-trigger"
            type="button"
            aria-label={session ? 'Mi cuenta' : 'Iniciar sesión'}
            aria-haspopup="dialog"
            aria-controls="account-dialog"
            onClick={() => accountDialog.current?.showModal()}
          >
            <span className="account-icon" aria-hidden="true" />
          </button>

          <button
            className="cart-trigger"
            type="button"
            aria-label={`Abrir carrito (${cartQuantity})`}
            aria-haspopup="dialog"
            aria-controls="cart-drawer"
            onClick={() => cartDialog.current?.showModal()}
          >
            <span className="cart-icon" aria-hidden="true" />
            <span className="cart-quantity" aria-hidden="true">{cartQuantity}</span>
          </button>
        </div>,
        cartTarget,
      )}

      <dialog
        id="cart-drawer"
        ref={cartDialog}
        className="cart-drawer"
        aria-labelledby="cart-drawer-title"
        onClick={(event) => {
          const dialog = event.currentTarget

          if (event.target !== dialog) return

          const rect = dialog.getBoundingClientRect()

          const outside =
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom

          if (outside) dialog.close()
        }}
      >
        {/* Encabezado */}
        <div className="cart-drawer-header">
          <h2 id="cart-drawer-title">
            {`Tu carrito (${cartQuantity})`}
          </h2>

          <form method="dialog">
            <button
              type="submit"
              className="cart-close"
              aria-label="Cerrar carrito"
            >
              ×
            </button>
          </form>
        </div>

        {/* Estado del carrito vacío */}
        {drawerProducts.length === 0 && (
          <div className="cart-empty">
            <svg
              className="cart-empty-icon"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M2 3h3l3 14h11l3-10H6" />
              <circle cx="9" cy="21" r="1" />
              <circle cx="19" cy="21" r="1" />
            </svg>

            <h3>Tu carrito está vacío</h3>

            <p>
              Encuentra creaciones artesanales que reflejen tu esencia
            </p>

            <a
              href="#coleccion"
              className="cart-explore"
              onClick={() => cartDialog.current?.close()}
            >
              Explorar colección
            </a>
          </div>
        )}

        {drawerProducts.length > 0 && (
          <div className="cart-items">
            {drawerProducts.map((product) => (
              <article className="cart-item" key={product.id}>
                <div className="cart-item-image">
                  <span>Sin imagen</span>
                </div>

                <div className="cart-item-info">
                  <div className="cart-item-header">
                    <h3>{product.name}</h3>

                    <button
                      type="button"
                      className="cart-remove"
                      aria-label={`Eliminar ${product.name}`}
                      onClick={() => removeFromCart(product.id)}
                      disabled={submittingOrder}
                    >
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M3 6h18" />
                        <path d="M19 6l-1 14H6L5 6" />
                        <path d="M9 6V3h6v3" />
                        <path d="M10 10v6" />
                        <path d="M14 10v6" />
                      </svg>
                    </button>
                  </div>
                  <p className="cart-item-price">
                    {formatPrice.format(product.price)}
                  </p>
                  <div className="cart-item-quantity">
                    <button
                      type="button"
                      aria-label={`Disminuir cantidad de ${product.name}`}
                      disabled={submittingOrder || drawerCart[product.id] <= 0}
                      onClick={() => changeQuantity(product, -1)}
                    >
                      −
                    </button>
                    <output aria-label={`Cantidad de ${product.name}`}>
                      {drawerCart[product.id]}
                    </output>
                    <button
                      type="button"
                      aria-label={`Aumentar cantidad de ${product.name}`}
                      disabled={submittingOrder || drawerCart[product.id] >= product.stock}
                      onClick={() => changeQuantity(product, 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
        {/* Resumen del carrito */}

        {drawerProducts.length > 0 && (
          <div className="cart-summary">
            <div className="cart-summary-row">
              <span>Subtotal</span>
              <span>{formatPrice.format(drawerSubtotal)}</span>
            </div>

            <div className="cart-summary-row cart-shipping">
              <span>Envío</span>
              <span>Por calcular</span>
            </div>

            <div className="cart-summary-total" aria-live="polite">
              <span>Total</span>
              <span>{formatPrice.format(drawerTotal)}</span>
            </div>

            <p className="cart-shipping-note">
              El total aún no incluye el costo del envío.
            </p>

            <button
              type="button"
              className="cart-checkout"
              disabled={cartQuantity === 0 || submittingOrder}
              onClick={() => {
                cartDialog.current?.close()

                if (!session) {
                  accountDialog.current?.showModal()
                  return
                }

                document
                  .getElementById('cart-heading')
                  ?.scrollIntoView({ behavior: 'smooth' })
              }}
            >
              Finalizar compra
            </button>

            <a
              href="#coleccion"
              className="cart-continue"
              onClick={() => cartDialog.current?.close()}
            >
              Seguir comprando
            </a>
          </div>
        )}
      </dialog>

      <dialog
        id="account-dialog"
        ref={accountDialog}
        className="account-drawer"
        aria-labelledby="account-drawer-title"
        onClose={() => setShowPassword(false)}
      >
        <header className="account-drawer-header">
          <div className="account-drawer-heading">
            <span className="account-icon account-drawer-avatar" aria-hidden="true" />
            <h2 id="account-drawer-title">Mi cuenta</h2>
          </div>
          <button
            className="account-drawer-close"
            type="button"
            aria-label="Cerrar Mi cuenta"
            onClick={() => accountDialog.current?.close()}
          >
            ×
          </button>
        </header>
      {session ? (
        <div>
          <p>Sesión iniciada como {session.user.name}</p>
          <button type="button" onClick={() => loadOrders()} disabled={loadingOrders || submittingOrder}>
            Mis pedidos
          </button>
          <button type="button" onClick={handleLogout} disabled={submittingOrder}>
            Cerrar sesión
          </button>

          {loadingOrders && <p role="status">Cargando pedidos…</p>}
          {ordersError && <p role="alert">{ordersError}</p>}
          {orders?.length === 0 && <p>No tienes pedidos.</p>}

          {orders?.length > 0 && (
            <>
              <p role="status">
                {nextOrderCursor ? 'Pedidos mostrados' : 'Pedidos encontrados'}: {orders.length}
              </p>

              <ul>
                {orders.map((order) => (
                  <li key={order.id}>
                    <p>Pedido #{formatOrderNumber(order.orderNumber)}</p>
                    <p>
                      Fecha:{' '}
                      <time dateTime={order.createdAt}>
                        {formatOrderDate.format(new Date(order.createdAt))}
                      </time>
                    </p>
                    <p>Estado: {orderStatusLabels[order.status] ?? order.status}</p>
                  </li>
                ))}
              </ul>

              {nextOrderCursor && (
                <button
                  type="button"
                  onClick={() => loadOrders(nextOrderCursor)}
                  disabled={loadingOrders || submittingOrder}
                >
                  Ver más pedidos
                </button>
              )}
            </>
          )}
        </div>
      ) : (
        <form onSubmit={handleLoginSubmit}>
          <label>
            Correo
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <div className="account-password-field">
            <label htmlFor="account-password">Contraseña</label>
            <div className="account-password-control">
              <input
                id="account-password"
                className="account-password-input"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
              />
              <button
                className="account-password-toggle"
                type="button"
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                aria-controls="account-password"
                data-visible={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                <span className="account-password-eye" aria-hidden="true" />
              </button>
            </div>
          </div>
          <button type="submit" disabled={signingIn}>
            {signingIn ? 'Ingresando…' : 'Iniciar sesión'}
          </button>
          <button
            type="button"
            style={{
              minHeight: '48px',
              backgroundColor: '#e8dcc7',
              color: 'var(--ink)',
              border: '1px solid var(--line)',
              borderRadius: '6px',
            }}
            onClick={() => {
              setRecoveryMessage(null)
              setShowPassword(false)
              setRecoveringPassword(true)
            }}
          >
            ¿Olvidaste tu contraseña?
          </button>
          {loginError && <p role="alert">{loginError}</p>}
        </form>
      )}
      </dialog>

      {collection && (
        <header className="collection-filter">
          <h2 aria-live="polite">{collection.name}</h2>
          <a className="text-link" href="#coleccion">Volver a colecciones</a>
          <button className="button" type="button" onClick={onShowAll}>Ver todo</button>
        </header>
      )}
      {error && <p role="alert">{error}</p>}
      {!error && products === null && <p>Cargando productos…</p>}

      {collection && !error && visibleProducts?.length === 0 && (
        <p role="status">Esta colección aún no tiene productos.</p>
      )}
      {visibleProducts?.map((product) => (
        <article key={product.id}>
          <h2>{product.name}</h2>
          <p>{formatPrice.format(product.price)}</p>
          <p>Unidades disponibles: {product.stock}</p>
          <button
            type="button"
            onClick={() => changeQuantity(product, 1)}
            disabled={submittingOrder || (drawerCart[product.id] ?? 0) >= product.stock}
          >
            Agregar al carrito
          </button>
          {drawerCart[product.id] > 0 && <p>En el carrito: {drawerCart[product.id]}</p>}
        </article>
      ))}

      {cartProducts.length > 0 && (
        <section aria-labelledby="cart-heading">
          <h2 id="cart-heading">Carrito</h2>

          <ul>
            {cartProducts.map((product) => (
              <li key={product.id}>
                {product.name} × {cart[product.id]}
              </li>
            ))}
          </ul>

          <p>Total: {formatPrice.format(cartTotal)}</p>

          {session && (
            <form onSubmit={submitOrder}>
              <label>
                Dirección de envío
                <input
                  name="shippingAddress"
                  autoComplete="street-address"
                  value={shippingAddress}
                  onChange={(event) => setShippingAddress(event.target.value)}
                  disabled={submittingOrder}
                  required
                />
              </label>

              <button type="submit" disabled={submittingOrder}>
                {submittingOrder ? 'Confirmando…' : 'Confirmar pedido'}
              </button>
            </form>
          )}
        </section>
      )}
      {checkoutMessage && (
        <p role={checkoutMessage.error ? 'alert' : 'status'}>
          {checkoutMessage.text}
        </p>
      )}
    </section>
  )
}
