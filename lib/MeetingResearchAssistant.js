/**
 * Meeting Research Assistant
 * Simple voice commands → Quick web research → Clean data display
 * 
 * Optimized for:
 * - 5-10 second response times
 * - Meeting-relevant research
 * - Clean, scannable results
 * - No screenshots, just useful data
 */

import { Stagehand } from '@browserbasehq/stagehand';
import Anthropic from '@anthropic-ai/sdk';
import dotenv from 'dotenv';

dotenv.config();

export class MeetingResearchAssistant {
    constructor() {
        this.anthropic = new Anthropic({
            apiKey: process.env.ANTHROPIC_API_KEY,
        });
        
        this.activeSessions = new Map(); // meetingId -> session
        this.requestQueue = new Map(); // meetingId -> request queue
        
        console.log('🔬 Meeting Research Assistant initialized');
    }

    /**
     * Process voice command from meeting transcript
     */
    async processVoiceCommand(transcriptText, meetingId, progressCallback = null) {
        const startTime = Date.now();
        console.log(`🎤 Processing voice command: "${transcriptText}"`);
        
        try {
            // 1. Analyze if this is a research request (fast AI check)
            const analysis = await this.analyzeResearchIntent(transcriptText);
            
            if (!analysis.isResearchRequest) {
                console.log('❌ Not a research request');
                return null;
            }

            console.log(`✅ Research request detected: ${analysis.intent} - "${analysis.query}"`);
            
            // 2. Send immediate feedback
            this.sendProgress(progressCallback, {
                type: 'research_started',
                message: `🔍 Researching: ${analysis.query}`,
                intent: analysis.intent,
                timestamp: new Date().toISOString()
            });

            // 3. Get or create browser session
            const session = await this.getSession(meetingId);
            
            // 4. Execute research based on intent
            const result = await this.executeResearch(session, analysis, progressCallback);
            
            // 5. Return structured result
            const response = {
                success: true,
                intent: analysis.intent,
                query: analysis.query,
                result,
                duration: Date.now() - startTime,
                timestamp: new Date().toISOString()
            };

            console.log(`✅ Research completed in ${response.duration}ms`);
            return response;
            
        } catch (error) {
            console.error('❌ Research failed:', error);
            return {
                success: false,
                error: error.message,
                duration: Date.now() - startTime,
                timestamp: new Date().toISOString()
            };
        }
    }

    /**
     * Fast AI analysis to detect research intent
     */
    async analyzeResearchIntent(transcriptText) {
        const prompt = `
Analyze this meeting transcript and determine if it's a research request:

Transcript: "${transcriptText}"

Research request types:
1. "lookup" - Look up company, person, or concept (e.g., "look up Stripe", "what is GraphQL")
2. "pricing" - Find pricing information (e.g., "check their pricing", "how much does it cost")
3. "compare" - Compare products/services (e.g., "compare X vs Y")
4. "news" - Recent news or updates (e.g., "latest news about", "what's new with")
5. "definition" - Define technical terms (e.g., "what is", "define")
6. "website" - Visit specific website (e.g., "check their website", "visit example.com")

Respond with ONLY this JSON:
{
  "isResearchRequest": true/false,
  "intent": "lookup" | "pricing" | "compare" | "news" | "definition" | "website" | null,
  "query": "extracted search query",
  "confidence": "high" | "medium" | "low",
  "reasoning": "brief explanation"
}`;

        try {
            const response = await this.anthropic.messages.create({
                model: "claude-3-5-sonnet-20241022",
                max_tokens: 200,
                messages: [{ role: "user", content: prompt }]
            });

            const result = JSON.parse(response.content[0].text.trim());
            console.log(`🧠 AI analysis:`, result);
            return result;
            
        } catch (error) {
            console.error('❌ AI analysis failed:', error);
            // Fallback to simple keyword detection
            return this.fallbackIntentAnalysis(transcriptText);
        }
    }

