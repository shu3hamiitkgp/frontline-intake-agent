import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GatewayController } from './controller';
import { VoiceClient } from '@humeai/voice';

global.fetch = vi.fn();

// Mock the env object
const mockEnv = {
  HUME_API_KEY: 'test-hume-api-key',
  SAMBA_API_KEY: 'test-samba-api-key',
};

// Assign the mock to the global scope
(global as any).env = mockEnv;

vi.mock('@humeai/voice', () => {
    const mockVoiceClient = {
        on: vi.fn(),
        sendAudio: vi.fn(),
        connect: vi.fn(),
        disconnect: vi.fn(),
    };
    return {
        VoiceClient: {
            create: vi.fn(() => mockVoiceClient),
        },
        createSocketConfig: vi.fn(),
    };
});

describe('Gateway Controller', () => {
  let controller: GatewayController;

  beforeEach(() => {
    controller = new GatewayController();
    (global.fetch as any).mockClear();
    vi.clearAllMocks();
  });

  it('should call Hume ASR API', async () => {
    const audio = { data: 'some-audio-data' };
    const mockMessage = { text: 'hello' };
    const mockVoiceClient = VoiceClient.create({} as any);
    (mockVoiceClient.on as any).mockImplementation((event: string, callback: any) => {
        if (event === 'open') {
            callback();
        }
        if (event === 'message') {
            callback(mockMessage);
        }
    });

    const result = await controller.callHumeASR(audio);

    expect(VoiceClient.create).toHaveBeenCalled();
    expect(mockVoiceClient.connect).toHaveBeenCalled();
    expect(mockVoiceClient.sendAudio).toHaveBeenCalledWith(audio);
    expect(mockVoiceClient.disconnect).toHaveBeenCalled();
    expect(result).toEqual(mockMessage);
  });

  it('should call Hume TTS API', async () => {
    const text = 'hello';
    const emotion = { tone: 'happy' };
    (global.fetch as any).mockResolvedValueOnce({ blob: () => Promise.resolve('some-audio-data') });
    const result = await controller.callHumeTTS(text, emotion);
    expect(global.fetch).toHaveBeenCalledWith("https://api.hume.ai/v0/evi/tts", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "X-Hume-Api-Key": mockEnv.HUME_API_KEY,
        },
        body: JSON.stringify({ text, emotion }),
    });
    expect(result).toEqual('some-audio-data');
  });

  it('should call Samba LLM API', async () => {
    const text = 'hello';
    (global.fetch as any).mockResolvedValueOnce({ json: () => Promise.resolve({ response: 'world' }) });
    const result = await controller.callSambaLLM(text);
    expect(global.fetch).toHaveBeenCalledWith("https://api.sambanova.ai/v1/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${mockEnv.SAMBA_API_KEY}`,
        },
        body: JSON.stringify({
            model: "deepseek-coder-6.7b-instruct",
            messages: [{ role: "user", content: text }],
        }),
    });
    expect(result).toEqual({ response: 'world' });
  });
});
