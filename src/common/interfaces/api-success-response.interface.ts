export interface ApiSuccessResponse<T, M = unknown> {
  success: true;
  message: string;
  data: T;
  meta: M | null;
  timestamp: string;
  path: string;
}