export type SupportStatus = "pendiente" | "atendiendo" | "resuelto";

export type SupportReason =
  | "solicitud_asesor"
  | "problema_pedido"
  | "insatisfaccion"
  | "sin_informacion";

export type SupportChannel = "whatsapp" | "web";

export interface SupportRequest {
  id: string;
  chatId: string;
  channel: SupportChannel;
  message: string;
  reason: SupportReason;
  status: SupportStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateSupportRequestInput {
  chatId: string;
  channel: SupportChannel;
  message: string;
  reason: SupportReason;
}
