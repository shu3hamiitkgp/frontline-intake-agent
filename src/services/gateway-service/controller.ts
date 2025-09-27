/**
 * [CONTROLLER] for gateway-service
 *
 * PRD REQUIREMENTS:
 * - Contains the logic for making the API calls to Hume and SambaCloud.
 *
 * MUST IMPLEMENT:
 * - Function to call Hume ASR and emotion detection API.
 * - Function to call Hume TTS API.
 * - Function to call SambaCloud LLM API.
 *
 * INTERFACES TO EXPORT:
 * - callHumeASR(audio: any): Promise<any>
 * - callHumeTTS(text: string, emotion: any): Promise<any>
 * - callSambaLLM(text: string, tool_results?: any): Promise<any>
 *
 * IMPORTS NEEDED:
 * - From model.ts: transformForHume, transformFromHume, transformForSamba, transformFromSamba
 * - From env: env.HUME_API_KEY, env.SAMBA_API_KEY
 *
 * BUSINESS RULES:
 * - None
 *
 * ERROR HANDLING:
 * - Handle API call failures.
 * - Log errors using this.env.logger.
 *
 * INTEGRATION POINTS:
 * - index.ts
 * - model.ts
 */

import { VoiceClient, createSocketConfig } from "@humeai/voice";
import { transformForHume, transformFromHume, transformForSamba, transformFromSamba } from './model';

declare const env: {
    HUME_API_KEY: string;
    SAMBA_API_KEY: string;
};

const HUME_TTS_URL = "https://api.hume.ai/v0/evi/tts";
const SAMBA_LLM_URL = "https://api.sambanova.ai/v1/chat/completions";

export class GatewayController {
    private humeClient: VoiceClient;

    constructor() {
        const config = createSocketConfig({
            auth: {
                type: "apiKey",
                value: env.HUME_API_KEY,
            },
        });
        this.humeClient = VoiceClient.create(config);
    }

    async callHumeASR(audio: any): Promise<any> {
        // This is a placeholder implementation.
        // The actual implementation will depend on how the audio is received and processed.
        // For now, we'll assume the SDK handles the streaming and provides a simple interface.
        return new Promise((resolve, reject) => {
            this.humeClient.on('open', () => {
                this.humeClient.sendAudio(audio);
            });
            this.humeClient.on('message', (message) => {
                resolve(message);
                this.humeClient.disconnect();
            });
            this.humeClient.on('error', (error) => {
                reject(error);
            });
            this.humeClient.connect();
        });
    }

    async callHumeTTS(text: string, emotion: any): Promise<any> {
        // This is a placeholder implementation.
        // The actual implementation will depend on the specifics of the Hume TTS API.
        const response = await fetch(HUME_TTS_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-Hume-Api-Key": env.HUME_API_KEY,
            },
            body: JSON.stringify({ text, emotion }),
        });
        return response.blob();
    }

    async callSambaLLM(text: string, tool_results?: any): Promise<any> {
        const messages: any[] = [{ role: "user", content: text }];

        if (tool_results) {
            messages.push({
                role: "tool",
                content: JSON.stringify(tool_results),
            });
        }

        const response = await fetch(SAMBA_LLM_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${env.SAMBA_API_KEY}`,
            },
            body: JSON.stringify({
                model: "deepseek-coder-6.7b-instruct", // Or another model from SambaCloud
                messages: messages,
            }),
        });
        return response.json();
    }
}