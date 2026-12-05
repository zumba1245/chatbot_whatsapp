export interface Faq {
  id: string;
  question: string;
  answer: string;
  keywords: string[];
  category: string;
  active: boolean;
}

export type NewFaq = Omit<Faq, "id">;