    /**
     * Simple fallback analysis using keywords
     */
    fallbackIntentAnalysis(transcriptText) {
        const text = transcriptText.toLowerCase();
        
        // URL detection
        const urlMatch = text.match(/(https?:\/\/[^\s]+|[a-zA-Z0-9-]+\.[a-zA-Z]{2,})/);
        if (urlMatch) {
            return {
                isResearchRequest: true,
                intent: 'website',
                query: urlMatch[0],
                confidence: 'high',
                reasoning: 'URL detected'
            };
        }
        
        // Pricing keywords
        if (text.includes('pricing') || text.includes('price') || text.includes('cost') || text.includes('how much')) {
            return {
                isResearchRequest: true,
                intent: 'pricing',
                query: transcriptText.trim(),
                confidence: 'medium',
                reasoning: 'Pricing keywords detected'
            };
        }
        
        // Lookup keywords
        const lookupKeywords = ['look up', 'lookup', 'search for', 'find', 'check', 'what is', 'who is'];
        const hasLookupKeyword = lookupKeywords.some(keyword => text.includes(keyword));
        
        if (hasLookupKeyword) {
            return {
                isResearchRequest: true,
                intent: 'lookup',
                query: transcriptText.trim(),
                confidence: 'medium',
                reasoning: 'Lookup keywords detected'
            };
        }
        
        return {
            isResearchRequest: false,
            intent: null,
            query: null,
            confidence: 'high',
            reasoning: 'No research keywords detected'
        };
    }

    /**
     * Get or create browser session for meeting
     */
    async getSession(meetingId) {
        if (this.activeSessions.has(meetingId)) {
            const session = this.activeSessions.get(meetingId);
            // Check if session is still valid
            try {
                await session.stagehand.page.evaluate(() => true);
                return session;
            } catch (error) {
                console.log('🔄 Session expired, creating new one');
                this.activeSessions.delete(meetingId);
            }
        }

        console.log(`🆕 Creating new research session for meeting ${meetingId}`);
        
        const stagehand = new Stagehand({
            env: "BROWSERBASE",
            apiKey: process.env.BROWSERBASE_API_KEY,
            projectId: process.env.BROWSERBASE_PROJECT_ID,
            modelName: "claude-3-5-sonnet-latest",
            modelClientOptions: { 
                apiKey: process.env.ANTHROPIC_API_KEY 
            },
            browserbaseOptions: {
                enableRecording: false, // Disable recording for speed
                keepAlive: true,
                // Speed optimizations
                browserSettings: {
                    viewport: { width: 1280, height: 720 }, // Smaller viewport
                }
            }
        });

        await stagehand.init();
        
        // Apply speed optimizations to the page
        const page = stagehand.page;
        
        // 1. Block unnecessary resources (images, CSS, fonts, media)
        await page.route('**/*', route => {
            const resourceType = route.request().resourceType();
            if (['image', 'stylesheet', 'font', 'media'].includes(resourceType)) {
                route.abort();
            } else {
                route.continue();
            }
        });
        
        // 2. Set faster timeouts
        page.setDefaultTimeout(10000); // 10 seconds max
        page.setDefaultNavigationTimeout(8000); // 8 seconds for navigation
        
        const session = {
            stagehand,
            meetingId,
            createdAt: new Date().toISOString(),
            lastUsed: new Date().toISOString()
        };
        
        this.activeSessions.set(meetingId, session);
        return session;
    }

    /**
     * Execute research based on intent
     */
    async executeResearch(session, analysis, progressCallback) {
        const { stagehand } = session;
        session.lastUsed = new Date().toISOString();
        
        switch (analysis.intent) {
            case 'lookup':
                return await this.performLookup(stagehand, analysis.query, progressCallback);
            case 'pricing':
                return await this.findPricing(stagehand, analysis.query, progressCallback);
            case 'definition':
                return await this.getDefinition(stagehand, analysis.query, progressCallback);
            case 'website':
                return await this.visitWebsite(stagehand, analysis.query, progressCallback);
            case 'news':
                return await this.getNews(stagehand, analysis.query, progressCallback);
            case 'compare':
                return await this.performComparison(stagehand, analysis.query, progressCallback);
            default:
                return await this.performLookup(stagehand, analysis.query, progressCallback);
        }
    }

