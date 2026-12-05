export interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  stock: number;
  active: boolean;
  imageUrl?: string;
}

export interface ProductInput {
  name: string;
  description: string;
  category: string;
  price: number;
  stock: number;
  active: boolean;
  imageUrl?: string;
}

export interface PublicConfig {
  whatsappNumber: string | null;
}
