import { handleVercelWebRequest } from '../cloud/vercel-entry.mjs';

export default {
  async fetch(request) {
    return handleVercelWebRequest(request);
  }
};
