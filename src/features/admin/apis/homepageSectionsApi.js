import api from '../../../shared/services/api';
import { requireApiObject } from '../../../shared/services/responseContract';

export const getAdminHomepageSectionsApi = async () => {
  const response = await api.get('/admin/homepage/sections');
  const data = requireApiObject(response, 'Homepage sections');
  if (!Array.isArray(data.sections)) throw new Error('Homepage sections không hợp lệ');
  return data.sections;
};

export const saveAdminHomepageSectionsApi = async (sections) => {
  const response = await api.put('/admin/homepage/sections', { sections });
  const data = requireApiObject(response, 'Homepage sections');
  if (!Array.isArray(data.sections)) throw new Error('Homepage sections không hợp lệ');
  return data.sections;
};

export const uploadHomepageMediaApi = async (file) => {
  const formData = new FormData();
  formData.append('media', file);
  const response = await api.post('/admin/uploads/homepage-media', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  const data = requireApiObject(response, 'Homepage media');
  if (!data.url) throw new Error('Upload không trả về đường dẫn media');
  return data;
};

export const getPublicHomepageSectionsApi = async () => {
  const response = await api.get('/homepage');
  const data = requireApiObject(response, 'Homepage');
  if (!Array.isArray(data.sections)) throw new Error('Homepage sections không hợp lệ');
  return data.sections;
};
