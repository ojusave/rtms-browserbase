import WebSocket, { WebSocketServer } from 'ws';
import Anthropic from '@anthropic-ai/sdk';
import dotenv from 'dotenv';
// Import Meeting Research Assistant (our primary and only service)
import meetingResearchAssistant from './lib/MeetingResearchAssistant.js';

// Load environment variables
dotenv.config();

// Log environment variables for debugging
console.log('Environment Variables Check:');
console.log('ANTHROPIC_API_KEY exists:', !!process.env.ANTHROPIC_API_KEY);
console.log('ANTHROPIC_API_KEY length:', process.env.ANTHROPIC_API_KEY?.length || 0);

// Initialize Anthropic client
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

// Store connected clients
const clients = new Set();

// Store meeting context for Browserbase operations
const meetingContexts = new Map();

// Function to detect research requests in transcript
async function detectBrowserActions(transcriptText, meetingId) {
  try {
    console.log('🔍 Analyzing transcript for research requests:', transcriptText);
    
    // Create progress callback for real-time updates
    const progressCallback = (progressData) => {
      console.log('📡 Research progress:', progressData.message);
      
      // Handle different types of progress updates
      if (progressData.type === 'research_started') {
        broadcastTranscript(JSON.stringify({
          type: 'researchStarted',
          ...progressData
        }));
      } else if (progressData.type === 'research_progress') {
        broadcastTranscript(JSON.stringify({
          type: 'researchProgress',
          ...progressData
        }));
      } else {
        broadcastTranscript(JSON.stringify({
          type: 'researchUpdate',
          ...progressData
        }));
      }
    };
    
    // Try Meeting Research Assistant first (primary method)
    console.log('🔬 Checking with Meeting Research Assistant...');
    const researchResult = await meetingResearchAssistant.processVoiceCommand(
      transcriptText, 
      meetingId, 
      progressCallback
    );
    
    if (researchResult && researchResult.success) {
      console.log('✅ Research completed successfully:', researchResult);
      
      // Broadcast the research result to meeting participants
      const message = {
        type: "researchResult",
        intent: researchResult.intent,
        query: researchResult.query,
        result: researchResult.result,
        duration: researchResult.duration,
        timestamp: researchResult.timestamp,
        source: 'Meeting Research Assistant'
      };
      
      console.log('📡 Broadcasting research result:');
      console.log(`- Intent: ${message.intent}`);
      console.log(`- Query: ${message.query}`);
      console.log(`- Duration: ${message.duration}ms`);
      
      broadcastTranscript(JSON.stringify(message));
      return researchResult;
    }
    
    // No fallback needed - MeetingResearchAssistant handles all research requests
    
    console.log('❌ No research or demo requests detected');
    return null;
  } catch (error) {
    console.error("❌ Error detecting browser actions:", error);
    return null;
  }
}



// Placeholder for actual transcription service connection/logic
// This function will be called from rtms.js with the audio data
async function processAudioChunk(audioData) {
  console.log('Processing audio chunk (size:', audioData.length, ')');
  // TODO: Implement actual transcription logic here
  // 1. Send audioData to your chosen real-time transcription service (e.g., Deepgram, AssemblyAI).
  // 2. Receive transcript text back from the service.
  // 3. Broadcast the received transcript text using broadcastTranscript().

  // Example placeholder: Simulate receiving a transcript after a delay
  const simulatedTranscript = `[Transcript for chunk size ${audioData.length}]`;
  await new Promise(resolve => setTimeout(resolve, 50)); // Simulate network/processing delay
  broadcastTranscript(simulatedTranscript);
}

// Function to broadcast transcript to all connected frontend clients
function broadcastTranscript(transcriptText) {
  // console.log('Broadcasting transcript:', transcriptText); // Log only if needed, can be verbose
  clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(transcriptText);
    }
  });
}

// Function to initialize the WebSocket server
// It needs the HTTP server instance from app.js
function initializeTranscriptionWebSocket(httpServer) {
  // Attach WebSocket server to the existing HTTP server
  const wss = new WebSocketServer({ server: httpServer, path: '/transcript-ws' });

  console.log('Transcription WebSocket server initialized on /transcript-ws');

  wss.on('connection', (ws) => {
    console.log('Frontend client connected to transcript WebSocket');
    clients.add(ws);

    ws.on('message', (message) => {
      // Handle messages from client if needed (e.g., start/stop commands)
      console.log('Received message from client:', message.toString());
    });

    ws.on('close', () => {
      console.log('Frontend client disconnected from transcript WebSocket');
      clients.delete(ws);
    });

    ws.on('error', (error) => {
      console.error('Transcript WebSocket error:', error);
      clients.delete(ws); // Remove on error as well
    });
  });

  wss.on('error', (error) => {
    console.error('Transcription WebSocket Server Error:', error);
  });

  console.log('WebSocket server attached to HTTP server.');
}

export default {
  initializeTranscriptionWebSocket,
  processAudioChunk,
  broadcastTranscript,
  detectBrowserActions, // Export the demo detection function
};
