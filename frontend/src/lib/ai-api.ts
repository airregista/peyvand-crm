"use client";

import { apiFetch } from "@/lib/api";
import { GenerativeWidgetType } from "@/components/generative-ui/types";

export interface AiChatRequest {
  message: string;
  session_id?: string;
}

export interface AiChatResponse {
  text: string;
  widget?: GenerativeWidgetType | null;
  data?: Record<string, any> | null;
  reasoning?: string | null;
  session_id: string;
  // Aliases for unified consumption:
  content?: string;
  widget_type?: GenerativeWidgetType | null;
  widget_payload?: Record<string, any> | null;
  reasoning_trace?: string | null;
}

export interface ConfirmActionRequest {
  action_type: "CREATE_ACTIVITY" | "COMPLETE_ACTIVITY" | "CONVERT_LEAD" | "UPDATE_DEAL_STAGE" | "CREATE_LEAD";
  params: Record<string, any>;
}

export interface ConfirmActionResponse {
  status: "success" | "error";
  action_type: string;
  message: string;
  entity_id?: string;
}

export interface AiChatSessionItem {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  message_count: number;
}

export interface AiChatMessageItem {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  widget_type?: GenerativeWidgetType | null;
  widget_payload?: Record<string, any> | null;
  reasoning_trace?: string | null;
  created_at: string;
  // Normalized dual getters:
  text?: string;
  widget?: GenerativeWidgetType | null;
  data?: Record<string, any> | null;
  reasoning?: string | null;
}

/**
 * Send a chat message to the autonomous CRM assistant
 */
export async function sendAiChatMessage(payload: AiChatRequest): Promise<AiChatResponse> {
  const res = await apiFetch<AiChatResponse>("/ai/chat", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return {
    ...res,
    content: res.content || res.text,
    widget_type: res.widget_type || res.widget,
    widget_payload: res.widget_payload || res.data,
    reasoning_trace: res.reasoning_trace || res.reasoning,
  };
}

/**
 * Confirm and execute a staged Human-in-the-Loop mutating action
 */
export async function confirmAiAction(payload: ConfirmActionRequest): Promise<ConfirmActionResponse> {
  return apiFetch<ConfirmActionResponse>("/ai/confirm-action", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Fetch all chat sessions for the current authenticated user
 */
export async function listAiChatSessions(): Promise<AiChatSessionItem[]> {
  return apiFetch<AiChatSessionItem[]>("/ai/sessions", {
    method: "GET",
  });
}

/**
 * Create a new chat session
 */
export async function createAiChatSession(title?: string): Promise<AiChatSessionItem> {
  return apiFetch<AiChatSessionItem>("/ai/sessions", {
    method: "POST",
    body: JSON.stringify({ title: title || "گفتگوی جدید" }),
  });
}

/**
 * Fetch all messages for a specific session
 */
export async function getAiSessionMessages(sessionId: string): Promise<AiChatMessageItem[]> {
  const items = await apiFetch<AiChatMessageItem[]>(`/ai/sessions/${sessionId}/messages`, {
    method: "GET",
  });
  return items.map((m) => ({
    ...m,
    text: m.text || m.content,
    widget: m.widget || m.widget_type,
    data: m.data || m.widget_payload,
    reasoning: m.reasoning || m.reasoning_trace,
  }));
}

/**
 * Rename or update a session title
 */
export async function updateAiSessionTitle(sessionId: string, title: string): Promise<AiChatSessionItem> {
  return apiFetch<AiChatSessionItem>(`/ai/sessions/${sessionId}`, {
    method: "PATCH",
    body: JSON.stringify({ title }),
  });
}

/**
 * Delete a session
 */
export async function deleteAiChatSession(sessionId: string): Promise<{ status: string; message: string }> {
  return apiFetch<{ status: string; message: string }>(`/ai/sessions/${sessionId}`, {
    method: "DELETE",
  });
}
