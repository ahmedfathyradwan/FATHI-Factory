import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api';
import type {
  CanSize,
  Company,
  CreateOrderResult,
  CurrentUser,
  DashboardData,
  FindCanTypeResult,
  OrderView,
  ReceiveResult,
  Settings,
  StockMovement,
} from './types';

export const queryKeys = {
  companies: ['companies'] as const,
  sizes: ['sizes'] as const,
  canNames: (companyId: number | null) => ['can-names', companyId] as const,
  canNamesAll: ['can-names'] as const,
  findType: (companyId: number | null, name: string, sizeId: number | null) =>
    ['find-type', companyId, name, sizeId] as const,
  findTypeAll: ['find-type'] as const,
  stock: ['stock'] as const,
  movements: ['stock-movements'] as const,
  orders: ['orders'] as const,
  dashboard: ['dashboard'] as const,
  settings: ['settings'] as const,
  me: ['me'] as const,
};

export function useCompanies() {
  return useQuery({
    queryKey: queryKeys.companies,
    queryFn: () => api<Company[]>('/companies'),
  });
}

export function useSizes() {
  return useQuery({
    queryKey: queryKeys.sizes,
    queryFn: () => api<CanSize[]>('/sizes'),
  });
}

export function useCanNames(companyId: number | null) {
  return useQuery({
    queryKey: queryKeys.canNames(companyId),
    queryFn: () => api<string[]>(`/can-names?companyId=${companyId}`),
    enabled: !!companyId,
  });
}

export function useFindType(companyId: number | null, name: string, sizeId: number | null) {
  const trimmed = name.trim();
  const enabled = !!companyId && !!sizeId && trimmed.length > 0;
  return useQuery({
    queryKey: queryKeys.findType(companyId, trimmed, sizeId),
    queryFn: () =>
      api<FindCanTypeResult>(
        `/can-types/find?companyId=${companyId}&name=${encodeURIComponent(trimmed)}&sizeId=${sizeId}`,
      ),
    enabled,
  });
}

export function useStock() {
  return useQuery({
    queryKey: queryKeys.stock,
    queryFn: () => api<import('./types').CanTypeRow[]>('/stock'),
  });
}

export function useMovements() {
  return useQuery({
    queryKey: queryKeys.movements,
    queryFn: () => api<StockMovement[]>('/stock/movements'),
  });
}

export function useOrders() {
  return useQuery({
    queryKey: queryKeys.orders,
    queryFn: () => api<OrderView[]>('/orders'),
  });
}

export function useDashboard() {
  return useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => api<DashboardData>('/dashboard'),
  });
}

export function useSettings() {
  return useQuery({
    queryKey: queryKeys.settings,
    queryFn: () => api<Settings>('/settings'),
  });
}

export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: () => api<CurrentUser>('/auth/me'),
  });
}

function useInvalidateStockViews() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.stock });
    queryClient.invalidateQueries({ queryKey: queryKeys.movements });
    queryClient.invalidateQueries({ queryKey: queryKeys.orders });
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    queryClient.invalidateQueries({ queryKey: queryKeys.findTypeAll });
    queryClient.invalidateQueries({ queryKey: queryKeys.canNamesAll });
  };
}

export interface ReceiveStockInput {
  companyId: number;
  name: string;
  sizeId: number;
  sheets: number;
  cansPerSheet: number;
}

export function useReceiveStock() {
  const invalidate = useInvalidateStockViews();
  return useMutation({
    mutationFn: (input: ReceiveStockInput) =>
      api<ReceiveResult>('/stock/receive', { method: 'POST', body: input }),
    onSuccess: invalidate,
  });
}

export interface CreateOrderInput {
  companyId: number;
  name: string;
  sizeId: number;
  quantityThousands: number;
  orderDate: string;
  confirmPrintingMerge?: boolean;
}

export function useCreateOrder() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateStockViews();
  return useMutation({
    mutationFn: (input: CreateOrderInput) =>
      api<CreateOrderResult>('/orders', { method: 'POST', body: input }),
    onSuccess: () => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: queryKeys.stock });
    },
  });
}

export function useTogglePrinting() {
  const invalidate = useInvalidateStockViews();
  return useMutation({
    mutationFn: ({ id, inPrinting }: { id: number; inPrinting: boolean }) =>
      api(`/orders/${id}/printing`, { method: 'PATCH', body: { inPrinting } }),
    onSuccess: invalidate,
  });
}

export function useCompleteOrder() {
  const invalidate = useInvalidateStockViews();
  return useMutation({
    mutationFn: (id: number) => api(`/orders/${id}/complete`, { method: 'POST' }),
    onSuccess: invalidate,
  });
}

export function useDeleteOrder() {
  const invalidate = useInvalidateStockViews();
  return useMutation({
    mutationFn: (id: number) => api(`/orders/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  });
}

export interface UpdateOrderInput extends CreateOrderInput {
  id: number;
}

export function useUpdateOrder() {
  const invalidate = useInvalidateStockViews();
  return useMutation({
    mutationFn: ({ id, ...input }: UpdateOrderInput) =>
      api<CreateOrderResult>(`/orders/${id}`, { method: 'PATCH', body: input }),
    onSuccess: invalidate,
  });
}

export interface UpdateParcelInput {
  id: number;
  companyId: number;
  name: string;
  sizeId: number;
  sheets?: number;
  cansPerSheet?: number;
  stockCans: number;
}

export function useUpdateParcel() {
  const invalidate = useInvalidateStockViews();
  return useMutation({
    mutationFn: ({ id, ...input }: UpdateParcelInput) =>
      api(`/stock/${id}`, { method: 'PATCH', body: input }),
    onSuccess: invalidate,
  });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateStockViews();
  return useMutation({
    mutationFn: (alertDays: number) =>
      api<Settings>('/settings', { method: 'PUT', body: { alertDays } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.settings });
      invalidate();
    },
  });
}
