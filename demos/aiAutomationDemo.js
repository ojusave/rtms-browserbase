/**
 * AI Automation Demo
 * Demonstrates Stagehand's AI-powered browser automation
 */

import { Stagehand } from '@browserbasehq/stagehand';
import dotenv from 'dotenv';

dotenv.config();

export async function runAIAutomationDemo(progressCallback = null) {
    console.log('Starting AI Automation Demo...');
    
    const stagehand = new Stagehand({
        env: "BROWSERBASE",
        apiKey: process.env.BROWSERBASE_API_KEY,
        projectId: process.env.BROWSERBASE_PROJECT_ID,
        modelName: "claude-3-5-sonnet-latest",
        modelClientOptions: { apiKey: process.env.ANTHROPIC_API_KEY },
    });

    try {
        // Capture console logs to extract session ID
        let sessionId = null;
        const originalLog = console.log;
        console.log = (...args) => {
            const message = args.join(' ');
            if (message.includes('created new browserbase session') && message.includes('sessionId')) {
                try {
                    const match = message.match(/{"sessionId":{"value":"([^"]+)"/);
                    if (match) {
                        sessionId = match[1];
                        console.log('Captured session ID:', sessionId);
                    }
                } catch (e) {
                    // Ignore parsing errors
                }
            }
            originalLog.apply(console, args);
        };

        await stagehand.init();
        
        // Restore original console.log
        console.log = originalLog;
        
        console.log('Browserbase session initialized for AI automation');
        
        // Build session URLs using captured session ID
        const sessionInfo = {
            sessionUrl: sessionId ? `https://www.browserbase.com/sessions/${sessionId}` : null,
            debugUrl: sessionId ? `https://www.browserbase.com/devtools/inspector.html?wss=connect.browserbase.com/debug/${sessionId}/devtools/page` : null
        };
        
        console.log('Session info:', sessionInfo);
        
        // Send live session URLs immediately
        if (progressCallback && sessionInfo.sessionUrl) {
            progressCallback({
                type: 'sessionStarted',
                sessionInfo,
                message: 'AI Automation session started! Watch the AI work live',
                timestamp: new Date().toISOString()
            });
        }

        // Navigate to a form-heavy site for AI interaction
        console.log('Navigating to demo form site...');
        if (progressCallback) {
            progressCallback({
                type: 'progress',
                message: 'Loading form page for AI automation...',
                timestamp: new Date().toISOString()
            });
        }
        await stagehand.page.goto('https://httpbin.org/forms/post', { waitUntil: 'networkidle' });

        // Use AI to fill out the form
        console.log('AI is analyzing and filling out the form...');
        if (progressCallback) {
            progressCallback({
                type: 'progress',
                message: 'AI is analyzing form structure and planning actions...',
                timestamp: new Date().toISOString()
            });
        }
        
        // AI-powered form filling
        if (progressCallback) {
            progressCallback({
                type: 'progress',
                message: 'AI is now filling out the form fields...',
                timestamp: new Date().toISOString()
            });
        }
        await stagehand.act({
            action: "Fill out this form with sample data. Use 'John Doe' for customer name, 'john@example.com' for email, and 'Large' for size."
        });

        console.log('Form filled by AI, taking screenshot...');
        if (progressCallback) {
            progressCallback({
                type: 'progress',
                message: 'Capturing results of AI automation...',
                timestamp: new Date().toISOString()
            });
        }
        
        // Take screenshot of filled form
        const screenshot = await stagehand.page.screenshot({ type: 'png' });
        const base64Screenshot = screenshot.toString('base64');

        // Extract form data to verify AI actions
        const formData = await stagehand.page.evaluate(() => {
            const form = document.querySelector('form');
            const formData = {};
            
            const inputs = form.querySelectorAll('input, select, textarea');
            inputs.forEach(input => {
                if (input.name) {
                    formData[input.name] = input.value;
                }
            });
            
            return formData;
        });

        console.log('AI automation demo completed!');
        
        return {
            demoType: 'AI Automation',
            success: true,
            data: {
                formData: formData,
                aiActions: ['Analyzed form structure', 'Filled customer name', 'Filled email', 'Selected size']
            },
            screenshot: base64Screenshot,
            sessionInfo,
            summary: `AI successfully filled form with ${Object.keys(formData).length} fields`,
            timestamp: new Date().toISOString()
        };

    } catch (error) {
        console.error('AI automation demo failed:', error.message);
        return {
            demoType: 'AI Automation',
            success: false,
            error: error.message,
            timestamp: new Date().toISOString()
        };
    } finally {
        await stagehand.close();
    }
}
