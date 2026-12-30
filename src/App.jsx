import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useDragControls } from 'motion/react'
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Heart,
  LogOut,
  MessageSquareText,
  Minus,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Sun,
  Truck,
  X,
} from 'lucide-react'

const currency = (value) =>
  new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(value)

const apiUrl = (path) => `${import.meta.env.VITE_API_BASE_URL || ''}${path}`

const formatRating = (value) => Number(value || 0).toFixed(1)

const updateGlassSpot = (event) => {
  const rect = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--mx', `${event.clientX - rect.left}px`)
  event.currentTarget.style.setProperty('--my', `${event.clientY - rect.top}px`)
}

const PAGE_SIZE = 12

const BUDGET_OPTIONS = [
  { id: 'all', label: 'Any budget', minPrice: '', maxPrice: '' },
  { id: 'under-50k', label: 'Under ₦50k', minPrice: '', maxPrice: '50000' },
  { id: 'under-150k', label: 'Under ₦150k', minPrice: '', maxPrice: '150000' },
  { id: 'under-500k', label: 'Under ₦500k', minPrice: '', maxPrice: '500000' },
  { id: 'under-1m', label: 'Under ₦1M', minPrice: '', maxPrice: '1000000' },
  { id: 'over-500k', label: '₦500k+', minPrice: '500000', maxPrice: '' },
]

