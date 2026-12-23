import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { StoreProvider } from './context/StoreContext';
import { SiteImagesProvider } from './context/SiteImagesContext';
import Layout from './components/Layout';
import Admin from './pages/Admin';
import Artist from './pages/Artist';
import Artists from './pages/Artists';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import { GiftLandingPage, GiftsHub, GuidesIndex, GuidePage } from './pages/GiftLanding';
import { BlogIndex, BlogPost } from './pages/Blog';
import CorporateKits from './pages/Corporate';
import CompanyAccount from './pages/CompanyAccount';
import Shop from './pages/Shop';
import ProductDetail from './pages/ProductDetail';
import Cart from './pages/Cart';
import BuildHamper from './pages/BuildHamper';
import Wishlist from './pages/Wishlist';
import Checkout from './pages/Checkout';
import OrderSuccess from './pages/OrderSuccess';
import Orders from './pages/Orders';
import Invoice from './pages/Invoice';
import Careers from './pages/Careers';
import ReviewPage from './pages/Review';
import Creators from './pages/Creators';
import CreatorDashboard from './pages/CreatorDashboard';
import GiftClaim from './pages/GiftClaim';
import { DigitalGifts, MomentBuilder } from './pages/DigitalGifts';
import MomentPage from './pages/Moment';
import WeddingDesk from './pages/WeddingDesk';
import { Login, Register, ForgotPassword, ResetPassword } from './pages/Auth';
import { AccountLayout, Dashboard, Profile, Addresses, ReturnsPage } from './pages/Account';
import {
  About, Contact, FAQ, TrackOrder, ReturnOrder, CancelOrder, Terms, Privacy,
  Dropshipping, Categories, NotFound,
} from './pages/Info';

const router = createBrowserRouter([
  { path: '/admin', element: <Admin /> },
  { path: '/m/:code', element: <MomentPage /> },
  { path: '/m/:code/guests', element: <WeddingDesk /> },
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/shop', element: <Shop /> },
      { path: '/products/:handle', element: <ProductDetail /> },
      { path: '/categories', element: <Categories /> },
      { path: '/build-your-hamper', element: <BuildHamper /> },
      { path: '/digital-gifts', element: <DigitalGifts /> },
      { path: '/digital-gifts/:occasion', element: <MomentBuilder /> },
      { path: '/artist', element: <Artist /> },
      { path: '/artists', element: <Artists /> },
      // Old and alternate URLs point to one page each, so search engines see no duplicates.
      { path: '/designers', element: <Navigate to="/artists" replace /> },
      { path: '/sell', element: <Navigate to="/artist" replace /> },
      { path: '/cart', element: <Cart /> },
      { path: '/wishlist', element: <Wishlist /> },
      { path: '/checkout', element: <Checkout /> },
      { path: '/order-success/:orderId', element: <OrderSuccess /> },
      { path: '/login', element: <Login /> },
      { path: '/register', element: <Register /> },
      { path: '/forgot-password', element: <ForgotPassword /> },
      { path: '/account/reset/:id/:token', element: <ResetPassword /> },
      {
        path: '/account',
        element: <ProtectedRoute><AccountLayout /></ProtectedRoute>,
        children: [
          { index: true, element: <Dashboard /> },
          { path: 'orders', element: <Orders /> },
          { path: 'invoice/:orderId', element: <Invoice /> },
          { path: 'addresses', element: <Addresses /> },
          { path: 'profile', element: <Profile /> },
          { path: 'returns', element: <ReturnsPage /> },
        ],
      },
      { path: '/about', element: <About /> },
      { path: '/contact', element: <Contact /> },
      { path: '/faq', element: <FAQ /> },
      { path: '/track-order', element: <TrackOrder /> },
      { path: '/return-order', element: <Navigate to="/returns" replace /> },
      { path: '/returns', element: <ReturnOrder /> },
      { path: '/cancel-order', element: <CancelOrder /> },
      { path: '/terms', element: <Terms /> },
      { path: '/privacy', element: <Privacy /> },
      { path: '/careers', element: <Careers /> },
      { path: '/review', element: <ReviewPage /> },
      { path: '/creators', element: <Creators /> },
      { path: '/creators/dashboard', element: <CreatorDashboard /> },
      { path: '/influencers', element: <Navigate to="/creators" replace /> },
      { path: '/gift', element: <GiftClaim /> },
      { path: '/gift/:code', element: <GiftClaim /> },
      { path: '/hiring', element: <Navigate to="/careers" replace /> },
      { path: '/dropshipping', element: <Dropshipping /> },
      { path: '/corporate/new-joinee-kits', element: <CorporateKits /> },
      { path: '/corporate/account', element: <CompanyAccount /> },
      { path: '/corporate', element: <Navigate to="/corporate/new-joinee-kits" replace /> },
      { path: '/gifts', element: <GiftsHub /> },
      { path: '/gifts/:slug', element: <GiftLandingPage /> },
      { path: '/gifts/:slug/:area', element: <GiftLandingPage /> },
      { path: '/collections/:slug', element: <GiftLandingPage /> },
      { path: '/guides', element: <GuidesIndex /> },
      { path: '/guides/:slug', element: <GuidePage /> },
      { path: '/blog', element: <BlogIndex /> },
      { path: '/blog/:handle', element: <BlogPost /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

export default function App() {
  return (
    <SiteImagesProvider>
      <StoreProvider>
        <RouterProvider router={router} />
      </StoreProvider>
    </SiteImagesProvider>
  );
}
