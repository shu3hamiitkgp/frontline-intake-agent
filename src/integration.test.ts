import { describe, it, expect, vi, beforeEach } from 'vitest';
import { IntakeController } from './services/intake-service/controller';
import * as gatewayView from './services/gateway-service/index';
import * as intakeModel from './services/intake-service/model';
import { SmartMemoryState, EligibilityResult } from './types/shared';

// Mock the external APIs
global.fetch = vi.fn();

// Mock SmartMemory
const mockSmartMemory = {
  get: vi.fn(),
  set: vi.fn(),
};

// Mock the env object
const mockEnv = {
  agent_memory: mockSmartMemory,
  gateway_service: gatewayView,
  eligibility_tool: {
    insurance_eligibility_check: vi.fn(),
  },
  HUME_API_KEY: 'test-hume-api-key',
  SAMBA_API_KEY: 'test-samba-api-key',
};

// Use vi.mock to mock the global env object
vi.mock('global', () => ({
    env: mockEnv,
}));

vi.mock('./services/intake-service/model');

describe('Integration Test', () => {
  let intakeController: IntakeController;

  beforeEach(() => {
    intakeController = new IntakeController();
    vi.clearAllMocks();
    (global.fetch as any).mockClear();
  });

  it('should handle a full conversation flow', async () => {
    const sessionId = 'test-session';
    const audio = { data: 'some-audio-data' };
    const asrResult = { text: 'I have a headache', emotion: 'neutral' };
    const llmResponse = { response: 'What is your name?', tool_calls: [] };
    const ttsResult = { audio: 'some-tts-audio' };

    // Mock the fetch calls in the gateway service
    (global.fetch as any)
      .mockResolvedValueOnce({ json: () => Promise.resolve(asrResult) }) // ASR
      .mockResolvedValueOnce({ json: () => Promise.resolve(llmResponse) }) // LLM
      .mockResolvedValueOnce({ blob: () => Promise.resolve(ttsResult) }); // TTS

    (intakeModel.getConversationState as any).mockResolvedValueOnce({});

    const result = await intakeController.handleConversation(sessionId, audio);

    expect(global.fetch).toHaveBeenCalledTimes(3);
    expect(result).toEqual(ttsResult);
  });
});