function App() {
  const [categories, setCategories] = useState(['All'])
  const [catalog, setCatalog] = useState([])
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [sortBy, setSortBy] = useState('featured')
  const [budgetFilter, setBudgetFilter] = useState('all')
  const [minRating, setMinRating] = useState('')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalProducts, setTotalProducts] = useState(0)
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [cart, setCart] = useState([])
  const [wishlist, setWishlist] = useState([])
  const [notice, setNotice] = useState('')
  const [serviceStatus, setServiceStatus] = useState({ database: 'checking', gemini: 'checking' })
  const [deliveryOptions, setDeliveryOptions] = useState([
    { id: 'standard', label: 'Standard delivery', fee: 2500 },
    { id: 'express', label: 'Express delivery', fee: 6000 },
    { id: 'pickup', label: 'Pickup', fee: 0 },
  ])
  const [aiOpen, setAiOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('buoTheme')
      if (saved === 'dark' || saved === 'light') return saved
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })
  const aiDragControls = useDragControls()

  useEffect(() => {
    const isDark = theme === 'dark'
    document.documentElement.classList.toggle('dark', isDark)
    try {
      localStorage.setItem('buoTheme', theme)
    } catch {
      // Ignore storage write errors in restricted browsing modes.
    }
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', isDark ? '#070912' : '#eef2ff')
  }, [theme])
  const [analytics, setAnalytics] = useState({
    revenue: 0,
    orders: 0,
    customers: 0,
    averageOrderValue: 0,
    lowStock: 0,
    topProducts: [],
  })
  const [recommendations, setRecommendations] = useState([])
  const [auth, setAuth] = useState(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState('login')
  const [authForm, setAuthForm] = useState({ name: '', email: '', phone: '', password: '' })
  const [authShowPassword, setAuthShowPassword] = useState(false)
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [aiMessages, setAiMessages] = useState([
    {
      role: 'assistant',
      text: 'Hi! I can help you find a great Nigerian shopping pick in minutes.',
    },
  ])
  const [aiInput, setAiInput] = useState('')
  const [aiConversationId, setAiConversationId] = useState('new')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiStatusStage, setAiStatusStage] = useState('')
  const [guestOrder, setGuestOrder] = useState(null)
  const [checkoutForm, setCheckoutForm] = useState({
    name: 'Ada Okafor',
    email: 'ada@buo.ng',
    phone: '+2348123456789',
    state: 'Lagos',
    city: 'Ikeja',
    area: 'Alausa',
    street: '8 Oregun Road',
    delivery: 'standard',
    instructions: 'Leave at the gate if no one is home.',
  })

  useEffect(() => {
    fetch(apiUrl('/health'))
      .then((response) => response.json())
      .then((status) => setServiceStatus(status))
      .catch(() => setServiceStatus({ database: 'unavailable', gemini: 'unavailable' }))
  }, [])

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!authOpen && !selectedProduct && !aiOpen) return
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      if (authOpen && !authLoading) setAuthOpen(false)
      else if (selectedProduct) setSelectedProduct(null)
      else if (aiOpen) setAiOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [authOpen, authLoading, selectedProduct, aiOpen])

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch((prev) => {
        if (prev !== searchTerm) setPage(1)
        return searchTerm
      })
    }, 250)
    return () => clearTimeout(timer)
  }, [searchTerm])

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const res = await fetch(apiUrl('/api/categories'))
        const data = await res.json()
        if (data?.data) {
          setCategories(['All', ...data.data])
        }
      } catch {
        setCategories(['All', 'Phones', 'Laptops', 'Electronics', 'Gaming'])
      }
    }

    const loadRecommendations = async () => {
      try {
        const res = await fetch(apiUrl('/api/recommendations'))
        const data = await res.json()
        setRecommendations(data?.data || [])
      } catch {
        setRecommendations([])
      }
    }

    const loadDeliveryOptions = async () => {
      try {
        const response = await fetch(apiUrl('/api/delivery-options'))
        const data = await response.json()
        if (data?.success && Array.isArray(data.data)) setDeliveryOptions(data.data)
      } catch {
        setNotice('Could not load delivery prices from the server.')
      }
    }

    const loadAnalytics = async () => {
      try {
        const res = await fetch(apiUrl('/api/admin/analytics'), {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('buoToken') || ''}`,
          },
        })
        const data = await res.json()
        if (data?.success) {
          setAnalytics(data.data)
        }
      } catch {
        setAnalytics({
          revenue: 31000000,
          orders: 284,
          customers: 1840,
          averageOrderValue: 108000,
          lowStock: 11,
          topProducts: [
            { name: 'iPhone 15 Pro', revenue: 5400000 },
            { name: 'MacBook Air M3', revenue: 4800000 },
          ],
        })
      }
    }

    loadCategories()
    loadRecommendations()
    loadDeliveryOptions()
    loadAnalytics()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const budget = BUDGET_OPTIONS.find((option) => option.id === budgetFilter) || BUDGET_OPTIONS[0]

    const loadProducts = async () => {
      const params = new URLSearchParams()
      if (debouncedSearch) params.set('search', debouncedSearch)
      if (selectedCategory !== 'All') params.set('category', selectedCategory)
      if (budget.minPrice) params.set('minPrice', budget.minPrice)
      if (budget.maxPrice) params.set('maxPrice', budget.maxPrice)
      if (minRating) params.set('rating', minRating)
      if (inStockOnly) params.set('availability', 'in-stock')
      if (sortBy && sortBy !== 'featured') params.set('sort', sortBy)
      params.set('page', String(page))
      params.set('limit', String(PAGE_SIZE))

      setCatalogLoading(true)
      setCatalogError('')
      try {
        const res = await fetch(apiUrl(`/api/products?${params.toString()}`), {
          signal: controller.signal,
        })
        if (!res.ok) throw new Error('The product catalog is temporarily unavailable.')
        const data = await res.json()
        setCatalog(data?.data || [])
        setTotalProducts(Number(data?.total ?? (data?.data || []).length))
        setTotalPages(Math.max(1, Number(data?.pages || 1)))
      } catch (error) {
        if (error.name === 'AbortError') return
        setCatalog([])
        setTotalProducts(0)
        setTotalPages(1)
        setCatalogError(error.message || 'The product catalog is temporarily unavailable.')
      } finally {
        if (!controller.signal.aborted) setCatalogLoading(false)
      }
    }

    loadProducts()
    return () => controller.abort()
  }, [debouncedSearch, selectedCategory, budgetFilter, minRating, inStockOnly, sortBy, page])

  const hasActiveFilters = Boolean(
    searchTerm || selectedCategory !== 'All' || budgetFilter !== 'all' || minRating || inStockOnly || sortBy !== 'featured',
  )

  const clearAllFilters = () => {
    setSearchTerm('')
    setDebouncedSearch('')
    setSelectedCategory('All')
    setBudgetFilter('all')
    setMinRating('')
    setInStockOnly(false)
    setSortBy('featured')
    setPage(1)
  }

  const goToPage = (nextPage) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage))
    if (clamped === page) return
    setPage(clamped)
    document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  useEffect(() => {
    const token = localStorage.getItem('buoToken')
    if (!token) return

    fetch(apiUrl('/api/me'), {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((data) => {
        if (data?.user) {
          setAuth(data.user)
          Promise.all([
            fetch(apiUrl('/api/cart'), { headers: { Authorization: `Bearer ${token}` } }).then((res) => res.json()),
            fetch(apiUrl('/api/wishlist'), { headers: { Authorization: `Bearer ${token}` } }).then((res) => res.json()),
          ]).then(([cartData, wishlistData]) => {
            if (cartData?.success) {
              setCart(cartData.data.items.map((item) => ({
                ...item,
                id: item.productId,
                cartItemId: item.id,
                images: item.image ? [item.image] : [],
              })))
            }
            if (wishlistData?.success) setWishlist(wishlistData.data.map((item) => item.id))
          }).catch(() => setNotice('Could not load your saved cart and wishlist.'))
        }
      })
      .catch(() => {
        localStorage.removeItem('buoToken')
      })
  }, [])

  const filteredProducts = useMemo(() => catalog, [catalog])
  const totals = useMemo(() => {
    const subtotal = cart.reduce((total, item) => total + item.price * item.quantity, 0)
    const delivery = cart.length
      ? deliveryOptions.find((option) => option.id === checkoutForm.delivery)?.fee || 0
      : 0
    const total = subtotal + delivery
    return { subtotal, delivery, total }
  }, [cart, checkoutForm.delivery, deliveryOptions])

  const refreshUserCart = async (token) => {
    const response = await fetch(apiUrl('/api/cart'), { headers: { Authorization: `Bearer ${token}` } })
    const data = await response.json()
    if (!response.ok || !data?.success) throw new Error(data?.error || 'Could not refresh your cart.')
    setCart(data.data.items.map((item) => ({
      ...item,
      id: item.productId,
      cartItemId: item.id,
      images: item.image ? [item.image] : [],
    })))
  }

  const addToCart = async (product) => {
    const token = localStorage.getItem('buoToken')
    if (token && auth) {
      try {
        const response = await fetch(apiUrl('/api/cart/items'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ productId: product.id, quantity: 1 }),
        })
        const data = await response.json()
        if (!response.ok || !data?.success) throw new Error(data?.error || 'Could not add this product to your cart.')
        await refreshUserCart(token)
        setNotice(`${product.name} added to your saved cart.`)
      } catch (error) {
        setNotice(error.message)
      }
      return
    }
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id)
      if (existing) {
        return current.map((item) =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item,
        )
      }
      return [...current, { ...product, quantity: 1 }]
    })
    setNotice(`${product.name} added to your cart.`)
  }

  const updateCartQuantity = async (productId, change) => {
    const currentItem = cart.find((item) => item.id === productId)
    const token = localStorage.getItem('buoToken')
    if (token && auth && currentItem?.cartItemId) {
      try {
        const response = await fetch(apiUrl(`/api/cart/items/${currentItem.cartItemId}`), {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ quantity: Math.max(1, currentItem.quantity + change) }),
        })
        const data = await response.json()
        if (!response.ok || !data?.success) throw new Error(data?.error || 'Could not update your cart.')
        await refreshUserCart(token)
      } catch (error) {
        setNotice(error.message)
      }
      return
    }
    setCart((current) =>
      current
        .map((item) =>
          item.id === productId ? { ...item, quantity: Math.max(1, item.quantity + change) } : item,
        )
        .filter((item) => item.quantity > 0),
    )
  }

  const toggleWishlist = async (productId) => {
    const token = localStorage.getItem('buoToken')
    if (token && auth) {
      const removing = wishlist.includes(productId)
      try {
        const response = await fetch(apiUrl(`/api/wishlist/${productId}`), {
          method: removing ? 'DELETE' : 'POST',
          headers: { Authorization: `Bearer ${token}` },
        })
        const data = response.status === 204 ? {} : await response.json()
        if (!response.ok || (data.success === false)) throw new Error(data?.error || 'Could not update your wishlist.')
        setWishlist((current) => removing
          ? current.filter((id) => id !== productId)
          : [...new Set([...current, productId])])
      } catch (error) {
        setNotice(error.message)
      }
      return
    }
    setWishlist((current) =>
      current.includes(productId) ? current.filter((id) => id !== productId) : [...current, productId],
    )
  }

  const openAuthModal = (mode = 'login') => {
    setAuthMode(mode)
    setAuthError('')
    setAuthShowPassword(false)
    setAuthOpen(true)
  }

  const handleAuthSubmit = async (event) => {
    event.preventDefault()
    if (authLoading) return

    const email = authForm.email.trim()
    const password = authForm.password
    const name = authForm.name.trim()
    const phone = authForm.phone.trim()

    if (authMode === 'register' && !name) {
      setAuthError('Please enter your full name.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setAuthError('Please enter a valid email address.')
      return
    }
    if (authMode === 'register' && password.length < 8) {
      setAuthError('Password must be at least 8 characters.')
      return
    }
    if (!password) {
      setAuthError('Please enter your password.')
      return
    }

    setAuthLoading(true)
    setAuthError('')
    const guestCartSnapshot = [...cart]

    try {
      const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login'
      const payload = authMode === 'register' ? { name, email, phone, password } : { email, password }
      const response = await fetch(apiUrl(endpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await response.json()
      if (!response.ok || !data?.token) {
        throw new Error(data?.error || (authMode === 'register' ? 'Could not create your account.' : 'Invalid email or password.'))
      }

      localStorage.setItem('buoToken', data.token)
      setAuth(data.user)
      setCheckoutForm((current) => ({
        ...current,
        name: data.user.name || current.name,
        email: data.user.email || current.email,
        phone: data.user.phone || current.phone,
      }))
      setAuthOpen(false)
      setAuthForm({ name: '', email: '', phone: '', password: '' })

      let cartSyncWarning = ''
      for (const item of guestCartSnapshot) {
        try {
          const cartResponse = await fetch(apiUrl('/api/cart/items'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.token}` },
            body: JSON.stringify({ productId: item.id, quantity: item.quantity }),
          })
          const cartData = await cartResponse.json()
          if (!cartResponse.ok || !cartData?.success) {
            cartSyncWarning = cartData?.error || 'Some guest cart items could not be moved to your account.'
          }
        } catch {
          cartSyncWarning = 'Some guest cart items could not be moved to your account.'
        }
      }

      try {
        await refreshUserCart(data.token)
        const wishlistResponse = await fetch(apiUrl('/api/wishlist'), {
          headers: { Authorization: `Bearer ${data.token}` },
        })
        const wishlistData = await wishlistResponse.json()
        if (wishlistData?.success) setWishlist(wishlistData.data.map((item) => item.id))
      } catch {
        setNotice('Signed in, but could not load your saved cart right now.')
        return
      }

      setNotice(
        cartSyncWarning || (authMode === 'register'
          ? `Welcome to BUO, ${data.user.name.split(' ')[0]}!`
          : `Welcome back, ${data.user.name.split(' ')[0]}!`),
      )
    } catch (error) {
      setAuthError(error.message || 'Authentication failed. Please try again.')
    } finally {
      setAuthLoading(false)
    }
  }

  const handleLogout = async () => {
    try {
      await fetch(apiUrl('/api/auth/logout'), { method: 'POST' })
    } catch {
      // Clear local session even if the logout request cannot reach the server.
    }
    localStorage.removeItem('buoToken')
    setAuth(null)
    setCart([])
    setWishlist([])
    setAiConversationId('new')
    setNotice('You have been signed out.')
  }

  const checkoutOrder = async (event) => {
    event.preventDefault()
    if (!cart.length) return

    if (auth) {
      try {
        const body = {
          deliveryMethod: checkoutForm.delivery,
          address: {
            fullName: checkoutForm.name,
            email: checkoutForm.email,
            phone: checkoutForm.phone,
            state: checkoutForm.state,
            city: checkoutForm.city,
            area: checkoutForm.area,
            streetAddress: checkoutForm.street,
            deliveryInstructions: checkoutForm.instructions,
          },
        }

        const res = await fetch(apiUrl('/api/orders'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('buoToken')}`,
          },
          body: JSON.stringify(body),
        })

        const data = await res.json()
        if (!res.ok || !data?.success) throw new Error(data?.error || 'Could not place your order.')
        setCart([])
        setGuestOrder({
          id: data.data.id,
          status: data.data.status,
          mode: data.data.paymentMode || 'DEMO',
        })
      } catch (error) {
        setNotice(error.message || 'Could not place your order.')
      }
      return
    }

    setGuestOrder({
      id: `BUO-${Date.now()}`,
      status: 'PENDING_PAYMENT',
      mode: 'DEMO_PREVIEW',
      total: totals.total,
    })
    setCart([])
  }

  const sendAiPrompt = async () => {
    const trimmed = aiInput.trim()
    if (!trimmed || aiLoading) return

    setAiMessages((current) => [...current, { role: 'user', text: trimmed }])
    setAiInput('')
    setAiLoading(true)
    setAiStatusStage('Understanding your shopping request…')

    const timer1 = setTimeout(() => {
      setAiStatusStage('Searching BUO catalog in PostgreSQL…')
    }, 1500)

    const timer2 = setTimeout(() => {
      setAiStatusStage('Selecting recommendations for you…')
    }, 3500)

    try {
      const cartCategories = [...new Set(cart.map((item) => item.category).filter(Boolean))]
      const response = await fetch(apiUrl(`/api/ai/conversations/${aiConversationId}/messages`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          context: {
            cartCategories,
            cartCount: cart.reduce((total, item) => total + item.quantity, 0),
          },
        }),
      })
      const data = await response.json()
      if (!response.ok || !data?.success) throw new Error(data?.error || 'AI request failed.')
      setAiConversationId(data.data.conversationId)
      setAiMessages((current) => [...current, {
        role: 'assistant',
        text: data.data.reply.text,
        products: data.data.reply.data || [],
      }])
    } catch (error) {
      setAiMessages((current) => [
        ...current,
        { role: 'assistant', text: error.message || 'AI is currently unavailable. Check the backend configuration and try again.' },
      ])
    } finally {
      clearTimeout(timer1)
      clearTimeout(timer2)
      setAiLoading(false)
      setAiStatusStage('')
    }
  }

  return (
    <div className="relative min-h-screen text-zinc-950 transition-colors duration-300 dark:text-zinc-50">
      {/* Subtle optical SVG refraction filter for floating Liquid Glass chrome */}
      <svg aria-hidden="true" width="0" height="0" className="pointer-events-none fixed">
        <defs>
          <filter id="liquid-refract" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.009 0.014" numOctaves="2" seed="7" result="noise" />
            <feGaussianBlur in="noise" stdDeviation="2.2" result="smoothNoise" />
            <feDisplacementMap in="SourceGraphic" in2="smoothNoise" scale="14" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      <div className="ambient-canvas" aria-hidden="true">
        <div className="ambient-orb ambient-orb-1" />
        <div className="ambient-orb ambient-orb-2" />
        <div className="ambient-orb ambient-orb-3" />
      </div>

      <div className="sticky top-2.5 z-40 px-3 sm:top-3 sm:px-6 lg:px-8">
        <header
          className={`glass-nav glass-rim mx-auto max-w-7xl rounded-3xl md:rounded-full ${isScrolled ? 'glass-nav-scrolled' : ''}`}
        >
        <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 sm:px-5">
          <a href="#" className="flex shrink-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-lg font-black text-white shadow-lg shadow-indigo-500/30 ring-1 ring-white/30">
              B
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-zinc-950 dark:text-white">BUO</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Nigerian marketplace</p>
            </div>
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-zinc-600 dark:text-zinc-300 lg:flex">
            <a href="#shop" className="transition-colors hover:text-indigo-600 dark:hover:text-indigo-400">Shop</a>
            <a href="#deals" className="transition-colors hover:text-indigo-600 dark:hover:text-indigo-400">Why BUO</a>
            <a href="#ai" className="transition-colors hover:text-indigo-600 dark:hover:text-indigo-400">AI shopping</a>
            <a href="#orders" className="transition-colors hover:text-indigo-600 dark:hover:text-indigo-400">Orders</a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <label className="glass-input hidden h-10 items-center gap-2 rounded-xl px-3 text-sm text-zinc-700 transition focus-within:border-indigo-400 focus-within:ring-4 focus-within:ring-indigo-500/15 dark:text-zinc-100 md:flex">
              <Search size={16} className="shrink-0 text-zinc-400" />
              <input
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search the store"
                aria-label="Search products"
                className="w-36 bg-transparent outline-none placeholder:text-zinc-400 dark:placeholder:text-zinc-500 lg:w-44"
              />
            </label>
            <button
              type="button"
              onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="glass-pill inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-zinc-700 transition hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/20 active:scale-95 dark:text-zinc-200 dark:hover:text-amber-300"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            {auth ? (
              <div className="flex items-center gap-1.5">
                <span className="glass-pill inline-flex min-h-10 items-center rounded-xl px-3 text-xs font-semibold text-zinc-800 dark:text-zinc-100 sm:text-sm">
                  Hi, {auth.name.split(' ')[0]}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  title="Sign out"
                  className="glass-pill inline-flex h-10 w-10 items-center justify-center rounded-xl text-zinc-600 transition hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/15 active:scale-95 dark:text-zinc-300 dark:hover:text-white"
                >
                  <LogOut size={16} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="glass-pill inline-flex min-h-10 items-center rounded-xl px-3 text-xs font-semibold text-zinc-800 transition hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/15 active:scale-[0.98] dark:text-zinc-100 dark:hover:text-white sm:px-4 sm:text-sm"
              >
                Sign in
              </button>
            )}
            <a href="#cart" aria-label={`Cart, ${cart.length} items`} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-zinc-950 px-3.5 text-sm font-semibold text-white shadow-lg shadow-zinc-950/15 transition hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/25 active:scale-[0.98] dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 sm:px-4">
              <ShoppingBag size={16} />
              <span className="hidden sm:inline">Cart</span>
              <span className="flex h-5 min-w-5 items-center justify-center rounded-md bg-white/15 px-1 text-xs dark:bg-zinc-950/10">{cart.length}</span>
            </a>
          </div>
        </div>
        <div className="px-4 pb-3 sm:px-6 md:hidden">
          <label className="glass-input flex h-10 items-center gap-2 rounded-xl px-3 text-sm text-zinc-700 focus-within:border-indigo-400 focus-within:ring-4 focus-within:ring-indigo-500/15 dark:text-zinc-100">
            <Search size={16} className="shrink-0 text-zinc-400" />
            <input
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search the store"
              aria-label="Search products"
              className="w-full bg-transparent outline-none placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
            />
          </label>
        </div>
        </header>
      </div>

      {notice && (
        <div role="status" className="mx-4 mt-4 flex items-center justify-between rounded-2xl border border-amber-300/60 bg-amber-50/85 px-4 py-3 text-sm text-amber-950 shadow-sm backdrop-blur-xl dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-100 sm:mx-auto sm:max-w-7xl">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} aria-label="Dismiss notification" className="ml-4 rounded-lg p-2 transition hover:bg-amber-200/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:hover:bg-amber-400/20">
            <X size={16} />
          </button>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-10">
        <section
          onPointerMove={updateGlassSpot}
          className="glass-panel glass-rim glass-spot relative isolate overflow-hidden rounded-[2rem]"
        >
          <div className="pointer-events-none absolute -right-20 -top-32 -z-10 h-96 w-96 rounded-full bg-indigo-400/25 blur-3xl dark:bg-indigo-500/30" />
          <div className="pointer-events-none absolute -bottom-28 -left-16 -z-10 h-80 w-80 rounded-full bg-sky-300/25 blur-3xl dark:bg-cyan-500/20" />
          <div className="grid items-center gap-8 p-6 sm:p-9 lg:grid-cols-[1.15fr_0.85fr] lg:p-12">
            <div className="py-2">
              <span className="glass-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                <Sparkles size={13} />
                A better way to shop local
              </span>
              <h1 className="mt-6 max-w-2xl text-4xl font-semibold leading-[1.06] tracking-tight text-zinc-950 dark:text-white sm:text-5xl lg:text-6xl">
                Discover products your life deserves.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-zinc-600 dark:text-zinc-300 sm:text-lg">
                From Lagos to Port Harcourt, find everyday essentials, discover great deals, and shop with confidence.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href="#shop"
                  className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 font-semibold text-white shadow-lg shadow-indigo-500/30 ring-1 ring-white/25 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/30 active:scale-[0.98]"
                >
                  Shop now <ArrowRight size={16} />
                </a>
                <button
                  onClick={() => setAiOpen(true)}
                  className="glass-pill inline-flex min-h-12 items-center gap-2 rounded-2xl px-6 font-semibold text-zinc-800 transition hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/20 active:scale-[0.98] dark:text-zinc-100 dark:hover:text-indigo-300"
                >
                  <MessageSquareText size={16} />
                  Ask BUO AI
                </button>
              </div>
              <div className="mt-9 flex flex-wrap gap-x-8 gap-y-4 border-t border-zinc-900/10 pt-6 dark:border-white/10">
                <div>
                  <p className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-white">30k+</p>
                  <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">happy shoppers</p>
                </div>
                <div>
                  <p className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-white">7 days</p>
                  <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">delivery support</p>
                </div>
                <div>
                  <p className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-white">4.9/5</p>
                  <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">customer rating</p>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-white/60 bg-white/40 p-4 shadow-inner dark:border-white/10 dark:bg-white/[0.04] sm:p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Today’s picks</p>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-500/25 dark:text-emerald-300">
                  Up to 30% off
                </span>
              </div>

              <div className="mt-4 space-y-3">
                {recommendations.slice(0, 3).map((product) => (
                  <div key={product.id} className="glass-card flex items-center gap-4 rounded-2xl p-3 transition hover:-translate-y-0.5">
                    <img src={product.image} alt={product.name} className="h-16 w-16 rounded-xl bg-zinc-100 object-cover dark:bg-zinc-800 sm:h-20 sm:w-20" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{product.name}</p>
                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{product.category}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-base font-semibold text-zinc-950 dark:text-white">{currency(product.price)}</span>
                        <button
                          onClick={() => addToCart(product)}
                          className="min-h-9 rounded-xl bg-indigo-500/12 px-3 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-[0.97] dark:bg-indigo-400/20 dark:text-indigo-200 dark:hover:bg-indigo-400/30"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
                {recommendations.length === 0 && (
                  <div className="flex min-h-44 flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-400/40 bg-white/40 px-5 text-center dark:border-white/15 dark:bg-white/[0.03]">
                    <Sparkles size={20} className="text-indigo-500 dark:text-indigo-400" />
                    <p className="mt-3 text-sm font-medium text-zinc-800 dark:text-zinc-100">Good finds are on the way</p>
                    <p className="mt-1 max-w-xs text-xs leading-5 text-zinc-500 dark:text-zinc-400">Our curated picks will appear here when the product catalog is connected.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <section aria-label="Product categories" className="mt-8 flex gap-2 overflow-x-auto pb-2">
          {categories.map((category) => (
            <button
              key={category}
              onClick={() => { setSelectedCategory(category); setPage(1) }}
              className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/20 active:scale-[0.97] ${
                selectedCategory === category
                  ? 'bg-zinc-950 text-white shadow-md shadow-zinc-950/20 dark:bg-white dark:text-zinc-950 dark:shadow-white/10'
                  : 'glass-pill text-zinc-700 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white'
              }`}
            >
              {category}
            </button>
          ))}
        </section>

        <section id="shop" className="mt-7 grid scroll-mt-24 gap-7 2xl:grid-cols-[minmax(0,1fr)_340px]">
          <div>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">The BUO edit</p>
                <h2 className="mt-1 text-3xl font-semibold tracking-tight text-zinc-950 dark:text-white">Popular picks</h2>
              </div>
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                {catalogLoading
                  ? 'Finding products…'
                  : totalProducts === 0
                    ? '0 products'
                    : totalPages > 1
                      ? `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, totalProducts)} of ${totalProducts} products`
                      : `${totalProducts} ${totalProducts === 1 ? 'product' : 'products'}`}
              </p>
            </div>

            <div aria-label="Product filters" className="mb-5 flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Sort products"
                value={sortBy}
                onChange={(event) => { setSortBy(event.target.value); setPage(1) }}
                className="glass-pill glass-select min-h-10 rounded-xl px-3 text-sm font-medium text-zinc-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 dark:text-zinc-100"
              >
                <option value="featured">Sort: Featured</option>
                <option value="price-asc">Price: Low to high</option>
                <option value="price-desc">Price: High to low</option>
                <option value="rating">Top rated</option>
                <option value="newest">Newest</option>
              </select>

              <select
                aria-label="Filter by budget"
                value={budgetFilter}
                onChange={(event) => { setBudgetFilter(event.target.value); setPage(1) }}
                className="glass-pill glass-select min-h-10 rounded-xl px-3 text-sm font-medium text-zinc-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 dark:text-zinc-100"
              >
                {BUDGET_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>{option.label}</option>
                ))}
              </select>

              <select
                aria-label="Filter by minimum rating"
                value={minRating}
                onChange={(event) => { setMinRating(event.target.value); setPage(1) }}
                className="glass-pill glass-select min-h-10 rounded-xl px-3 text-sm font-medium text-zinc-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 dark:text-zinc-100"
              >
                <option value="">Any rating</option>
                <option value="4">4.0+ stars</option>
                <option value="4.5">4.5+ stars</option>
              </select>

              <button
                type="button"
                aria-pressed={inStockOnly}
                onClick={() => { setInStockOnly((current) => !current); setPage(1) }}
                className={`min-h-10 rounded-xl px-3.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/20 active:scale-[0.98] ${
                  inStockOnly
                    ? 'border border-indigo-500/50 bg-indigo-500/15 text-indigo-700 backdrop-blur-md dark:border-indigo-400/50 dark:bg-indigo-400/20 dark:text-indigo-200'
                    : 'glass-pill text-zinc-700 hover:text-zinc-950 dark:text-zinc-200 dark:hover:text-white'
                }`}
              >
                In stock only
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="min-h-10 rounded-xl px-3 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-500/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/15 dark:text-indigo-300"
                >
                  Clear all
                </button>
              )}
            </div>

            {catalogError && !catalogLoading ? (
              <div role="status" className="glass-panel flex min-h-72 flex-col items-center justify-center rounded-3xl px-6 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-900/5 text-zinc-500 dark:bg-white/10 dark:text-zinc-300">
                  <ShoppingBag size={21} />
                </div>
                <h3 className="mt-4 text-base font-semibold text-zinc-900 dark:text-white">The catalog is taking a break</h3>
                <p className="mt-1 max-w-sm text-sm leading-6 text-zinc-600 dark:text-zinc-400">{catalogError} The storefront preview is live, but product data needs the backend.</p>
              </div>
            ) : catalogLoading ? (
              <div aria-label="Loading products" aria-busy="true" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {Array.from({ length: 8 }, (_, index) => (
                  <div key={index} className="glass-card overflow-hidden rounded-3xl p-3">
                    <div className="aspect-[4/3] animate-pulse rounded-2xl bg-zinc-300/60 dark:bg-white/10" />
                    <div className="mt-4 h-3 w-1/3 animate-pulse rounded bg-zinc-300/60 dark:bg-white/10" />
                    <div className="mt-3 h-5 w-4/5 animate-pulse rounded bg-zinc-300/60 dark:bg-white/10" />
                    <div className="mt-2 h-3 w-full animate-pulse rounded bg-zinc-200/70 dark:bg-white/5" />
                    <div className="mt-5 flex items-center justify-between">
                      <div className="h-6 w-24 animate-pulse rounded bg-zinc-300/60 dark:bg-white/10" />
                      <div className="h-10 w-24 animate-pulse rounded-xl bg-zinc-300/60 dark:bg-white/10" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="glass-panel flex min-h-72 flex-col items-center justify-center rounded-3xl px-6 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-900/5 text-zinc-500 dark:bg-white/10 dark:text-zinc-300">
                  <Search size={20} />
                </div>
                <h3 className="mt-4 text-base font-semibold text-zinc-900 dark:text-white">No products found</h3>
                <p className="mt-1 max-w-sm text-sm leading-6 text-zinc-600 dark:text-zinc-400">Try another search or choose a different category to keep exploring.</p>
                <button
                  onClick={clearAllFilters}
                  className="mt-4 min-h-10 rounded-xl px-4 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-500/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/15 dark:text-indigo-300"
                >
                  Clear filters
                </button>
              </div>
            ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {filteredProducts.map((product) => (
                <article
                  key={product.id}
                  onPointerMove={updateGlassSpot}
                  className="glass-card glass-rim glass-spot group overflow-hidden rounded-3xl p-3 transition-all duration-300 hover:-translate-y-1"
                >
                  <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-zinc-200/60 dark:bg-white/5">
                    <img src={product.images?.[0] || product.image} alt={product.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                    <button
                      onClick={() => toggleWishlist(product.id)}
                      className={`absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full border shadow-sm backdrop-blur-md transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/25 active:scale-95 ${
                        wishlist.includes(product.id)
                          ? 'border-rose-400/50 bg-rose-500 text-white'
                          : 'border-white/70 bg-white/75 text-zinc-700 hover:text-rose-500 dark:border-white/20 dark:bg-zinc-900/65 dark:text-zinc-100'
                      }`}
                      aria-label={wishlist.includes(product.id) ? 'Remove from wishlist' : 'Add to wishlist'}
                    >
                      <Heart size={16} fill={wishlist.includes(product.id) ? 'currentColor' : 'none'} />
                    </button>
                    <span className="absolute left-3 top-3 rounded-full border border-white/60 bg-white/75 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-800 backdrop-blur-md dark:border-white/20 dark:bg-zinc-900/65 dark:text-zinc-100">
                      {product.category}
                    </span>
                  </div>

                  <div className="px-1 pb-1 pt-4">
                    <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                      <span>{product.brand}</span>
                      <span className="flex items-center gap-1 font-medium text-zinc-700 dark:text-zinc-200">
                        <Star size={12} className="text-amber-500" fill="currentColor" /> {formatRating(product.rating)}
                      </span>
                    </div>

                    <button onClick={() => setSelectedProduct(product)} className="mt-2 block min-h-12 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
                      <h3 className="line-clamp-2 text-base font-semibold leading-6 text-zinc-900 dark:text-white">{product.name}</h3>
                    </button>

                    <p className="mt-1 line-clamp-2 min-h-10 text-sm leading-5 text-zinc-600 dark:text-zinc-400">{product.description}</p>

                    <div className="mt-4 flex items-end justify-between gap-2">
                      <div>
                        <p className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">{currency(product.price)}</p>
                        {product.discount > 0 && <p className="mt-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">{product.discount}% off</p>}
                      </div>

                      <button
                        onClick={() => addToCart(product)}
                        className="min-h-10 shrink-0 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 ring-1 ring-white/20 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/25 active:scale-95"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            )}

            {!catalogLoading && !catalogError && totalPages > 1 && (
              <nav aria-label="Product pagination" className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-900/10 pt-5 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => goToPage(page - 1)}
                  disabled={page <= 1}
                  className="glass-pill inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold text-zinc-800 transition hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/15 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 dark:text-zinc-100"
                >
                  <ChevronLeft size={16} />
                  Previous
                </button>

                <div className="flex items-center gap-1.5">
                  {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNum) => (
                    <button
                      key={pageNum}
                      type="button"
                      aria-current={pageNum === page ? 'page' : undefined}
                      onClick={() => goToPage(pageNum)}
                      className={`h-10 min-w-10 rounded-xl px-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/15 active:scale-[0.96] ${
                        pageNum === page
                          ? 'bg-zinc-950 text-white shadow-md dark:bg-white dark:text-zinc-950'
                          : 'glass-pill text-zinc-700 hover:text-zinc-950 dark:text-zinc-200 dark:hover:text-white'
                      }`}
                    >
                      {pageNum}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => goToPage(page + 1)}
                  disabled={page >= totalPages}
                  className="glass-pill inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold text-zinc-800 transition hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/15 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 dark:text-zinc-100"
                >
                  Next
                  <ChevronRight size={16} />
                </button>
              </nav>
            )}
          </div>

          <aside id="cart" className="glass-panel scroll-mt-24 rounded-3xl p-5 2xl:sticky 2xl:top-24 2xl:self-start">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">Your cart</p>
                <h3 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white">{currency(totals.subtotal)}</h3>
              </div>
              <div className="glass-pill rounded-full px-3 py-1 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                {cart.reduce((total, item) => total + item.quantity, 0)} items
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {cart.length === 0 ? (
                <div className="flex min-h-36 flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-400/40 bg-white/35 px-4 text-center dark:border-white/15 dark:bg-white/[0.03]">
                  <ShoppingBag size={20} className="text-zinc-400 dark:text-zinc-500" />
                  <p className="mt-3 text-sm font-medium text-zinc-800 dark:text-zinc-100">Your cart is empty</p>
                  <p className="mt-1 text-xs leading-5 text-zinc-500 dark:text-zinc-400">Add something you love and it’ll show up here.</p>
                </div>
              ) : (
                cart.map((item) => (
                  <div key={item.id} className="glass-card rounded-2xl p-3">
                    <div className="flex items-center gap-3">
                      <img src={item.images?.[0] || item.image} alt={item.name} className="h-14 w-14 rounded-xl bg-zinc-100 object-cover dark:bg-zinc-800" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-zinc-900 dark:text-white">{item.name}</p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">{currency(item.price)}</p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="glass-input flex items-center gap-2 rounded-xl px-2 py-1">
                        <button onClick={() => updateCartQuantity(item.id, -1)} aria-label={`Decrease ${item.name} quantity`} className="rounded-lg p-1 text-zinc-700 hover:bg-zinc-900/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-zinc-200 dark:hover:bg-white/10">
                          <Minus size={12} />
                        </button>
                        <span className="min-w-5 text-center text-sm font-medium text-zinc-900 dark:text-white">{item.quantity}</span>
                        <button onClick={() => updateCartQuantity(item.id, 1)} aria-label={`Increase ${item.name} quantity`} className="rounded-lg p-1 text-zinc-700 hover:bg-zinc-900/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-zinc-200 dark:hover:bg-white/10">
                          <Plus size={12} />
                        </button>
                      </div>
                      <p className="text-sm font-semibold text-zinc-950 dark:text-white">{currency(item.price * item.quantity)}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-5 space-y-3 border-t border-zinc-900/10 pt-4 text-sm text-zinc-600 dark:border-white/10 dark:text-zinc-400">
              <div className="flex items-center justify-between"><span>Subtotal</span><span className="text-zinc-900 dark:text-zinc-200">{currency(totals.subtotal)}</span></div>
              <div className="flex items-center justify-between"><span>Delivery</span><span className="text-zinc-900 dark:text-zinc-200">{currency(totals.delivery)}</span></div>
              <div className="flex items-center justify-between border-t border-zinc-900/10 pt-3 text-base font-semibold text-zinc-950 dark:border-white/10 dark:text-white"><span>Total</span><span>{currency(totals.total)}</span></div>
            </div>

            <form onSubmit={checkoutOrder} className="mt-6 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={checkoutForm.name}
                  onChange={(event) => setCheckoutForm({ ...checkoutForm, name: event.target.value })}
                  className="glass-input min-h-11 rounded-xl px-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 dark:text-white dark:placeholder:text-zinc-500"
                  placeholder="Full name"
                />
                <input
                  value={checkoutForm.phone}
                  onChange={(event) => setCheckoutForm({ ...checkoutForm, phone: event.target.value })}
                  className="glass-input min-h-11 rounded-xl px-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 dark:text-white dark:placeholder:text-zinc-500"
                  placeholder="Phone"
                />
              </div>
              <input
                value={checkoutForm.email}
                onChange={(event) => setCheckoutForm({ ...checkoutForm, email: event.target.value })}
                className="glass-input min-h-11 w-full rounded-xl px-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 dark:text-white dark:placeholder:text-zinc-500"
                placeholder="Email"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={checkoutForm.state}
                  onChange={(event) => setCheckoutForm({ ...checkoutForm, state: event.target.value })}
                  className="glass-input min-h-11 rounded-xl px-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 dark:text-white dark:placeholder:text-zinc-500"
                  placeholder="State"
                />
                <input
                  value={checkoutForm.city}
                  onChange={(event) => setCheckoutForm({ ...checkoutForm, city: event.target.value })}
                  className="glass-input min-h-11 rounded-xl px-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 dark:text-white dark:placeholder:text-zinc-500"
                  placeholder="City"
                />
              </div>
              <input
                value={checkoutForm.street}
                onChange={(event) => setCheckoutForm({ ...checkoutForm, street: event.target.value })}
                className="glass-input min-h-11 w-full rounded-xl px-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 dark:text-white dark:placeholder:text-zinc-500"
                placeholder="Street address"
              />
              <select
                value={checkoutForm.delivery}
                onChange={(event) => setCheckoutForm({ ...checkoutForm, delivery: event.target.value })}
                className="glass-input glass-select min-h-11 w-full rounded-xl px-3 text-sm text-zinc-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 dark:text-zinc-100"
              >
                {deliveryOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label} · {currency(option.fee)}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={!cart.length}
                className="min-h-12 w-full rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 ring-1 ring-white/25 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/30 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {auth ? 'Secure checkout' : 'Checkout as guest'}
              </button>
            </form>
          </aside>
        </section>

        <section id="deals" className="mt-16 grid scroll-mt-24 gap-4 lg:grid-cols-3">
          {[
            { icon: <Truck size={20} />, title: 'Fast delivery', detail: 'Standard, express, and pickup options across Nigeria.' },
            { icon: <ShieldCheck size={20} />, title: 'Secure payments', detail: 'Paystack-ready and DEMO mode when credentials are unavailable.' },
            { icon: <Check size={20} />, title: 'Verified quality', detail: 'Only reviewed products with clear stock and price snapshots.' },
          ].map((item) => (
            <div key={item.title} className="glass-card rounded-3xl p-6 transition hover:-translate-y-0.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-500/12 text-indigo-600 ring-1 ring-indigo-500/20 dark:bg-indigo-400/15 dark:text-indigo-300">{item.icon}</div>
              <h3 className="mt-4 text-base font-semibold text-zinc-950 dark:text-white">{item.title}</h3>
              <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{item.detail}</p>
            </div>
          ))}
        </section>

        <section id="ai" className="glass-panel mt-16 scroll-mt-24 rounded-[2rem] p-5 sm:p-7">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">AI recommendations</p>
              <h3 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white sm:text-3xl">Built for your shopping style</h3>
            </div>
            <button onClick={() => setAiOpen(true)} className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-zinc-950 px-5 text-sm font-semibold text-white shadow-lg shadow-zinc-950/15 transition hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/25 active:scale-[0.98] dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200">
              Open assistant <ChevronRight size={16} />
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {recommendations.map((product) => (
              <div key={product.id} className="glass-card rounded-3xl p-3 transition hover:-translate-y-0.5">
                <img src={product.image} alt={product.name} className="aspect-[4/3] w-full rounded-2xl bg-zinc-100 object-cover dark:bg-zinc-800" />
                <div className="mt-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-base font-semibold text-zinc-950 dark:text-white">{product.name}</p>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">{product.category}</p>
                  </div>
                  <span className="glass-pill rounded-xl px-2.5 py-1 text-xs font-semibold text-zinc-700 dark:text-zinc-200">{formatRating(product.rating)}</span>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-lg font-semibold text-zinc-950 dark:text-white">{currency(product.price)}</span>
                  <button onClick={() => addToCart(product)} className="min-h-10 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/20 ring-1 ring-white/20 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/20 active:scale-95">
                    Add
                  </button>
                </div>
              </div>
            ))}
            {recommendations.length === 0 && (
              <div className="flex min-h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-400/40 bg-white/35 px-5 text-center dark:border-white/15 dark:bg-white/[0.03] md:col-span-3">
                <Sparkles size={20} className="text-indigo-500 dark:text-indigo-400" />
                <p className="mt-3 text-sm font-medium text-zinc-800 dark:text-zinc-100">Recommendations will appear here</p>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Connect the BUO catalog to discover picks tailored to you.</p>
              </div>
            )}
          </div>
        </section>

        <section id="orders" className="mt-16 grid scroll-mt-24 gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="glass-panel rounded-3xl p-5 sm:p-7">
            <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">Order timeline</p>
            <h3 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white">Track your order</h3>
            <div className="mt-6 space-y-4">
              {[{ title: 'Order confirmed', active: true }, { title: 'Packed', active: true }, { title: 'In transit', active: false }, { title: 'Delivered', active: false }].map((step, index) => (
                <div key={step.title} className="flex items-center gap-4">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl text-sm font-semibold ${step.active ? 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/25' : 'glass-pill text-zinc-500 dark:text-zinc-400'}`}>
                    {index + 1}
                  </div>
                  <div>
                    <p className="font-medium text-zinc-950 dark:text-white">{step.title}</p>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">{step.active ? 'Completed today' : 'Next step'}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-panel rounded-3xl p-5 sm:p-7">
            <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">Operations</p>
            <h3 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white">Business overview</h3>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="glass-card rounded-2xl p-4">
                <p className="text-sm text-zinc-500 dark:text-zinc-400">Revenue</p>
                <p className="mt-2 text-xl font-semibold text-zinc-950 dark:text-white">{currency(analytics.revenue || 0)}</p>
              </div>
              <div className="glass-card rounded-2xl p-4">
                <p className="text-sm text-zinc-500 dark:text-zinc-400">Orders</p>
                <p className="mt-2 text-xl font-semibold text-zinc-950 dark:text-white">{analytics.orders || 0}</p>
              </div>
              <div className="glass-card rounded-2xl p-4">
                <p className="text-sm text-zinc-500 dark:text-zinc-400">Customers</p>
                <p className="mt-2 text-xl font-semibold text-zinc-950 dark:text-white">{analytics.customers || 0}</p>
              </div>
              <div className="glass-card rounded-2xl p-4">
                <p className="text-sm text-zinc-500 dark:text-zinc-400">Low stock</p>
                <p className="mt-2 text-xl font-semibold text-zinc-950 dark:text-white">{analytics.lowStock || 0}</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <AnimatePresence>
        {selectedProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setSelectedProduct(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/55 p-3 backdrop-blur-md sm:p-4"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={selectedProduct.name}
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
              onClick={(event) => event.stopPropagation()}
              className="glass-panel relative max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl p-4 sm:p-6"
            >
              <button onClick={() => setSelectedProduct(null)} aria-label="Close product details" className="glass-pill absolute right-4 top-4 z-10 rounded-full p-2.5 text-zinc-700 transition hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/20 dark:text-zinc-200 dark:hover:text-white">
                <X size={18} />
              </button>
              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <img src={selectedProduct.images?.[0] || selectedProduct.image} alt={selectedProduct.name} className="aspect-square w-full rounded-2xl bg-zinc-100 object-cover dark:bg-zinc-800" />
                </div>
                <div>
                  <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">{selectedProduct.category}</p>
                  <h3 className="mt-2 pr-10 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white sm:text-3xl">{selectedProduct.name}</h3>
                  <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">by {selectedProduct.brand}</p>

                  <div className="mt-4 flex items-center gap-2 text-zinc-800 dark:text-zinc-200">
                    <Star size={18} className="text-amber-500" fill="currentColor" />
                    <span className="font-semibold">{formatRating(selectedProduct.rating)}</span>
                    <span className="text-sm text-zinc-500 dark:text-zinc-400">({selectedProduct.reviewCount} reviews)</span>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <span className="text-3xl font-semibold tracking-tight text-zinc-950 dark:text-white">{currency(selectedProduct.price)}</span>
                    {selectedProduct.discount > 0 && <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-500/25 dark:text-emerald-300">{selectedProduct.discount}% off</span>}
                  </div>

                  <p className="mt-5 leading-7 text-zinc-600 dark:text-zinc-300">{selectedProduct.description}</p>

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <button onClick={() => addToCart(selectedProduct)} className="min-h-11 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 font-semibold text-white shadow-lg shadow-indigo-500/25 ring-1 ring-white/25 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/25 active:scale-95">
                      Add to cart
                    </button>
                    <button onClick={() => toggleWishlist(selectedProduct.id)} className="glass-pill min-h-11 rounded-2xl px-5 font-semibold text-zinc-800 transition hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/15 active:scale-95 dark:text-zinc-100 dark:hover:text-white">
                      {wishlist.includes(selectedProduct.id) ? 'Saved' : 'Save for later'}
                    </button>
                  </div>

                  <div className="mt-7 rounded-2xl border border-white/50 bg-white/40 p-4 dark:border-white/10 dark:bg-white/[0.04]">
                    <h4 className="text-base font-semibold text-zinc-950 dark:text-white">Specifications</h4>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {Object.entries(selectedProduct.specifications || {}).map(([key, value]) => (
                        <div key={key} className="glass-card rounded-xl p-3">
                          <p className="text-xs uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">{key}</p>
                          <p className="mt-1 font-medium text-zinc-900 dark:text-zinc-100">{value}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!aiOpen && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.9, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 12 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
            onClick={() => setAiOpen(true)}
            aria-label="Open BUO AI shopping assistant"
            className="glass-ai glass-rim fixed bottom-4 right-4 z-40 inline-flex min-h-12 items-center gap-2.5 rounded-full px-4 text-sm font-semibold text-zinc-950 transition hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/30 active:scale-95 dark:text-white sm:bottom-5 sm:right-5"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm">
              <Sparkles size={14} />
            </span>
            <span>Ask BUO AI</span>
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {aiOpen && (
          <motion.div
            role="dialog"
            aria-label="BUO AI shopping assistant"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
            drag="y"
            dragControls={aiDragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.12, bottom: 0.7 }}
            onDragEnd={(_, info) => {
              const projected = info.offset.y + (info.velocity.y / 1000) * (0.99 / (1 - 0.99))
              if (projected > 120) setAiOpen(false)
            }}
            className="glass-ai glass-rim fixed inset-x-3 bottom-3 z-50 flex max-h-[min(680px,85vh)] flex-col overflow-hidden rounded-3xl sm:inset-x-auto sm:bottom-4 sm:right-4 sm:w-[420px]"
          >
            <div
              onPointerDown={(event) => aiDragControls.start(event)}
              className="cursor-grab touch-none border-b border-zinc-900/10 bg-white/30 px-4 pb-3 pt-2 active:cursor-grabbing dark:border-white/10 dark:bg-white/[0.04]"
            >
              <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-zinc-400/50 dark:bg-white/25" aria-hidden="true" />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/20 to-violet-500/20 text-indigo-600 ring-1 ring-indigo-500/20 dark:text-indigo-300">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-zinc-950 dark:text-white">BUO AI</p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {serviceStatus.database === 'postgresql' && serviceStatus.gemini === 'configured'
                        ? 'Live catalog • Gemini'
                        : 'Setup required'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => setAiOpen(false)}
                  aria-label="Close BUO AI"
                  className="glass-pill rounded-full p-2 text-zinc-700 transition hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-zinc-200 dark:hover:text-white"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
              {aiMessages.map((message, index) => (
                <div key={`${message.role}-${index}`} className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm leading-6 ${message.role === 'assistant' ? 'glass-card text-zinc-800 dark:text-zinc-100' : 'ml-auto bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25'}`}>
                  <p>{message.text}</p>
                  {message.products?.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {message.products.map((product) => (
                        <button
                          key={product.id}
                          onClick={() => {
                            const match = catalog.find((item) => item.id === product.id)
                            setSelectedProduct(match || product)
                          }}
                          className="glass-pill flex w-full items-center gap-2 rounded-xl p-2 text-left transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-[0.98]"
                        >
                          <img src={product.images?.[0] || product.image} alt={product.name} className="h-10 w-10 rounded-lg bg-zinc-100 object-cover dark:bg-zinc-800" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-semibold text-zinc-950 dark:text-white">{product.name}</span>
                            <span className="block text-xs text-zinc-600 dark:text-zinc-300">{currency(product.price)}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {aiLoading && (
                <div role="status" className="flex max-w-[85%] items-center gap-2 rounded-2xl border border-indigo-400/30 bg-indigo-500/12 px-3.5 py-2.5 text-xs font-medium text-indigo-700 backdrop-blur-md dark:text-indigo-200">
                  <Sparkles size={14} className="shrink-0 animate-spin text-indigo-500 dark:text-indigo-300" />
                  <span>{aiStatusStage || 'Searching the BUO catalog…'}</span>
                </div>
              )}
            </div>

            <div className="border-t border-zinc-900/10 bg-white/30 p-3 dark:border-white/10 dark:bg-white/[0.04]">
              <div className="mb-3 flex flex-wrap gap-2">
                {['Budget phone under ₦500,000', 'Smart TV for my apartment', 'Best laptop for work'].map((prompt) => (
                  <button key={prompt} onClick={() => setAiInput(prompt)} className="glass-pill min-h-8 rounded-full px-3 py-1 text-[11px] font-medium text-zinc-700 transition hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-95 dark:text-zinc-200 dark:hover:text-white">
                    {prompt}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={aiInput}
                  onChange={(event) => setAiInput(event.target.value)}
                  onKeyDown={(event) => event.key === 'Enter' && sendAiPrompt()}
                  placeholder="Ask BUO AI..."
                  className="glass-input min-w-0 flex-1 rounded-xl px-3 py-2 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 dark:text-white dark:placeholder:text-zinc-500"
                />
                <button onClick={sendAiPrompt} disabled={aiLoading} className="min-h-10 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/25 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50">
                  Send
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {authOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => !authLoading && setAuthOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/55 p-4 backdrop-blur-md"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="auth-modal-title"
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
              onClick={(event) => event.stopPropagation()}
              className="glass-panel relative w-full max-w-md rounded-3xl p-6"
            >
              <button
                type="button"
                onClick={() => setAuthOpen(false)}
                aria-label="Close sign in dialog"
                className="glass-pill absolute right-4 top-4 rounded-full p-2 text-zinc-700 transition hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/20 dark:text-zinc-200 dark:hover:text-white"
              >
                <X size={16} />
              </button>

              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-400">BUO Account</p>
              <h3 id="auth-modal-title" className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white">
                {authMode === 'login' ? 'Welcome back' : 'Create your account'}
              </h3>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                {authMode === 'login'
                  ? 'Sign in to access your saved cart, wishlist, and orders.'
                  : 'Save items across devices and track your deliveries.'}
              </p>

              <div className="glass-input mt-5 grid grid-cols-2 gap-1 rounded-2xl p-1">
                {['login', 'register'].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => { setAuthMode(mode); setAuthError('') }}
                    className={`min-h-9 rounded-xl text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      authMode === mode
                        ? 'bg-white text-zinc-950 shadow-sm dark:bg-white/15 dark:text-white'
                        : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    {mode === 'login' ? 'Sign in' : 'Create account'}
                  </button>
                ))}
              </div>

              {authError && (
                <div role="alert" className="mt-4 rounded-xl border border-rose-400/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-700 dark:text-rose-200">
                  {authError}
                </div>
              )}

              <form onSubmit={handleAuthSubmit} className="mt-5 space-y-3.5" noValidate>
                {authMode === 'register' && (
                  <>
                    <div>
                      <label htmlFor="auth-name" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">Full name</label>
                      <input
                        id="auth-name"
                        type="text"
                        autoComplete="name"
                        value={authForm.name}
                        onChange={(event) => setAuthForm({ ...authForm, name: event.target.value })}
                        placeholder="Ada Okafor"
                        className="glass-input min-h-11 w-full rounded-xl px-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 dark:text-white dark:placeholder:text-zinc-500"
                      />
                    </div>
                    <div>
                      <label htmlFor="auth-phone" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">Phone number (optional)</label>
                      <input
                        id="auth-phone"
                        type="tel"
                        autoComplete="tel"
                        value={authForm.phone}
                        onChange={(event) => setAuthForm({ ...authForm, phone: event.target.value })}
                        placeholder="+234 800 000 0000"
                        className="glass-input min-h-11 w-full rounded-xl px-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 dark:text-white dark:placeholder:text-zinc-500"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label htmlFor="auth-email" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">Email address</label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={authForm.email}
                    onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })}
                    placeholder="you@example.com"
                    className="glass-input min-h-11 w-full rounded-xl px-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 dark:text-white dark:placeholder:text-zinc-500"
                  />
                </div>

                <div>
                  <label htmlFor="auth-password" className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">Password</label>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={authShowPassword ? 'text' : 'password'}
                      autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                      value={authForm.password}
                      onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })}
                      placeholder={authMode === 'register' ? 'At least 8 characters' : 'Enter your password'}
                      className="glass-input min-h-11 w-full rounded-xl pl-3 pr-11 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 dark:text-white dark:placeholder:text-zinc-500"
                    />
                    <button
                      type="button"
                      onClick={() => setAuthShowPassword((current) => !current)}
                      aria-label={authShowPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-900/5 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
                    >
                      {authShowPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="mt-2 min-h-12 w-full rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 ring-1 ring-white/25 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-500/30 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {authLoading
                    ? (authMode === 'login' ? 'Signing in…' : 'Creating account…')
                    : (authMode === 'login' ? 'Sign in' : 'Create account')}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {guestOrder && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
            className="glass-panel fixed bottom-4 left-4 right-4 z-50 max-w-md rounded-3xl p-5 text-zinc-950 dark:text-white sm:bottom-6 sm:left-6 sm:right-auto"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-400">Order placed</p>
                <h4 className="mt-2 text-xl font-semibold">{guestOrder.id}</h4>
              </div>
              <button onClick={() => setGuestOrder(null)} aria-label="Dismiss order confirmation" className="glass-pill rounded-full p-2 text-zinc-700 transition hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-zinc-200 dark:hover:text-white">
                <X size={14} />
              </button>
            </div>
            <p className="mt-3 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
              {guestOrder.mode === 'DEMO_PREVIEW'
                ? 'DEMO preview only. No server-side order or payment was created.'
                : 'DEMO payment mode: no money was collected. The order is saved as pending until payment is integrated.'}
            </p>
            <div className="glass-input mt-4 flex items-center justify-between rounded-2xl p-3 text-sm">
              <span className="text-zinc-600 dark:text-zinc-300">Status</span>
              <span className="rounded-lg bg-indigo-500/15 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-200">{guestOrder.status}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default App
