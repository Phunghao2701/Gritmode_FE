import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '../../../shared/utils/toast';
import { broadcastQueryInvalidation } from '../../../shared/services/queryClient';
import {
  getAdminHomepageSectionsApi,
  getPublicHomepageSectionsApi,
  saveAdminHomepageSectionsApi,
  uploadHomepageMediaApi,
} from '../apis/homepageSectionsApi';

const getRequestErrorMessage = (error, fallback) => {
  const response = error.response?.data;
  const details = Array.isArray(response?.errors)
    ? response.errors.slice(0, 3).map((item) => `${item.field}: ${item.message}`).join('; ')
    : '';
  const message = response?.message || error.message || fallback;
  return details ? `${message}: ${details}` : message;
};

export const ADMIN_HOMEPAGE_SECTIONS_KEY = ['admin-homepage-sections'];
export const PUBLIC_HOMEPAGE_SECTIONS_KEY = ['homepage-sections'];

export const useAdminHomepageSections = () => useQuery({
  queryKey: ADMIN_HOMEPAGE_SECTIONS_KEY,
  queryFn: getAdminHomepageSectionsApi,
  staleTime: 60_000,
});

export const usePublicHomepageSections = (options = {}) => useQuery({
  queryKey: PUBLIC_HOMEPAGE_SECTIONS_KEY,
  queryFn: getPublicHomepageSectionsApi,
  staleTime: 60_000,
  ...options,
});

export const useSaveHomepageSections = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveAdminHomepageSectionsApi,
    onSuccess: (sections) => {
      queryClient.setQueryData(ADMIN_HOMEPAGE_SECTIONS_KEY, sections);
      queryClient.setQueryData(PUBLIC_HOMEPAGE_SECTIONS_KEY, sections);
      queryClient.invalidateQueries({ queryKey: ADMIN_HOMEPAGE_SECTIONS_KEY });
      queryClient.invalidateQueries({ queryKey: PUBLIC_HOMEPAGE_SECTIONS_KEY });
      broadcastQueryInvalidation([PUBLIC_HOMEPAGE_SECTIONS_KEY]);
      toast.success('Đã cập nhật layout trang chủ');
    },
    onError: (error) => toast.error(getRequestErrorMessage(error, 'Không thể lưu layout trang chủ')),
  });
};

export const useUploadHomepageMedia = () => useMutation({
  mutationFn: uploadHomepageMediaApi,
  onError: (error) => toast.error(getRequestErrorMessage(error, 'Không thể tải media lên')),
});
