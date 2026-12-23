import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// In `npm run dev`, serve the admin API (/api/admin) the same way Vercel does in production.
// Server-only keys are read from .env / .env.local (never prefixed with VITE_).
// Set ADMIN_MOCK_SHOPIFY=1 to try the admin with sample data and no Shopify keys.
function adminApiDev() {
  let handler = null
  return {
    name: 'admin-api-dev',
    apply: 'serve',
    configureServer(server) {
      const env = { ...process.env, ...loadEnv(server.config.mode, process.cwd(), '') }
      server.middlewares.use('/api/admin', async (req, res) => {
        if (!handler) {
          const { createAdminHandler } = await server.ssrLoadModule('/server/admin/router.js')
          let fetchImpl = fetch
          if (env.ADMIN_MOCK_SHOPIFY === '1') {
            const { createMockShopify } = await server.ssrLoadModule('/server/admin/mockShopify.js')
            fetchImpl = (globalThis.__payMockShopify ||= createMockShopify()).fetch
            env.SHOPIFY_CLIENT_ID ||= 'mock'
            env.SHOPIFY_CLIENT_SECRET ||= 'mock-secret'
            env.SHOPIFY_STORE_DOMAIN ||= 'mock.myshopify.com'
            server.config.logger.info('  admin API: using sample Shopify data (ADMIN_MOCK_SHOPIFY=1)')
          }
          handler = createAdminHandler({ env, fetchImpl })
        }
        req.url = `/api/admin${req.url === '/' ? '' : req.url}`
        handler(req, res)
      })
    },
  }
}

// Same for the artist API (/api/artist).
function artistApiDev() {
  let handler = null
  return {
    name: 'artist-api-dev',
    apply: 'serve',
    configureServer(server) {
      const env = { ...process.env, ...loadEnv(server.config.mode, process.cwd(), '') }
      server.middlewares.use('/api/artist', async (req, res) => {
        if (!handler) {
          const { createArtistHandler } = await server.ssrLoadModule('/server/admin/artistRouter.js')
          let fetchImpl = fetch
          if (env.ADMIN_MOCK_SHOPIFY === '1') {
            const { createMockShopify } = await server.ssrLoadModule('/server/admin/mockShopify.js')
            fetchImpl = (globalThis.__payMockShopify ||= createMockShopify()).fetch
            env.SHOPIFY_CLIENT_ID ||= 'mock'
            env.SHOPIFY_CLIENT_SECRET ||= 'mock-secret'
            env.SHOPIFY_STORE_DOMAIN ||= 'mock.myshopify.com'
            env.SHOPIFY_STOREFRONT_TOKEN ||= 'mock-storefront'
          }
          handler = createArtistHandler({ env, fetchImpl })
        }
        req.url = `/api/artist${req.url === '/' ? '' : req.url}`
        handler(req, res)
      })
    },
  }
}

// Same for the public content API (/api/content): announcement bar, hero text, images, blog posts.
function contentApiDev() {
  let handler = null
  return {
    name: 'content-api-dev',
    apply: 'serve',
    configureServer(server) {
      const env = { ...process.env, ...loadEnv(server.config.mode, process.cwd(), '') }
      server.middlewares.use('/api/content', async (req, res) => {
        if (!handler) {
          const { createContentHandler } = await server.ssrLoadModule('/server/admin/contentRouter.js')
          let fetchImpl = fetch
          if (env.ADMIN_MOCK_SHOPIFY === '1') {
            const { createMockShopify } = await server.ssrLoadModule('/server/admin/mockShopify.js')
            fetchImpl = (globalThis.__payMockShopify ||= createMockShopify()).fetch
            env.SHOPIFY_CLIENT_ID ||= 'mock'
            env.SHOPIFY_CLIENT_SECRET ||= 'mock-secret'
            env.SHOPIFY_STORE_DOMAIN ||= 'mock.myshopify.com'
          }
          handler = createContentHandler({ env, fetchImpl })
        }
        req.url = `/api/content${req.url === '/' ? '' : req.url}`
        handler(req, res)
      })
    },
  }
}

// And the public corporate enquiry form (/api/enquiry).
function enquiryApiDev() {
  let handler = null
  return {
    name: 'enquiry-api-dev',
    apply: 'serve',
    configureServer(server) {
      const env = { ...process.env, ...loadEnv(server.config.mode, process.cwd(), '') }
      server.middlewares.use('/api/enquiry', async (req, res) => {
        if (!handler) {
          const { createEnquiryHandler } = await server.ssrLoadModule('/server/admin/enquiryRouter.js')
          let fetchImpl = fetch
          if (env.ADMIN_MOCK_SHOPIFY === '1') {
            const { createMockShopify } = await server.ssrLoadModule('/server/admin/mockShopify.js')
            fetchImpl = (globalThis.__payMockShopify ||= createMockShopify()).fetch
            env.SHOPIFY_CLIENT_ID ||= 'mock'
            env.SHOPIFY_CLIENT_SECRET ||= 'mock-secret'
            env.SHOPIFY_STORE_DOMAIN ||= 'mock.myshopify.com'
          }
          handler = createEnquiryHandler({ env, fetchImpl })
        }
        handler(req, res)
      })
    },
  }
}

