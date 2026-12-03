import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { Layout } from './components/layout/Layout';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { PreferencesProvider } from './context/PreferencesContext';
import { usePreferences } from './context/preferencesStore';
import { AccountPage } from './pages/AccountPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { OrdersPage } from './pages/OrdersPage';
import { ProductPage } from './pages/ProductPage';
import { RegisterPage } from './pages/RegisterPage';
import { StorePage } from './pages/StorePage';

function NotFoundPage() {
  const { t } = usePreferences();
  return (
    <section className="mx-auto max-w-3xl px-5 py-16 text-center">
      <div className="rounded-lg border border-white/15 bg-[#190740] p-10">
        <h1 className="font-display text-3xl font-extrabold text-white">{t('notFound.title')}</h1>
        <p className="mt-2 text-sm text-[#b8add6]">{t('notFound.hint')}</p>
        <Link
          to="/store"
          className="mt-6 inline-block rounded-md bg-[#fad318] px-6 py-3 text-sm font-extrabold text-[#190740]"
        >
          {t('notFound.cta')}
        </Link>
      </div>
    </section>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <PreferencesProvider>
        <AuthProvider>
          <CartProvider>
            <Layout>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/store" element={<StorePage />} />
              <Route path="/product/:slug" element={<ProductPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route
                path="/checkout"
                element={
                  <ProtectedRoute>
                    <CheckoutPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/account"
                element={
                  <ProtectedRoute>
                    <AccountPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/orders"
                element={
                  <ProtectedRoute>
                    <OrdersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/orders/:id"
                element={
                  <ProtectedRoute>
                    <OrderDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Layout>
        </CartProvider>
      </AuthProvider>
      </PreferencesProvider>
    </BrowserRouter>
  );
}

export default App;
