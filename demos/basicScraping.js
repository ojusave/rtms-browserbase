/**
 * Basic Web Scraping Demo
 * Demonstrates Browserbase's core scraping capabilities
 */

import { Stagehand } from '@browserbasehq/stagehand';
import dotenv from 'dotenv';

dotenv.config();

export async function runBasicScrapingDemo(progressCallback = null) {
    console.log('Starting Basic Web Scraping Demo...');
    
    const stagehand = new Stagehand({
        env: "BROWSERBASE",
        apiKey: process.env.BROWSERBASE_API_KEY,
        projectId: process.env.BROWSERBASE_PROJECT_ID,
        modelName: "claude-3-5-sonnet-latest",
        modelClientOptions: { apiKey: process.env.ANTHROPIC_API_KEY },
    });

    try {
        await stagehand.init();
        console.log('Browserbase session initialized');
        
        // Get session URLs for live viewing
        // Note: Stagehand logs these URLs during init, we need to capture them
        const sessionInfo = {
            sessionUrl: null,
            debugUrl: null
        };
        
        // Try to get session info from Stagehand internals
        try {
            if (stagehand.browserbaseSessionId) {
                sessionInfo.sessionUrl = `https://www.browserbase.com/sessions/${stagehand.browserbaseSessionId}`;
                sessionInfo.debugUrl = `https://www.browserbase.com/devtools/inspector.html?wss=connect.browserbase.com/debug/${stagehand.browserbaseSessionId}/devtools/page`;
            }
        } catch (e) {
            console.log('Could not extract session URLs from Stagehand');
        }
        
        // Send live session URLs immediately
        if (progressCallback) {
            progressCallback({
                type: 'sessionStarted',
                sessionInfo,
                message: 'Live session started! Click to watch in real-time',
                timestamp: new Date().toISOString()
            });
        }

        // Navigate to a demo site
        console.log('Navigating to example site...');
        if (progressCallback) {
            progressCallback({
                type: 'progress',
                message: 'Navigating to quotes.toscrape.com...',
                timestamp: new Date().toISOString()
            });
        }
        await stagehand.page.goto('https://quotes.toscrape.com/', { waitUntil: 'networkidle' });

        // Extract quotes data
        console.log('Extracting quotes data...');
        if (progressCallback) {
            progressCallback({
                type: 'progress',
                message: 'Analyzing page structure and extracting quotes...',
                timestamp: new Date().toISOString()
            });
        }
        const quotes = await stagehand.page.evaluate(() => {
            const quoteElements = document.querySelectorAll('.quote');
            return Array.from(quoteElements).slice(0, 3).map(quote => ({
                text: quote.querySelector('.text')?.textContent?.trim(),
                author: quote.querySelector('.author')?.textContent?.trim(),
                tags: Array.from(quote.querySelectorAll('.tag')).map(tag => tag.textContent)
            }));
        });

        // Take a screenshot
        console.log('Capturing screenshot...');
        if (progressCallback) {
            progressCallback({
                type: 'progress',
                message: 'Capturing final screenshot...',
                timestamp: new Date().toISOString()
            });
        }
        const screenshot = await stagehand.page.screenshot({ type: 'png' });
        const base64Screenshot = screenshot.toString('base64');

        console.log('Demo completed successfully!');
        
        return {
            demoType: 'Basic Web Scraping',
            success: true,
            data: quotes,
            screenshot: base64Screenshot,
            sessionInfo,
            summary: `Successfully extracted ${quotes.length} quotes from quotes.toscrape.com`,
            timestamp: new Date().toISOString()
        };

    } catch (error) {
        console.error('Demo failed:', error.message);
        return {
            demoType: 'Basic Web Scraping',
            success: false,
            error: error.message,
            timestamp: new Date().toISOString()
        };
    } finally {
        await stagehand.close();
    }
}
