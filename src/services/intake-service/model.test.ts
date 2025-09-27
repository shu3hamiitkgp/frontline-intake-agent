import { describe, it, expect, vi } from 'vitest';
import { getConversationState, setConversationState, redactPHI } from './model';
import { SmartMemoryState } from '../../types/shared';

// Mock SmartMemory
const mockSmartMemory = {
  get: vi.fn(),
  set: vi.fn(),
};

(global as any).env = {
  agent_memory: mockSmartMemory,
};

describe('Intake Model', () => {
  it('should get conversation state from SmartMemory', async () => {
    const sessionId = 'test-session';
    const state: SmartMemoryState = { patient_name: 'John Doe' };
    mockSmartMemory.get.mockResolvedValueOnce(state);
    const result = await getConversationState(sessionId);
    expect(mockSmartMemory.get).toHaveBeenCalledWith(sessionId);
    expect(result).toEqual(state);
  });

  it('should set conversation state in SmartMemory', async () => {
    const sessionId = 'test-session';
    const state: SmartMemoryState = { patient_name: 'John Doe' };
    await setConversationState(sessionId, state);
    expect(mockSmartMemory.set).toHaveBeenCalledWith(sessionId, state);
  });

  it('should redact PHI from text', () => {
    const text = 'My name is John Doe and my phone number is 555-1234.';
    const redacted = redactPHI(text);
    expect(redacted).not.toContain('John Doe');
    expect(redacted).not.toContain('555-1234');
  });
});
