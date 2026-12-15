import { useEffect, useRef, useState } from 'react'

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

export default function App() {
  const [products, setProducts] = useState(null)
  const [error, setError] = useState('')
  const [session, setSession] = useState(null)
  const [loginError, setLoginError] = useState('')
  const [signingIn, setSigningIn] = useState(false)
  const [orders, setOrders] = useState(null)
  const [nextOrderCursor, setNextOrderCursor] = useState(null)
  const [ordersError, setOrdersError] = useState('')
  const [loadingOrders, setLoadingOrders] = useState(false)
  const [cart, setCart] = useState({})
  const [shippingAddress, setShippingAddress] = useState('')
  const [submittingOrder, setSubmittingOrder] = useState(false)
  const [checkoutMessage, setCheckoutMessage] = useState(null)
  const [productsRevision, setProductsRevision] = useState(0)
  const orderAttempt = useRef(null)

  async function handleLogin(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)

    setLoginError('')
    setSigningIn(true)

    try {
      const response = await fetch('http://localhost:3001/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.get('email'),
          password: form.get('password'),
        }),
      })
      const data = await response.json()

      if (!response.ok) {
        setLoginError(data.message ?? 'No se pudo iniciar sesión.')
        return
      }

      setSession({ user: data.user, token: data.token })
    } catch {
      setLoginError('No se pudo conectar con la API.')
    } finally {
      setSigningIn(false)
    }
  }

  async function loadOrders(cursor = null) {
    setOrdersError('')
    setLoadingOrders(true)

    try {
      const url = new URL('http://localhost:3001/api/orders/me')
      if (cursor) url.searchParams.set('cursor', cursor)

      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${session.token}` },
      })

      if (!response.ok) {
        setOrdersError('No se pudieron cargar los pedidos.')
        return
      }

      const { orders: page, nextCursor } = await response.json()

      setOrders((previousOrders) =>
        cursor ? [...previousOrders, ...page] : page,
      )
      setNextOrderCursor(nextCursor)
    } catch {
      setOrdersError('No se pudo conectar con la API.')
    } finally {
      setLoadingOrders(false)
    }
  }

  function addToCart(product) {
    setCart((currentCart) => {
      const quantity = currentCart[product.id] ?? 0

      if (quantity >= product.stock) return currentCart

      return { ...currentCart, [product.id]: quantity + 1 }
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

  const cartProducts = products?.filter((product) => cart[product.id] > 0) ?? []

  const cartTotal = cartProducts.reduce(
    (total, product) => total + product.price * cart[product.id],
    0,
  )

  return (
    <section id="tienda" aria-labelledby="tienda-title">
      <h2 id="tienda-title">Tienda</h2>

      {session ? (
        <div>
          <p>Sesión iniciada como {session.user.name}</p>
          <button type="button" onClick={() => loadOrders()} disabled={loadingOrders}>
            Mis pedidos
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
                  disabled={loadingOrders}
                >
                  Ver más pedidos
                </button>
              )}
            </>
          )}
        </div>
      ) : (
        <form onSubmit={handleLogin}>
          <label>
            Correo
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <label>
            Contraseña
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          <button type="submit" disabled={signingIn}>
            {signingIn ? 'Ingresando…' : 'Iniciar sesión'}
          </button>
          {loginError && <p role="alert">{loginError}</p>}
        </form>
      )}

      {error && <p role="alert">{error}</p>}
      {!error && products === null && <p>Cargando productos…</p>}
      {products?.length === 0 && <p>No hay productos disponibles.</p>}

      {products?.map((product) => (
        <article key={product.id}>
          <h2>{product.name}</h2>
          <p>{formatPrice.format(product.price)}</p>
          <p>Unidades disponibles: {product.stock}</p>
          <button
            type="button"
            onClick={() => addToCart(product)}
            disabled={submittingOrder || (cart[product.id] ?? 0) >= product.stock}
          >
            Agregar al carrito
          </button>
          {cart[product.id] > 0 && <p>En el carrito: {cart[product.id]}</p>}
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
