import type { ComponentType } from 'react';
import { ThemeProvider } from '@udixio/ui-react';
import themeConfig from '../theme.config';
import { Layout } from './site/Layout';
import { Home } from './pages/Home';
import { Pricing } from './pages/Pricing';
import { Developers } from './pages/Developers';
import { Payments } from './pages/Payments';
import { Billing } from './pages/Billing';
import { Customers } from './pages/Customers';
import { Security } from './pages/Security';

const pages: Record<string, ComponentType> = {
  '/': Home,
  '/tarifs': Pricing,
  '/developpeurs': Developers,
  '/paiements': Payments,
  '/abonnements': Billing,
  '/clients': Customers,
  '/securite': Security,
};

export default function App() {
  const Page = pages[window.location.pathname] ?? Home;
  return (
    <div className="dynamic">
      <ThemeProvider config={themeConfig} />
      <Layout>
        <Page />
      </Layout>
    </div>
  );
}
