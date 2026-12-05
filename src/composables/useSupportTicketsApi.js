import axios from "axios";

const API_BASE = import.meta.env.VITE_API_URL;
const url = (path) => `${API_BASE}/api${path}`;

export function useSupportTicketsApi() {
  return {
    fetchOwnerTickets: async (params = {}) => {
      const { data } = await axios.get(url("/support/tickets"), { params });
      return data;
    },
    createTicket: async (payload) => {
      const { data } = await axios.post(url("/support/tickets"), payload);
      return data;
    },
    fetchAdminTickets: async (params = {}) => {
      const { data } = await axios.get(url("/admin/support/tickets"), { params });
      return data;
    },
    fetchSummary: async () => {
      const { data } = await axios.get(url("/admin/support/tickets/summary"));
      return data;
    },
    updateTicket: async (id, payload) => {
      const { data } = await axios.patch(url(`/admin/support/tickets/${id}`), payload);
      return data;
    },
  };
}
