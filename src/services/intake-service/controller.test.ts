import { describe, it, expect, vi, beforeEach } from 'vitest';
import { IntakeController } from './controller';
import * as model from './model'; // Import the actual model
import { SmartMemoryState, EligibilityResult } from '../../types/shared';

// Mock the gateway service
const mockGatewayService = {
  getASRAndEmotion: vi.fn(async (audio: any) => ({ text: 'mocked text', emotion: 'neutral' })),
  getTTS: vi.fn(),
  getLLMResponse: vi.fn(),
};

// Mock the eligibility tool
const mockEligibilityTool = {
  insurance_eligibility_check: vi.fn(),
};

const mockEnv = {
  agent_memory: {
    get: vi.fn(),
    set: vi.fn(),
  },
  gateway_service: mockGatewayService,
  eligibility_tool: mockEligibilityTool,
};

(global as any).env = mockEnv;

// Mock the model functions - Define them before vi.mock
const mockGetConversationState = vi.fn();
const mockSetConversationState = vi.fn();
const mockRedactPHI = vi.fn((text: string) => text);

vi.mock('./model', () => ({
    getConversationState: mockGetConversationState,
    setConversationState: mockSetConversationState,
    redactPHI: mockRedactPHI,
}));

describe('Intake Controller', () => {
  let controller: IntakeController;
  let model: typeof import('./model'); // Declare model with its actual type

  beforeEach(async () => {
    // Dynamically import the model after mocks are set up
    model = await vi.importActual('./model');

    controller = new IntakeController();
    vi.clearAllMocks();

    // Reset mocks for each test
    mockGetConversationState.mockReset();
    mockSetConversationState.mockReset();
    mockRedactPHI.mockReset();

    // Set default mock implementations for model functions
    mockGetConversationState.mockResolvedValue({});
    mockSetConversationState.mockResolvedValue(undefined);
    mockRedactPHI.mockImplementation((text: string) => text);
  });

  it('should handle conversation flow', async () => {
    const sessionId = 'test-session';
    const audio = { data: 'some-audio-data' };
    const asrResult = { text: 'I have a headache', emotion: 'neutral' };
    const llmResponse = { response: 'What is your name?', tool_calls: [] };
    const ttsResult = { audio: 'some-tts-audio' };

    mockGatewayService.getASRAndEmotion.mockResolvedValueOnce(asrResult);
    mockGatewayService.getLLMResponse.mockResolvedValueOnce(llmResponse);
    mockGatewayService.getTTS.mockResolvedValueOnce(ttsResult);

    const result = await controller.handleConversation(sessionId, audio);

    expect(mockGatewayService.getASRAndEmotion).toHaveBeenCalledWith(audio);
    expect(mockRedactPHI).toHaveBeenCalledWith(asrResult.text);
    expect(mockGatewayService.getLLMResponse).toHaveBeenCalledWith(expect.stringContaining("Ask for the user's name."));
    expect(mockSetConversationState).toHaveBeenCalled();
    expect(mockGatewayService.getTTS).toHaveBeenCalledWith(llmResponse.response, asrResult.emotion);
    expect(result).toEqual(ttsResult);
  });

  it('should ask for missing fields one at a time', async () => {
    const sessionId = 'test-session';
    const audio = { data: 'some-audio-data' };
    const asrResult = { text: 'Hi, my name is Alex.', emotion: 'neutral' };
    const llmResponse = { response: 'What is your date of birth (YYYY-MM-DD)?', tool_calls: [] };
    const ttsResult = { audio: 'some-tts-audio' };

    mockGatewayService.getASRAndEmotion.mockResolvedValueOnce(asrResult);
    mockGatewayService.getLLMResponse.mockResolvedValueOnce(llmResponse);
    mockGatewayService.getTTS.mockResolvedValueOnce(ttsResult);
    mockSetConversationState.mockImplementation((id, state) => {
        expect(state.patient_name).toEqual('Alex.');
    });

    const result = await controller.handleConversation(sessionId, audio);

    expect(mockGatewayService.getLLMResponse).toHaveBeenCalledWith(expect.stringContaining("Ask for the user's date of birth (YYYY-MM-DD)."));
    expect(result).toEqual(ttsResult);
  });

  it('should call eligibility tool when all fields are present', async () => {
    const sessionId = 'test-session';
    const audio = { data: 'some-audio-data' };
    const asrResult = { text: 'DOB 1990-04-12, insurance ID X12345, carrier BlueShield.', emotion: 'neutral' };
    const llmResponse = { response: 'Eligible on PPO-Blue, copay $25.', tool_calls: [] };
    const eligibilityResult: EligibilityResult = { eligible: true, copay: 25, plan: 'PPO-Blue' };
    const ttsResult = { audio: 'some-tts-audio' };

    mockGatewayService.getASRAndEmotion.mockResolvedValueOnce(asrResult);
    mockGatewayService.getLLMResponse.mockResolvedValueOnce(llmResponse);
    mockGatewayService.getTTS.mockResolvedValueOnce(ttsResult);
    mockEligibilityTool.insurance_eligibility_check.mockResolvedValueOnce(eligibilityResult);
    mockGetConversationState.mockResolvedValueOnce({
        patient_name: 'Alex',
        dob: '1990-04-12',
        insurance_id: 'X12345',
        carrier: 'BlueShield',
    });
    mockSetConversationState.mockImplementation((id, state) => {
        expect(state.eligibility).toEqual(eligibilityResult);
    });

    const result = await controller.handleConversation(sessionId, audio);

    expect(mockEligibilityTool.insurance_eligibility_check).toHaveBeenCalledWith('BlueShield', 'X12345', '1990-04-12');
    expect(mockGatewayService.getLLMResponse).toHaveBeenCalledWith(expect.stringContaining("All required fields are present. Call the 'insurance_eligibility_check' tool with the collected information."));
    expect(result).toEqual(ttsResult);
  });

  it('should use LLM to decide next question when fields are missing', async () => {
    const sessionId = 'test-session';
    const audio = { data: 'some-audio-data' };
    const asrResult = { text: 'Hi, my name is Alex.', emotion: 'neutral' };
    const llmResponse = { response: 'What is your date of birth?', tool_calls: [] };
    const ttsResult = { audio: 'some-tts-audio' };

    mockGatewayService.getASRAndEmotion.mockResolvedValueOnce(asrResult);
    mockGatewayService.getLLMResponse.mockResolvedValueOnce(llmResponse);
    mockGatewayService.getTTS.mockResolvedValueOnce(ttsResult);
    mockGetConversationState.mockResolvedValueOnce({ patient_name: 'Alex' });
    mockSetConversationState.mockResolvedValueOnce(undefined);

    const result = await controller.handleConversation(sessionId, audio);

    expect(mockGatewayService.getLLMResponse).toHaveBeenCalledWith(expect.stringContaining("Ask for the user's date of birth (YYYY-MM-DD)."));
    expect(result).toEqual(ttsResult);
  });
});
