import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      staleTime: 5000,
      refetchOnWindowFocus: true,
    },
  },
});

export const invalidateAllQueries = () => {
  queryClient.invalidateQueries();
};
