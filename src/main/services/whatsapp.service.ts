import * as settingsRepo from '../db/repositories/settings.repo';

/**
 * WhatsApp service using ChatMitra API.
 * Sends bill images to customers via WhatsApp.
 */

export type WhatsAppStatus = 'disconnected' | 'connected';

export function getStatus(): WhatsAppStatus {
  const apiKey = settingsRepo.get('chatmitra_api_key');
  const enabled = settingsRepo.get('whatsapp_enabled');
  return (apiKey && enabled === 'true') ? 'connected' : 'disconnected';
}

export function getLastQr(): string {
  return '';
}

export async function initialize(): Promise<void> {}

export async function destroy(): Promise<void> {}
