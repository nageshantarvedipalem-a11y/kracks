export interface AuthUser {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  status: string;
  roles: string[];
  permissions: string[];
  customerId: string | null;
  sellerId: string | null;
  sellerStatus: string | null;
  language: string;
}
