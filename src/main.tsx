import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import Workspace from './pages/Workspace';
import { AppProvider } from './state';
import { Shell } from './ui/Shell';
import './styles.css';

const Ledger = lazy(() => import('./pages/Ledger'));
const Lab = lazy(() => import('./pages/Lab'));
const HowItWorks = lazy(() => import('./pages/HowItWorks'));
const Diag = lazy(() => import('./pages/Diag'));

const page = (el: React.ReactNode) => <Suspense fallback={<div className="skeleton mx-auto h-40 max-w-5xl" />}>{el}</Suspense>;

const router = createBrowserRouter([
  {
    element: <Shell />,
    children: [
      { path: '/', element: <Workspace /> },
      { path: '/ledger', element: page(<Ledger />) },
      { path: '/lab', element: page(<Lab />) },
      { path: '/how', element: page(<HowItWorks />) },
      { path: '/diag', element: page(<Diag />) },
      { path: '*', element: <Workspace /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProvider>
      <RouterProvider router={router} />
    </AppProvider>
  </StrictMode>,
);