    /**
     * General lookup using DuckDuckGo
     */
    async performLookup(stagehand, query, progressCallback) {
        this.sendProgress(progressCallback, {
            type: 'research_progress',
            message: `Searching for: ${query}`,
            timestamp: new Date().toISOString()
        });

        // Navigate to DuckDuckGo
        await stagehand.page.goto('https://duckduckgo.com', { 
            waitUntil: 'domcontentloaded', // Much faster than networkidle
            timeout: 5000 // Reduced timeout
        });
        
        // Fast search using direct DOM manipulation (much faster than AI)
        try {
            // Try direct approach first
            await stagehand.page.fill('input[name="q"], #searchbox_input', query);
            await stagehand.page.press('input[name="q"], #searchbox_input', 'Enter');
            await stagehand.page.waitForTimeout(500); // Very short wait
        } catch (error) {
            // Fallback to AI if direct approach fails
            console.log('⚡ Direct search failed, using AI fallback');
            await stagehand.act({ action: `Search for "${query}"` });
            await stagehand.page.waitForTimeout(1000);
        }
        
        // Wait for search results to load
        try {
            await stagehand.page.waitForSelector('[data-testid="result"], .result', { timeout: 3000 });
        } catch (error) {
            console.log('⚠️ No results selector found, proceeding anyway');
        }
        
        // Extract results with debugging
        const results = await stagehand.page.evaluate(() => {
            const searchResults = [];
            
            // Try multiple selectors for DuckDuckGo results
            const selectors = [
                '[data-testid="result"]',
                '.result',
                '.web-result',
                '.results_links',
                'article[data-testid="result"]'
            ];
            
            let resultElements = [];
            for (const selector of selectors) {
                resultElements = document.querySelectorAll(selector);
                if (resultElements.length > 0) {
                    console.log(`Found ${resultElements.length} results with selector: ${selector}`);
                    break;
                }
            }
            
            if (resultElements.length === 0) {
                console.log('No results found with any selector. Page content:', document.body.innerHTML.substring(0, 500));
            }
            
            for (let i = 0; i < Math.min(3, resultElements.length); i++) {
                const element = resultElements[i];
                const titleElement = element.querySelector('h2 a, [data-testid="result-title-a"]');
                const snippetElement = element.querySelector('[data-testid="result-snippet"]');
                
                if (titleElement) {
                    searchResults.push({
                        title: titleElement.textContent?.trim(),
                        link: titleElement.href,
                        snippet: snippetElement?.textContent?.trim() || '',
                        domain: new URL(titleElement.href).hostname
                    });
                }
            }
            
            // Look for instant answer
            const instantAnswer = document.querySelector('.zci-wrapper, .ia-module');
            const featuredInfo = instantAnswer ? {
                content: instantAnswer.textContent?.trim()?.substring(0, 300)
            } : null;
            
            return { searchResults, featuredInfo };
        });

        return {
            type: 'lookup',
            query,
            results: results.searchResults,
            featuredInfo: results.featuredInfo,
            summary: `Found ${results.searchResults.length} results for "${query}"`
        };
    }

    /**
     * Find pricing information
     */
    async findPricing(stagehand, query, progressCallback) {
        this.sendProgress(progressCallback, {
            type: 'research_progress',
            message: `Looking up pricing for: ${query}`,
            timestamp: new Date().toISOString()
        });

        const pricingQuery = `${query} pricing cost plans`;
        return await this.performLookup(stagehand, pricingQuery, progressCallback);
    }

    /**
     * Get definition
     */
    async getDefinition(stagehand, query, progressCallback) {
        this.sendProgress(progressCallback, {
            type: 'research_progress',
            message: `Getting definition for: ${query}`,
            timestamp: new Date().toISOString()
        });

        const definitionQuery = `what is ${query} definition`;
        return await this.performLookup(stagehand, definitionQuery, progressCallback);
    }