// And customer reviews (/api/reviews).
function reviewApiDev() {
  let handler = null
  return {
    name: 'review-api-dev',
    apply: 'serve',
    configureServer(server) {
      const env = { ...process.env, ...loadEnv(server.config.mode, process.cwd(), '') }
      server.middlewares.use('/api/reviews', async (req, res) => {
        if (!handler) {
          const { createReviewHandler } = await server.ssrLoadModule('/server/admin/reviewRouter.js')
          let fetchImpl = fetch
          if (env.ADMIN_MOCK_SHOPIFY === '1') {
            const { createMockShopify } = await server.ssrLoadModule('/server/admin/mockShopify.js')
            fetchImpl = (globalThis.__payMockShopify ||= createMockShopify()).fetch
            env.SHOPIFY_CLIENT_ID ||= 'mock'
            env.SHOPIFY_CLIENT_SECRET ||= 'mock-secret'
            env.SHOPIFY_STORE_DOMAIN ||= 'mock.myshopify.com'
          }
          handler = createReviewHandler({ env, fetchImpl })
        }
        handler(req, res)
      })
    },
  }
}

// And gift links (/api/gift).
function giftApiDev() {
  let handler = null
  return {
    name: 'gift-api-dev',
    apply: 'serve',
    configureServer(server) {
      const env = { ...process.env, ...loadEnv(server.config.mode, process.cwd(), '') }
      server.middlewares.use('/api/gift', async (req, res) => {
        if (!handler) {
          const { createGiftHandler } = await server.ssrLoadModule('/server/admin/giftRouter.js')
          let fetchImpl = fetch
          if (env.ADMIN_MOCK_SHOPIFY === '1') {
            const { createMockShopify } = await server.ssrLoadModule('/server/admin/mockShopify.js')
            const mock = (globalThis.__payMockShopify ||= createMockShopify())
            mock.settings.anyGiftVariant = true
            fetchImpl = mock.fetch
            env.SHOPIFY_CLIENT_ID ||= 'mock'
            env.SHOPIFY_CLIENT_SECRET ||= 'mock-secret'
            env.SHOPIFY_STORE_DOMAIN ||= 'mock.myshopify.com'
          }
          handler = createGiftHandler({ env, fetchImpl })
        }
        req.url = `/api/gift${req.url === '/' ? '' : req.url}`
        handler(req, res)
      })
    },
  }
}

// https://vite.dev/config/
function momentApiDev() {
  let handler = null
  return {
    name: 'moment-api-dev',
    apply: 'serve',
    configureServer(server) {
      const env = { ...process.env, ...loadEnv(server.config.mode, process.cwd(), '') }
      if (env.ADMIN_MOCK_SHOPIFY === '1') {
        // Fake storage bucket for browser video uploads against the mock store.
        server.middlewares.use('/__mock-upload', (req, res) => {
          req.resume()
          req.on('end', () => { res.statusCode = 204; res.end() })
        })
      }
      server.middlewares.use('/api/moment', async (req, res) => {
        if (!handler) {
          const { createMomentHandler } = await server.ssrLoadModule('/server/admin/momentRouter.js')
          let fetchImpl = fetch
          if (env.ADMIN_MOCK_SHOPIFY === '1') {
            const { createMockShopify } = await server.ssrLoadModule('/server/admin/mockShopify.js')
            const mock = (globalThis.__payMockShopify ||= createMockShopify()).fetch
            // Paying for a gift uses the real (test-mode) Razorpay.
            fetchImpl = (url, init) => (String(url).startsWith('https://api.razorpay.com/') ? fetch(url, init) : mock(url, init))
            env.SHOPIFY_CLIENT_ID ||= 'mock'
            env.SHOPIFY_CLIENT_SECRET ||= 'mock-secret'
            env.SHOPIFY_STORE_DOMAIN ||= 'mock.myshopify.com'
          }
          handler = createMomentHandler({ env, fetchImpl })
        }
        req.url = `/api/moment${req.url}`
        handler(req, res)
      })
    },
  }
}

// And online payment (/api/pay). With ADMIN_MOCK_SHOPIFY=1 the orders go to the sample shop,
// but the bag is read from the real storefront and Razorpay is the real (test-mode) API.
function payApiDev() {
  let handler = null
  return {
    name: 'pay-api-dev',
    apply: 'serve',
    configureServer(server) {
      const env = { ...process.env, ...loadEnv(server.config.mode, process.cwd(), '') }
      server.middlewares.use('/api/pay', async (req, res) => {
        if (!handler) {
          const { createPayHandler } = await server.ssrLoadModule('/server/admin/payRouter.js')
          let fetchImpl = fetch
          if (env.ADMIN_MOCK_SHOPIFY === '1') {
            const { createMockShopify } = await server.ssrLoadModule('/server/admin/mockShopify.js')
            const mock = (globalThis.__payMockShopify ||= createMockShopify()).fetch
            const real = env.VITE_SHOPIFY_STORE_DOMAIN
            fetchImpl = (url, init) => {
              const u = String(url)
              const external = u.startsWith('https://api.razorpay.com/') || (real && u.startsWith(`https://${real}/api/`))
              return external ? fetch(url, init) : mock(url, init)
            }
            env.SHOPIFY_CLIENT_ID ||= 'mock'
            env.SHOPIFY_CLIENT_SECRET ||= 'mock-secret'
            env.SHOPIFY_STORE_DOMAIN ||= 'mock.myshopify.com'
          }
          handler = createPayHandler({ env, fetchImpl })
        }
        handler(req, res)
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), adminApiDev(), artistApiDev(), contentApiDev(), enquiryApiDev(), reviewApiDev(), giftApiDev(), momentApiDev(), payApiDev()],
})
