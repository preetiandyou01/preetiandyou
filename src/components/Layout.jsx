import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';
import { ToastHost } from './Common';
import WelcomeOffer from './WelcomeOffer';
import RefCode from './RefCode';
import WhatsAppChat from './WhatsAppChat';
import { PAGE_BANNERS } from '../lib/siteImages';
import { useSiteImage } from '../context/SiteImagesContext';

export default function Layout() {
  const { pathname } = useLocation();
  const bannerSlot = PAGE_BANNERS[pathname];
  const bannerImage = useSiteImage(bannerSlot);

  return (
    <>
      <Header />
      {bannerSlot && bannerImage && (
        <div className="container route-banner-wrap">
          <div className="route-banner">
            <img src={bannerImage} alt="" />
          </div>
        </div>
      )}
      <main>
        <Outlet />
      </main>
      <Footer />
      <WhatsAppChat />
      <ToastHost />
      <WelcomeOffer />
      <RefCode />
      <ScrollRestoration />
    </>
  );
}