    /**
     * Visit specific website
     */
    async visitWebsite(stagehand, url, progressCallback) {
        // Ensure URL has protocol
        if (!url.startsWith('http')) {
            url = `https://${url}`;
        }
        
        this.sendProgress(progressCallback, {
            type: 'research_progress',
            message: `Visiting: ${url}`,
            timestamp: new Date().toISOString()
        });

        try {
            await stagehand.page.goto(url, { waitUntil: 'networkidle', timeout: 10000 });
            
            // Extract key information
            const pageInfo = await stagehand.page.evaluate(() => {
                return {
                    title: document.title,
                    description: document.querySelector('meta[name="description"]')?.content || 
                               document.querySelector('meta[property="og:description"]')?.content || '',
                    headings: Array.from(document.querySelectorAll('h1, h2, h3')).slice(0, 5).map(h => h.textContent.trim()),
                    mainContent: (() => {
                        const contentSelectors = ['main', 'article', '.content'];
                        for (const selector of contentSelectors) {
                            const element = document.querySelector(selector);
                            if (element) {
                                return element.textContent.trim().substring(0, 500);
                            }
                        }
                        return document.body.textContent.trim().substring(0, 500);
                    })()
                };
            });

            return {
                type: 'website',
                url,
                pageInfo,
                summary: `Visited ${new URL(url).hostname} - ${pageInfo.title}`
            };
        } catch (error) {
            return {
                type: 'website',
                url,
                error: error.message,
                summary: `Could not access ${url}: ${error.message}`
            };
        }
    }

    /**
     * Get recent news
     */
    async getNews(stagehand, query, progressCallback) {
        this.sendProgress(progressCallback, {
            type: 'research_progress',
            message: `Getting latest news about: ${query}`,
            timestamp: new Date().toISOString()
        });

        const newsQuery = `${query} news ${new Date().getFullYear()}`;
        return await this.performLookup(stagehand, newsQuery, progressCallback);
    }

    /**
     * Perform comparison
     */
    async performComparison(stagehand, query, progressCallback) {
        this.sendProgress(progressCallback, {
            type: 'research_progress',
            message: `Comparing: ${query}`,
            timestamp: new Date().toISOString()
        });

        const comparisonQuery = `${query} comparison vs difference`;
        return await this.performLookup(stagehand, comparisonQuery, progressCallback);
    }

    /**
     * Send progress updates
     */
    sendProgress(progressCallback, data) {
        if (progressCallback) {
            progressCallback(data);
        }
    }

    /**
     * Cleanup expired sessions
     */
    async cleanupSessions() {
        const now = Date.now();
        const maxAge = 5 * 60 * 1000; // 5 minutes
        
        for (const [meetingId, session] of this.activeSessions.entries()) {
            const age = now - new Date(session.lastUsed).getTime();
            
            if (age > maxAge) {
                console.log(`🧹 Cleaning up expired session for meeting ${meetingId}`);
                try {
                    await session.stagehand.close();
                } catch (error) {
                    console.warn('Warning during cleanup:', error.message);
                }
                this.activeSessions.delete(meetingId);
            }
        }
    }

    /**
     * Close all sessions
     */
    async closeAllSessions() {
        console.log('🛑 Closing all research sessions...');
        
        for (const [meetingId, session] of this.activeSessions.entries()) {
            try {
                await session.stagehand.close();
            } catch (error) {
                console.warn(`Warning closing session for meeting ${meetingId}:`, error.message);
            }
        }
        
        this.activeSessions.clear();
        console.log('✅ All sessions closed');
    }
}

// Create singleton instance
const meetingResearchAssistant = new MeetingResearchAssistant();

// Start cleanup interval
setInterval(() => {
    meetingResearchAssistant.cleanupSessions();
}, 60000); // Clean up every minute

export default meetingResearchAssistant;
