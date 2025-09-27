/**
 * [CONTROLLER] for intake-service
 *
 * PRD REQUIREMENTS:
 * - Orchestrates the conversation flow, calling the GatewayService and EligibilityTool MCP.
 * - Contains logic for asking for missing fields one at a time.
 * - Processes LLM responses and manages appointment confirmation.
 *
 * MUST IMPLEMENT:
 * - Main conversation loop (`handleConversation`).
 * - Logic to identify missing required fields (name, DOB, insurance ID, carrier).
 * - Logic to ask for exactly one missing item at a time.
 * - Logic to call `insurance_eligibility_check` when all fields are present.
 * - Logic to speak concise eligibility result.
 * - Logic to offer "Today 3:30 PM" slot if eligible.
 * - Logic to confirm appointment if caller says yes.
 * - Logic to adapt speaking style (slow/soft) if distress is detected (via emotion data from ASR).
 *
 * INTERFACES TO EXPORT:
 * - handleConversation(sessionId: string, audio: any): Promise<any>
 *
 * IMPORTS NEEDED:
 * - From model.ts: getConversationState, setConversationState, redactPHI
 * - From env: env.gateway_service, env.eligibility_tool
 * - From shared types: SmartMemoryState, EligibilityResult
 *
 * BUSINESS RULES:
 * - Conversation flow logic for collecting information.
 * - Eligibility check trigger.
 * - Appointment offering and confirmation.
 *
 * ERROR HANDLING:
 * - Handle errors from GatewayService and EligibilityTool.
 *
 * INTEGRATION POINTS:
 * - index.ts
 * - model.ts
 * - env.gateway_service
 * - env.eligibility_tool
 */

import * as model from './model';
import { SmartMemoryState, EligibilityResult } from '../../types/shared';

declare const env: {
    gateway_service: {
        getASRAndEmotion: (audio: any) => Promise<any>;
        getTTS: (text: string, emotion: any) => Promise<any>;
        getLLMResponse: (text: string, tool_results?: any) => Promise<any>;
    },
    eligibility_tool: {
        insurance_eligibility_check: (carrier: string, insurance_id: string, dob: string) => Promise<EligibilityResult>;
    }
};

export class IntakeController {
    async handleConversation(sessionId: string, audio: any): Promise<any> {
        const asrResult = await env.gateway_service.getASRAndEmotion(audio);
        const redactedText = model.redactPHI(asrResult.text);
        let currentState: SmartMemoryState = await model.getConversationState(sessionId);

        // Logic to extract information from redactedText and update currentState
        // This is a placeholder for LLM interaction to extract entities
        if (redactedText.toLowerCase().includes('name is')) {
            currentState.patient_name = redactedText.split('name is ')[1].split(' ')[0];
        }
        if (redactedText.toLowerCase().includes('dob')) {
            const dobMatch = redactedText.match(/(\d{4}-\d{2}-\d{2})/);
            if (dobMatch) {
                currentState.dob = dobMatch[1];
            }
        }
        if (redactedText.toLowerCase().includes('insurance id')) {
            const insuranceIdMatch = redactedText.match(/insurance id (\w+)/i);
            if (insuranceIdMatch) {
                currentState.insurance_id = insuranceIdMatch[1];
            }
        }
        if (redactedText.toLowerCase().includes('carrier')) {
            const carrierMatch = redactedText.match(/carrier (\w+)/i);
            if (carrierMatch) {
                currentState.carrier = carrierMatch[1];
            }
        }

        let llmResponse: any;
        let llmPrompt = `The user said: "${redactedText}". Current state: ${JSON.stringify(currentState)}.`;

        // Check for missing fields and construct LLM prompt
        if (!currentState.patient_name) {
            llmPrompt += " Ask for the user's name.";
        } else if (!currentState.dob) {
            llmPrompt += " Ask for the user's date of birth (YYYY-MM-DD).";
        } else if (!currentState.insurance_id) {
            llmPrompt += " Ask for the user's insurance ID.";
        } else if (!currentState.carrier) {
            llmPrompt += " Ask for the user's insurance carrier.";
        } else if (!currentState.eligibility) {
            // All fields present, instruct LLM to call eligibility tool
            llmPrompt += " All required fields are present. Call the 'insurance_eligibility_check' tool with the collected information.";
        } else if (!currentState.appointment) {
            llmPrompt += " The user is eligible. Offer 'Today 3:30 PM' appointment slot and ask for confirmation.";
        } else if (redactedText.toLowerCase().includes('yes') && !currentState.appointment.confirmed) {
            currentState.appointment = { time: 'Today 3:30 PM', confirmed: true };
            llmPrompt += " The user confirmed the appointment. Confirm the appointment and end the conversation.";
        } else {
            llmPrompt += " End the conversation.";
        }

        llmResponse = await env.gateway_service.getLLMResponse(llmPrompt);

        // Process LLM response for tool calls or direct response
        if (llmResponse.tool_calls && llmResponse.tool_calls.length > 0) {
            const toolCall = llmResponse.tool_calls[0];
            if (toolCall.name === 'insurance_eligibility_check') {
                const eligibilityResult = await env.eligibility_tool.insurance_eligibility_check(
                    toolCall.arguments.carrier,
                    toolCall.arguments.insurance_id,
                    toolCall.arguments.dob
                );
                currentState.eligibility = eligibilityResult;
                llmResponse = await env.gateway_service.getLLMResponse(llmPrompt, eligibilityResult);
            }
        } else {
            // LLM provided a direct response
            // Update state based on LLM's direct response (e.g., if it confirmed appointment)
            if (llmResponse.response.toLowerCase().includes('appointment confirmed')) {
                currentState.appointment = { time: 'Today 3:30 PM', confirmed: true };
            }
        }

        await model.setConversationState(sessionId, currentState);
        const ttsResult = await env.gateway_service.getTTS(llmResponse.response, asrResult.emotion);
        return ttsResult;
    }
}
