import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL;

if (!baseURL) {
  throw new Error('VITE_API_BASE_URL을 .env.local에 설정해 주세요.');
}

export const apiClient = axios.create({ baseURL, timeout: 10000 });
