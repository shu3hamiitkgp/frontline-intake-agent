/**
 * [VIEW] for gateway-service
 *
 * PRD REQUIREMENTS:
 * - Exposes methods for interacting with Hume and SambaCloud to other services.
 *
 * MUST IMPLEMENT:
 * - Public methods to be called by other services (e.g., intake-service).
 *
 * INTERFACES TO EXPORT:
 * - getASRAndEmotion(audio: any): Promise<any>
 * - getTTS(text: string, emotion: any): Promise<any>
 * - getLLMResponse(text: string, tool_results?: any): Promise<any>
 *
 * IMPORTS NEEDED:
 * - From controller.ts: callHumeASR, callHumeTTS, callSambaLLM
 *
 * BUSINESS RULES:
 * - None
 *
 * ERROR HANDLING:
 * - None
 *
 * INTEGRATION POINTS:
 * - controller.ts
 * - other services (e.g., intake-service)
 */

import { GatewayController } from './controller';

const controller = new GatewayController();

export const getASRAndEmotion = (audio: any): Promise<any> => {
  return controller.callHumeASR(audio);
};

export const getTTS = (text: string, emotion: any): Promise<any> => {
  return controller.callHumeTTS(text, emotion);
};

export const getLLMResponse = (text: string, tool_results?: any): Promise<any> => {
  return controller.callSambaLLM(text, tool_results);
};
