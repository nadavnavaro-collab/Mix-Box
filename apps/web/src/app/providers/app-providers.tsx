import { QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Provider as ReduxProvider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { AuthBootstrap } from '../../features/auth/auth-bootstrap';
import { createQueryClient } from '../../lib/query-client';
import { store } from './store';

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);

  return (
    <ReduxProvider store={store}>
      <QueryClientProvider client={queryClient}>
        <AuthBootstrap>
          <BrowserRouter>{children}</BrowserRouter>
        </AuthBootstrap>
      </QueryClientProvider>
    </ReduxProvider>
  );
}
